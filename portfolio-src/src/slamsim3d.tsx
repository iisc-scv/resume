/*
 * Robot sandbox — a drivable, ILLUSTRATIVE toy model of the adaptive-sensing idea.
 * Drive a small robot with the keyboard or the on-screen joystick. On the bumpy half of the
 * course its body shakes; shake × speed × exposure time = motion blur; blur (and bad brightness)
 * cost visual features; too few features and visual SLAM loses tracking. While it tracks, the
 * robot maps the room (the minimap). The adaptive autopilot reads the shaking and trades speed
 * and exposure for gain, the way the study's controller does.
 *
 * The relationships follow the study qualitatively. The numbers are invented for play:
 * nothing here is measured data.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useReducedMotion, useVisible } from './lib'

type Floor = 'smooth' | 'uneven'
type Light = 'bright' | 'dim'
type Mode = 'manual' | 'adaptive'
type View = 'chase' | 'orbit'
type Track = 'tracking' | 'degraded' | 'lost'
type Run = { t: number; dist: number; ok: number; losses: number; mode: Mode; floor: Floor; light: Light }
type Trial = { mode: Mode; floor: Floor; light: Light; map: number; losses: number; tracked: number; dist: number }

const TRIAL_S = 30
const TIME_SCALE = 1.5
const MAX_FEAT = 240
const BX = 2.75, BZ = 1.75 // drivable area (half extents, metres)
const CELL = 0.2, GX = Math.round((BX * 2) / CELL), GZ = Math.round((BZ * 2) / CELL)

/* ---------- toy sensing model (illustrative) ---------- */
function model(speed: number, exposure: number, gain: number, dist: number, light: Light) {
  const lightK = light === 'bright' ? 1 : 0.3
  const brightness = (lightK * exposure * gain) / 8
  const blur = exposure * (speed * 0.55 + dist * 0.9) * 0.6
  const expo = Math.exp(-(Math.log2(Math.max(0.02, brightness)) ** 2) / 1.4)
  const noise = 1 - 0.045 * (gain - 1)
  const features = Math.round(MAX_FEAT * Math.exp(-blur / 5) * expo * noise)
  const track: Track = features > 90 ? 'tracking' : features > 40 ? 'degraded' : 'lost'
  return { brightness, blur, features, track }
}
/** adaptive policy: slow down and shorten exposure when shaking, buy brightness back with gain */
function adaptive(dist: number, light: Light) {
  const speed = dist > 0.45 ? 0.2 : 0.42
  const lightK = light === 'bright' ? 1 : 0.3
  const exposure = Math.min(20, Math.max(2, 2 / ((speed * 0.55 + dist * 0.9) * 0.6)))
  const gain = Math.min(8, Math.max(1, 8 / (lightK * exposure)))
  return { speed, exposure, gain }
}

/* ---------- course ---------- */
const HX = 2.1, HZ = 1.15, RC = 0.75
function buildPath() {
  const c = new THREE.CurvePath<THREE.Vector3>()
  const p = (x: number, z: number) => new THREE.Vector3(x, 0, z)
  const ix = HX - RC, iz = HZ - RC
  c.add(new THREE.LineCurve3(p(-ix, HZ), p(ix, HZ)))
  c.add(new THREE.QuadraticBezierCurve3(p(ix, HZ), p(HX, HZ), p(HX, iz)))
  c.add(new THREE.LineCurve3(p(HX, iz), p(HX, -iz)))
  c.add(new THREE.QuadraticBezierCurve3(p(HX, -iz), p(HX, -HZ), p(ix, -HZ)))
  c.add(new THREE.LineCurve3(p(ix, -HZ), p(-ix, -HZ)))
  c.add(new THREE.QuadraticBezierCurve3(p(-ix, -HZ), p(-HX, -HZ), p(-HX, -iz)))
  c.add(new THREE.LineCurve3(p(-HX, -iz), p(-HX, iz)))
  c.add(new THREE.QuadraticBezierCurve3(p(-HX, iz), p(-HX, HZ), p(-ix, HZ)))
  return c
}
const PATCH_Z = -0.35 // z below this is the bumpy half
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
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.02), metal); mast.position.set(0.11, 0.27, 0)
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.11), new THREE.MeshStandardMaterial({ color: '#3b4250', roughness: 0.4 })); cam.position.set(0.12, 0.305, 0)
  const lensMat = new THREE.MeshStandardMaterial({ color: '#0d1117', emissive: '#4fa3d9', emissiveIntensity: 0.6 })
  for (const z of [-0.035, 0.035]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 16), lensMat); l.rotation.z = Math.PI / 2; l.position.set(0.139, 0.305, z); g.add(l) }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshStandardMaterial({ color: '#3ad17a', emissive: '#3ad17a', emissiveIntensity: 1.4 })); led.position.set(-0.08, 0.108, 0.08)
  g.add(mast, cam, led)
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
  return { g, led }
}

export default function SlamSim3D({ embed = false }: { embed?: boolean }) {
  const mainC = useRef<HTMLCanvasElement>(null)
  const eyeC = useRef<HTMLCanvasElement>(null)
  const dotsC = useRef<HTMLCanvasElement>(null)
  const mapC = useRef<HTMLCanvasElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const pad = useRef<HTMLDivElement>(null)
  const visible = useVisible(wrap, 0.1)
  const reduced = useReducedMotion()

  const [floor, setFloor] = useState<Floor>('uneven')
  const [light, setLight] = useState<Light>('bright')
  const [mode, setMode] = useState<Mode>('manual')
  const [view, setView] = useState<View>('chase')
  const [running, setRunning] = useState(!reduced)
  const [manual, setManual] = useState({ speed: 0.45, exposure: 8, gain: 1 })
  const [hud, setHud] = useState({ speed: 0, exposure: 8, gain: 1, dist: 0, blur: 0, features: MAX_FEAT, brightness: 1, track: 'tracking' as Track, onPatch: false, map: 0, losses: 0 })
  const [driving, setDriving] = useState(false) // has the visitor taken the wheel?
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const [trial, setTrial] = useState<Run | null>(null)
  const [trials, setTrials] = useState<Trial[]>([])

  const st = useRef({
    floor, light, mode, view, running, manual, visible, reduced,
    trial: null as null | Run,
    keys: { f: 0, b: 0, l: 0, r: 0 } as Record<"f" | "b" | "l" | "r", number>,
    joy: { x: 0, y: 0, on: false },
    user: false,
    resetMap: () => {},
    losses: (() => 0) as () => number,
  })
  Object.assign(st.current, { floor, light, mode, view, running, manual, visible, reduced })
  const kick = useRef<() => void>(() => {})

  useEffect(() => { if (reduced) setRunning(false) }, [reduced])

  const takeWheel = () => {
    if (!st.current.user) { st.current.user = true; setDriving(true) }
    if (st.current.mode === 'adaptive') setMode('manual')
    if (!st.current.running) setRunning(true)
  }

  /* ---------- keyboard: only while the stage has focus, so the page still scrolls normally ---------- */
  useEffect(() => {
    const el = stage.current!
    const map: Record<string, 'f' | 'b' | 'l' | 'r'> = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }
    const down = (e: KeyboardEvent) => { const k = map[e.code]; if (!k) return; e.preventDefault(); st.current.keys[k] = 1; takeWheel() }
    const up = (e: KeyboardEvent) => { const k = map[e.code]; if (k) { e.preventDefault(); st.current.keys[k] = 0 } }
    const blur = () => { st.current.keys = { f: 0, b: 0, l: 0, r: 0 } }
    el.addEventListener('keydown', down); el.addEventListener('keyup', up); el.addEventListener('blur', blur)
    return () => { el.removeEventListener('keydown', down); el.removeEventListener('keyup', up); el.removeEventListener('blur', blur) }
  }, [])

  useEffect(() => {
    const mc = mainC.current!, ec = eyeC.current!, dc = dotsC.current!, mp = mapC.current!
    const R = new THREE.WebGLRenderer({ canvas: mc, antialias: true })
    const E = new THREE.WebGLRenderer({ canvas: ec, antialias: false })
    for (const r of [R, E]) { r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.outputColorSpace = THREE.SRGBColorSpace }
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#1a212d'); scene.fog = new THREE.Fog('#1a212d', 6, 13)
    const hemi = new THREE.HemisphereLight('#f3efe6', '#30363f', 1.0); scene.add(hemi)
    const sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.position.set(2.5, 5, 2); sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3, bottom: -3 }); scene.add(sun)

    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6f6c66', roughness: 1 }))
    floorMesh.receiveShadow = true; scene.add(floorMesh)
    const patchDepth = 2.1 + PATCH_Z
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(6.4, patchDepth).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a6a4a', roughness: 1, transparent: true, opacity: 0.55 }))
    patch.position.set(0, 0.002, -2.1 + patchDepth / 2); scene.add(patch)
    const bumps = new THREE.Group()
    const bumpMat = new THREE.MeshStandardMaterial({ color: '#d0a25a', roughness: 0.7 })
    const bumpGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.6, 12).rotateX(Math.PI / 2) // half-buried, lying along Z
    for (let x = -2.6; x <= 2.6; x += 0.32) for (const z of [-HZ, -1.75]) {
      const b = new THREE.Mesh(bumpGeo, bumpMat); b.position.set(x, 0, z); b.castShadow = true; b.receiveShadow = true; bumps.add(b)
    }
    for (let z = -1.6; z <= -0.45; z += 0.3) for (const x of [-HX, HX, -0.7, 0.7]) {
      const b = new THREE.Mesh(bumpGeo, bumpMat); b.rotation.y = Math.PI / 2; b.position.set(x, 0, z); b.castShadow = true; bumps.add(b)
    }
    scene.add(bumps)

    const path = buildPath()
    const lane = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getSpacedPoints(240)), new THREE.LineBasicMaterial({ color: '#f1eee7', transparent: true, opacity: 0.6 }))
    lane.position.y = 0.004; scene.add(lane)

    // landmarks: tape crosses on the floor + objects around the edge (what visual SLAM tracks)
    const r = rng(7)
    const marks: THREE.Vector3[] = []
    const crossGeo = new THREE.PlaneGeometry(0.12, 0.022).rotateX(-Math.PI / 2)
    const crosses = new THREE.InstancedMesh(crossGeo, new THREE.MeshBasicMaterial({ color: '#f6f3ea' }), 300)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0)
    let ci = 0
    for (let k = 0; k < 140; k++) {
      const pos = new THREE.Vector3((r() - 0.5) * 6, 0.003, (r() - 0.5) * 3.9); marks.push(pos)
      const a = r() * Math.PI
      for (const extra of [0, Math.PI / 2]) { q.setFromAxisAngle(up, a + extra); m4.compose(pos, q, sc); crosses.setMatrixAt(ci++, m4) }
    }
    crosses.count = ci; scene.add(crosses)
    const propCols = ['#c4643f', '#3f7cac', '#e0b24c', '#5d9b72', '#b9b4aa']
    const props: { x: number; z: number; r: number }[] = []
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, rad = 2.85 + r() * 0.2
      const x = Math.cos(a) * rad * 1.05, z = Math.sin(a) * rad * 0.66, h = 0.15 + r() * 0.45
      const m = r() < 0.5
        ? new THREE.Mesh(new THREE.BoxGeometry(0.25 + r() * 0.2, h, 0.25), new THREE.MeshStandardMaterial({ color: propCols[k % 5], roughness: 0.7 }))
        : new THREE.Mesh(new THREE.ConeGeometry(0.09, h, 16), new THREE.MeshStandardMaterial({ color: propCols[(k + 2) % 5], roughness: 0.6 }))
      m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m)
      props.push({ x, z, r: 0.32 })
      marks.push(new THREE.Vector3(x, h * 0.9, z), new THREE.Vector3(x, h * 0.4, z))
    }

    // robot, its camera, frustum, feature rays, trail, dust
    const { g: robot, led } = buildRobot(); scene.add(robot)
    const eye = new THREE.PerspectiveCamera(62, 16 / 10, 0.05, 5)
    eye.position.set(0.14, 0.305, 0); eye.lookAt(new THREE.Vector3(1.4, 0.0, 0)); robot.add(eye)
    const fr = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7fd1a0', transparent: true, opacity: 0.85 }))
    {
      const d = 0.9, hh = Math.tan(THREE.MathUtils.degToRad(31)) * d, ww = hh * 1.6
      const o = new THREE.Vector3(), c = [new THREE.Vector3(-ww, -hh, -d), new THREE.Vector3(ww, -hh, -d), new THREE.Vector3(ww, hh, -d), new THREE.Vector3(-ww, hh, -d)]
      const pts: THREE.Vector3[] = []; c.forEach((p, i) => { pts.push(o, p, p, c[(i + 1) % 4]) }); fr.geometry.setFromPoints(pts)
    }
    eye.add(fr)
    const MAXR = 48
    const rayGeo = new THREE.BufferGeometry(); rayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXR * 6), 3))
    const rays = new THREE.LineSegments(rayGeo, new THREE.LineBasicMaterial({ color: '#7fd1a0', transparent: true, opacity: 0.4 })); scene.add(rays)
    const TRAIL = 500; const tPos = new Float32Array(TRAIL * 3), tCol = new Float32Array(TRAIL * 3)
    const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true }))
    trail.geometry.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); trail.geometry.setAttribute('color', new THREE.BufferAttribute(tCol, 3)); trail.geometry.setDrawRange(0, 0)
    trail.position.y = 0.012; scene.add(trail)
    let tN = 0, tAcc = 0
    const DUST = 160
    const dPos = new Float32Array(DUST * 3).fill(-10), dVel = new Float32Array(DUST * 3), dLife = new Float32Array(DUST)
    const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3))
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#d8c3a0', size: 0.03, transparent: true, opacity: 0.8, depthWrite: false })); scene.add(dust)
    let dHead = 0

    // viewer camera
    const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.05, 40); cam.position.set(2.7, 2.5, 3.3)
    const oc = new OrbitControls(cam, mc); oc.target.set(0, 0, -0.1); oc.enableDamping = true; oc.minDistance = 1.5; oc.maxDistance = 9; oc.maxPolarAngle = Math.PI * 0.47
    const size = () => {
      const w = mc.clientWidth, h = mc.clientHeight; if (w && h) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
      const ew = ec.clientWidth, eh = ec.clientHeight; if (ew && eh) { E.setSize(ew, eh, false); eye.aspect = ew / eh; eye.updateProjectionMatrix(); dc.width = ew * 2; dc.height = eh * 2 }
      mp.width = Math.max(1, mp.clientWidth * 2); mp.height = Math.max(1, mp.clientHeight * 2)
    }
    const ro = new ResizeObserver(size); ro.observe(mc); ro.observe(ec); ro.observe(mp); size()

    // the SLAM map (minimap): 0 unknown, 1 mapped, 2 mapped poorly, 3 corrupted while lost
    const grid = new Uint8Array(GX * GZ)
    // map quality: well-tracked cells count fully, shaky ones half, cells written while lost count against it
    const mapScore = () => { let n = 0; for (let i = 0; i < grid.length; i++) n += grid[i] === 1 ? 1 : grid[i] === 2 ? 0.25 : grid[i] === 3 ? -1.5 : 0; return Math.max(0, n / grid.length) }

    // simulation state
    const L = path.getLength()
    let s = 0, cur = { speed: 0, exposure: 8, gain: 1 }, dist = 0, last = performance.now(), raf = 0, hudT = 0, mapT = 0, wob = 0
    let px = 0, pz = HZ, yaw = 0, v = 0, losses = 0, lostT = 0, okT = 0, counted = false, wasUser = false
    st.current.resetMap = () => { grid.fill(0); tN = 0; trail.geometry.setDrawRange(0, 0) }
    st.current.losses = () => losses
    const P = new THREE.Vector3(), T = new THREE.Vector3(), frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), tmp = new THREE.Vector3(), wp = new THREE.Vector3()
    const cOK = new THREE.Color('#7fd1a0'), cDeg = new THREE.Color('#f1c66b'), cLost = new THREE.Color('#ff7a66')
    const ctx = dc.getContext('2d')!, mctx = mp.getContext('2d')!
    const chaseOff = new THREE.Vector3(), look = new THREE.Vector3(0, 0.15, HZ)
    const nearestS = () => { let best = 0, bd = Infinity; for (let i = 0; i < 200; i++) { path.getPointAt(i / 200, tmp); const d = (tmp.x - px) ** 2 + (tmp.z - pz) ** 2; if (d < bd) { bd = d; best = i / 200 } } return best * L }

    const frame = (now: number) => {
      const S = st.current
      const dt = Math.min(0.05, (now - last) / 1000) * TIME_SCALE; last = now
      const live = S.running
      const userCtl = S.mode === 'manual' && S.user

      // camera settings: chosen by the visitor, or by the adaptive policy
      const target = S.mode === 'adaptive' ? adaptive(dist, S.light) : S.manual
      const k = S.mode === 'adaptive' ? Math.min(1, dt * 2.5) : 1
      cur.exposure += (target.exposure - cur.exposure) * k
      cur.gain += (target.gain - cur.gain) * k

      if (live) {
        if (userCtl) {
          if (!wasUser) { wasUser = true; v = cur.speed }
          const throttle = S.joy.on ? -S.joy.y : S.keys.f - S.keys.b
          const turn = S.joy.on ? S.joy.x : S.keys.r - S.keys.l
          v += (throttle * target.speed - v) * Math.min(1, dt * (throttle ? 2.6 : 3.5))
          yaw -= turn * dt * 2.1 * (v >= 0 ? 1 : -1) * (0.45 + Math.min(1, Math.abs(v) / 0.3) * 0.55)
          px += Math.cos(yaw) * v * dt; pz -= Math.sin(yaw) * v * dt
          if (Math.abs(px) > BX) { px = Math.sign(px) * BX; v *= -0.3 }
          if (Math.abs(pz) > BZ) { pz = Math.sign(pz) * BZ; v *= -0.3 }
          for (const o of props) { const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz); if (d < o.r && d > 0) { px = o.x + (dx / d) * o.r; pz = o.z + (dz / d) * o.r; v *= -0.3 } }
          cur.speed = Math.abs(v)
        } else {
          if (wasUser) { wasUser = false; s = nearestS() }
          cur.speed += (target.speed - cur.speed) * Math.min(1, dt * 2.5)
          s += cur.speed * dt
          path.getPointAt((s / L) % 1, P); path.getTangentAt((s / L) % 1, T)
          px += (P.x - px) * Math.min(1, dt * 6); pz += (P.z - pz) * Math.min(1, dt * 6)
          let dy = Math.atan2(-T.z, T.x) - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * Math.min(1, dt * 8)
        }
      }
      const uneven = S.floor === 'uneven' && pz < PATCH_Z
      const raw = (uneven ? 1 : 0.12) * (0.3 + 3.2 * cur.speed) * (0.85 + 0.3 * Math.random()) * (cur.speed < 0.01 ? 0.2 : 1)
      dist += (raw - dist) * Math.min(1, dt * 6)
      const out = model(cur.speed, cur.exposure, cur.gain, dist, S.light)
      // a "loss" = tracking stays lost for 0.4 s; it re-arms only after 0.8 s of solid tracking
      if (live) {
        if (out.track === 'lost') { lostT += dt; okT = 0; if (lostT > 0.4 && !counted) { losses++; counted = true } }
        else { lostT = 0; if (out.track === 'tracking') { okT += dt; if (okT > 0.8) counted = false } }
      }

      if (live) {
        wob += dt * (8 + cur.speed * 30)
        if (S.trial) {
          S.trial.t += dt; S.trial.dist += cur.speed * dt
          if (out.track === 'tracking') S.trial.ok += dt
          if (S.trial.t >= TRIAL_S) {
            const tr = S.trial; S.trial = null
            setTrial(null)
            setTrials((ts) => [{ mode: tr.mode, floor: tr.floor, light: tr.light, map: mapScore(), losses: losses - tr.losses, tracked: tr.ok / tr.t, dist: tr.dist }, ...ts].slice(0, 6))
          }
        }
      }
      robot.position.set(px, uneven ? Math.abs(Math.sin(wob)) * dist * 0.015 : 0, pz)
      const amp = uneven ? dist * 0.06 : dist * 0.01
      robot.rotation.set(Math.sin(wob * 1.7) * amp, yaw, Math.sin(wob * 2.3 + 1) * amp)

      const lk = S.light === 'bright' ? 1 : 0.3
      sun.intensity = 1.7 * lk; hemi.intensity = 0.35 + 0.65 * lk
      patch.visible = bumps.visible = S.floor === 'uneven'

      const col = out.track === 'tracking' ? cOK : out.track === 'degraded' ? cDeg : cLost
      ;(fr.material as THREE.LineBasicMaterial).color.copy(col)
      ;(rays.material as THREE.LineBasicMaterial).color.copy(col)
      ;(led.material as THREE.MeshStandardMaterial).emissive.copy(col); (led.material as THREE.MeshStandardMaterial).color.copy(col)

      // mapping: the floor just ahead of the camera is added to the map while tracking
      if (live && cur.speed > 0.01) {
        const fx = px + Math.cos(yaw) * 0.55, fz = pz - Math.sin(yaw) * 0.55
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const gx = Math.floor((fx + BX) / CELL) + dx, gz = Math.floor((fz + BZ) / CELL) + dz
          if (gx < 0 || gz < 0 || gx >= GX || gz >= GZ) continue
          const i = gz * GX + gx
          if (out.track === 'tracking') grid[i] = 1
          else if (out.track === 'degraded') { if (grid[i] !== 1) grid[i] = 2 }
          else grid[i] = 3
        }
        tAcc += dt
        if (tAcc > 0.07) {
          tAcc = 0
          if (tN >= TRAIL) { tPos.copyWithin(0, 3); tCol.copyWithin(0, 3); tN = TRAIL - 1 }
          tPos.set([px, 0, pz], tN * 3); tCol.set([col.r, col.g, col.b], tN * 3); tN++
          trail.geometry.setDrawRange(0, tN); trail.geometry.attributes.position.needsUpdate = true; trail.geometry.attributes.color.needsUpdate = true
        }
      }

      // dust kicked up on the bumps
      if (live && uneven && cur.speed > 0.05 && !S.reduced) {
        const nEmit = Math.min(4, Math.round(cur.speed * 12 * Math.random()))
        for (let n = 0; n < nEmit; n++) {
          const i = dHead++ % DUST
          dPos.set([px - Math.cos(yaw) * 0.15 + (Math.random() - 0.5) * 0.2, 0.02, pz + Math.sin(yaw) * 0.15 + (Math.random() - 0.5) * 0.2], i * 3)
          dVel.set([(Math.random() - 0.5) * 0.4, 0.25 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4], i * 3)
          dLife[i] = 0.7
        }
      }
      for (let i = 0; i < DUST; i++) {
        if (dLife[i] <= 0) { dPos[i * 3 + 1] = -10; continue }
        dLife[i] -= dt; dVel[i * 3 + 1] -= 0.9 * dt
        dPos[i * 3] += dVel[i * 3] * dt; dPos[i * 3 + 1] = Math.max(0, dPos[i * 3 + 1] + dVel[i * 3 + 1] * dt); dPos[i * 3 + 2] += dVel[i * 3 + 2] * dt
      }
      dustGeo.attributes.position.needsUpdate = true

      // which features the camera sees, and how many survive the blur
      robot.updateMatrixWorld(true); eye.updateMatrixWorld(true)
      pm.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); frustum.setFromProjectionMatrix(pm)
      const camPos = eye.getWorldPosition(wp)
      const seen = marks.filter((m) => frustum.containsPoint(m) && m.distanceTo(camPos) < 4)
      const keep = Math.max(0, Math.min(seen.length, Math.round(seen.length * (out.features / MAX_FEAT))))
      const arr = rayGeo.attributes.position.array as Float32Array
      const nr = Math.min(keep, MAXR)
      for (let i = 0; i < nr; i++) arr.set([camPos.x, camPos.y, camPos.z, seen[i].x, seen[i].y, seen[i].z], i * 6)
      rayGeo.setDrawRange(0, nr * 2); rayGeo.attributes.position.needsUpdate = true

      // viewer camera: chase (game) or orbit
      if (S.view === 'chase') {
        oc.enabled = false
        const back = userCtl && v < -0.02 ? -1 : 1
        chaseOff.set(-1.05 * back, 0.7, 0).applyAxisAngle(up, yaw)
        cam.position.lerp(tmp.set(px, 0, pz).add(chaseOff), Math.min(1, dt * 3.2))
        look.lerp(tmp.set(px + Math.cos(yaw) * 0.6, 0.15, pz - Math.sin(yaw) * 0.6), Math.min(1, dt * 5))
        if (!S.reduced && uneven) { cam.position.x += (Math.random() - 0.5) * dist * 0.012; cam.position.y += (Math.random() - 0.5) * dist * 0.012 }
        cam.lookAt(look)
        oc.target.copy(look)
      } else { oc.enabled = true; oc.update() }

      R.render(scene, cam)
      fr.visible = false; rays.visible = false; dust.visible = false
      E.render(scene, eye)
      fr.visible = true; rays.visible = true; dust.visible = true

      // features on the robot's view: kept = circles, lost = crosses
      ctx.clearRect(0, 0, dc.width, dc.height)
      seen.forEach((m, i) => {
        tmp.copy(m).project(eye)
        const x = (tmp.x * 0.5 + 0.5) * dc.width, y = (-tmp.y * 0.5 + 0.5) * dc.height
        if (i < keep) { ctx.strokeStyle = `#${col.getHexString()}`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke() }
        else { ctx.strokeStyle = 'rgba(255,122,102,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke() }
      })
      ec.style.filter = `blur(${Math.min(9, out.blur * 0.55).toFixed(2)}px) brightness(${Math.min(2.4, Math.max(0.12, out.brightness)).toFixed(2)}) contrast(${(1 + Math.max(0, cur.gain - 3) * 0.05).toFixed(2)})`

      // minimap
      mapT += dt
      if (mapT > 0.1) {
        mapT = 0
        const W = mp.width, H = mp.height, cw = W / GX, chh = H / GZ
        mctx.fillStyle = '#121822'; mctx.fillRect(0, 0, W, H)
        if (S.floor === 'uneven') { mctx.fillStyle = 'rgba(208,162,90,.18)'; mctx.fillRect(0, 0, W, ((PATCH_Z + BZ) / (BZ * 2)) * H) }
        for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
          const g = grid[gz * GX + gx]; if (!g) continue
          mctx.fillStyle = g === 1 ? 'rgba(127,209,160,.85)' : g === 2 ? 'rgba(241,198,107,.75)' : 'rgba(255,122,102,.9)'
          mctx.fillRect(gx * cw, gz * chh, cw + 0.5, chh + 0.5)
        }
        const rx = ((px + BX) / (BX * 2)) * W, rz = ((pz + BZ) / (BZ * 2)) * H
        mctx.save(); mctx.translate(rx, rz); mctx.rotate(-yaw)
        mctx.fillStyle = '#ffffff'; mctx.beginPath(); mctx.moveTo(14, 0); mctx.lineTo(-8, 8); mctx.lineTo(-4, 0); mctx.lineTo(-8, -8); mctx.closePath(); mctx.fill()
        mctx.restore()
      }

      hudT += dt
      if (hudT > 0.12) {
        hudT = 0
        setHud({ speed: cur.speed, exposure: cur.exposure, gain: cur.gain, dist, blur: out.blur, features: out.features, brightness: out.brightness, track: out.track, onPatch: uneven, map: mapScore(), losses })
        if (S.trial) setTrial({ ...S.trial })
      }
      if (S.visible) raf = requestAnimationFrame(frame); else raf = 0
    }
    raf = requestAnimationFrame(frame)
    kick.current = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); oc.dispose()
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mt = m.material as THREE.Material | undefined; mt?.dispose?.() })
      R.dispose(); E.dispose()
    }
  }, [])

  useEffect(() => { if (visible) kick.current() }, [visible])

  /* ---------- on-screen joystick ---------- */
  const joyMove = (e: React.PointerEvent) => {
    if (!st.current.joy.on) return
    const r = pad.current!.getBoundingClientRect()
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m }
    st.current.joy.x = x; st.current.joy.y = y; setKnob({ x, y })
  }
  const joyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId)
    st.current.joy.on = true
    takeWheel()
    joyMove(e)
  }
  const joyUp = () => { st.current.joy = { x: 0, y: 0, on: false }; setKnob({ x: 0, y: 0 }) }

  const startTrial = () => {
    st.current.resetMap()
    const r: Run = { t: 0, dist: 0, ok: 0, losses: st.current.losses(), mode, floor, light }
    st.current.trial = r; setTrial({ ...r }); setRunning(true)
    stage.current?.focus({ preventScroll: true })
  }
  const auto = mode === 'adaptive'
  const pctBar = (v: number) => `${Math.max(0, Math.min(100, v * 100))}%`
  const trackLabel = { tracking: 'Tracking', degraded: 'Degraded', lost: 'Tracking lost' }[hud.track]
  const setM = (k: keyof typeof manual) => (e: React.ChangeEvent<HTMLInputElement>) => setManual({ ...manual, [k]: +e.target.value })

  return (
    <div className={`sim ${embed ? 'embed' : ''}`} ref={wrap}>
      <div className="sim-bar">
        <div className="seg dark" role="group" aria-label="Who drives"><button aria-pressed={mode === 'manual'} onClick={() => { setMode('manual'); stage.current?.focus({ preventScroll: true }) }}>You drive</button><button aria-pressed={mode === 'adaptive'} onClick={() => setMode('adaptive')}>Adaptive autopilot</button></div>
        <div className="seg dark" role="group" aria-label="Floor"><button aria-pressed={floor === 'smooth'} onClick={() => setFloor('smooth')}>Smooth</button><button aria-pressed={floor === 'uneven'} onClick={() => setFloor('uneven')}>Bumpy</button></div>
        <div className="seg dark" role="group" aria-label="Lighting"><button aria-pressed={light === 'bright'} onClick={() => setLight('bright')}>Bright</button><button aria-pressed={light === 'dim'} onClick={() => setLight('dim')}>Dim</button></div>
        <div className="sim-bar-r">
          <div className="seg dark" role="group" aria-label="Camera"><button aria-pressed={view === 'chase'} onClick={() => setView('chase')}>Chase cam</button><button aria-pressed={view === 'orbit'} onClick={() => setView('orbit')}>Orbit</button></div>
          <button className="ghost dark" onClick={() => setRunning(!running)} aria-pressed={running}>{running ? 'Pause' : 'Play'}</button>
        </div>
      </div>

      <div className={`sim-stage ${hud.track}`} ref={stage} tabIndex={0} aria-label="Robot sandbox. Focus here, then drive with the arrow keys or W A S D." onPointerDown={(e) => { if (e.target === mainC.current) stage.current?.focus({ preventScroll: true }) }}>
        <canvas ref={mainC} className="sim-main" role="img" aria-label="3D lab course with a small robot. The far half is bumpy. A cone shows the robot camera's view; lines show the visual features it is still tracking." />
        <span className={`sim-status ${hud.track}`} aria-live="polite"><i />{trackLabel}{hud.onPatch && <em> · on bumps</em>}</span>
        <div className="sim-map"><canvas ref={mapC} aria-hidden="true" /><span className="mono">Map quality <b>{Math.round(hud.map * 100)}%</b> · losses <b className={hud.losses ? 'bad' : ''}>{hud.losses}</b></span></div>
        <figure className="sim-eye">
          <div className="sim-eye-frame"><canvas ref={eyeC} aria-hidden="true" /><canvas ref={dotsC} className="sim-dots" aria-hidden="true" />{hud.track === 'lost' && <span className="eye-lost mono">TRACKING LOST</span>}</div>
          <figcaption className="mono">Robot camera · <span className="ok">○ tracked</span> <span className="bad">× lost</span></figcaption>
        </figure>
        <div className="joy" ref={pad} onPointerDown={joyDown} onPointerMove={joyMove} onPointerUp={joyUp} onPointerCancel={joyUp} aria-hidden="true" title="Drag to drive">
          <i style={{ transform: `translate(${knob.x * 26}px, ${knob.y * 26}px)` }} />
        </div>
        {!driving && mode === 'manual' && running && (
          <button className="sim-cta" onClick={() => stage.current?.focus({ preventScroll: true })}>
            <b>Take the wheel</b>
            <span className="cta-keys">Click here, then <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, or drag the joystick</span>
            <span className="cta-touch">Drag the joystick ↙ to drive</span>
          </button>
        )}
        {!running && <button className="sim-play" onClick={() => setRunning(true)} aria-label="Start the simulation"><span aria-hidden="true">▶</span> Start</button>}
      </div>

      <div className="sim-panel">
        <div className="sim-knobs">
          <p className="sim-h">{auto ? 'The autopilot is choosing these' : 'Your robot'}</p>
          <label className={auto ? 'auto' : ''}><span>{auto ? 'Speed' : 'Top speed'} <b className="mono">{(auto ? hud.speed : manual.speed).toFixed(2)} m/s</b></span><input type="range" min={0.08} max={0.6} step={0.01} value={auto ? hud.speed : manual.speed} onChange={setM('speed')} disabled={auto} /></label>
          <label className={auto ? 'auto' : ''}><span>Exposure <b className="mono">{hud.exposure.toFixed(1)} ms</b></span><input type="range" min={2} max={20} step={0.5} value={auto ? hud.exposure : manual.exposure} onChange={setM('exposure')} disabled={auto} /></label>
          <label className={auto ? 'auto' : ''}><span>Gain <b className="mono">{hud.gain.toFixed(1)}×</b></span><input type="range" min={1} max={8} step={0.1} value={auto ? hud.gain : manual.gain} onChange={setM('gain')} disabled={auto} /></label>
        </div>
        <div className="sim-meters">
          <p className="sim-h">What the robot feels and sees</p>
          <div className="meter"><span>Body shake</span><i style={{ width: pctBar(hud.dist / 1.8) }} className="m-red" /><b className="mono">{hud.dist.toFixed(2)}</b></div>
          <div className="meter"><span>Motion blur</span><i style={{ width: pctBar(hud.blur / 12) }} className="m-ochre" /><b className="mono">{hud.blur.toFixed(1)} px</b></div>
          <div className="meter"><span>Exposure</span><i style={{ width: pctBar(Math.min(2, hud.brightness) / 2) }} className="m-sky" /><b className="mono">{hud.brightness < 0.6 ? 'too dark' : hud.brightness > 1.7 ? 'too bright' : 'good'}</b></div>
          <div className="meter"><span>Features kept</span><i style={{ width: pctBar(hud.features / MAX_FEAT) }} className="m-green" /><b className="mono">{hud.features}</b></div>
        </div>
        <div className="sim-trial">
          <p className="sim-h">Challenge · map the room in 30 s</p>
          {trial
            ? <div className="trial-run"><div className="trial-prog"><i style={{ width: pctBar(trial.t / TRIAL_S) }} /></div><span className="mono">{Math.max(0, TRIAL_S - trial.t).toFixed(0)} s left · map {Math.round(hud.map * 100)}% · losses {hud.losses - trial.losses}</span></div>
            : <button className="btn small sim-go" onClick={startTrial}>Start the 30-second challenge</button>}
          {trials.length > 0 && (
            <table className="trial-tab">
              <thead><tr><th>Driver</th><th>Floor · light</th><th>Map quality</th><th>Losses</th><th>Tracked</th></tr></thead>
              <tbody>{trials.map((t, i) => (
                <tr key={i}><td>{t.mode === 'adaptive' ? 'Autopilot' : 'You'}</td><td>{t.floor === 'uneven' ? 'bumpy' : 'smooth'} · {t.light}</td><td className="mono"><span className="tbar"><i style={{ width: pctBar(t.map * 2) }} /></span>{Math.round(t.map * 100)}%</td><td className="mono">{t.losses}</td><td className="mono">{Math.round(t.tracked * 100)}%</td></tr>
              ))}</tbody>
            </table>
          )}
          {trials.length === 0 && !trial && <p className="dim small">Score = map quality: green areas count, amber count a quarter, red areas (mapped while tracking was lost) count against you. Race over the bumps yourself, then let the autopilot try.</p>}
        </div>
      </div>

      <p className="note"><b>A toy model for intuition, not data.</b> The robot, course and numbers are generated in your browser. The direction of each effect follows the study (more shake and longer exposure mean more blur, more blur means fewer features, too few features and SLAM loses track), but the values are invented. The measured runs are in the data replay on the project page.</p>
    </div>
  )
}
