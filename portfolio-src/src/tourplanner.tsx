/*
 * Tour planner — an interactive, ILLUSTRATIVE playground for SMART-TourBot's idea:
 * A* route planning between named tour stops, path following, waiting for people,
 * and replanning when the way is blocked. Draw walls, drop visitors, compare A* with
 * Dijkstra and watch each search expand live.
 *
 * The floor plan, stops and timings are invented. The real robot ran semantic A* on a
 * TurtleBot 2 with ROS; this page only shows the ideas.
 */
import { useEffect, useRef, useState } from 'react'
import { useReducedMotion, useVisible } from './lib'

const W = 44, H = 26
type Tool = 'wall' | 'erase' | 'visitor'
type Algo = 'astar' | 'dijkstra'
type Phase = 'idle' | 'search' | 'drive' | 'narrate' | 'wait' | 'stuck' | 'done'
type Pt = { x: number; y: number }

const STOPS: (Pt & { name: string; line: string })[] = [
  { x: 4, y: 4, name: 'Lobby', line: 'Welcome! This tour visits three rooms.' },
  { x: 37, y: 4, name: 'Robotics lab', line: 'Here robots learn to map and localise.' },
  { x: 37, y: 21, name: 'Poster wall', line: 'Student research, one poster at a time.' },
  { x: 6, y: 21, name: 'Demo bay', line: 'And this is where the demos happen. Thanks!' },
]

/** a simple invented floor plan: outer walls, four rooms, a corridor, doors */
function basePlan() {
  const g = new Uint8Array(W * H)
  const set = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = 1 }
  for (let x = 0; x < W; x++) { set(x, 0); set(x, H - 1) }
  for (let y = 0; y < H; y++) { set(0, y); set(W - 1, y) }
  for (let x = 0; x < W; x++) { if (x < 7 || (x > 9 && x < 32) || x > 34) { set(x, 9) } ; if (x < 4 || (x > 6 && x < 30) || x > 32) set(x, 16) }
  for (let y = 0; y < 9; y++) if (y !== 5 && y !== 6) set(22, y)
  for (let y = 16; y < H; y++) if (y !== 20 && y !== 21) set(20, y)
  // furniture
  for (const [x0, y0, w, h] of [[12, 3, 5, 2], [28, 5, 3, 2], [10, 19, 4, 3], [27, 18, 3, 4], [14, 12, 3, 1], [33, 12, 1, 2]]) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y)
  return g
}

export default function TourPlanner({ embed = false }: { embed?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const visible = useVisible(wrap, 0.1)
  const reduced = useReducedMotion()
  const [tool, setTool] = useState<Tool>('wall')
  const [algo, setAlgo] = useState<Algo>('astar')
  const [slow, setSlow] = useState(true)
  const [running, setRunning] = useState(!reduced)
  const [ui, setUi] = useState({ phase: 'idle' as Phase, explored: 0, length: 0, leg: 0, say: '', replans: 0, lastExplored: { astar: 0, dijkstra: 0 } })
  const S = useRef({ tool, algo, slow, running, visible })
  Object.assign(S.current, { tool, algo, slow, running, visible })
  const api = useRef<{ reset: () => void; clearWalls: () => void; kick: () => void }>({ reset: () => {}, clearWalls: () => {}, kick: () => {} })

  useEffect(() => { if (reduced) setRunning(false) }, [reduced])

  useEffect(() => {
    const c = cv.current!, ctx = c.getContext('2d')!
    const base = basePlan()
    const user = new Uint8Array(W * H) // walls drawn by the visitor
    const blocked = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || base[y * W + x] === 1 || user[y * W + x] === 1
    let visitors: { x: number; y: number; vx: number; a: number; b: number }[] = [
      { x: 14, y: 12, vx: 0, a: 0, b: 0 }, { x: 26, y: 13, vx: 0, a: 0, b: 0 },
    ].map((v, i) => ({ ...v, x: [11, 28][i], vx: [1.4, -1.1][i], a: [5, 24][i], b: [19, 40][i] }))
    const visitorAt = (x: number, y: number, pad = 0) => visitors.some((v) => Math.abs(Math.round(v.x) - x) <= pad && Math.abs(Math.round(v.y) - y) <= pad)

    // robot + tour
    let rx = STOPS[0].x, ry = STOPS[0].y, heading = 0, leg = 0, path: Pt[] = [], pi = 0
    let phase: Phase = 'idle', timer = 0, explored = 0, replans = 0, say = '', waitT = 0
    const lastExplored = { astar: 0, dijkstra: 0 }

    // incremental search state
    let gScore = new Float32Array(W * H), parent = new Int32Array(W * H), closed = new Uint8Array(W * H), openMark = new Uint8Array(W * H)
    let open: number[] = [], goal = 0, start = 0, searchAlgo: Algo = 'astar', avoidVisitors = false
    const oct = (a: number, b: number) => { const dx = Math.abs((a % W) - (b % W)), dy = Math.abs(Math.floor(a / W) - Math.floor(b / W)); return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy) }
    const f = (i: number) => gScore[i] + (searchAlgo === 'astar' ? oct(i, goal) * 1.0001 : 0)
    const beginSearch = (from: Pt, to: Pt, viaVisitors = false) => {
      gScore = new Float32Array(W * H).fill(Infinity); parent = new Int32Array(W * H).fill(-1); closed = new Uint8Array(W * H); openMark = new Uint8Array(W * H)
      start = from.y * W + from.x; goal = to.y * W + to.x; searchAlgo = S.current.algo; avoidVisitors = viaVisitors
      gScore[start] = 0; open = [start]; openMark[start] = 1; explored = 0; phase = 'search'
    }
    const stepSearch = (n: number) => {
      for (let k = 0; k < n; k++) {
        if (!open.length) { phase = 'stuck'; say = 'No route! Erase a wall to open a way.'; return }
        let bi = 0, bf = Infinity
        for (let i = 0; i < open.length; i++) { const v = f(open[i]); if (v < bf) { bf = v; bi = i } }
        const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop(); openMark[cur] = 0
        if (closed[cur]) continue
        closed[cur] = 1; explored++
        if (cur === goal) {
          const p: Pt[] = []; let i = cur; while (i !== -1) { p.push({ x: i % W, y: Math.floor(i / W) }); i = parent[i] }
          path = p.reverse(); pi = 0; phase = 'drive'
          lastExplored[searchAlgo] = explored
          return
        }
        const cx = cur % W, cy = Math.floor(cur / W)
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue
          const nx = cx + dx, ny = cy + dy
          if (blocked(nx, ny) || (avoidVisitors && visitorAt(nx, ny, 1))) continue
          if (dx && dy && (blocked(cx + dx, cy) || blocked(cx, cy + dy))) continue // no corner cutting
          const ni = ny * W + nx
          if (closed[ni]) continue
          const g = gScore[cur] + (dx && dy ? Math.SQRT2 : 1)
          if (g < gScore[ni]) { gScore[ni] = g; parent[ni] = cur; if (!openMark[ni]) { open.push(ni); openMark[ni] = 1 } }
        }
      }
    }
    const nextLeg = () => {
      if (leg >= STOPS.length - 1) { phase = 'done'; say = 'Tour complete. Draw new walls and start again!'; return }
      beginSearch({ x: Math.round(rx), y: Math.round(ry) }, STOPS[leg + 1])
    }
    const reset = () => { rx = STOPS[0].x; ry = STOPS[0].y; leg = 0; path = []; replans = 0; say = STOPS[0].line; phase = 'narrate'; timer = 1.6; closed = new Uint8Array(W * H); openMark = new Uint8Array(W * H) }
    const replan = (viaVisitors: boolean) => { replans++; beginSearch({ x: Math.round(rx), y: Math.round(ry) }, STOPS[leg + 1], viaVisitors) }
    api.current.reset = reset
    api.current.clearWalls = () => { user.fill(0); if (phase === 'drive' || phase === 'wait' || phase === 'stuck') replan(false) }

    // drawing on the map
    let cell = 10, ox = 0, oy = 0, painting = false, paintVal = 1
    const toCell = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: Math.floor(((e.clientX - r.left) * (c.width / r.width) - ox) / cell), y: Math.floor(((e.clientY - r.top) * (c.height / r.height) - oy) / cell) } }
    const paint = (e: PointerEvent) => {
      const { x, y } = toCell(e)
      if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1 || base[y * W + x]) return
      if (STOPS.some((s) => s.x === x && s.y === y) || (Math.round(rx) === x && Math.round(ry) === y)) return
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const xx = x + dx, yy = y + dy; if (xx < W - 1 && yy < H - 1 && !base[yy * W + xx] && !STOPS.some((s) => s.x === xx && s.y === yy)) user[yy * W + xx] = paintVal }
      // the current route is now blocked? replan from here
      if (paintVal && (phase === 'drive') && path.slice(pi).some((p) => user[p.y * W + p.x])) replan(false)
    }
    const down = (e: PointerEvent) => {
      const t = S.current.tool
      if (t === 'visitor') {
        const { x, y } = toCell(e); if (blocked(x, y)) return
        visitors.push({ x, y, vx: Math.random() < 0.5 ? 1.2 : -1.2, a: Math.max(1, x - 8), b: Math.min(W - 2, x + 8) })
        if (visitors.length > 6) visitors = visitors.slice(-6)
        return
      }
      painting = true; paintVal = t === 'erase' ? 0 : 1; c.setPointerCapture(e.pointerId); paint(e)
      if (phase === 'idle') { /* drawing before the tour starts is fine */ }
    }
    const move = (e: PointerEvent) => { if (painting) paint(e) }
    const up = () => { painting = false; if (paintVal === 0 && phase === 'stuck') replan(false) }
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)

    const size = () => {
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
      cell = Math.min(c.width / W, c.height / H); ox = (c.width - cell * W) / 2; oy = (c.height - cell * H) / 2
    }
    const ro = new ResizeObserver(size); ro.observe(c); size()

    let raf = 0, last = performance.now(), uiT = 0, t = 0
    say = STOPS[0].line; phase = 'narrate'; timer = 2
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt
      const live = S.current.running
      if (live) {
        // visitors stroll back and forth
        for (const v of visitors) {
          const nx = v.x + v.vx * dt
          if (nx < v.a || nx > v.b || blocked(Math.round(nx), Math.round(v.y))) v.vx *= -1; else v.x = nx
        }
        if (phase === 'search') stepSearch(S.current.slow ? 3 : 40)
        else if (phase === 'narrate') { timer -= dt; if (timer <= 0) nextLeg() }
        else if (phase === 'drive' || phase === 'wait') {
          const nxt = path[Math.min(pi + 1, path.length - 1)]
          // reactive layer: a person close ahead → stop and wait; if they stay, plan around them
          const ahead = path.slice(pi + 1, pi + 4).some((p) => visitorAt(p.x, p.y, 0))
          if (ahead) {
            if (phase !== 'wait') { phase = 'wait'; waitT = 0; say = 'Excuse me! Waiting for a visitor to pass…' }
            waitT += dt
            if (waitT > 1.4) { say = 'Rerouting around the visitor.'; replan(true) }
          } else {
            if (phase === 'wait') { phase = 'drive'; say = `Heading to ${STOPS[leg + 1].name}.` }
            const sp = 5.5 * dt
            const dx = nxt.x - rx, dy = nxt.y - ry, d = Math.hypot(dx, dy)
            if (d > 0.001) heading = Math.atan2(dy, dx)
            if (d <= sp) { rx = nxt.x; ry = nxt.y; pi++ } else { rx += (dx / d) * sp; ry += (dy / d) * sp }
            if (pi >= path.length - 1) { leg++; phase = 'narrate'; timer = 2.2; say = `${STOPS[leg].name}: ${STOPS[leg].line}` }
          }
        }
      }
      draw()
      uiT += dt
      if (uiT > 0.15) { uiT = 0; setUi({ phase, explored, length: path.length ? +(pathLen() * 0.5).toFixed(1) : 0, leg, say, replans, lastExplored: { ...lastExplored } }) }
      if (S.current.visible) raf = requestAnimationFrame(frame); else raf = 0
    }
    const pathLen = () => { let L = 0; for (let i = 1; i < path.length; i++) L += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); return L }

    const draw = () => {
      const cw = cell
      ctx.fillStyle = '#121822'; ctx.fillRect(0, 0, c.width, c.height)
      ctx.save(); ctx.translate(ox, oy)
      // grid
      ctx.strokeStyle = 'rgba(169,200,221,.07)'; ctx.lineWidth = 1
      for (let x = 0; x <= W; x++) { ctx.beginPath(); ctx.moveTo(x * cw, 0); ctx.lineTo(x * cw, H * cw); ctx.stroke() }
      for (let y = 0; y <= H; y++) { ctx.beginPath(); ctx.moveTo(0, y * cw); ctx.lineTo(W * cw, y * cw); ctx.stroke() }
      // search: closed and open sets
      for (let i = 0; i < W * H; i++) {
        if (closed[i]) { ctx.fillStyle = searchAlgo === 'astar' ? 'rgba(127,209,160,.20)' : 'rgba(140,195,234,.20)'; ctx.fillRect((i % W) * cw, Math.floor(i / W) * cw, cw, cw) }
        else if (openMark[i]) { ctx.fillStyle = 'rgba(241,198,107,.55)'; ctx.fillRect((i % W) * cw + cw * 0.2, Math.floor(i / W) * cw + cw * 0.2, cw * 0.6, cw * 0.6) }
      }
      // walls
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x
        if (base[i]) { ctx.fillStyle = '#d9d4c8'; ctx.fillRect(x * cw, y * cw, cw + 0.5, cw + 0.5) }
        else if (user[i]) { ctx.fillStyle = '#ff7a66'; ctx.fillRect(x * cw + 1, y * cw + 1, cw - 2, cw - 2) }
      }
      // path
      if (path.length > 1 && (phase === 'drive' || phase === 'wait' || phase === 'narrate')) {
        ctx.strokeStyle = '#7fd1a0'; ctx.lineWidth = Math.max(2, cw * 0.22); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.setLineDash([cw * 0.5, cw * 0.35]); ctx.lineDashOffset = -t * cw * 2
        ctx.beginPath(); ctx.moveTo(rx * cw + cw / 2, ry * cw + cw / 2)
        for (let i = pi + 1; i < path.length; i++) ctx.lineTo(path[i].x * cw + cw / 2, path[i].y * cw + cw / 2)
        ctx.stroke(); ctx.setLineDash([])
      }
      // stops
      STOPS.forEach((s, i) => {
        const x = s.x * cw + cw / 2, y = s.y * cw + cw / 2, done = i <= leg, next = i === leg + 1
        ctx.fillStyle = done ? 'rgba(127,209,160,.25)' : next ? 'rgba(241,198,107,.3)' : 'rgba(255,255,255,.08)'
        ctx.beginPath(); ctx.arc(x, y, cw * (next ? 1.3 + Math.sin(t * 4) * 0.15 : 1.1), 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = done ? '#7fd1a0' : next ? '#f1c66b' : '#a3aab6'
        ctx.font = `600 ${Math.round(cw * 0.9)}px "JetBrains Mono", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(String(i + 1), x, y)
        ctx.font = `500 ${Math.round(cw * 0.85)}px "Source Sans 3", sans-serif`; ctx.fillStyle = '#ece8df'
        ctx.fillText(s.name, x, y + (s.y < H / 2 ? cw * 2 : -cw * 2))
      })
      // visitors
      for (const v of visitors) {
        const x = v.x * cw + cw / 2, y = v.y * cw + cw / 2
        ctx.fillStyle = 'rgba(208,162,90,.25)'; ctx.beginPath(); ctx.arc(x, y, cw * 1.2, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#e0b24c'; ctx.beginPath(); ctx.arc(x, y, cw * 0.55, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#5a4520'; ctx.beginPath(); ctx.arc(x, y - cw * 0.1, cw * 0.22, 0, Math.PI * 2); ctx.fill()
      }
      // robot with a sensing fan
      const x = rx * cw + cw / 2, y = ry * cw + cw / 2
      const fan = ctx.createRadialGradient(x, y, 0, x, y, cw * 4)
      fan.addColorStop(0, phase === 'wait' ? 'rgba(255,122,102,.35)' : 'rgba(127,209,160,.3)'); fan.addColorStop(1, 'rgba(127,209,160,0)')
      ctx.fillStyle = fan; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, cw * 4, heading - 0.5, heading + 0.5); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#2a2f38'; ctx.strokeStyle = '#ece8df'; ctx.lineWidth = Math.max(1.5, cw * 0.12)
      ctx.beginPath(); ctx.arc(x, y, cw * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.strokeStyle = phase === 'wait' ? '#ff7a66' : '#7fd1a0'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(heading) * cw * 0.85, y + Math.sin(heading) * cw * 0.85); ctx.stroke()
      // narration bubble
      if (say && (phase === 'narrate' || phase === 'wait' || phase === 'stuck' || phase === 'done')) {
        ctx.font = `500 ${Math.round(cw * 0.95)}px "Source Sans 3", sans-serif`
        const tw = ctx.measureText(say).width + cw * 2.2, bh = cw * 2
        let bx = x - tw / 2; bx = Math.max(cw * 0.3, Math.min(W * cw - tw - cw * 0.3, bx))
        const by = ry < 5 ? y + cw * 1.6 : y - cw * 1.6 - bh
        ctx.fillStyle = 'rgba(15,20,28,.92)'; ctx.strokeStyle = phase === 'wait' || phase === 'stuck' ? '#ff7a66' : '#7fd1a0'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.roundRect(bx, by, tw, bh, cw * 0.6); ctx.fill(); ctx.stroke()
        ctx.fillStyle = '#ece8df'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
        ctx.fillText((phase === 'narrate' ? '♪ ' : '') + say, bx + cw * 0.8, by + bh / 2)
      }
      ctx.restore()
    }

    raf = requestAnimationFrame(frame)
    api.current.kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up) }
  }, [])

  useEffect(() => { if (visible) api.current.kick() }, [visible])

  const PH: Record<Phase, string> = { idle: 'Ready', search: algo === 'astar' ? 'Searching (A*)…' : 'Searching (Dijkstra)…', drive: 'Driving', narrate: 'Narrating', wait: 'Waiting', stuck: 'Blocked', done: 'Tour complete' }
  const le = ui.lastExplored
  return (
    <div className={`planner ${embed ? 'embed' : ''}`} ref={wrap}>
      <div className="sim-bar">
        <div className="seg dark" role="group" aria-label="Drawing tool">
          <button aria-pressed={tool === 'wall'} onClick={() => setTool('wall')}>Draw walls</button>
          <button aria-pressed={tool === 'erase'} onClick={() => setTool('erase')}>Erase</button>
          <button aria-pressed={tool === 'visitor'} onClick={() => setTool('visitor')}>Add visitor</button>
        </div>
        <div className="seg dark" role="group" aria-label="Search algorithm">
          <button aria-pressed={algo === 'astar'} onClick={() => setAlgo('astar')}>A*</button>
          <button aria-pressed={algo === 'dijkstra'} onClick={() => setAlgo('dijkstra')}>Dijkstra</button>
        </div>
        <div className="seg dark" role="group" aria-label="Search speed">
          <button aria-pressed={slow} onClick={() => setSlow(true)}>Watch the search</button>
          <button aria-pressed={!slow} onClick={() => setSlow(false)}>Fast</button>
        </div>
        <div className="sim-bar-r">
          <button className="ghost dark" onClick={() => api.current.clearWalls()}>Clear my walls</button>
          <button className="ghost dark" onClick={() => { api.current.reset(); setRunning(true) }}>Restart tour</button>
          <button className="ghost dark" onClick={() => setRunning(!running)} aria-pressed={running}>{running ? 'Pause' : 'Play'}</button>
        </div>
      </div>
      <div className="planner-stage">
        <canvas ref={cv} className={`planner-canvas tool-${tool}`} role="img" aria-label="Top-down floor plan with four numbered tour stops. A robot plans a route with A* and drives it; drawn walls and visitors make it wait or replan." />
        <span className={`sim-status ${ui.phase === 'stuck' ? 'lost' : ui.phase === 'wait' ? 'degraded' : 'tracking'}`}><i />{PH[ui.phase]}{ui.phase !== 'done' && STOPS[ui.leg + 1] ? ` · next: ${STOPS[ui.leg + 1].name}` : ''}</span>
        <span className="planner-tip mono">{tool === 'visitor' ? 'click to add a visitor' : tool === 'erase' ? 'drag to erase your walls' : 'drag on the map to draw walls'}</span>
      </div>
      <div className="planner-stats">
        <div><b className="mono">{ui.explored}</b><span>cells explored in this search</span></div>
        <div><b className="mono">{ui.length} m</b><span>route length (0.5 m cells)</span></div>
        <div><b className="mono">{ui.replans}</b><span>replans</span></div>
        <div className="cmp"><span>Last search, cells explored</span>
          <div className="cmp-row"><em>A*</em><i style={{ width: `${Math.min(100, (le.astar / Math.max(le.astar, le.dijkstra, 1)) * 100)}%` }} className="c-a" /><b className="mono">{le.astar || '—'}</b></div>
          <div className="cmp-row"><em>Dijkstra</em><i style={{ width: `${Math.min(100, (le.dijkstra / Math.max(le.astar, le.dijkstra, 1)) * 100)}%` }} className="c-d" /><b className="mono">{le.dijkstra || '—'}</b></div>
        </div>
      </div>
      <p className="note"><b>An illustration of the ideas, not the robot’s code.</b> The floor plan, stops, visitors and narration are invented. A* uses the distance to the goal as a guide, so it explores far fewer cells than Dijkstra and still finds a shortest route. Switch algorithms and restart the tour to compare.</p>
    </div>
  )
}
