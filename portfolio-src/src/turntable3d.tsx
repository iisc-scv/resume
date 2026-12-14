/*
 * Cultural-heritage photogrammetry — interactive SIMULATION of the capture
 * procedure described by the applicant: DSLR on a tripod, the object on a
 * turntable; rings of photos at 3–4 side heights, then a 45° ring, then from
 * the top; flip the object upside-down and repeat. The point cloud on the
 * right grows from the views exactly as they are taken.
 *
 * The object is a generic stand-in vessel generated in the browser — NOT a
 * collection object. No restricted cultural material is shown.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useReducedMotion, useVisible } from './lib'

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

/* ---------------- capture plan ---------------- */
type Shot = { kind: 'side' | 'oblique' | 'top'; h: number; theta: number; flipped: boolean; phase: number }
export const T_PHASES = [
  { name: 'Side rings', note: '4 heights × 8 turntable steps', flipped: false },
  { name: '45° ring', note: '8 steps from above', flipped: false },
  { name: 'Top', note: 'overhead on a boom', flipped: false },
  { name: 'Flip · side', note: 'upside-down, 4 heights × 8', flipped: true },
  { name: 'Flip · 45°', note: '8 steps', flipped: true },
  { name: 'Flip · top', note: 'overhead', flipped: true },
]
const STEPS = 8, R = 0.95, OBJ_H = 0.34, TABLE_Y = 0.5
function plan(): Shot[] {
  const P: Shot[] = []
  for (const flipped of [false, true]) {
    const b = flipped ? 3 : 0
    const heights = [0.06, 0.14, 0.22, 0.3]
    heights.forEach((h, k) => { for (let s = 0; s < STEPS; s++) P.push({ kind: 'side', h, theta: ((k % 2 ? STEPS - s : s) / STEPS) * Math.PI * 2, flipped, phase: b }) })
    for (let s = 0; s < STEPS; s++) P.push({ kind: 'oblique', h: 0.17, theta: (s / STEPS) * Math.PI * 2, flipped, phase: b + 1 })
    for (let s = 0; s < 2; s++) P.push({ kind: 'top', h: 0.17, theta: s * Math.PI / 2, flipped, phase: b + 2 })
  }
  return P
}
/* camera position (world) for a shot; the tripod stands on +Z */
function camFor(s: Shot) {
  const c = TABLE_Y + s.h
  if (s.kind === 'side') return { pos: new THREE.Vector3(0, c, R), target: new THREE.Vector3(0, c, 0) }
  if (s.kind === 'oblique') { const a = Math.PI / 4; return { pos: new THREE.Vector3(0, TABLE_Y + OBJ_H / 2 + R * Math.sin(a), R * Math.cos(a)), target: new THREE.Vector3(0, TABLE_Y + OBJ_H / 2, 0) } }
  return { pos: new THREE.Vector3(0, TABLE_Y + OBJ_H + 0.48, 0.001), target: new THREE.Vector3(0, TABLE_Y, 0) }
}

/* ---------------- generic stand-in vessel (lathe) ---------------- */
function vesselProfile() {
  const pts: THREE.Vector2[] = []
  const N = 40
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = t * OBJ_H
    const r = 0.055 + 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 0.9 - (t > 0.8 ? (t - 0.8) * 0.18 : 0) + (t > 0.93 ? (t - 0.93) * 0.9 : 0)
    pts.push(new THREE.Vector2(Math.max(0.03, r), y))
  }
  return pts
}
function vesselColor(y: number, ang: number) {
  const t = y / OBJ_H
  const base = new THREE.Color('#a8603c')
  if (t > 0.55 && t < 0.7) { const zig = Math.abs(((ang * 6 / Math.PI) % 2) - 1); if (Math.abs((t - 0.55) / 0.15 - zig) < 0.22) return new THREE.Color('#3a2418') }
  if (t > 0.86) return new THREE.Color('#c98d62')
  if (t < 0.08) return new THREE.Color('#7d4529')
  return base
}
function buildVessel() {
  const g = new THREE.LatheGeometry(vesselProfile(), 64)
  const pos = g.attributes.position, col: number[] = []
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const c = vesselColor(y, Math.atan2(z, x)); col.push(c.r, c.g, c.b) }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals()
  const body = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }))
  const base = new THREE.Mesh(new THREE.CircleGeometry(vesselProfile()[0].x, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7d4529', roughness: 0.9 }))
  const grp = new THREE.Group(); grp.add(body, base)
  // sample surface points in object space with outward normals
  const R2 = rng(11), pts: { p: THREE.Vector3; n: THREE.Vector3; c: THREE.Color }[] = []
  const prof = vesselProfile()
  for (let k = 0; k < 15000; k++) {
    const t = R2(), i = Math.min(prof.length - 2, Math.floor(t * (prof.length - 1))), f = t * (prof.length - 1) - i
    const r = prof[i].x + (prof[i + 1].x - prof[i].x) * f, y = prof[i].y + (prof[i + 1].y - prof[i].y) * f
    const dr = prof[i + 1].x - prof[i].x, dy = prof[i + 1].y - prof[i].y
    if (R2() > r / 0.13) { k--; continue } // area weighting by radius
    const a = R2() * Math.PI * 2
    const n = new THREE.Vector3(dy * Math.cos(a), -dr, dy * Math.sin(a)).normalize()
    pts.push({ p: new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)), n, c: vesselColor(y, a) })
  }
  for (let k = 0; k < 1400; k++) { const a = R2() * Math.PI * 2, r = Math.sqrt(R2()) * prof[0].x; pts.push({ p: new THREE.Vector3(r * Math.cos(a), 0, r * Math.sin(a)), n: new THREE.Vector3(0, -1, 0), c: new THREE.Color('#6e3c24') }) }
  return { grp, pts }
}
/* object transform for a turntable angle and flip state (flip about the centre, resting on the platter) */
function objMatrix(theta: number, flip: number) {
  const m = new THREE.Matrix4().makeTranslation(0, TABLE_Y + (flip > 0.5 ? OBJ_H : 0), 0)
  const rf = new THREE.Matrix4().makeRotationX(Math.PI * flip)
  const ry = new THREE.Matrix4().makeRotationY(theta)
  return m.multiply(ry).multiply(rf)
}

function reconstruct(pts: ReturnType<typeof buildVessel>['pts'], shots: Shot[]) {
  const R3 = rng(5)
  const first = new Int32Array(pts.length).fill(-1)
  const cosHalf = Math.cos(THREE.MathUtils.degToRad(19))
  const inv = new THREE.Matrix4(), cp = new THREE.Vector3(), ct = new THREE.Vector3(), fwd = new THREE.Vector3(), d = new THREE.Vector3()
  const poses: { pos: THREE.Vector3; target: THREE.Vector3; flipped: boolean }[] = []
  shots.forEach((s, k) => {
    inv.copy(objMatrix(s.theta, s.flipped ? 1 : 0)).invert()
    const { pos, target } = camFor(s)
    cp.copy(pos).applyMatrix4(inv); ct.copy(target).applyMatrix4(inv)
    poses.push({ pos: cp.clone(), target: ct.clone(), flipped: s.flipped })
    fwd.subVectors(ct, cp).normalize()
    pts.forEach((q, i) => {
      if (first[i] >= 0) return
      d.subVectors(q.p, cp); d.normalize()
      if (d.dot(fwd) < cosHalf) return
      if (-q.n.dot(d) < 0.25) return
      if (R3() < 0.74) return // only part of each view matches reliably
      first[i] = k
    })
  })
  const order = [...pts.keys()].filter((i) => first[i] >= 0).sort((a, b) => first[a] - first[b])
  const pos = new Float32Array(order.length * 3), col = new Float32Array(order.length * 3)
  const L = new THREE.Vector3(0.3, 0.8, 0.5).normalize()
  const cum = new Array(shots.length).fill(0)
  order.forEach((i, j) => {
    const q = pts[i], sh = 0.5 + 0.5 * Math.max(0, q.n.dot(L))
    pos.set([q.p.x + (R3() - 0.5) * 0.002, q.p.y - OBJ_H / 2 + (R3() - 0.5) * 0.002, q.p.z + (R3() - 0.5) * 0.002], j * 3)
    col.set([q.c.r * sh, q.c.g * sh, q.c.b * sh], j * 3)
    cum[first[i]]++
  })
  for (let k = 1; k < cum.length; k++) cum[k] += cum[k - 1]
  return { pos, col, cum, poses, total: pts.length }
}

function buildTripod() {
  const g = new THREE.Group()
  const metal = new THREE.MeshStandardMaterial({ color: '#2a2e2b', metalness: 0.5, roughness: 0.4 })
  const legs: THREE.Mesh[] = []
  for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 1, 8), metal); g.add(l); legs.push(l) }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), metal); g.add(column)
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 8).rotateX(Math.PI / 2), metal); g.add(boom)
  const cam = new THREE.Group()
  const bodyM = new THREE.MeshStandardMaterial({ color: '#151716', roughness: 0.55 })
  cam.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.06), bodyM))
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.07, 0.05), bodyM); grip.position.set(0.05, -0.002, 0.008); cam.add(grip)
  const prism = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.04), bodyM); prism.position.set(0, 0.045, 0); cam.add(prism)
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.08, 24).rotateX(Math.PI / 2), bodyM); lens.position.z = 0.07; cam.add(lens)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.003, 8, 24), new THREE.MeshStandardMaterial({ color: '#b8693e', emissive: '#b8693e', emissiveIntensity: 0.6 })); ring.position.z = 0.108; cam.add(ring)
  const flash = new THREE.PointLight('#fff6e8', 0, 1.6); flash.position.z = 0.14; cam.add(flash)
  g.add(cam)
  return { g, legs, column, boom, cam, flash }
}

function marker(color: string) {
  const s = 0.012, d = -0.022
  const v = [0, 0, 0, -s, -s * 0.7, -d, 0, 0, 0, s, -s * 0.7, -d, 0, 0, 0, s, s * 0.7, -d, 0, 0, 0, -s, s * 0.7, -d, -s, -s * 0.7, -d, s, -s * 0.7, -d, s, -s * 0.7, -d, s, s * 0.7, -d, s, s * 0.7, -d, -s, s * 0.7, -d, -s, s * 0.7, -d, -s, -s * 0.7, -d]
  return new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }))
}

/* ================================================================== */
export default function Turntable3D() {
  const left = useRef<HTMLCanvasElement>(null), right = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null)
  const visible = useVisible(wrap, 0.15)
  const reduced = useReducedMotion()
  const shots = useRef(plan()).current, N = shots.length
  const [prog, setProg] = useState(0)
  const [playing, setPlaying] = useState(!reduced)
  const [speed, setSpeed] = useState(1.6)
  const [feed, setFeed] = useState(true)
  const [stats, setStats] = useState({ a: 0, b: 0, total: 1 })
  const st = useRef({ prog: 0, playing: !reduced, speed: 1.6, feed: true, visible: false, kick: () => {} })
  st.current.playing = playing && visible; st.current.speed = speed; st.current.feed = feed; st.current.visible = visible
  const api = useRef<{ setProg: (p: number) => void } | null>(null)
  useEffect(() => { if (reduced) setPlaying(false) }, [reduced])

  useEffect(() => {
    const lc = left.current!, rc = right.current!
    const rL = new THREE.WebGLRenderer({ canvas: lc, antialias: true }), rR = new THREE.WebGLRenderer({ canvas: rc, antialias: true })
    for (const r of [rL, rR]) { r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.outputColorSpace = THREE.SRGBColorSpace }
    rL.shadowMap.enabled = true

    /* studio */
    const sL = new THREE.Scene(); sL.background = new THREE.Color('#d9d6cf')
    sL.add(new THREE.HemisphereLight('#ffffff', '#8c877c', 0.9))
    const key = new THREE.DirectionalLight('#fff', 1.5); key.position.set(1.2, 2.2, 1.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); sL.add(key)
    const sweepGeo = new THREE.CylinderGeometry(2.2, 2.2, 3, 48, 1, true, Math.PI * 0.6, Math.PI * 0.8)
    const sweep = new THREE.Mesh(sweepGeo, new THREE.MeshStandardMaterial({ color: '#c9c6bf', roughness: 1, side: THREE.BackSide })); sweep.position.y = 1.4; sL.add(sweep)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfccc4', roughness: 1 })); floor.receiveShadow = true; sL.add(floor)
    // softboxes
    for (const sx of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.6), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fffaf0', emissiveIntensity: 0.9, side: THREE.DoubleSide }))
      box.position.set(sx * 0.82, 1.0, -0.12); box.lookAt(0, TABLE_Y + 0.15, 0.1); sL.add(box)
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.05, 8), new THREE.MeshStandardMaterial({ color: '#2a2e2b' })); stand.position.set(sx * 0.82, 0.5, -0.12); sL.add(stand)
    }
    // table + turntable
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.7), new THREE.MeshStandardMaterial({ color: '#3b3f3c', roughness: 0.7 })); table.position.y = TABLE_Y - 0.06; table.castShadow = table.receiveShadow = true; sL.add(table)
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, TABLE_Y - 0.08, 0.03), new THREE.MeshStandardMaterial({ color: '#2a2e2b' })); leg.position.set(x, (TABLE_Y - 0.08) / 2, z); sL.add(leg) }
    const platterBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.03, 48), new THREE.MeshStandardMaterial({ color: '#1b1d1c', roughness: 0.4 })); platterBase.position.y = TABLE_Y - 0.025; sL.add(platterBase)
    const platter = new THREE.Group(); platter.position.y = TABLE_Y - 0.008; sL.add(platter)
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 48), new THREE.MeshStandardMaterial({ color: '#2b2f2c', roughness: 0.6 })); platter.add(disk)
    for (let k = 0; k < 24; k++) { const tick = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.002, k % 3 ? 0.012 : 0.022), new THREE.MeshStandardMaterial({ color: '#e9e6dc' })); const a = (k / 24) * Math.PI * 2; tick.position.set(Math.sin(a) * 0.178, 0.007, Math.cos(a) * 0.178); tick.rotation.y = a; platter.add(tick) }
    const { grp: vessel, pts } = buildVessel(); vessel.matrixAutoUpdate = false; vessel.traverse((o) => { o.castShadow = true }); sL.add(vessel)
    const rig = buildTripod(); rig.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true }); sL.add(rig.g)
    const fr = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(48), 3)), new THREE.LineBasicMaterial({ color: '#b8693e', transparent: true, opacity: 0.6 })); sL.add(fr)
    const camL = new THREE.PerspectiveCamera(36, 1, 0.05, 20); camL.position.set(1.75, 1.45, 2.05)
    const oL = new OrbitControls(camL, lc); oL.target.set(0, 0.62, 0.2); oL.enableDamping = true; oL.minDistance = 0.8; oL.maxDistance = 5; oL.maxPolarAngle = Math.PI * 0.49
    oL.autoRotate = !reduced; oL.autoRotateSpeed = 0.3
    const dslr = new THREE.PerspectiveCamera(30, 3 / 2, 0.02, 5)

    /* reconstruction */
    const rec = reconstruct(pts, shots)
    const sR = new THREE.Scene(); sR.background = new THREE.Color('#121822')
    const gR = new THREE.PolarGridHelper(0.5, 12, 5, 48, '#283241', '#1d2430'); gR.position.y = -OBJ_H / 2 - 0.002; sR.add(gR)
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(rec.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(rec.col, 3)); geo.setDrawRange(0, 0)
    sR.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.0045, vertexColors: true })))
    const hiGeo = new THREE.BufferGeometry(); hiGeo.setAttribute('position', geo.getAttribute('position')); hiGeo.setDrawRange(0, 0)
    const hi = new THREE.Points(hiGeo, new THREE.PointsMaterial({ size: 0.007, color: '#d08a5c', transparent: true })); sR.add(hi)
    const off = new THREE.Vector3(0, -OBJ_H / 2, 0)
    const markers = rec.poses.map((p) => { const m = marker(p.flipped ? '#d7a9e8' : '#a9c8dd'); m.position.copy(p.pos).add(off); m.lookAt(p.target.clone().add(off)); m.visible = false; sR.add(m); return m })
    const camR = new THREE.PerspectiveCamera(36, 1, 0.02, 20); camR.position.set(2.1, 1.25, 2.2)
    const oR = new OrbitControls(camR, rc); oR.target.set(0, 0, 0); oR.enableDamping = true; oR.minDistance = 0.3; oR.maxDistance = 4
    oR.autoRotate = !reduced; oR.autoRotateSpeed = 1.1
    const stopAuto = () => { oL.autoRotate = false; oR.autoRotate = false }
    lc.addEventListener('pointerdown', stopAuto); rc.addEventListener('pointerdown', stopAuto)

    const size = () => { for (const [r, c, cam] of [[rL, lc, camL], [rR, rc, camR]] as const) { const w = c.clientWidth, h = c.clientHeight; if (!w || !h) continue; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() } }
    const ro = new ResizeObserver(size); ro.observe(lc); ro.observe(rc); size()

    const ease = (x: number) => x * x * (3 - 2 * x)
    const A = new THREE.Vector3(), Bv = new THREE.Vector3(), TA = new THREE.Vector3(), TB = new THREE.Vector3(), P = new THREE.Vector3(), T = new THREE.Vector3()
    const tripodBase = new THREE.Vector3(0, 0, R + 0.02)
    const capturedAt = (p: number) => (p < 0.25 ? 0 : Math.min(N, Math.floor(p - 0.25) + 1))
    const frArr = fr.geometry.getAttribute('position') as THREE.BufferAttribute
    let last = performance.now(), raf = 0, lastShown = -1, flashT = 0

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const S = st.current
      if (S.playing) { S.prog += dt * 1.2 * S.speed; if (S.prog > N + 3) { S.prog = 0; lastShown = -1 } }
      const p = S.prog
      const j = Math.max(0, Math.min(N - 1, Math.floor(p))), f = p - j
      const a = shots[j], b = shots[Math.min(N - 1, j + 1)]
      const tr = j >= N - 1 || f < 0.5 ? 0 : ease(Math.min(1, (f - 0.5) / 0.5))
      const ca = camFor(a), cb = camFor(b)
      A.copy(ca.pos); Bv.copy(cb.pos); TA.copy(ca.target); TB.copy(cb.target)
      P.lerpVectors(A, Bv, tr); T.lerpVectors(TA, TB, tr)
      // turntable: unwrap angle so it always turns forward
      let dth = b.theta - a.theta; if (a.kind === b.kind && a.h === b.h && a.flipped === b.flipped) { dth = ((dth % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); if (dth > Math.PI) dth -= Math.PI * 2 }
      const theta = a.theta + dth * tr
      // flip: lift, turn over, set down — between the two passes
      let flip = a.flipped ? 1 : 0, lift = 0
      if (a.flipped !== b.flipped) { flip = tr; lift = Math.sin(Math.PI * tr) * 0.25 }
      const M = objMatrix(theta, flip); M.premultiply(new THREE.Matrix4().makeTranslation(0, lift, 0)); vessel.matrix.copy(M); vessel.matrixWorldNeedsUpdate = true
      platter.rotation.y = theta
      // tripod: legs splay to the column; boom reaches over the object for top shots
      const colTop = Math.min(P.y, TABLE_Y + 0.85)
      rig.column.scale.y = colTop; rig.column.position.set(tripodBase.x, colTop / 2, tripodBase.z)
      rig.legs.forEach((l, k) => {
        const ang = (k / 3) * Math.PI * 2 + 0.5, foot = new THREE.Vector3(tripodBase.x + Math.cos(ang) * 0.22, 0, tripodBase.z + Math.sin(ang) * 0.22)
        const top = new THREE.Vector3(tripodBase.x, Math.min(colTop, 0.75) - 0.05, tripodBase.z)
        const mid = foot.clone().add(top).multiplyScalar(0.5); l.position.copy(mid); l.scale.y = foot.distanceTo(top); l.lookAt(top); l.rotateX(Math.PI / 2)
      })
      const boomLen = Math.max(0.001, tripodBase.z - P.z)
      rig.boom.visible = P.z < R - 0.05
      rig.boom.scale.z = boomLen; rig.boom.position.set(0, colTop, tripodBase.z - boomLen / 2)
      rig.cam.position.copy(P); rig.cam.lookAt(T)
      dslr.position.copy(P); dslr.lookAt(T); dslr.updateMatrixWorld()
      // frustum to the subject
      const dist = Math.min(0.7, P.distanceTo(T) * 0.8), th = Math.tan(THREE.MathUtils.degToRad(dslr.fov / 2)) * dist, tw = th * dslr.aspect
      const arr = frArr.array as Float32Array; let o = 0
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3(x * tw, y * th, -dist).applyMatrix4(dslr.matrixWorld))
      cs.forEach((c, i) => { const c2 = cs[(i + 1) % 4]; arr.set([P.x, P.y, P.z, c.x, c.y, c.z], o); o += 6; arr.set([c.x, c.y, c.z, c2.x, c2.y, c2.z], o); o += 6 })
      frArr.needsUpdate = true
      const shown = capturedAt(p)
      if (shown !== lastShown) {
        if (shown > lastShown && shown > 0) flashT = 1
        lastShown = shown
        const k = shown - 1, count = k >= 0 ? rec.cum[k] : 0, prev = k >= 1 ? rec.cum[k - 1] : 0
        geo.setDrawRange(0, count); hiGeo.setDrawRange(prev, count - prev)
        markers.forEach((m, i) => (m.visible = i < shown))
        const half = shots.findIndex((s) => s.flipped)
        const aPts = rec.cum[Math.min(shown, half) - 1] ?? 0
        setProg(shown); setStats({ a: aPts, b: count - aPts, total: rec.total })
      }
      flashT = Math.max(0, flashT - dt * 2.6)
      rig.flash.intensity = flashT * 4
      ;(fr.material as THREE.LineBasicMaterial).opacity = 0.25 + flashT * 0.75
      ;(hi.material as THREE.PointsMaterial).opacity = 0.2 + flashT * 0.8
      oL.update(); oR.update()
      rL.setScissorTest(false); rL.setViewport(0, 0, lc.clientWidth, lc.clientHeight); rL.render(sL, camL)
      if (S.feed) {
        const w = Math.round(lc.clientWidth * 0.32), h = Math.round(w / 1.5), x = lc.clientWidth - w - 12, y = 12
        fr.visible = false; rig.g.visible = false
        rL.setScissorTest(true); rL.setScissor(x, y, w, h); rL.setViewport(x, y, w, h); rL.render(sL, dslr)
        rL.setScissorTest(false); fr.visible = true; rig.g.visible = true
      }
      rR.render(sR, camR)
      raf = S.visible || S.playing ? requestAnimationFrame(frame) : 0
    }
    raf = requestAnimationFrame(frame)
    st.current.kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    api.current = { setProg: (v) => { st.current.prog = v; st.current.kick() } }
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); oL.dispose(); oR.dispose()
      lc.removeEventListener('pointerdown', stopAuto); rc.removeEventListener('pointerdown', stopAuto)
      for (const s of [sL, sR]) s.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.())
      rL.dispose(); rR.dispose()
    }
  }, [shots, N, reduced])
  useEffect(() => { if (visible) st.current.kick() }, [visible, playing])

  const toP = (c: number) => (c <= 0 ? 0 : c - 1 + 0.26)
  const cur = prog === 0 ? -1 : shots[Math.max(0, prog - 1)].phase
  const jump = (ph: number) => api.current?.setProg(toP(shots.findIndex((s) => s.phase === ph) + 1))
  const pct = Math.round(((stats.a + stats.b) / Math.max(1, stats.total)) * 100)
  const shot = shots[Math.max(0, prog - 1)]
  return (
    <div className="g3d tt3d" ref={wrap}>
      <div className="g3d-head">
        <div className="g3d-phases" role="group" aria-label="Capture phases">
          {T_PHASES.map((ph, i) => <button key={ph.name} aria-pressed={cur === i} onClick={() => jump(i)} title={ph.note} className={ph.flipped ? 'flip' : ''}><span className="mono">{i + 1}</span>{ph.name}</button>)}
        </div>
        <div className="g3d-ctl">
          <button className="ghost" onClick={() => setPlaying(!playing)} aria-pressed={playing}>{playing ? 'Pause' : 'Play'}</button>
          <button className="ghost" onClick={() => { api.current?.setProg(0); setPlaying(true) }}>Restart</button>
          <button className="ghost" onClick={() => setSpeed(speed > 2 ? 1.6 : 3.5)} aria-pressed={speed > 2}>{speed > 2 ? 'Fast' : 'Normal'}</button>
          <button className="ghost" onClick={() => setFeed(!feed)} aria-pressed={feed}>DSLR view</button>
        </div>
      </div>
      <div className="g3d-views">
        <figure className="g3d-view light">
          <canvas ref={left} role="img" aria-label="3D studio: a DSLR camera on a tripod photographs a vessel on a turntable between two softboxes. Drag to rotate, scroll to zoom." />
          <figcaption><b>The capture studio</b><span className="mono">drag to orbit · scroll to zoom</span></figcaption>
          {feed && <span className="g3d-feed mono" aria-hidden="true"><i />DSLR · shot {Math.max(1, prog)}/{N}{shot ? ` · ${shot.flipped ? 'inverted' : 'upright'}` : ''}</span>}
        </figure>
        <figure className="g3d-view dark">
          <canvas ref={right} role="img" aria-label="Point cloud growing as photos are taken; green camera markers are upright shots, violet are shots after flipping the object. Drag to rotate." />
          <figcaption><b>Live reconstruction</b><span className="mono">{(stats.a + stats.b).toLocaleString()} pts · {pct}% of surface</span></figcaption>
          <span className="g3d-legend mono" aria-hidden="true"><i className="l1" />latest photo <i className="l2" />upright <i className="l3" />inverted</span>
          <div className="tt-chunks mono" aria-hidden="true">
            <span>Chunk 1 · upright <b>{stats.a.toLocaleString()}</b></span>
            <span>Chunk 2 · inverted <b>{stats.b.toLocaleString()}</b></span>
            {prog >= N && <span className="merged">aligned &amp; merged</span>}
          </div>
        </figure>
      </div>
      <label className="g3d-scrub">
        <span className="mono">{prog === 0 ? 'ready' : `${T_PHASES[cur]?.name} · shot ${prog} of ${N}`}</span>
        <span className="g3d-track">
          <input type="range" min={0} max={N} step={1} value={prog} onChange={(e) => { setPlaying(false); api.current?.setProg(toP(+e.target.value)) }} aria-label="Step through photos" />
          <span className="g3d-ticks" aria-hidden="true">{T_PHASES.map((p, i) => <i key={p.name} className={p.flipped ? 'flip' : ''} style={{ left: `${(shots.findIndex((q) => q.phase === i) / N) * 100}%` }}><b>{i + 1}</b></i>)}</span>
        </span>
      </label>
      <p className="note"><b>Simulation of the capture procedure</b> used for turntable photogrammetry: side rings at four heights, a 45° ring and overhead shots, then the object is turned upside-down and the sequence repeats so the base is captured too. The vessel is a generic stand-in generated in your browser — not a collection object — and the point cloud is simulated, not a real reconstruction.</p>
    </div>
  )
}
