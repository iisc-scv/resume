/*
 * Shape Growth — interactive SIMULATION of the proposed gantry scanner.
 * A four-leg, 3D-printer-style gantry carries a hanging camera over a plant:
 * first a top-down grid, then side rings at falling heights. Each capture
 * "reveals" the surface points that face the camera, and the point cloud on
 * the right grows exactly as those views accumulate.
 *
 * Everything here is generated in the browser. It illustrates the concept in
 * the CV; it is not captured data, a built scanner or a reconstruction result.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { useReducedMotion, useVisible } from './lib'

/* ---------------- deterministic random ---------------- */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

/* ---------------- capture plan ---------------- */
type Pose = { pos: THREE.Vector3; target: THREE.Vector3; phase: number }
export const PHASES = [
  { name: 'Top grid', note: '4 × 4 raster, camera pointing down' },
  { name: 'Side · high', note: 'ring of 8 at 0.62 m' },
  { name: 'Side · mid', note: 'ring of 8 at 0.42 m' },
  { name: 'Side · low', note: 'ring of 8 at 0.24 m' },
  { name: 'Side · base', note: 'ring of 8 at 0.09 m' },
]
const TOP_Y = 1.42, LEG = 0.62, REACH = 0.5
function plan(): Pose[] {
  const P: Pose[] = []
  const g = [-0.36, -0.12, 0.12, 0.36]
  g.forEach((z, r) => (r % 2 ? [...g].reverse() : g).forEach((x) => P.push({ pos: new THREE.Vector3(x, 1.08, z), target: new THREE.Vector3(x, 0, z + 0.0001), phase: 0 })))
  const ring = [[REACH, 0], [REACH, REACH], [0, REACH], [-REACH, REACH], [-REACH, 0], [-REACH, -REACH], [0, -REACH], [REACH, -REACH]]
  ;[0.62, 0.42, 0.24, 0.09].forEach((h, k) => {
    const order = k % 2 ? [...ring].reverse() : ring
    order.forEach(([x, z]) => P.push({ pos: new THREE.Vector3(x, h, z), target: new THREE.Vector3(0, Math.max(0.12, h - 0.04), 0), phase: k + 1 }))
  })
  return P
}

/* ---------------- procedural plant ---------------- */
function leafGeometry(len: number, wid: number, droop: number, cup: number) {
  const U = 16, V = 6, pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const u = i / U, v = (j / V) * 2 - 1
    const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.75)
    pos.push(u * len, -droop * u * u + cup * v * v * w, v * w)
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const a = i * (V + 1) + j, b = a + V + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  return g
}
function buildPlant() {
  const R = rng(7)
  const plant = new THREE.Group()
  const meshes: { mesh: THREE.Mesh; color: THREE.Color; twoSided: boolean; weight: number }[] = []
  const add = (m: THREE.Mesh, c: THREE.Color, twoSided: boolean, weight = 1) => { plant.add(m); meshes.push({ mesh: m, color: c, twoSided, weight }) }
  // pot + soil
  const potC = new THREE.Color('#b8683f')
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.16, 40, 1, true).translate(0, 0.08, 0), new THREE.MeshStandardMaterial({ color: potC, roughness: 0.85, side: THREE.DoubleSide })), potC, false, 0.8)
  const soilC = new THREE.Color('#3a2a1e')
  add(new THREE.Mesh(new THREE.CircleGeometry(0.115, 40).rotateX(-Math.PI / 2).translate(0, 0.15, 0), new THREE.MeshStandardMaterial({ color: soilC, roughness: 1 })), soilC, false, 0.6)
  // stem
  const stemC = new THREE.Color('#4f6b2f')
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0.012, 0.3, 0.004), new THREE.Vector3(-0.01, 0.45, -0.006), new THREE.Vector3(0.004, 0.6, 0.008)])
  add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.009, 8), new THREE.MeshStandardMaterial({ color: stemC, roughness: 0.7 })), stemC, false, 0.5)
  // leaves on a golden-angle phyllotaxis, larger near the base
  const N = 11
  for (let k = 0; k < N; k++) {
    const t = 0.08 + (k / (N - 1)) * 0.9
    const p = curve.getPoint(t)
    const big = 1 - t * 0.55
    const c = new THREE.Color().setHSL(0.27 + R() * 0.05, 0.45 + R() * 0.15, 0.3 + t * 0.12 + R() * 0.04)
    const g = leafGeometry(0.2 * big + 0.04, 0.05 * big + 0.012, 0.07 * big, 0.25)
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide }))
    m.position.copy(p)
    m.rotation.set(0, k * 2.39996 + R() * 0.2, 0.35 + R() * 0.35 - t * 0.1, 'YXZ')
    add(m, c, true, 1.2)
  }
  return { plant, meshes }
}

/* ---------------- sample surface → simulated reconstruction ---------------- */
function reconstruct(meshes: ReturnType<typeof buildPlant>['meshes'], poses: Pose[], total = 16000) {
  const R = rng(42)
  const area = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position, ix = g.index; let a = 0
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3()
    const n = ix ? ix.count : p.count
    for (let i = 0; i < n; i += 3) {
      const [i0, i1, i2] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2]
      A.fromBufferAttribute(p, i0); B.fromBufferAttribute(p, i1); C.fromBufferAttribute(p, i2)
      a += B.sub(A).cross(C.sub(A)).length() / 2
    }
    return a
  }
  const areas = meshes.map((m) => area(m.mesh.geometry) * m.weight * m.mesh.scale.x * m.mesh.scale.x)
  const sum = areas.reduce((a, b) => a + b, 0)
  const pts: { p: THREE.Vector3; n: THREE.Vector3; c: THREE.Color; two: boolean }[] = []
  const L = new THREE.Vector3(0.4, 1, 0.3).normalize()
  meshes.forEach((m, i) => {
    m.mesh.updateMatrixWorld(true)
    const s = new MeshSurfaceSampler(m.mesh).build()
    const nm = new THREE.Matrix3().getNormalMatrix(m.mesh.matrixWorld)
    const count = Math.round((areas[i] / sum) * total)
    const p = new THREE.Vector3(), n = new THREE.Vector3()
    for (let k = 0; k < count; k++) {
      s.sample(p, n)
      const wp = p.clone().applyMatrix4(m.mesh.matrixWorld), wn = n.clone().applyMatrix3(nm).normalize()
      const shade = 0.42 + 0.58 * Math.max(0, m.twoSided ? Math.abs(wn.dot(L)) : wn.dot(L))
      pts.push({ p: wp, n: wn, c: m.color.clone().multiplyScalar(shade * (0.92 + R() * 0.16)), two: m.twoSided })
    }
  })
  // which capture first sees each point
  const first = new Int32Array(pts.length).fill(-1)
  const fwd = new THREE.Vector3(), d = new THREE.Vector3()
  const cosHalf = Math.cos(THREE.MathUtils.degToRad(30))
  poses.forEach((pose, k) => {
    fwd.subVectors(pose.target, pose.pos).normalize()
    pts.forEach((q, i) => {
      if (first[i] >= 0) return
      d.subVectors(q.p, pose.pos); const dist = d.length(); d.divideScalar(dist)
      if (d.dot(fwd) < cosHalf) return // outside the field of view
      const facing = -q.n.dot(d)
      if ((q.two ? Math.abs(facing) : facing) < 0.18) return // grazing or back-facing
      if (R() < 0.55) return // not every pixel triangulates in one view
      first[i] = k
    })
  })
  const order = [...pts.keys()].filter((i) => first[i] >= 0).sort((a, b) => first[a] - first[b])
  const pos = new Float32Array(order.length * 3), col = new Float32Array(order.length * 3)
  const cum = new Array(poses.length).fill(0)
  order.forEach((i, j) => {
    const q = pts[i]
    pos.set([q.p.x + (R() - 0.5) * 0.004, q.p.y + (R() - 0.5) * 0.004, q.p.z + (R() - 0.5) * 0.004], j * 3)
    col.set([q.c.r, q.c.g, q.c.b], j * 3)
    cum[first[i]]++
  })
  for (let k = 1; k < cum.length; k++) cum[k] += cum[k - 1]
  return { pos, col, cum, sampled: pts.length }
}

/* ---------------- scene pieces ---------------- */
function buildGantry() {
  const g = new THREE.Group()
  const alu = new THREE.MeshStandardMaterial({ color: '#c9c5ba', metalness: 0.55, roughness: 0.35 })
  const dark = new THREE.MeshStandardMaterial({ color: '#1d221f', metalness: 0.2, roughness: 0.6 })
  const green = new THREE.MeshStandardMaterial({ color: '#2f6a90', metalness: 0.2, roughness: 0.5 })
  for (const x of [-LEG, LEG]) for (const z of [-LEG, LEG]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, TOP_Y, 0.04), alu); leg.position.set(x, TOP_Y / 2, z); g.add(leg)
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.02, 16), dark); foot.position.set(x, 0.01, z); g.add(foot)
  }
  for (const z of [-LEG, LEG]) { const r = new THREE.Mesh(new THREE.BoxGeometry(LEG * 2 + 0.04, 0.045, 0.045), alu); r.position.set(0, TOP_Y, z); g.add(r) }
  for (const x of [-LEG, LEG]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, LEG * 2), alu); r.position.set(x, TOP_Y - 0.02, 0); g.add(r) }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, LEG * 2 + 0.06), green); bridge.position.y = TOP_Y + 0.045
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.11), dark); carriage.position.y = TOP_Y + 0.045
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 12), alu)
  const head = new THREE.Group()
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.06), dark); head.add(body)
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.04, 20).rotateX(Math.PI / 2).translate(0, 0, 0.05), dark); head.add(lens)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 8, 24).translate(0, 0, 0.072), new THREE.MeshStandardMaterial({ color: '#b8693e', emissive: '#b8693e', emissiveIntensity: 0.6 })); head.add(ring)
  const flash = new THREE.PointLight('#fff4e0', 0, 1.2); flash.position.set(0, 0, 0.09); head.add(flash)
  g.add(bridge, carriage, mast, head)
  // frustum lines
  const fr = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(16 * 3), 3)), new THREE.LineBasicMaterial({ color: '#b8693e', transparent: true, opacity: 0.8 }))
  g.add(fr)
  return { g, bridge, carriage, mast, head, ring, flash, fr }
}

function camMarker(color: string) {
  const s = 0.025, d = -0.045 // Object3D.lookAt aims +Z, so the pyramid opens toward +Z
  const v = [0, 0, 0, -s, -s * 0.7, -d, 0, 0, 0, s, -s * 0.7, -d, 0, 0, 0, s, s * 0.7, -d, 0, 0, 0, -s, s * 0.7, -d,
    -s, -s * 0.7, -d, s, -s * 0.7, -d, s, -s * 0.7, -d, s, s * 0.7, -d, s, s * 0.7, -d, -s, s * 0.7, -d, -s, s * 0.7, -d, -s, -s * 0.7, -d]
  return new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }))
}

/* ================================================================== */
export default function Gantry3D() {
  const left = useRef<HTMLCanvasElement>(null)
  const right = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const visible = useVisible(wrap, 0.15)
  const reduced = useReducedMotion()
  const poses = useRef(plan()).current
  const N = poses.length
  const [prog, setProg] = useState(0) // 0..N (captures done, fractional = travelling)
  const [playing, setPlaying] = useState(!reduced)
  const [speed, setSpeed] = useState(1)
  const [feed, setFeed] = useState(true)
  const [stats, setStats] = useState({ pts: 0, total: 1 })
  const st = useRef({ prog: 0, playing: !reduced, speed: 1, feed: true, visible: false, userScrub: false })
  st.current.playing = playing && visible; st.current.speed = speed; st.current.feed = feed; st.current.visible = visible
  const api = useRef<{ setProg: (p: number) => void } | null>(null)

  useEffect(() => { if (reduced) setPlaying(false) }, [reduced])

  useEffect(() => {
    const lc = left.current!, rc = right.current!
    const rL = new THREE.WebGLRenderer({ canvas: lc, antialias: true }), rR = new THREE.WebGLRenderer({ canvas: rc, antialias: true })
    for (const r of [rL, rR]) { r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.outputColorSpace = THREE.SRGBColorSpace }
    rL.shadowMap.enabled = true

    /* --- left: the rig --- */
    const sL = new THREE.Scene(); sL.background = new THREE.Color('#ece8e0'); sL.fog = new THREE.Fog('#ece8e0', 3.2, 6)
    sL.add(new THREE.HemisphereLight('#fffaf0', '#a39b88', 1.1))
    const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(1.6, 3, 1.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2 }); sL.add(sun)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dfd9cc', roughness: 1 })); floor.receiveShadow = true; sL.add(floor)
    const grid = new THREE.GridHelper(1.24, 8, '#b9b19f', '#cdc6b5'); grid.position.y = 0.002; sL.add(grid)
    const { plant, meshes } = buildPlant(); plant.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } }); sL.add(plant)
    const rig = buildGantry(); rig.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true }); sL.add(rig.g)
    const camL = new THREE.PerspectiveCamera(38, 1, 0.05, 20); camL.position.set(2.1, 1.65, 2.35)
    const oL = new OrbitControls(camL, lc); oL.target.set(0, 0.62, 0); oL.enableDamping = true; oL.minDistance = 1.2; oL.maxDistance = 5; oL.maxPolarAngle = Math.PI * 0.49
    oL.autoRotate = !reduced; oL.autoRotateSpeed = 0.35
    const gcam = new THREE.PerspectiveCamera(68, 4 / 3, 0.02, 3) // the gantry camera (feeds the inset)

    /* --- right: the reconstruction --- */
    const rec = reconstruct(meshes, poses)
    setStats({ pts: 0, total: rec.sampled })
    const sR = new THREE.Scene(); sR.background = new THREE.Color('#121822')
    const gR = new THREE.GridHelper(1.24, 8, '#2b3442', '#1f2733'); sR.add(gR)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(rec.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(rec.col, 3))
    geo.setDrawRange(0, 0)
    const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.0085, vertexColors: true, sizeAttenuation: true }))
    const hiGeo = new THREE.BufferGeometry(); hiGeo.setAttribute('position', geo.getAttribute('position')); hiGeo.setDrawRange(0, 0)
    const hi = new THREE.Points(hiGeo, new THREE.PointsMaterial({ size: 0.012, color: '#d08a5c', transparent: true, opacity: 1, sizeAttenuation: true }))
    sR.add(cloud, hi)
    const markers = poses.map((p) => { const m = camMarker(p.phase ? '#a9c8dd' : '#e9e6dc'); m.position.copy(p.pos); m.lookAt(p.target); m.visible = false; sR.add(m); return m })
    const pathGeo = new THREE.BufferGeometry().setFromPoints(poses.map((p) => p.pos)); pathGeo.setDrawRange(0, 0)
    sR.add(new THREE.Line(pathGeo, new THREE.LineBasicMaterial({ color: '#3d4a5a' })))
    const camR = new THREE.PerspectiveCamera(38, 1, 0.05, 20); camR.position.set(2.05, 1.35, 2.15)
    const oR = new OrbitControls(camR, rc); oR.target.set(0, 0.5, 0); oR.enableDamping = true; oR.minDistance = 0.5; oR.maxDistance = 4
    oR.autoRotate = !reduced; oR.autoRotateSpeed = 0.9
    const stopAuto = () => { oL.autoRotate = false; oR.autoRotate = false }
    lc.addEventListener('pointerdown', stopAuto); rc.addEventListener('pointerdown', stopAuto)

    /* --- sizing --- */
    const size = () => {
      for (const [r, c, cam] of [[rL, lc, camL], [rR, rc, camR]] as const) {
        const w = c.clientWidth, h = c.clientHeight; if (!w || !h) continue
        r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix()
      }
    }
    const ro = new ResizeObserver(size); ro.observe(lc); ro.observe(rc); size()

    /* --- pose at a fractional progress value --- */
    const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3()
    const ease = (x: number) => x * x * (3 - 2 * x)
    // timeline: the camera dwells at pose j for p in [j, j+0.55), captures at j+0.25, then travels to j+1
    const poseAt = (p: number) => {
      const j = Math.max(0, Math.min(N - 1, Math.floor(p))), f = p - j
      const a = poses[j], b = poses[Math.min(N - 1, j + 1)]
      const travel = j >= N - 1 || f < 0.55 ? 0 : ease(Math.min(1, (f - 0.55) / 0.45))
      tmpP.lerpVectors(a.pos, b.pos, travel); tmpT.lerpVectors(a.target, b.target, travel)
    }
    const capturedAt = (p: number) => (p < 0.25 ? 0 : Math.min(N, Math.floor(p - 0.25) + 1))
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    const frArr = rig.fr.geometry.getAttribute('position') as THREE.BufferAttribute

    let last = performance.now(), raf = 0, lastShown = -1, flashT = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const S = st.current
      if (S.playing) {
        S.prog += dt * 1.15 * S.speed
        if (S.prog > N + 2.5) { S.prog = 0; lastShown = -1 } // loop after holding the finished cloud
      }
      const p = S.prog
      poseAt(p)
      // gantry mechanics follow the camera
      rig.bridge.position.x = tmpP.x; rig.carriage.position.set(tmpP.x, TOP_Y + 0.045, tmpP.z)
      const mastLen = TOP_Y - tmpP.y - 0.03
      rig.mast.scale.y = mastLen; rig.mast.position.set(tmpP.x, tmpP.y + 0.03 + mastLen / 2, tmpP.z)
      rig.head.position.copy(tmpP); rig.head.lookAt(tmpT)
      gcam.position.copy(tmpP); gcam.lookAt(tmpT); gcam.updateMatrixWorld()
      // frustum
      const dist = Math.min(0.9, tmpP.distanceTo(tmpT) * (tmpT.y === 0 ? 0.55 : 0.55))
      const th = Math.tan(THREE.MathUtils.degToRad(gcam.fov / 2)) * dist, tw = th * gcam.aspect
      const arr = frArr.array as Float32Array
      const world = (x: number, y: number) => new THREE.Vector3(x * tw, y * th, -dist).applyMatrix4(gcam.matrixWorld)
      let o = 0
      corners.forEach(([x, y], i) => { const c = world(x, y); const n2 = corners[(i + 1) % 4]; const c2 = world(n2[0], n2[1]); arr.set([tmpP.x, tmpP.y, tmpP.z, c.x, c.y, c.z], o); o += 6; arr.set([c.x, c.y, c.z, c2.x, c2.y, c2.z], o); o += 6 })
      frArr.needsUpdate = true
      // captures
      const shown = capturedAt(p)
      if (shown !== lastShown) {
        if (shown > lastShown && shown > 0) flashT = 1
        lastShown = shown
        const k = shown - 1
        const count = k >= 0 ? rec.cum[k] : 0, prev = k >= 1 ? rec.cum[k - 1] : 0
        geo.setDrawRange(0, count); hiGeo.setDrawRange(prev, count - prev)
        markers.forEach((m, i) => (m.visible = i < shown)); pathGeo.setDrawRange(0, shown)
        setProg(shown); setStats({ pts: count, total: rec.sampled })
      }
      flashT = Math.max(0, flashT - dt * 2.4)
      rig.flash.intensity = flashT * 3
      ;(rig.fr.material as THREE.LineBasicMaterial).opacity = 0.35 + flashT * 0.65
      ;(hi.material as THREE.PointsMaterial).opacity = 0.25 + flashT * 0.75
      oL.update(); oR.update()
      // main view
      rL.setScissorTest(false); rL.setViewport(0, 0, lc.clientWidth, lc.clientHeight); rL.render(sL, camL)
      // camera feed inset (what the hanging camera sees)
      if (S.feed) {
        const w = Math.round(lc.clientWidth * 0.32), h = Math.round(w * 0.75), x = lc.clientWidth - w - 12, y = 12
        rig.fr.visible = false; rig.head.visible = false; rig.mast.visible = false
        rL.setScissorTest(true); rL.setScissor(x, y, w, h); rL.setViewport(x, y, w, h); rL.render(sL, gcam)
        rL.setScissorTest(false); rig.fr.visible = true; rig.head.visible = true; rig.mast.visible = true
      }
      rR.render(sR, camR)
      if (S.visible || S.playing) raf = requestAnimationFrame(frame)
      else raf = 0
    }
    raf = requestAnimationFrame(frame)
    api.current = {
      setProg: (v: number) => { st.current.prog = v; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } },
    }
    ;(st.current as unknown as { kick: () => void }).kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); oL.dispose(); oR.dispose()
      lc.removeEventListener('pointerdown', stopAuto); rc.removeEventListener('pointerdown', stopAuto)
      sL.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.() })
      sR.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.() })
      rL.dispose(); rR.dispose()
    }
  }, [poses, N, reduced])

  // wake the loop when it becomes visible again
  useEffect(() => { if (visible) (st.current as unknown as { kick?: () => void }).kick?.() }, [visible, playing])

  const phaseOf = (k: number) => poses[Math.max(0, Math.min(N - 1, k - 1))].phase
  const curPhase = prog === 0 ? -1 : phaseOf(prog)
  const toP = (captures: number) => (captures <= 0 ? 0 : captures - 1 + 0.26)
  const jump = (ph: number) => { const i = poses.findIndex((p) => p.phase === ph); api.current?.setProg(toP(i + 1)) }
  const pct = Math.round((stats.pts / Math.max(1, stats.total)) * 100)

  return (
    <div className="g3d" ref={wrap}>
      <div className="g3d-head">
        <div className="g3d-phases" role="group" aria-label="Capture phases">
          {PHASES.map((ph, i) => (
            <button key={ph.name} aria-pressed={curPhase === i} onClick={() => jump(i)} title={ph.note}>
              <span className="mono">{i + 1}</span>{ph.name}
            </button>
          ))}
        </div>
        <div className="g3d-ctl">
          <button className="ghost" onClick={() => setPlaying(!playing)} aria-pressed={playing}>{playing ? 'Pause' : 'Play'}</button>
          <button className="ghost" onClick={() => { api.current?.setProg(0); setPlaying(true) }}>Restart</button>
          <button className="ghost" onClick={() => setSpeed(speed === 1 ? 2.5 : 1)} aria-pressed={speed > 1}>{speed > 1 ? '2.5×' : '1×'}</button>
          <button className="ghost" onClick={() => setFeed(!feed)} aria-pressed={feed}>Camera feed</button>
        </div>
      </div>
      <div className="g3d-views">
        <figure className="g3d-view light">
          <canvas ref={left} aria-label="3D view of the simulated gantry scanner: four legs, an overhead bridge and a camera hanging over a potted plant. Drag to rotate, scroll to zoom." role="img" />
          <figcaption><b>The rig</b><span className="mono">drag to orbit · scroll to zoom</span></figcaption>
          {feed && <span className="g3d-feed mono" aria-hidden="true"><i />CAM · view {Math.max(1, prog)}/{N}</span>}
        </figure>
        <figure className="g3d-view dark">
          <canvas ref={right} aria-label="3D point cloud growing as views are captured, with the camera positions shown as small frustums. Drag to rotate." role="img" />
          <figcaption><b>The reconstruction</b><span className="mono">{stats.pts.toLocaleString()} pts · {pct}% of sampled surface</span></figcaption>
          <span className="g3d-legend mono" aria-hidden="true"><i className="l1" />latest view <i className="l2" />camera poses</span>
        </figure>
      </div>
      <label className="g3d-scrub">
        <span className="mono">{prog === 0 ? 'ready' : `${PHASES[curPhase]?.name} · view ${prog} of ${N}`}</span>
        <span className="g3d-track">
          <input type="range" min={0} max={N} step={1} value={prog} onChange={(e) => { setPlaying(false); api.current?.setProg(toP(+e.target.value)) }} aria-label="Step through captures" />
          <span className="g3d-ticks" aria-hidden="true">{PHASES.map((p, i) => <i key={p.name} style={{ left: `${(poses.findIndex((q) => q.phase === i) / N) * 100}%` }}><b>{p.name}</b></i>)}</span>
        </span>
      </label>
      <p className="note"><b>Simulation of the proposed concept.</b> The plant, the camera views and the point cloud are generated in your browser to show how a top-grid-then-side-ring capture plan would build coverage. They are not captured data, a built scanner or a reconstruction result.</p>
    </div>
  )
}
