/*
 * Smoke lab — an illustration of what "synthetic smoke types" means.
 * Three smoke models are composited over a generated optical test chart and
 * PSNR is computed live against the clean chart. Not surgical video, not the
 * paper's data or restorer.
 */
import { useEffect, useRef, useState } from 'react'
import { useAutoplay, useTicker } from './lib'
import { AutoPill } from './charts'

const W = 320, H = 200
type Kind = 'haze' | 'plume' | 'patchy'
const KINDS: [Kind, string, string][] = [
  ['haze', 'Uniform haze', 'A spatially even scattering veil'],
  ['plume', 'Rising plume', 'A column that rises and sways from one source'],
  ['patchy', 'Turbulent patches', 'Drifting clumps with sharp density changes'],
]

function chart(): Uint8ClampedArray {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d')!
  x.fillStyle = '#7b2f2a'; x.fillRect(0, 0, W, H)
  // tissue-free test chart: Siemens star, bar groups, gradient and colour patches
  const cx = 92, cy = 100, R = 78
  for (let k = 0; k < 36; k++) { x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, (k / 36) * Math.PI * 2, ((k + 0.5) / 36) * Math.PI * 2); x.closePath(); x.fillStyle = k % 2 ? '#f6e7d8' : '#2a1412'; x.fill() }
  const bars = [[190, 14, 6], [190, 64, 4], [190, 106, 2.5]]
  bars.forEach(([bx, by, bw]) => { for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? '#f6e7d8' : '#2a1412'; x.fillRect(bx + k * bw * 2, by, bw * 2, 38) } })
  const g = x.createLinearGradient(190, 0, 310, 0); g.addColorStop(0, '#120807'); g.addColorStop(1, '#fbeee2')
  x.fillStyle = g; x.fillRect(190, 154, 120, 18)
  ;['#c9473b', '#e8a07a', '#5b8f6b', '#3f5f8f', '#e6d06a', '#f4f1ea'].forEach((col, k) => { x.fillStyle = col; x.fillRect(250 + (k % 3) * 20, 14 + Math.floor(k / 3) * 44, 18, 40) })
  return x.getImageData(0, 0, W, H).data
}

// small value-noise field
const GX = 40, GY = 26
const grid = (() => { let s = 99; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }; return Float32Array.from({ length: GX * GY * 4 }, r) })()
function vnoise(x: number, y: number, layer: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
  const at = (i: number, j: number) => grid[(((j % GY) + GY) % GY) * GX * 4 + (((i % GX) + GX) % GX) * 4 + layer]
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx
  return a + (b - a) * sy
}

export default function SmokeLab() {
  const cv = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const ap = useAutoplay(box, 0.3)
  const [kind, setKind] = useState<Kind>('plume')
  const [dens, setDens] = useState(0.55)
  const [split, setSplit] = useState(0.5)
  const [psnr, setPsnr] = useState<number[]>([])
  const clean = useRef<Uint8ClampedArray | null>(null)
  const st = useRef({ kind, dens, split, t: 0 }); st.current.kind = kind; st.current.dens = dens; st.current.split = split
  const dragging = useRef(false)

  // autoplay tour: cycle smoke types, breathe density, sweep the divider
  useTicker(ap.auto, 5200, () => setKind((k) => KINDS[(KINDS.findIndex((x) => x[0] === k) + 1) % KINDS.length][0]))
  useTicker(ap.auto, 50, () => { const t = performance.now() / 1000; setSplit(0.5 + Math.sin(t * 0.6) * 0.32) })

  useEffect(() => {
    const c = cv.current; if (!c) return
    if (!clean.current) clean.current = chart()
    const ctx = c.getContext('2d')!, out = ctx.createImageData(W, H), src = clean.current
    let raf = 0, last = performance.now(), frame = 0
    const hist: number[] = []
    const draw = (now: number) => {
      const S = st.current
      S.t += Math.min(0.05, (now - last) / 1000); last = now
      const t = S.t, d = S.dens, k = S.kind, sp = Math.round(S.split * W)
      const o = out.data
      let se = 0
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          let a: number
          if (k === 'haze') a = d * (0.72 + 0.12 * vnoise(x / 60 + t * 0.05, y / 60, 0))
          else if (k === 'plume') {
            const cx = W * 0.45 + Math.sin(t * 0.7 + y / 45) * 26 * (1 - y / H) + (vnoise(y / 25 - t * 0.6, t * 0.1, 1) - 0.5) * 30
            const width = 18 + (H - y) * 0.42
            const col = Math.exp(-((x - cx) ** 2) / (2 * width * width))
            const turb = 0.6 + 0.6 * vnoise(x / 22, y / 22 + t * 0.9, 2)
            a = Math.min(1, d * 1.35 * col * turb * (0.35 + 0.65 * (1 - y / H)))
          } else {
            const n = vnoise(x / 34 + t * 0.35, y / 34 - t * 0.12, 3) * 0.65 + vnoise(x / 13 - t * 0.5, y / 13, 0) * 0.35
            a = Math.min(1, Math.max(0, (n - 0.38) * 2.6) * d * 1.25)
          }
          const i = (y * W + x) * 4
          const sm = 236 - 30 * a
          const r = src[i] * (1 - a) + sm * a, g = src[i + 1] * (1 - a) + (sm - 4) * a, b = src[i + 2] * (1 - a) + (sm - 6) * a
          se += (r - src[i]) ** 2 + (g - src[i + 1]) ** 2 + (b - src[i + 2]) ** 2
          if (x < sp) { o[i] = src[i]; o[i + 1] = src[i + 1]; o[i + 2] = src[i + 2] } else { o[i] = r; o[i + 1] = g; o[i + 2] = b }
          o[i + 3] = 255
        }
      }
      ctx.putImageData(out, 0, 0)
      ctx.fillStyle = '#fff'; ctx.fillRect(sp - 1, 0, 2, H)
      const mse = se / (W * H * 3)
      const p = mse > 0 ? 10 * Math.log10((255 * 255) / mse) : 99
      if (frame++ % 6 === 0) { hist.push(p); if (hist.length > 60) hist.shift(); setPsnr([...hist]) }
      if (ap.visible) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [ap.visible])

  const cur = psnr[psnr.length - 1] ?? 0
  const spark = psnr.length > 1 ? psnr.map((v, i) => `${(i / 59) * 100},${30 - Math.max(0, Math.min(30, (v - 5) * 1))}`).join(' ') : ''
  const setFromPointer = (e: React.PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setSplit(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))) }
  return (
    <div className="smoke bench dark" ref={box}>
      <div className="bench-head">
        <div className="seg" role="group" aria-label="Smoke type">
          {KINDS.map(([k, l, d]) => <button key={k} aria-pressed={kind === k} title={d} onClick={() => { ap.takeOver(); setKind(k) }}>{l}</button>)}
        </div>
        <AutoPill on={ap.auto} onStop={ap.takeOver} label="Cycling smoke types" />
      </div>
      <div className="smoke-grid">
        <div className="smoke-stage" onPointerDown={(e) => { ap.takeOver(); dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setFromPointer(e) }}
          onPointerMove={(e) => dragging.current && setFromPointer(e)} onPointerUp={() => (dragging.current = false)}>
          <canvas ref={cv} width={W} height={H} role="img" aria-label={`Synthetic ${kind} smoke over a test chart; left of the divider is the clean chart`} />
          <span className="smoke-tag l mono">clean</span><span className="smoke-tag r mono">with smoke</span>
          <span className="smoke-handle" style={{ left: `${split * 100}%` }} aria-hidden="true">⇆</span>
        </div>
        <div className="smoke-side">
          <div className="psnr"><span className="mono">PSNR vs clean</span><strong>{cur.toFixed(1)}<small> dB</small></strong>
            <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points={spark} /></svg>
          </div>
          <label className="slider"><span>Smoke density <b className="mono">{dens.toFixed(2)}</b></span>
            <input type="range" min={0} max={1} step={0.01} value={dens} onChange={(e) => { ap.takeOver(); setDens(+e.target.value) }} /></label>
          <label className="slider"><span>Divider</span>
            <input type="range" min={0} max={1} step={0.01} value={split} onChange={(e) => { ap.takeOver(); setSplit(+e.target.value) }} /></label>
          <p className="dim small">{KINDS.find((k) => k[0] === kind)![2]}. Different types degrade the image in different places — the question C2 tests is whether such types behave consistently and help a restorer learn.</p>
        </div>
      </div>
      <p className="note"><b>Illustration on a synthetic test chart</b> — not surgical video, not the paper’s smoke models or restorer. PSNR here is computed live in your browser between the clean and smoked chart.</p>
    </div>
  )
}
