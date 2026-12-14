import { useEffect, useRef, useState } from 'react'
import type { Media } from './data/projects'
import { useReducedMotion, useVisible } from './lib'

/* ======================================================================
   Slideshow — crossfading Ken Burns over the project's own images.
   Pauses when off screen or on hover; static under reduced motion.
   ====================================================================== */
export function Slideshow({ items, interval = 3600, className = '', onOpen, label }: { items: Media[]; interval?: number; className?: string; onOpen?: (i: number) => void; label?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const visible = useVisible(box, 0.2)
  const reduced = useReducedMotion()
  const [i, setI] = useState(0)
  const [hover, setHover] = useState(false)
  const run = visible && !reduced && !hover && items.length > 1
  useEffect(() => { if (!run) return; const id = setInterval(() => setI((x) => (x + 1) % items.length), interval); return () => clearInterval(id) }, [run, interval, items.length])
  if (!items.length) return null
  return (
    <div className={`slideshow ${run ? 'run' : ''} ${className}`} ref={box} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} aria-roledescription="slideshow" aria-label={label}>
      {items.map((m, k) => (
        <img key={m.src} src={m.src} alt={k === i ? m.alt : ''} aria-hidden={k !== i} className={`kb kb${k % 4} ${k === i ? 'on' : ''}`} loading={k < 2 ? 'eager' : 'lazy'} />
      ))}
      <div className="ss-cap">
        <span>{items[i].caption}</span>
        {items.length > 1 && <span className="ss-dots" role="tablist" aria-label="Choose image">{items.map((m, k) => <button key={m.src} role="tab" aria-selected={k === i} aria-label={`Image ${k + 1}`} onClick={() => setI(k)} />)}</span>}
      </div>
      {onOpen && <button className="ss-open" onClick={() => onOpen(i)} aria-label={`Enlarge: ${items[i].caption}`}>⤢</button>}
      {run && <span key={i} className="ss-progress" style={{ animationDuration: interval + 'ms' }} aria-hidden="true" />}
    </div>
  )
}

/* ======================================================================
   Motif — decorative generative animation for projects that have no
   authentic image yet. Purely illustrative: it shows no data.
   ====================================================================== */
export type MotifKind = 'waves' | 'grid' | 'rings' | 'scan' | 'smoke' | 'radar'
const MOTIF: Record<string, MotifKind> = {
  'surgical-smoke': 'smoke', 'shape-growth': 'scan', pace: 'grid', 'privatemap-bench': 'grid', 'fair-vr': 'rings',
  'evidence-tribunal': 'rings', 'roboagent-guard': 'rings', 'smart-tourbot': 'grid', 'reactive-turtlebot': 'grid',
  'heritage-digitization': 'scan', 'radar-slam-article': 'radar', 'adaptive-slam': 'waves',
}
export const motifFor = (id: string): MotifKind => MOTIF[id] || 'waves'

function seeded(n: number) { let x = Math.sin(n * 9301 + 49297) * 233280; return () => { x = Math.sin(x) * 10000; return x - Math.floor(x) } }

export function Motif({ id, kind = motifFor(id), className = '', tone = 'dark' }: { id: string; kind?: MotifKind; className?: string; tone?: 'dark' | 'green' }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const visible = useVisible(cv, 0.05)
  const reduced = useReducedMotion()
  useEffect(() => {
    const c = cv.current; if (!c) return
    const ctx = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let W = 0, H = 0
    const size = () => { const r = c.getBoundingClientRect(); W = r.width; H = r.height; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size()
    let looping = false
    const ro = new ResizeObserver(() => { size(); if (!looping) requestAnimationFrame((n) => draw(n)) })
    ro.observe(c)
    const rnd = seeded(id.length * 31 + id.charCodeAt(0))
    const ink = 'rgba(235,231,220,', acc = tone === 'green' ? 'rgba(169,200,221,' : 'rgba(208,138,92,'
    const parts = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd(), r: 6 + rnd() * 26, s: 0.2 + rnd() * 0.8, p: rnd() * 6 }))
    const cells = 14
    const path: [number, number][] = []; { let x = 0, y = Math.floor(rnd() * 6) + 2; path.push([x, y]); while (x < cells - 1) { if (rnd() < 0.6) x++; else y = Math.max(1, Math.min(8, y + (rnd() < 0.5 ? -1 : 1))); path.push([x, y]) } }
    const path2: [number, number][] = path.map(([x, y], k) => [x, Math.max(1, Math.min(8, y + (k > 3 && k < path.length - 3 ? 2 : 0)))])
    let raf = 0
    const t0 = performance.now()
    const draw = (now: number) => {
      const t = reduced ? 4 : Math.max(0, now - t0) / 1000
      ctx.clearRect(0, 0, W, H)
      if (kind === 'waves') {
        for (let k = 0; k < 9; k++) {
          ctx.beginPath()
          for (let x = 0; x <= W; x += 6) {
            const y = H * (0.18 + k * 0.08) + Math.sin(x * 0.012 + t * (0.6 + k * 0.07) + k) * 10 * (1 + Math.sin(t * 0.5 + k)) + (k === 4 ? Math.max(0, Math.sin(x * 0.05 - t * 3)) ** 8 * -36 : 0)
            x ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
          }
          ctx.strokeStyle = k === 4 ? acc + '.95)' : ink + (0.1 + k * 0.025) + ')'; ctx.lineWidth = k === 4 ? 2 : 1; ctx.stroke()
        }
      } else if (kind === 'grid') {
        const g = Math.min(W / cells, H / 10)
        const ox = (W - g * cells) / 2, oy = (H - g * 10) / 2
        ctx.strokeStyle = ink + '.08)'
        for (let i = 0; i <= cells; i++) { ctx.beginPath(); ctx.moveTo(ox + i * g, oy); ctx.lineTo(ox + i * g, oy + 10 * g); ctx.stroke() }
        for (let j = 0; j <= 10; j++) { ctx.beginPath(); ctx.moveTo(ox, oy + j * g); ctx.lineTo(ox + cells * g, oy + j * g); ctx.stroke() }
        const prog = (t * 3) % (path.length + 8)
        ;[[path2, ink + '.45)'], [path, acc + '.95)']].forEach(([pp, col]) => {
          const P = pp as [number, number][]
          ctx.beginPath(); ctx.strokeStyle = col as string; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'
          for (let k = 0; k < Math.min(P.length, prog); k++) { const [x, y] = P[k]; const X = ox + (x + 0.5) * g, Y = oy + (y + 0.5) * g; k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y) }
          ctx.stroke()
        })
        const k = Math.min(path.length - 1, Math.floor(prog)); const [hx, hy] = path[k]
        ctx.fillStyle = acc + '1)'; ctx.beginPath(); ctx.arc(ox + (hx + 0.5) * g, oy + (hy + 0.5) * g, 5, 0, 7); ctx.fill()
      } else if (kind === 'rings') {
        const cx = W / 2, cy = H / 2
        for (let k = 0; k < 5; k++) {
          const r = ((t * 22 + k * 34) % 170) + 10
          ctx.strokeStyle = ink + Math.max(0, 0.5 - r / 360) + ')'; ctx.lineWidth = 1.5
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke()
        }
        for (let k = 0; k < 5; k++) {
          const a = t * 0.5 + (k * Math.PI * 2) / 5
          const on = Math.sin(t * 1.3 + k) > 0.2
          ctx.fillStyle = on ? acc + '1)' : ink + '.35)'
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 64, cy + Math.sin(a) * 64, on ? 6 : 4, 0, 7); ctx.fill()
        }
        ctx.fillStyle = ink + '.9)'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7); ctx.fill()
      } else if (kind === 'scan') {
        const n = 260
        const sy = (Math.sin(t * 0.8) * 0.5 + 0.5) * H
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 * 7 + t * 0.15
          const h = k / n
          const rad = (0.08 + 0.22 * Math.sin(h * Math.PI)) * Math.min(W, H) * 1.2
          const x = W / 2 + Math.cos(a) * rad, y = H * 0.9 - h * H * 0.8
          const near = Math.abs(y - sy) < 14
          ctx.fillStyle = near ? acc + '1)' : ink + (0.15 + 0.35 * ((Math.sin(a) + 1) / 2)) + ')'
          ctx.fillRect(x, y, near ? 3 : 2, near ? 3 : 2)
        }
        ctx.strokeStyle = acc + '.7)'; ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke()
      } else if (kind === 'smoke') {
        for (const p of parts) {
          const x = ((p.x + t * 0.02 * p.s) % 1.2 - 0.1) * W, y = (p.y - ((t * 0.03 * p.s) % 1.4) + 1.4) % 1.4 * H - 0.2 * H
          const g = ctx.createRadialGradient(x, y, 0, x, y, p.r * 2)
          g.addColorStop(0, ink + (0.07 + 0.05 * Math.sin(t + p.p)) + ')'); g.addColorStop(1, ink + '0)')
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, p.r * 2, 0, 7); ctx.fill()
        }
        ctx.strokeStyle = acc + '.8)'; ctx.lineWidth = 1.5; ctx.beginPath()
        for (let x = 0; x <= W; x += 4) { const y = H * 0.8 - Math.sin(x * 0.02 + t) * 6 - (x / W) * H * 0.25; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y) }
        ctx.stroke()
      } else if (kind === 'radar') {
        const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.42
        ctx.strokeStyle = ink + '.12)'
        for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(cx, cy, (R * k) / 4, 0, 7); ctx.stroke() }
        const a = t * 1.2
        const g = ctx.createConicGradient ? ctx.createConicGradient(a - 0.9, cx, cy) : null
        if (g) { g.addColorStop(0, acc + '0)'); g.addColorStop(0.14, acc + '.35)'); g.addColorStop(0.15, acc + '0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill() }
        ctx.strokeStyle = acc + '1)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke()
        for (const p of parts.slice(0, 24)) {
          const pa = p.p, pr = p.x * R, d = ((a - pa) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)
          ctx.fillStyle = acc + Math.max(0, 1 - d / 2.5) + ')'; ctx.beginPath(); ctx.arc(cx + Math.cos(pa) * pr, cy + Math.sin(pa) * pr, 2.5, 0, 7); ctx.fill()
        }
      }
      looping = !reduced && visible
      if (looping) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [id, kind, visible, reduced, tone])
  return <canvas ref={cv} className={`motif ${className}`} aria-hidden="true" />
}

/* ======================================================================
   CountUp — animates a figure from 0 when it scrolls into view.
   ====================================================================== */
export function CountUp({ value, ms = 1400 }: { value: string; ms?: number }) {
  const el = useRef<HTMLSpanElement>(null)
  const visible = useVisible(el, 0.5)
  const reduced = useReducedMotion()
  const [out, setOut] = useState(value)
  const done = useRef(false)
  useEffect(() => {
    if (!visible || reduced || done.current) return
    const m = value.match(/^([^\d−-]*)([−-]?)([\d,]*\.?\d+)(.*)$/)
    if (!m) return
    done.current = true
    const [, pre, sign, num, post] = m
    const target = parseFloat(num.replace(/,/g, '')), dec = (num.split('.')[1] || '').length, comma = num.includes(',')
    const t0 = performance.now(); let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), e = 1 - (1 - k) ** 3, v = target * e
      setOut(pre + sign + (comma ? Math.round(v).toLocaleString('en-US') : v.toFixed(dec)) + post)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [visible, reduced, value, ms])
  return <span ref={el} aria-label={value}><span aria-hidden="true">{out}</span></span>
}

/* ======================================================================
   Marquee — continuous ticker of facts; pauses on hover, static if reduced.
   ====================================================================== */
export function Marquee({ items }: { items: string[] }) {
  const row = items.map((t) => <span key={t}>{t}<i aria-hidden="true">✦</i></span>)
  return (
    <div className="marquee" aria-label="Highlights">
      <div className="marquee-track"><div>{row}</div><div aria-hidden="true">{row}</div></div>
    </div>
  )
}

/* ======================================================================
   3D tilt — cards lean toward the pointer with a soft glare.
   One delegated listener for the whole app; pointer devices only.
   ====================================================================== */
export function useTilt(selector = '.card') {
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    let cur: HTMLElement | null = null
    const reset = (el: HTMLElement) => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); el.classList.remove('tilting') }
    const move = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(selector) as HTMLElement | null
      if (cur && cur !== el) { reset(cur); cur = null }
      if (!el) return
      cur = el
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
      el.classList.add('tilting')
      el.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`)
      el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`)
      el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`)
    }
    const leave = () => { if (cur) { reset(cur); cur = null } }
    document.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    window.addEventListener('blur', leave)
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); window.removeEventListener('blur', leave) }
  }, [reduced, selector])
}
