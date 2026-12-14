/*
 * Robot sandbox — an interactive, ILLUSTRATIVE toy model of the adaptive-sensing idea.
 * A small differential-drive robot circles a lab course. On uneven floor its body shakes;
 * shake × speed × exposure time = motion blur; blur (and bad brightness) cost visual features;
 * too few features and visual SLAM loses tracking. The "adaptive" controller reads the
 * disturbance and trades speed and exposure for gain, the way the study's controller does.
 *
 * The relationships follow the study qualitatively. The numbers are made up for play:
 * nothing here is measured data. The measured runs are in the replay below it.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useReducedMotion, useVisible } from './lib'

type Floor = 'smooth' | 'uneven'
type Light = 'bright' | 'dim'
type Mode = 'manual' | 'adaptive'
type View = 'orbit' | 'chase'
type Track = 'tracking' | 'degraded' | 'lost'
type Run = { t: number; dist: number; ok: number; lost: number; mode: Mode; floor: Floor; light: Light }
type Trial = { mode: Mode; floor: Floor; light: Light; dist: number; tracked: number; lost: number }

const TRIAL_S = 30          // simulated seconds per trial
const TIME_SCALE = 1.6      // simulated seconds per real second
const MAX_FEAT = 240

/* ---------- toy sensing model (illustrative) ---------- */
function model(speed: number, exposure: number, gain: number, dist: number, light: Light) {
  const lightK = light === 'bright' ? 1 : 0.3
  const brightness = (lightK * exposure * gain) / 8                     // 1 = well exposed
  const blur = exposure * (speed * 0.55 + dist * 0.9) * 0.6              // pixels of smear
  const expo = Math.exp(-(Math.log2(Math.max(0.02, brightness)) ** 2) / 1.4)
  const noise = 1 - 0.045 * (gain - 1)                                   // high gain = grain
  const features = Math.round(MAX_FEAT * Math.exp(-blur / 5) * expo * noise)
  const track: Track = features > 90 ? 'tracking' : features > 40 ? 'degraded' : 'lost'
  return { brightness, blur, features, track }
}
/** the adaptive policy: slow down and shorten exposure when shaking, buy brightness back with gain */
function adaptive(dist: number, light: Light) {
  const speed = dist > 0.45 ? 0.12 : 0.4
  const lightK = light === 'bright' ? 1 : 0.3
  const exposure = Math.min(20, Math.max(2, 2 / ((speed * 0.55 + dist * 0.9) * 0.6)))
  const gain = Math.min(8, Math.max(1, 8 / (lightK * exposure)))
  return { speed, exposure, gain }
}

/* ---------- course geometry: a rounded-rectangle loop, uneven patch on the far side ---------- */
const HX = 2.1, HZ = 1.15, RC = 0.75
function buildPath() {
  const shape = new THREE.CurvePath<THREE.Vector3>()
  const p = (x: number, z: number) => new THREE.Vector3(x, 0, z)
  const ix = HX - RC, iz = HZ - RC
  shape.add(new THREE.LineCurve3(p(-ix, HZ), p(ix, HZ)))
  shape.add(new THREE.QuadraticBezierCurve3(p(ix, HZ), p(HX, HZ), p(HX, iz)))
  shape.add(new THREE.LineCurve3(p(HX, iz), p(HX, -iz)))
  shape.add(new THREE.QuadraticBezierCurve3(p(HX, -iz), p(HX, -HZ), p(ix, -HZ)))
  shape.add(new THREE.LineCurve3(p(ix, -HZ), p(-ix, -HZ)))
  shape.add(new THREE.QuadraticBezierCurve3(p(-ix, -HZ), p(-HX, -HZ), p(-HX, -iz)))
  shape.add(new THREE.LineCurve3(p(-HX, -iz), p(-HX, iz)))
  shape.add(new THREE.QuadraticBezierCurve3(p(-HX, iz), p(-HX, HZ), p(-ix, HZ)))
  return shape
}
const inPatch = (_x: number, z: number) => z < -0.35 // the far half of the course is the "uneven" section

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

function buildRobot() {
  const g = new THREE.Group()
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2f38', roughness: 0.55, metalness: 0.2 })
  const shell = new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.45 })
  const metal = new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: 0.3, metalness: 0.7 })
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 40), dark); base.position.y = 0.055
  const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 40, Math.PI), shell); bumper.rotation.x = Math.PI / 2; bumper.rotation.z = -Math.PI / 2; bumper.position.y = 0.06
  const plate1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 40), shell); plate1.position.y = 0.1
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.04, 24), dark); lidar.position.set(-0.02, 0.127, 0)
  const plate2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 40), dark); plate2.position.y = 0.24
  g.add(base, bumper, plate1, lidar, plate2)
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8), metal); s.position.set(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12); g.add(s)
  }
  // stereo depth camera on a short mast at the front
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.02), metal); mast.position.set(0.11, 0.27, 0)
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.11), new THREE.MeshStandardMaterial({ color: '#3b4250', roughness: 0.4 })); cam.position.set(0.12, 0.305, 0)
  const lensMat = new THREE.MeshStandardMaterial({ color: '#0d1117', emissive: '#4fa3d9', emissiveIntensity: 0.6 })
  for (const z of [-0.035, 0.035]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 16), lensMat); l.rotation.z = Math.PI / 2; l.position.set(0.139, 0.305, z); g.add(l) }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshStandardMaterial({ color: '#3ad17a', emissive: '#3ad17a', emissiveIntensity: 1.4 })); led.position.set(-0.08, 0.108, 0.08)
  g.add(mast, cam, led)
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
  return { g, led }
}

export default function SlamSim3D() {
  const mainC = useRef<HTMLCanvasElement>(null)
  const eyeC = useRef<HTMLCanvasElement>(null)
  const dotsC = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const visible = useVisible(wrap, 0.15)
  const reduced = useReducedMotion()

  const [floor, setFloor] = useState<Floor>('uneven')
  const [light, setLight] = useState<Light>('bright')
  const [mode, setMode] = useState<Mode>('manual')
  const [view, setView] = useState<View>('orbit')
  const [running, setRunning] = useState(!reduced)
  const [manual, setManual] = useState({ speed: 0.4, exposure: 8, gain: 1 })
  const [hud, setHud] = useState({ speed: 0.4, exposure: 8, gain: 1, dist: 0, blur: 0, features: MAX_FEAT, brightness: 1, track: 'tracking' as Track, onPatch: false })
  const [trial, setTrial] = useState<Run | null>(null)
  const [trials, setTrials] = useState<Trial[]>([])

  const st = useRef({ floor, light, mode, view, running, manual, visible, trial: null as null | Run })
  Object.assign(st.current, { floor, light, mode, view, running, manual, visible })
  const kick = useRef<() => void>(() => {})

  useEffect(() => { if (reduced) setRunning(false) }, [reduced])

  useEffect(() => {
    const mc = mainC.current!, ec = eyeC.current!, dc = dotsC.current!
    const R = new THREE.WebGLRenderer({ canvas: mc, antialias: true })
    const E = new THREE.WebGLRenderer({ canvas: ec, antialias: false })
    for (const r of [R, E]) { r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.outputColorSpace = THREE.SRGBColorSpace }
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#1a212d'); scene.fog = new THREE.Fog('#1a212d', 7, 13)
    const hemi = new THREE.HemisphereLight('#f3efe6', '#30363f', 1.0); scene.add(hemi)
    const sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.position.set(2.5, 5, 2); sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3, bottom: -3 }); scene.add(sun)

    // carpet floor + uneven patch
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6f6c66', roughness: 1 }))
    floorMesh.receiveShadow = true; scene.add(floorMesh)
    const patchMat = new THREE.MeshStandardMaterial({ color: '#8a6a4a', roughness: 1, transparent: true, opacity: 0.55 })
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.75).rotateX(-Math.PI / 2), patchMat); patch.position.set(0, 0.002, -1.225); scene.add(patch)
    // bumps across the path on the uneven side (cable-protector strips)
    const bumps = new THREE.Group()
    const bumpMat = new THREE.MeshStandardMaterial({ color: '#d0a25a', roughness: 0.7 })
    // half-buried cylinders lying across the direction of travel
    const bumpGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 12).rotateX(Math.PI / 2) // axis along Z
    for (let x = -1.9; x <= 1.9; x += 0.32) {
      const b = new THREE.Mesh(bumpGeo, bumpMat); b.position.set(x, 0, -HZ); b.castShadow = true; b.receiveShadow = true; bumps.add(b)
    }
    for (let z = -0.95; z <= -0.4; z += 0.3) for (const x of [-HX, HX]) {
      const b = new THREE.Mesh(bumpGeo, bumpMat); b.rotation.y = Math.PI / 2; b.position.set(x, 0, z); b.castShadow = true; bumps.add(b)
    }
    scene.add(bumps)

    // lane tape along the path
    const path = buildPath()
    const lane = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getSpacedPoints(240)), new THREE.LineBasicMaterial({ color: '#f1eee7' }))
    lane.position.y = 0.004; scene.add(lane)

    // landmarks: tape crosses on the floor + a few objects around the course (what visual SLAM tracks)
    const r = rng(7)
    const marks: THREE.Vector3[] = []
    const crossGeo = new THREE.PlaneGeometry(0.12, 0.022).rotateX(-Math.PI / 2)
    const tapeMat = new THREE.MeshBasicMaterial({ color: '#f6f3ea' })
    const crosses = new THREE.InstancedMesh(crossGeo, tapeMat, 260)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0)
    let ci = 0
    for (let k = 0; k < 130; k++) {
      const x = (r() - 0.5) * 6, z = (r() - 0.5) * 3.9
      const pos = new THREE.Vector3(x, 0.003, z); marks.push(pos)
      const a = r() * Math.PI
      for (const extra of [0, Math.PI / 2]) { q.setFromAxisAngle(up, a + extra); m4.compose(pos, q, sc); crosses.setMatrixAt(ci++, m4) }
    }
    crosses.count = ci; scene.add(crosses)
    const props = new THREE.Group()
    const propCols = ['#c4643f', '#3f7cac', '#e0b24c', '#5d9b72', '#b9b4aa']
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, rad = 2.85 + r() * 0.2
      const x = Math.cos(a) * rad * 1.05, z = Math.sin(a) * rad * 0.66
      const h = 0.15 + r() * 0.45
      const m = r() < 0.5
        ? new THREE.Mesh(new THREE.BoxGeometry(0.25 + r() * 0.2, h, 0.25), new THREE.MeshStandardMaterial({ color: propCols[k % 5], roughness: 0.7 }))
        : new THREE.Mesh(new THREE.ConeGeometry(0.09, h, 16), new THREE.MeshStandardMaterial({ color: propCols[(k + 2) % 5], roughness: 0.6 }))
      m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; props.add(m)
      marks.push(new THREE.Vector3(x, h * 0.9, z), new THREE.Vector3(x, h * 0.4, z))
    }
    scene.add(props)

    // robot + its camera + frustum + feature rays
    const { g: robot, led } = buildRobot(); scene.add(robot)
    const eye = new THREE.PerspectiveCamera(62, 16 / 10, 0.05, 5)
    eye.position.set(0.14, 0.305, 0); eye.lookAt(new THREE.Vector3(1.4, 0.0, 0)); robot.add(eye)
    const fr = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7fd1a0', transparent: true, opacity: 0.85 }))
    {
      const d = 0.9, hh = Math.tan(THREE.MathUtils.degToRad(31)) * d, ww = hh * 1.6
      const o = new THREE.Vector3(0, 0, 0), c = [new THREE.Vector3(-ww, -hh, -d), new THREE.Vector3(ww, -hh, -d), new THREE.Vector3(ww, hh, -d), new THREE.Vector3(-ww, hh, -d)]
      const pts: THREE.Vector3[] = []
      c.forEach((p, i) => { pts.push(o, p, p, c[(i + 1) % 4]) })
      fr.geometry.setFromPoints(pts)
    }
    eye.add(fr)
    const MAXR = 48
    const rayGeo = new THREE.BufferGeometry(); rayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXR * 6), 3))
    const rays = new THREE.LineSegments(rayGeo, new THREE.LineBasicMaterial({ color: '#7fd1a0', transparent: true, opacity: 0.45 })); scene.add(rays)
    const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true }))
    const TRAIL = 400; const tPos = new Float32Array(TRAIL * 3), tCol = new Float32Array(TRAIL * 3)
    trail.geometry.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); trail.geometry.setAttribute('color', new THREE.BufferAttribute(tCol, 3)); trail.geometry.setDrawRange(0, 0)
    trail.position.y = 0.01; scene.add(trail)
    let tN = 0, tAcc = 0

    // viewer camera
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 40); cam.position.set(2.7, 2.5, 3.3)
    const oc = new OrbitControls(cam, mc); oc.target.set(0, 0, -0.1); oc.enableDamping = true; oc.minDistance = 1.5; oc.maxDistance = 9; oc.maxPolarAngle = Math.PI * 0.47
    const size = () => {
      const w = mc.clientWidth, h = mc.clientHeight; if (w && h) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
      const ew = ec.clientWidth, eh = ec.clientHeight; if (ew && eh) { E.setSize(ew, eh, false); eye.aspect = ew / eh; eye.updateProjectionMatrix(); dc.width = ew * 2; dc.height = eh * 2 }
    }
    const ro = new ResizeObserver(size); ro.observe(mc); ro.observe(ec); size()

    // simulation state
    const L = path.getLength()
    let s = 0, cur = { speed: 0.4, exposure: 8, gain: 1 }, dist = 0, last = performance.now(), raf = 0, hudT = 0, wob = 0
    const P = new THREE.Vector3(), T = new THREE.Vector3(), frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), tmp = new THREE.Vector3(), wp = new THREE.Vector3()
    const cOK = new THREE.Color('#7fd1a0'), cDeg = new THREE.Color('#f1c66b'), cLost = new THREE.Color('#ff7a66')
    const ctx = dc.getContext('2d')!
    const chaseOff = new THREE.Vector3()

    const frame = (now: number) => {
      const S = st.current
      const dt = Math.min(0.05, (now - last) / 1000) * TIME_SCALE; last = now
      const live = S.running

      // where is the robot, and how much is it shaking?
      path.getPointAt((s / L) % 1, P); path.getTangentAt((s / L) % 1, T)
      const uneven = S.floor === 'uneven' && inPatch(P.x, P.z)
      const target = S.mode === 'adaptive' ? adaptive(dist, S.light) : S.manual
      const k = S.mode === 'adaptive' ? Math.min(1, dt * 2.2) : 1
      cur = { speed: cur.speed + (target.speed - cur.speed) * k, exposure: cur.exposure + (target.exposure - cur.exposure) * k, gain: cur.gain + (target.gain - cur.gain) * k }
      const raw = (uneven ? 1 : 0.12) * (0.3 + 3.2 * cur.speed) * (0.85 + 0.3 * Math.random())
      dist += (raw - dist) * Math.min(1, dt * 6)
      const out = model(cur.speed, cur.exposure, cur.gain, dist, S.light)

      if (live) {
        s += cur.speed * dt
        wob += dt * (8 + cur.speed * 30)
        if (S.trial) {
          S.trial.t += dt; S.trial.dist += cur.speed * dt
          if (out.track === 'tracking') S.trial.ok += dt
          if (out.track === 'lost') S.trial.lost += dt
          if (S.trial.t >= TRIAL_S) {
            const tr = S.trial; S.trial = null
            setTrial(null)
            setTrials((ts) => [{ mode: tr.mode, floor: tr.floor, light: tr.light, dist: tr.dist, tracked: tr.ok / tr.t, lost: tr.lost / tr.t }, ...ts].slice(0, 6))
          }
        }
      }
      robot.position.copy(P)
      robot.rotation.set(0, Math.atan2(-T.z, T.x), 0)
      const amp = uneven ? dist * 0.05 : dist * 0.01
      robot.rotation.x = Math.sin(wob * 1.7) * amp; robot.rotation.z = Math.sin(wob * 2.3 + 1) * amp
      robot.position.y = uneven ? Math.abs(Math.sin(wob)) * dist * 0.012 : 0

      // lighting
      const lk = S.light === 'bright' ? 1 : 0.3
      sun.intensity = 1.7 * lk; hemi.intensity = 1.0 * (0.35 + 0.65 * lk)
      patch.visible = bumps.visible = S.floor === 'uneven'

      // tracking state colours the frustum, LED and trail
      const col = out.track === 'tracking' ? cOK : out.track === 'degraded' ? cDeg : cLost
      ;(fr.material as THREE.LineBasicMaterial).color.copy(col)
      ;(rays.material as THREE.LineBasicMaterial).color.copy(col)
      ;(led.material as THREE.MeshStandardMaterial).emissive.copy(col); (led.material as THREE.MeshStandardMaterial).color.copy(col)
      if (live) {
        tAcc += dt
        if (tAcc > 0.08) {
          tAcc = 0
          if (tN >= TRAIL) { tPos.copyWithin(0, 3); tCol.copyWithin(0, 3); tN = TRAIL - 1 }
          tPos.set([P.x, 0, P.z], tN * 3); tCol.set([col.r, col.g, col.b], tN * 3); tN++
          trail.geometry.setDrawRange(0, tN); trail.geometry.attributes.position.needsUpdate = true; trail.geometry.attributes.color.needsUpdate = true
        }
      }

      // which landmarks does the robot camera see, and how many survive the blur?
      robot.updateMatrixWorld(true); eye.updateMatrixWorld(true)
      pm.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); frustum.setFromProjectionMatrix(pm)
      const camPos = eye.getWorldPosition(wp)
      const seen = marks.filter((m) => frustum.containsPoint(m) && m.distanceTo(camPos) < 4)
      const keep = Math.round(seen.length * (out.features / MAX_FEAT))
      const arr = rayGeo.attributes.position.array as Float32Array
      let n = 0
      for (let i = 0; i < seen.length && n < MAXR; i++) {
        if (i >= keep) break
        arr.set([camPos.x, camPos.y, camPos.z, seen[i].x, seen[i].y, seen[i].z], n * 6); n++
      }
      rayGeo.setDrawRange(0, n * 2); rayGeo.attributes.position.needsUpdate = true

      // camera
      if (S.view === 'chase') {
        chaseOff.set(-1.1, 0.75, 0).applyAxisAngle(up, robot.rotation.y)
        cam.position.lerp(tmp.copy(P).add(chaseOff), Math.min(1, dt * 3)); oc.target.lerp(tmp.copy(P).setY(0.2), Math.min(1, dt * 4))
        oc.enabled = false; cam.lookAt(oc.target)
      } else { oc.enabled = true; oc.update() }

      R.render(scene, cam)
      fr.visible = false; rays.visible = false
      E.render(scene, eye)
      fr.visible = true; rays.visible = true

      // overlay the features on the robot's view: kept = circles, lost = crosses
      ctx.clearRect(0, 0, dc.width, dc.height)
      seen.forEach((m, i) => {
        tmp.copy(m).project(eye)
        const x = (tmp.x * 0.5 + 0.5) * dc.width, y = (-tmp.y * 0.5 + 0.5) * dc.height
        if (i < keep) { ctx.strokeStyle = `#${col.getHexString()}`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke() }
        else { ctx.strokeStyle = 'rgba(255,122,102,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke() }
      })
      ec.style.filter = `blur(${Math.min(9, out.blur * 0.55).toFixed(2)}px) brightness(${Math.min(2.4, Math.max(0.12, out.brightness)).toFixed(2)}) contrast(${(1 + Math.max(0, cur.gain - 3) * 0.05).toFixed(2)})`

      hudT += dt
      if (hudT > 0.12) {
        hudT = 0
        setHud({ ...cur, dist, blur: out.blur, features: out.features, brightness: out.brightness, track: out.track, onPatch: uneven })
        if (S.trial) setTrial({ ...S.trial })
      }
      if (S.visible) raf = requestAnimationFrame(frame); else raf = 0
    }
    raf = requestAnimationFrame(frame)
    kick.current = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    const stopAuto = () => { oc.autoRotate = false }
    mc.addEventListener('pointerdown', stopAuto)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); oc.dispose(); mc.removeEventListener('pointerdown', stopAuto)
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mt = m.material as THREE.Material | undefined; mt?.dispose?.() })
      R.dispose(); E.dispose()
    }
  }, [])

  useEffect(() => { if (visible) kick.current() }, [visible])

  const startTrial = () => { const r: Run = { t: 0, dist: 0, ok: 0, lost: 0, mode, floor, light }; st.current.trial = r; setTrial({ ...r }); setRunning(true) }
  const auto = mode === 'adaptive'
  const pctBar = (v: number) => `${Math.max(0, Math.min(100, v * 100))}%`
  const trackLabel = { tracking: 'Tracking', degraded: 'Degraded', lost: 'Lost' }[hud.track]
  const setM = (k: keyof typeof manual) => (e: React.ChangeEvent<HTMLInputElement>) => setManual({ ...manual, [k]: +e.target.value })

  return (
    <div className="sim" ref={wrap}>
      <div className="sim-bar">
        <div className="seg dark" role="group" aria-label="Floor"><button aria-pressed={floor === 'smooth'} onClick={() => setFloor('smooth')}>Smooth floor</button><button aria-pressed={floor === 'uneven'} onClick={() => setFloor('uneven')}>Uneven floor</button></div>
        <div className="seg dark" role="group" aria-label="Lighting"><button aria-pressed={light === 'bright'} onClick={() => setLight('bright')}>Bright</button><button aria-pressed={light === 'dim'} onClick={() => setLight('dim')}>Dim</button></div>
        <div className="seg dark" role="group" aria-label="Controller"><button aria-pressed={mode === 'manual'} onClick={() => setMode('manual')}>You drive</button><button aria-pressed={mode === 'adaptive'} onClick={() => setMode('adaptive')}>Adaptive controller</button></div>
        <div className="sim-bar-r">
          <div className="seg dark" role="group" aria-label="Camera view"><button aria-pressed={view === 'orbit'} onClick={() => setView('orbit')}>Orbit</button><button aria-pressed={view === 'chase'} onClick={() => setView('chase')}>Chase</button></div>
          <button className="ghost dark" onClick={() => setRunning(!running)} aria-pressed={running}>{running ? 'Pause' : 'Play'}</button>
        </div>
      </div>

      <div className="sim-stage">
        <canvas ref={mainC} className="sim-main" role="img" aria-label="3D lab course with a small robot driving a loop. The far half has bumps. A cone in front of the robot shows its camera's view; lines show the visual features it is still tracking. Drag to orbit, scroll to zoom." />
        <span className={`sim-status ${hud.track}`} aria-live="polite"><i />{trackLabel}{hud.onPatch && <em> · on bumps</em>}</span>
        <figure className="sim-eye">
          <div className="sim-eye-frame"><canvas ref={eyeC} aria-hidden="true" /><canvas ref={dotsC} className="sim-dots" aria-hidden="true" /></div>
          <figcaption className="mono">Robot camera · <span className="ok">○ tracked</span> <span className="bad">× lost</span></figcaption>
        </figure>
        <span className="sim-hint mono" aria-hidden="true">{view === 'orbit' ? 'drag to orbit · scroll to zoom' : 'chase camera'}</span>
      </div>

      <div className="sim-panel">
        <div className="sim-knobs">
          <p className="sim-h">{auto ? 'The controller is choosing these' : 'Your settings'}</p>
          <label className={auto ? 'auto' : ''}><span>Speed <b className="mono">{hud.speed.toFixed(2)} m/s</b></span><input type="range" min={0.08} max={0.5} step={0.01} value={auto ? hud.speed : manual.speed} onChange={setM('speed')} disabled={auto} /></label>
          <label className={auto ? 'auto' : ''}><span>Exposure <b className="mono">{hud.exposure.toFixed(1)} ms</b></span><input type="range" min={2} max={20} step={0.5} value={auto ? hud.exposure : manual.exposure} onChange={setM('exposure')} disabled={auto} /></label>
          <label className={auto ? 'auto' : ''}><span>Gain <b className="mono">{hud.gain.toFixed(1)}×</b></span><input type="range" min={1} max={8} step={0.1} value={auto ? hud.gain : manual.gain} onChange={setM('gain')} disabled={auto} /></label>
        </div>
        <div className="sim-meters">
          <p className="sim-h">What the robot feels and sees</p>
          <div className="meter"><span>Body shake</span><i style={{ width: pctBar(hud.dist / 1.8) }} className="m-red" /><b className="mono">{hud.dist.toFixed(2)}</b></div>
          <div className="meter"><span>Motion blur</span><i style={{ width: pctBar(hud.blur / 12) }} className="m-ochre" /><b className="mono">{hud.blur.toFixed(1)} px</b></div>
          <div className="meter"><span>Exposure level</span><i style={{ width: pctBar(Math.min(2, hud.brightness) / 2) }} className="m-sky" /><b className="mono">{hud.brightness < 0.6 ? 'too dark' : hud.brightness > 1.7 ? 'too bright' : 'good'}</b></div>
          <div className="meter"><span>Features kept</span><i style={{ width: pctBar(hud.features / MAX_FEAT) }} className="m-green" /><b className="mono">{hud.features}</b></div>
        </div>
        <div className="sim-trial">
          <p className="sim-h">Challenge: drive 30 seconds</p>
          {trial
            ? <div className="trial-run"><div className="trial-prog"><i style={{ width: pctBar(trial.t / TRIAL_S) }} /></div><span className="mono">{trial.t.toFixed(0)} / {TRIAL_S} s · {trial.dist.toFixed(1)} m · tracked {Math.round((trial.ok / Math.max(0.01, trial.t)) * 100)}%</span></div>
            : <button className="btn small sim-go" onClick={startTrial}>Start a 30-second run</button>}
          {trials.length > 0 && (
            <table className="trial-tab">
              <thead><tr><th>Driver</th><th>Floor · light</th><th>Distance</th><th>Tracked</th></tr></thead>
              <tbody>{trials.map((t, i) => (
                <tr key={i}><td>{t.mode === 'adaptive' ? 'Adaptive' : 'You'}</td><td>{t.floor} · {t.light}</td><td className="mono">{t.dist.toFixed(1)} m</td><td className="mono"><span className="tbar"><i style={{ width: pctBar(t.tracked) }} /></span>{Math.round(t.tracked * 100)}%</td></tr>
              ))}</tbody>
            </table>
          )}
          {trials.length === 0 && !trial && <p className="dim small">Try it on uneven floor at full speed, then hand over to the adaptive controller and compare.</p>}
        </div>
      </div>

      <p className="note"><b>A toy model for intuition, not data.</b> The robot, course and numbers are generated in your browser. The direction of each effect follows the study (more shake and longer exposure mean more blur, more blur means fewer features, too few features and SLAM loses track), but the values are invented. The measured runs are in the data replay on the project page.</p>
    </div>
  )
}
