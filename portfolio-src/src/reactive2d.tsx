/*
 * Reactive TurtleBot — an interactive, ILLUSTRATIVE re-creation of the coursework idea:
 * behaviours in priority order (halt on bumper › keyboard teleop › escape › avoid ›
 * random turn › drive forward) while a laser builds an occupancy-grid map.
 * Drop or drag boxes, take over with the keyboard, and watch which behaviour wins.
 *
 * The arena, sensor and timings are invented. The real coursework ran in Gazebo with
 * ROS Melodic and slam_gmapping, which also estimates the robot's pose; here the map is
 * built from the robot's true pose to keep the idea visible.
 */
import { useEffect, useRef, useState } from 'react'
import { useReducedMotion, useVisible } from './lib'

const AW = 10, AH = 6           // arena, metres
const RES = 0.1, MW = AW / RES, MH = AH / RES
const RAYS = 31, FOV = (58 * Math.PI) / 180, RANGE = 3.5, RAD = 0.18
type B = 'halt' | 'teleop' | 'escape' | 'avoid' | 'random' | 'forward'
const BEHAVIOURS: [B, string, string][] = [
  ['halt', 'Halt', 'bumper pressed'],
  ['teleop', 'Keyboard teleop', 'a key is held'],
  ['escape', 'Escape', 'boxed in on both sides'],
  ['avoid', 'Avoid', 'obstacle ahead on one side'],
  ['random', 'Random turn', 'after every metre'],
  ['forward', 'Drive forward', 'default'],
]
type Box = { x: number; y: number; w: number; h: number }

function rayBox(ox: number, oy: number, dx: number, dy: number, b: Box) {
  // slab method
  let t0 = 0, t1 = RANGE
  for (const [o, d, lo, hi] of [[ox, dx, b.x, b.x + b.w], [oy, dy, b.y, b.y + b.h]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return Infinity; continue }
    let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a]
    t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return Infinity
  }
  return t0 > 0 ? t0 : Infinity
}
const circleHits = (x: number, y: number, r: number, b: Box) => { const cx = Math.max(b.x, Math.min(x, b.x + b.w)), cy = Math.max(b.y, Math.min(y, b.y + b.h)); return (x - cx) ** 2 + (y - cy) ** 2 < r * r }

export default function Reactive2D({ embed = false }: { embed?: boolean }) {
  const worldC = useRef<HTMLCanvasElement>(null)
  const mapC = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const visible = useVisible(wrap, 0.1)
  const reduced = useReducedMotion()
  const [running, setRunning] = useState(!reduced)
  const [fast, setFast] = useState(false)
  const [ui, setUi] = useState({ active: 'forward' as B, mapped: 0, bumps: 0, dist: 0 })
  const S = useRef({ running, fast, visible, keys: { f: 0, b: 0, l: 0, r: 0 } as Record<'f' | 'b' | 'l' | 'r', number> })
  Object.assign(S.current, { running, fast, visible })
  const api = useRef({ resetMap: () => {}, kick: () => {} })

  useEffect(() => { if (reduced) setRunning(false) }, [reduced])

  useEffect(() => {
    const el = stage.current!
    const map: Record<string, 'f' | 'b' | 'l' | 'r'> = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }
    const down = (e: KeyboardEvent) => { const k = map[e.code]; if (k) { e.preventDefault(); S.current.keys[k] = 1; if (!S.current.running) setRunning(true) } }
    const up = (e: KeyboardEvent) => { const k = map[e.code]; if (k) { e.preventDefault(); S.current.keys[k] = 0 } }
    const blur = () => { S.current.keys = { f: 0, b: 0, l: 0, r: 0 } }
    el.addEventListener('keydown', down); el.addEventListener('keyup', up); el.addEventListener('blur', blur)
    return () => { el.removeEventListener('keydown', down); el.removeEventListener('keyup', up); el.removeEventListener('blur', blur) }
  }, [])

  useEffect(() => {
    const wc = worldC.current!, mc = mapC.current!, wx = wc.getContext('2d')!, mx = mc.getContext('2d')!
    const walls: Box[] = [{ x: -1, y: -1, w: AW + 2, h: 1 }, { x: -1, y: AH, w: AW + 2, h: 1 }, { x: -1, y: 0, w: 1, h: AH }, { x: AW, y: 0, w: 1, h: AH }]
    let boxes: Box[] = [
      { x: 2.2, y: 1.0, w: 0.6, h: 1.6 }, { x: 4.6, y: 3.4, w: 1.4, h: 0.5 }, { x: 6.8, y: 0.8, w: 0.5, h: 1.2 },
      { x: 7.6, y: 3.8, w: 1.0, h: 1.0 }, { x: 3.6, y: 4.6, w: 0.5, h: 0.6 }, { x: 0.0, y: 2.8, w: 1.2, h: 0.25 }, { x: 5.2, y: 0.0, w: 0.25, h: 1.6 },
    ]
    const all = () => walls.concat(boxes)
    const logodds = new Float32Array(MW * MH)
    const visits: { x: number; y: number }[] = []
    let x = 1.0, y = 1.0, th = 0.4, v = 0, w = 0, active: B = 'forward', haltT = 0, turnLeft = 0, turnRate = 0, odo = 0, bumps = 0, total = 0
    const ranges = new Float32Array(RAYS)
    api.current.resetMap = () => { logodds.fill(0); visits.length = 0 }

    const scan = () => {
      for (let i = 0; i < RAYS; i++) {
        const a = th - FOV / 2 + (i / (RAYS - 1)) * FOV, dx = Math.cos(a), dy = Math.sin(a)
        let best = RANGE
        for (const b of all()) { const t = rayBox(x, y, dx, dy, b); if (t < best) best = t }
        ranges[i] = best
        // occupancy update along the beam (Bresenham on the grid)
        let cx = Math.floor(x / RES), cy = Math.floor(y / RES)
        const ex = Math.floor((x + dx * best) / RES), ey = Math.floor((y + dy * best) / RES)
        const sx = Math.sign(ex - cx), sy = Math.sign(ey - cy), ddx = Math.abs(ex - cx), ddy = -Math.abs(ey - cy)
        let err = ddx + ddy
        for (let n = 0; n < 200; n++) {
          if (cx === ex && cy === ey) break
          if (cx >= 0 && cy >= 0 && cx < MW && cy < MH) logodds[cy * MW + cx] = Math.max(-4, logodds[cy * MW + cx] - 0.35)
          const e2 = 2 * err; if (e2 >= ddy) { err += ddy; cx += sx } if (e2 <= ddx) { err += ddx; cy += sy }
        }
        if (best < RANGE && ex >= 0 && ey >= 0 && ex < MW && ey < MH) logodds[ey * MW + ex] = Math.min(4, logodds[ey * MW + ex] + 0.9)
      }
    }
    const sector = (a: number, b: number) => { let m = RANGE; for (let i = a; i < b; i++) m = Math.min(m, ranges[i]); return m }

    const step = (dt: number) => {
      scan()
      const left = sector(Math.floor(RAYS * 0.55), RAYS), right = sector(0, Math.floor(RAYS * 0.45)), front = sector(Math.floor(RAYS * 0.3), Math.floor(RAYS * 0.7))
      const K = S.current.keys, teleop = K.f || K.b || K.l || K.r
      // highest-priority behaviour whose trigger fires wins
      if (haltT > 0) { active = 'halt'; haltT -= dt; v = 0; w = 0 }
      else if (teleop) { active = 'teleop'; v = (K.f - K.b) * 0.45; w = (K.l - K.r) * 1.8; turnLeft = 0 }
      else if (turnLeft > 0) { turnLeft -= Math.abs(turnRate) * dt; v = active === 'random' ? 0.15 : 0; w = turnRate }
      else if (left < 0.45 && right < 0.45) { active = 'escape'; turnRate = 2.2 * (Math.random() < 0.5 ? 1 : -1); turnLeft = Math.PI + (Math.random() - 0.5) * 1.0 }
      else if (front < 0.75) { active = 'avoid'; turnRate = left > right ? 1.6 : -1.6; turnLeft = 0.35 + Math.random() * 0.4 }
      else if (odo > 1) { active = 'random'; odo = 0; turnRate = (Math.random() < 0.5 ? 1 : -1) * 1.2; turnLeft = (Math.random() * 15 * Math.PI) / 180 + 0.05 }
      else { active = 'forward'; v = 0.4; w = 0 }
      // integrate, with a bumper
      const nx = x + Math.cos(th) * v * dt, ny = y + Math.sin(th) * v * dt
      if (all().some((b) => circleHits(nx, ny, RAD, b))) { if (v !== 0 && active !== 'halt') { bumps++; haltT = 0.6; active = 'halt' } v = 0 }
      else { const d = Math.hypot(nx - x, ny - y); x = nx; y = ny; odo += d; total += d }
      th += w * dt
      if (!visits.length || Math.hypot(visits[visits.length - 1].x - x, visits[visits.length - 1].y - y) > 0.05) { visits.push({ x, y }); if (visits.length > 3000) visits.shift() }
    }

    // interaction: click to add a box, drag to move it, double-click to remove
    let drag: Box | null = null, gx = 0, gy = 0
    const toW = (e: PointerEvent) => { const r = wc.getBoundingClientRect(); return { px: ((e.clientX - r.left) / r.width) * AW, py: ((e.clientY - r.top) / r.height) * AH } }
    const down = (e: PointerEvent) => {
      stage.current?.focus({ preventScroll: true })
      const { px, py } = toW(e)
      drag = boxes.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null
      if (drag) { gx = px - drag.x; gy = py - drag.y; wc.setPointerCapture(e.pointerId) }
      else if (Math.hypot(px - x, py - y) > 0.5) { boxes.push({ x: px - 0.25, y: py - 0.25, w: 0.5, h: 0.5 }); if (boxes.length > 16) boxes.shift() }
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      const { px, py } = toW(e), ox0 = drag.x, oy0 = drag.y
      drag.x = Math.max(0, Math.min(AW - drag.w, px - gx)); drag.y = Math.max(0, Math.min(AH - drag.h, py - gy))
      if (circleHits(x, y, RAD + 0.02, drag)) { drag.x = ox0; drag.y = oy0 } // never drop a box on the robot
    }
    const up = () => { drag = null }
    const dbl = (e: MouseEvent) => { const r = wc.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * AW, py = ((e.clientY - r.top) / r.height) * AH; boxes = boxes.filter((b) => !(px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h)) }
    wc.addEventListener('pointerdown', down); wc.addEventListener('pointermove', move); wc.addEventListener('pointerup', up); wc.addEventListener('dblclick', dbl)

    const size = () => { for (const c of [wc, mc]) { const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr) } }
    const ro = new ResizeObserver(size); ro.observe(wc); ro.observe(mc); size()

    const img = mx.createImageData(MW, MH), off = document.createElement('canvas'); off.width = MW; off.height = MH; const ox = off.getContext('2d')!
    const drawWorld = () => {
      const s = wc.width / AW
      wx.fillStyle = '#e9e4d8'; wx.fillRect(0, 0, wc.width, wc.height)
      wx.strokeStyle = 'rgba(29,36,48,.06)'; wx.lineWidth = 1
      for (let i = 0; i <= AW * 2; i++) { wx.beginPath(); wx.moveTo(i * s / 2, 0); wx.lineTo(i * s / 2, wc.height); wx.stroke() }
      for (let i = 0; i <= AH * 2; i++) { wx.beginPath(); wx.moveTo(0, i * s / 2); wx.lineTo(wc.width, i * s / 2); wx.stroke() }
      // laser beams
      for (let i = 0; i < RAYS; i++) {
        const a = th - FOV / 2 + (i / (RAYS - 1)) * FOV
        wx.strokeStyle = ranges[i] < RANGE ? 'rgba(180,81,63,.35)' : 'rgba(35,80,111,.15)'
        wx.beginPath(); wx.moveTo(x * s, y * s); wx.lineTo((x + Math.cos(a) * ranges[i]) * s, (y + Math.sin(a) * ranges[i]) * s); wx.stroke()
        if (ranges[i] < RANGE) { wx.fillStyle = '#b4513f'; wx.beginPath(); wx.arc((x + Math.cos(a) * ranges[i]) * s, (y + Math.sin(a) * ranges[i]) * s, 2.5, 0, Math.PI * 2); wx.fill() }
      }
      for (const b of boxes) { wx.fillStyle = '#b98a3e'; wx.fillRect(b.x * s, b.y * s, b.w * s, b.h * s); wx.strokeStyle = '#7d5c28'; wx.lineWidth = 2; wx.strokeRect(b.x * s, b.y * s, b.w * s, b.h * s) }
      wx.strokeStyle = '#1d2430'; wx.lineWidth = 6; wx.strokeRect(0, 0, wc.width, wc.height)
      // robot
      wx.fillStyle = active === 'halt' ? '#b4513f' : '#1d2430'; wx.beginPath(); wx.arc(x * s, y * s, RAD * s, 0, Math.PI * 2); wx.fill()
      wx.strokeStyle = '#f7f4ee'; wx.lineWidth = 3; wx.beginPath(); wx.moveTo(x * s, y * s); wx.lineTo((x + Math.cos(th) * RAD) * s, (y + Math.sin(th) * RAD) * s); wx.stroke()
      if (active === 'halt') { wx.strokeStyle = '#b4513f'; wx.lineWidth = 2; wx.beginPath(); wx.arc(x * s, y * s, RAD * s * 1.8, 0, Math.PI * 2); wx.stroke() }
    }
    const drawMap = () => {
      let known = 0
      for (let i = 0; i < MW * MH; i++) {
        const l = logodds[i], p = 1 - 1 / (1 + Math.exp(l))
        const c = Math.abs(l) < 0.05 ? 128 : Math.round(255 * (1 - p))
        if (Math.abs(l) >= 0.05) known++
        img.data[i * 4] = Math.abs(l) < 0.05 ? 58 : c * 0.95; img.data[i * 4 + 1] = Math.abs(l) < 0.05 ? 66 : c; img.data[i * 4 + 2] = Math.abs(l) < 0.05 ? 80 : c * 0.92; img.data[i * 4 + 3] = 255
      }
      ox.putImageData(img, 0, 0)
      mx.imageSmoothingEnabled = false; mx.drawImage(off, 0, 0, mc.width, mc.height)
      const s = mc.width / AW
      mx.strokeStyle = 'rgba(184,105,62,.9)'; mx.lineWidth = 2; mx.beginPath()
      visits.forEach((p, i) => (i ? mx.lineTo(p.x * s, p.y * s) : mx.moveTo(p.x * s, p.y * s))); mx.stroke()
      mx.fillStyle = '#b8693e'; mx.beginPath(); mx.arc(x * s, y * s, 5, 0, Math.PI * 2); mx.fill()
      return known / (MW * MH)
    }

    let raf = 0, last = performance.now(), uiT = 0, mapped = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      if (S.current.running) { const n = S.current.fast ? 3 : 1; for (let i = 0; i < n; i++) step(dt) } else scan()
      drawWorld(); mapped = drawMap()
      uiT += dt
      if (uiT > 0.12) { uiT = 0; setUi({ active, mapped, bumps, dist: total }) }
      if (S.current.visible) raf = requestAnimationFrame(frame); else raf = 0
    }
    raf = requestAnimationFrame(frame)
    api.current.kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); wc.removeEventListener('pointerdown', down); wc.removeEventListener('pointermove', move); wc.removeEventListener('pointerup', up); wc.removeEventListener('dblclick', dbl) }
  }, [])

  useEffect(() => { if (visible) api.current.kick() }, [visible])

  return (
    <div className={`reactive ${embed ? 'embed' : ''}`} ref={wrap}>
      <div className="reactive-grid" ref={stage} tabIndex={0} aria-label="Reactive robot demo. Focus here and hold the arrow keys to take over (keyboard teleop).">
        <figure className="r-view">
          <canvas ref={worldC} className="r-world" role="img" aria-label="Top-down arena with boxes. The robot sweeps a fan of laser beams; red dots mark where they hit. Click to add a box, drag to move one, double-click to remove." />
          <figcaption><b>The world</b><span className="mono">click: add box · drag: move · double-click: remove</span></figcaption>
        </figure>
        <figure className="r-view">
          <canvas ref={mapC} className="r-map" role="img" aria-label="The occupancy-grid map the robot is building: grey is unknown, light is free space, dark is obstacles; the copper line is its path." />
          <figcaption><b>What the robot has mapped</b><span className="mono">{Math.round(ui.mapped * 100)}% of the arena known</span></figcaption>
        </figure>
        <aside className="r-stack" aria-label="Behaviour priority">
          <p className="sim-h">Behaviours, highest priority first</p>
          <ol>
            {BEHAVIOURS.map(([k, name, when], i) => (
              <li key={k} className={ui.active === k ? 'on' : BEHAVIOURS.findIndex((b) => b[0] === ui.active) < i ? 'suppressed' : ''}>
                <span className="mono">{i + 1}</span><b>{name}</b><small>{when}</small>
              </li>
            ))}
          </ol>
          <p className="r-keys">Hold <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> to take over: teleop outranks everything except the bumper.</p>
          <div className="r-ctl">
            <button className="ghost dark" onClick={() => setRunning(!running)} aria-pressed={running}>{running ? 'Pause' : 'Play'}</button>
            <button className="ghost dark" onClick={() => setFast(!fast)} aria-pressed={fast}>{fast ? '3×' : '1×'}</button>
            <button className="ghost dark" onClick={() => api.current.resetMap()}>Wipe map</button>
          </div>
          <p className="mono r-count">bumps {ui.bumps} · driven {ui.dist.toFixed(1)} m</p>
        </aside>
      </div>
      <p className="note"><b>An illustration, not the coursework code.</b> The arena and sensor are invented. The behaviour order follows the repository README; the real robot mapped with slam_gmapping in Gazebo, which also estimates its own pose, whereas this map uses the true pose to keep the idea visible.</p>
    </div>
  )
}
