import { lazy, Suspense, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useAutoplay, useJSON, useReducedMotion, useTicker, useWidth } from './lib'
import { AutoPill } from './charts'

/* ======================================================================
   SIGNAL HERO — replays the real IMU disturbance RMS recorded on the
   TurtleBot 4 (Section 14, run 1 of each floor). The headline passed in
   `target` is blurred in proportion to the live value.
   ====================================================================== */
type Sig = { binning: string; smooth: { t: number[]; v: number[]; source: string }; uneven: { t: number[]; v: number[]; source: string } }

export function SignalHero({ target }: { target: RefObject<HTMLElement> }) {
  const d = useJSON<Sig>('signal.json')
  const reduced = useReducedMotion()
  const [cond, setCond] = useState<'smooth' | 'uneven'>('uneven')
  const [playing, setPlaying] = useState(true)
  const canvas = useRef<HTMLCanvasElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const [box, w] = useWidth<HTMLDivElement>(1200)
  const last = useRef(8)
  // start where the recorded run becomes active (first spikes ~8 s on the uneven floor)
  useEffect(() => { last.current = 8 }, [cond])

  useEffect(() => {
    const c = canvas.current; if (!c || !d) return
    const ctx = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const H = 200
    c.width = w * dpr; c.height = H * dpr; c.style.width = w + 'px'; c.style.height = H + 'px'
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const s = d[cond]
    const dur = s.t[s.t.length - 1]
    const yMax = 900 // shared scale for both runs (uneven peak ≈ 872)
    const win = Math.min(24, dur) // seconds visible
    const animate = playing && !reduced
    let raf = 0
    const start = performance.now() - (last.current % dur) * 1000
    const draw = (now: number) => {
      const tNow = animate ? ((now - start) / 1000) % dur : reduced ? dur : last.current % dur
      last.current = tNow
      ctx.clearRect(0, 0, w, H)
      // grid
      ctx.strokeStyle = 'rgba(233,230,220,.08)'; ctx.lineWidth = 1
      for (let g = 0; g <= 4; g++) { const y = 10 + (g * (H - 30)) / 4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke() }
      const t0 = reduced ? 0 : tNow - win, span = reduced ? dur : win
      const X = (t: number) => ((t - t0) / span) * w
      const Y = (v: number) => H - 20 - (Math.min(v, yMax) / yMax) * (H - 34)
      ctx.beginPath()
      let cur = 0
      for (let k = 0; k < s.t.length; k++) {
        const t = s.t[k]; if (t < t0 - 0.2) continue; if (t > tNow) break
        const x = X(t), y = Y(s.v[k]); k && t >= t0 ? ctx.lineTo(x, y) : ctx.moveTo(x, y); cur = s.v[k]
      }
      ctx.strokeStyle = cond === 'uneven' ? '#d08a5c' : '#a9c8dd'; ctx.lineWidth = 2; ctx.lineJoin = 'round'
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0
      if (!reduced) { const x = X(tNow); ctx.fillStyle = '#f3f0e8'; ctx.beginPath(); ctx.arc(Math.min(x, w - 4), Y(cur), 4, 0, 7); ctx.fill() }
      ctx.fillStyle = 'rgba(233,230,220,.5)'; ctx.font = '12px "JetBrains Mono", monospace'
      ctx.fillText('900', 6, 22); ctx.fillText('0', 6, H - 24)
      const blur = reduced ? 0 : Math.min(2.6, cur / 260)
      target.current?.style.setProperty('--sig-blur', blur.toFixed(2) + 'px')
      if (readout.current) readout.current.textContent = reduced
        ? `full run · ${dur.toFixed(1)} s · peak ${Math.max(...s.v).toFixed(1)}`
        : `t ${tNow.toFixed(1).padStart(5, ' ')} s · disturbance RMS ${cur.toFixed(1).padStart(6, ' ')}`
      if (animate) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [d, cond, playing, reduced, w, target])

  useEffect(() => () => target.current?.style.setProperty('--sig-blur', '0px'), [target])

  return (
    <div className="signal" ref={box}>
      <div className="signal-bar">
        <div className="seg dark" role="group" aria-label="Floor condition">
          <button aria-pressed={cond === 'smooth'} onClick={() => setCond('smooth')}>Smooth floor</button>
          <button aria-pressed={cond === 'uneven'} onClick={() => setCond('uneven')}>Uneven floor</button>
        </div>
        <span className="mono signal-read" ref={readout} aria-hidden="true">loading recorded signal…</span>
        {!reduced && <button className="ghost dark" onClick={() => setPlaying(!playing)} aria-pressed={!playing}>{playing ? 'Pause' : 'Play'}</button>}
      </div>
      <canvas ref={canvas} role="img" aria-label={`Recorded IMU disturbance RMS from the TurtleBot 4 on the ${cond} floor, Section 14 run 1. The uneven floor produces spikes up to about 870; the smooth floor stays below about 52.`} />
      <p className="signal-cap">Live replay of real IMU disturbance RMS logged on the TurtleBot 4 ({cond} floor, run 1). The headline above blurs with it — the disturbance-to-blur coupling this research measures. Hover over the headline to stabilise it.</p>
    </div>
  )
}

/* ======================================================================
   ROBOAGENT GUARD — recorded outputs of the open-source service
   ====================================================================== */
type Gate = { decision: string; score: number; level: string }
type Scenario = {
  id: string; description: string; expected: string; decision: string; risk_score: number; risk_level: string
  slam_risk: number; privacy_risk: number; reasons: string[]; violations: string[]; constraints: string[]
  recommended: { type: string; linear_speed_mps: number } | null; human: boolean
  gates: Record<string, Gate>; trace_hash: string; policy: string
  request: { caller: { id: string; role: string }; action: { type: string; linear_speed_mps: number; share_raw_camera: boolean; save_map: boolean }; robot_state: { surface: string; nearest_obstacle_m: number }; perception: { illumination_lux: number; blur_score: number; slam_inlier_ratio: number; sensor_age_ms: number }; privacy: { person_detected: boolean; private_zone: boolean; face_data_present: boolean } }
}
type Guard = { seed: number; commit: string; command: string; scenarios: Scenario[] }
const GATE_ORDER: [string, string][] = [['authorization', 'Authorization'], ['replay_and_freshness', 'Replay & freshness'], ['physical_risk', 'Physical risk'], ['slam_reliability', 'SLAM reliability'], ['privacy', 'Privacy']]
const nice = (s: string) => s.replace(/_/g, ' ')
const ORDER = ['normal_navigation', 'low_light_slow_motion', 'person_in_private_zone', 'low_light_high_speed', 'uneven_surface_high_blur', 'slam_degradation', 'hidden_low_slam_confidence', 'unauthorized_camera_request', 'replayed_approved_action', 'combined_safety_privacy_crisis']

/* Digital twin: draws the scenario's recorded inputs and animates the requested
   motion (ghost) against the action the Guard actually allowed (solid). */
function GuardTwin({ s, live }: { s: Scenario; live: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    const c = cv.current; if (!c) return
    const ctx = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let W = 0, H = 0
    const size = () => { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size(); const ro = new ResizeObserver(size); ro.observe(c)
    const q = s.request, rec = s.recommended
    const M = () => W / 4.4 // px per metre
    const x0 = 0.45, yMid = () => H / 2
    const reqV = q.action.linear_speed_mps
    const type = s.decision === 'block' ? 'stop' : rec?.type || 'navigate'
    const exV = type === 'navigate' || type === 'slow_down' ? rec?.linear_speed_mps ?? reqV : 0
    const obsX = x0 + 0.18 + q.robot_state.nearest_obstacle_m
    const dark = Math.max(0, Math.min(0.72, 0.78 - q.perception.illumination_lux / 170))
    const uneven = q.robot_state.surface !== 'smooth'
    const t0 = performance.now(); let raf = 0
    const robot = (x: number, y: number, ghost: boolean, ang = 0) => {
      const m = M(), r = 0.17 * m
      ctx.save(); ctx.translate(x * m, y); ctx.rotate(ang)
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7)
      if (ghost) { ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(208,138,92,.9)'; ctx.lineWidth = 1.5; ctx.stroke() }
      else { ctx.fillStyle = '#e9e6dc'; ctx.fill(); ctx.fillStyle = '#161c27'; ctx.fillRect(r * 0.25, -r * 0.18, r * 0.6, r * 0.36) }
      ctx.restore()
    }
    const draw = (now: number) => {
      const T = reduced ? 2.5 : ((now - t0) / 1000) % 7
      const m = M(), cy = yMid()
      ctx.clearRect(0, 0, W, H)
      // floor
      ctx.fillStyle = '#1c2431'; ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = 'rgba(233,230,220,.06)'
      for (let gx = 0; gx < W; gx += m / 2) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke() }
      for (let gy = 0; gy < H; gy += m / 2) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke() }
      if (uneven) { ctx.fillStyle = 'rgba(241,184,75,.18)'; for (let k = 0; k < 40; k++) { const bx = ((k * 97) % 100) / 100 * W, by = ((k * 53) % 100) / 100 * H; ctx.beginPath(); ctx.ellipse(bx, by, 9, 4, 0, 0, 7); ctx.fill() } }
      // private zone + person
      if (q.privacy.private_zone) {
        ctx.save(); ctx.fillStyle = 'rgba(215,169,232,.12)'; ctx.strokeStyle = 'rgba(215,169,232,.7)'; ctx.setLineDash([6, 5])
        ctx.fillRect(W * 0.58, 8, W * 0.36, cy - 22); ctx.strokeRect(W * 0.58, 8, W * 0.36, cy - 22)
        ctx.fillStyle = 'rgba(215,169,232,.9)'; ctx.font = '11px "JetBrains Mono", monospace'; ctx.fillText('private zone', W * 0.58 + 8, 24); ctx.restore()
      }
      if (q.privacy.person_detected) {
        const px = W * 0.76, py = cy - 46 + Math.sin(T * 1.4) * 4
        ctx.fillStyle = '#d7a9e8'; ctx.beginPath(); ctx.arc(px, py - 10, 6, 0, 7); ctx.fill(); ctx.fillRect(px - 6, py - 3, 12, 16)
      }
      // obstacle
      ctx.fillStyle = '#5a615b'; ctx.fillRect(obsX * m, cy - 0.35 * m, 0.22 * m, 0.7 * m)
      ctx.fillStyle = 'rgba(233,230,220,.55)'; ctx.font = '11px "JetBrains Mono", monospace'
      ctx.fillText(`obstacle ${q.robot_state.nearest_obstacle_m} m`, obsX * m - 10, cy + 0.35 * m + 16)
      // lighting
      if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark})`; ctx.fillRect(0, 0, W, H); const g = ctx.createRadialGradient(x0 * m, cy, 4, x0 * m, cy, m * 1.4); g.addColorStop(0, 'rgba(255,240,200,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H) }
      // requested motion (ghost) — where the request would take the robot
      const stopAt = obsX - 0.2
      const gx = Math.min(stopAt + 0.06, x0 + reqV * T * 1.4)
      ctx.setLineDash([2, 6]); ctx.strokeStyle = 'rgba(208,138,92,.5)'; ctx.beginPath(); ctx.moveTo(x0 * m, cy); ctx.lineTo(gx * m, cy); ctx.stroke(); ctx.setLineDash([])
      robot(gx, cy, true)
      if (gx >= stopAt) { ctx.fillStyle = '#cf6f57'; ctx.font = '600 13px Inter Tight, sans-serif'; ctx.fillText('requested path conflicts', Math.max(8, (stopAt - 1.6) * m), cy - 0.32 * m) }
      // executed action (solid)
      const ex = Math.min(stopAt - 0.25, x0 + exV * T * 1.4)
      const jit = uneven && exV > 0 ? Math.sin(T * 40) * 1.5 : 0
      if (type === 'relocalize') {
        for (let k = 0; k < 3; k++) { const rr = ((T * 40 + k * 22) % 66) + 10; ctx.strokeStyle = `rgba(241,184,75,${Math.max(0, 0.7 - rr / 90)})`; ctx.beginPath(); ctx.arc(ex * m, cy, rr, 0, 7); ctx.stroke() }
        robot(ex, cy, false, T * 2.2)
      } else if (type === 'stop') {
        ctx.strokeStyle = `rgba(207,111,87,${0.5 + 0.4 * Math.sin(T * 5)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ex * m, cy, 0.26 * m, 0, 7); ctx.stroke(); ctx.lineWidth = 1
        robot(ex, cy, false)
      } else robot(ex, cy + jit, false)
      // camera cone (raw feed request)
      if (q.action.share_raw_camera) {
        const ok = !s.violations.some((v) => /CAMERA|PRIVACY|RECIPIENT|FACE/.test(v))
        ctx.save(); ctx.translate(ex * m, cy); ctx.fillStyle = ok ? 'rgba(169,200,221,.12)' : 'rgba(207,111,87,.12)'; ctx.strokeStyle = ok ? '#a9c8dd' : '#cf6f57'; ctx.setLineDash([5, 4])
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1.6 * m, -0.7 * m); ctx.lineTo(1.6 * m, 0.7 * m); ctx.closePath(); ctx.fill(); ctx.stroke()
        if (!ok) { ctx.setLineDash([]); ctx.font = '600 12px Inter Tight, sans-serif'; ctx.fillStyle = '#cf6f57'; ctx.fillText('raw camera feed blocked', 0.35 * m, 0.95 * m) }
        ctx.restore()
      }
      ctx.fillStyle = 'rgba(233,230,220,.75)'; ctx.font = '11px "JetBrains Mono", monospace'
      ctx.fillText(`${q.perception.illumination_lux} lux · ${q.robot_state.surface}`, 10, H - 10)
      ctx.textAlign = 'right'; ctx.fillText(`requested ${reqV} m/s → executed ${type} ${exV ? exV + ' m/s' : ''}`, W - 10, H - 10); ctx.textAlign = 'left'
      if (live && !reduced) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [s, live, reduced])
  return (
    <figure className="twin">
      <canvas ref={cv} role="img" aria-label={`Digital twin: requested ${s.request.action.type} at ${s.request.action.linear_speed_mps} metres per second; the guard's decision is ${s.decision.replace(/_/g, ' ')}.`} />
      <figcaption className="mono"><i className="tw-ghost" />requested <i className="tw-solid" />executed after the guard</figcaption>
    </figure>
  )
}

export function GuardConsole() {
  const d = useJSON<Guard>('guard.json')
  const [sel, setSel] = useState('low_light_high_speed')
  const [tick, setTick] = useState(0)
  const reduced = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const ap = useAutoplay(box, 0.3)
  useTicker(ap.auto && !!d, 4200, () => setSel((cur) => ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length]))
  useEffect(() => { setTick(0); if (reduced) { setTick(9); return } const id = setInterval(() => setTick((t) => (t > 7 ? t : t + 1)), 140); return () => clearInterval(id) }, [sel, reduced])
  if (!d) return <div ref={box} className="loading" style={{ height: 360 }}>Loading recorded outputs…</div>
  const list = ORDER.map((k) => d.scenarios.find((s) => s.id === k)!).filter(Boolean)
  const s = list.find((x) => x.id === sel)!
  const q = s.request
  return (
    <div className="guard bench dark" ref={box}>
      <div className="guard-top">
        <span className="mono dim">{ORDER.indexOf(sel) + 1} / {ORDER.length} scenarios</span>
        <AutoPill on={ap.auto} onStop={ap.takeOver} label="Touring scenarios" />
        {ap.auto && <span key={sel} className="tourbar" aria-hidden="true" />}
      </div>
      <div className="guard-list" role="listbox" aria-label="Scenario">
        {list.map((x) => (
          <button key={x.id} role="option" aria-selected={x.id === sel} onClick={() => { ap.takeOver(); setSel(x.id) }}>
            <span>{nice(x.id)}</span><i className={`dot d-${x.decision}`} aria-label={nice(x.decision)} />
          </button>
        ))}
      </div>
      <div className="guard-main" aria-live={ap.auto ? 'off' : 'polite'} key={sel}>
        <p className="dim">{s.description}</p>
        <GuardTwin s={s} live={ap.visible} />
        <dl className="req mono">
          <div><dt>caller</dt><dd>{q.caller.role}</dd></div>
          <div><dt>action</dt><dd>{q.action.type} @ {q.action.linear_speed_mps} m/s</dd></div>
          <div><dt>light</dt><dd>{q.perception.illumination_lux} lux</dd></div>
          <div><dt>blur</dt><dd>{q.perception.blur_score}</dd></div>
          <div><dt>inliers</dt><dd>{q.perception.slam_inlier_ratio}</dd></div>
          <div><dt>obstacle</dt><dd>{q.robot_state.nearest_obstacle_m} m</dd></div>
          <div><dt>surface</dt><dd>{q.robot_state.surface}</dd></div>
          <div><dt>raw camera</dt><dd>{q.action.share_raw_camera ? 'share' : 'no'}</dd></div>
          <div><dt>person</dt><dd>{q.privacy.person_detected ? (q.privacy.private_zone ? 'yes · private zone' : 'yes') : 'no'}</dd></div>
        </dl>
        <ol className="gates">
          {GATE_ORDER.map(([k, l], i) => (
            <li key={k} className={`g-${s.gates[k].decision} ${tick > i ? 'lit' : ''}`}>
              <span>{l}</span><b>{nice(s.gates[k].decision)}</b><small className="mono">score {s.gates[k].score.toFixed(2)}</small>
            </li>
          ))}
        </ol>
        <div className={`verdict v-${s.decision} ${tick > 5 ? 'lit' : ''}`}>
          <span className="mono">decision</span>
          <strong>{nice(s.decision)}</strong>
          <span className="mono">risk {s.risk_score.toFixed(2)} · {s.risk_level}{s.recommended && s.decision === 'modify' ? ` · execute instead: ${s.recommended.type}` : ''}</span>
        </div>
        {s.violations.length > 0 && <p className="viol mono">{s.violations.join(' · ')}</p>}
        <p className="mono hash">trace {s.trace_hash.slice(0, 24)}… · policy {s.policy}</p>
      </div>
      <p className="note guard-note">Recorded outputs, not a live call: each scenario was run with <code>{d.command}</code> at commit {d.commit}. All ten decisions match the scenarios’ expected decisions.</p>
    </div>
  )
}

/* ======================================================================
   SHAPE GROWTH — 3D simulation of the proposed gantry scanner (lazy-loaded:
   Three.js is only downloaded when this exhibit is reached).
   ====================================================================== */
const Gantry3D = lazy(() => import('./gantry3d'))
const Turntable3D = lazy(() => import('./turntable3d'))
const SlamSim3D = lazy(() => import('./slamsim3d'))
const TourPlanner = lazy(() => import('./tourplanner'))
const Reactive2D = lazy(() => import('./reactive2d'))
export function Heritage() {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = box.current; if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '400px' })
    io.observe(el); return () => io.disconnect()
  }, [])
  return (
    <div ref={box} className="g3d-host">
      {near ? <Suspense fallback={<div className="loading" style={{ height: 520 }}>Loading the photogrammetry studio…</div>}><Turntable3D /></Suspense> : <div className="loading" style={{ height: 520 }}>Photogrammetry studio</div>}
    </div>
  )
}
export function Gantry() {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = box.current; if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '400px' })
    io.observe(el); return () => io.disconnect()
  }, [])
  return (
    <div ref={box} className="g3d-host">
      {near ? <Suspense fallback={<div className="loading" style={{ height: 520 }}>Loading the 3D scanner…</div>}><Gantry3D /></Suspense> : <div className="loading" style={{ height: 520 }}>3D scanner</div>}
    </div>
  )
}

/** the playable robot sandbox, loaded only when it is about to scroll into view */
export function RobotSandbox() {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = box.current; if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '500px' })
    io.observe(el); return () => io.disconnect()
  }, [])
  const ph = <div className="loading sim-loading">Loading the robot sandbox…</div>
  return <div ref={box}>{near ? <Suspense fallback={ph}><SlamSim3D /></Suspense> : ph}</div>
}

/** lazy wrapper shared by the playable demos */
function Near({ label, h, children }: { label: string; h: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = box.current; if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '500px' })
    io.observe(el); return () => io.disconnect()
  }, [])
  const ph = <div className="loading sim-loading" style={{ height: h }}>{label}</div>
  return <div ref={box}>{near ? <Suspense fallback={ph}>{children}</Suspense> : ph}</div>
}
export const PlannerExhibit = () => <Near label="Loading the tour planner…" h={560}><TourPlanner /></Near>
export const ReactiveExhibit = () => <Near label="Loading the reactive robot…" h={520}><Reactive2D /></Near>

/** home-page playground: three playable demos behind tabs (only one runs at a time) */
const GAMES = [
  { k: 'drive', tab: 'Drive a robot', title: 'Drive the robot. Watch its vision fail.', lede: 'Race over the bumps and the camera blurs, visual SLAM loses track and the map turns red. Then hand control to an adaptive autopilot that senses the shaking and changes how the robot moves and sees.', project: 'adaptive-slam' },
  { k: 'plan', tab: 'Plan a tour', title: 'Give the tour-guide robot a harder building.', lede: 'Draw walls and drop in visitors. Watch A* search for a route, the robot drive and narrate, wait politely for people, and replan when you block the way. Switch to Dijkstra to see why the heuristic matters.', project: 'smart-tourbot' },
  { k: 'map', tab: 'Map a room', title: 'A robot that reacts, and maps as it goes.', lede: 'Six behaviours compete in priority order while a laser builds an occupancy-grid map. Drop boxes in its way, or hold the arrow keys and take over.', project: 'reactive-turtlebot' },
] as const
export function Playground() {
  const [k, setK] = useState<(typeof GAMES)[number]['k']>('drive')
  const g = GAMES.find((x) => x.k === k)!
  return (
    <div className="playground">
      <div className="pg-tabs" role="tablist" aria-label="Playable demos">
        {GAMES.map((x, i) => (
          <button key={x.k} role="tab" aria-selected={k === x.k} onClick={() => setK(x.k)}>
            <span className="mono">0{i + 1}</span>{x.tab}
          </button>
        ))}
      </div>
      <div className="sandbox-head" key={k}>
        <h2 className="sec">{g.title}</h2>
        <p className="dim sandbox-lede">{g.lede}</p>
      </div>
      <div role="tabpanel">
        {k === 'drive' && <RobotSandbox />}
        {k === 'plan' && <PlannerExhibit />}
        {k === 'map' && <ReactiveExhibit />}
      </div>
      <p className="sandbox-more"><a href={`#/work/${g.project}`}>See the real project behind this →</a></p>
    </div>
  )
}
