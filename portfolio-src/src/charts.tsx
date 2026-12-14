import { useEffect, useMemo, useRef, useState } from 'react'
import { clamp, fmt, pct, useAutoplay, useInView, useJSON, useTicker, useWidth } from './lib'

/* ========== types of the derived data files (see tools/prep_data.py) ========== */
type Roc = { n: number; positives: number; roc_auc: number; pr_auc: number; roc: [number, number][]; pr: [number, number][]; confusion: [number, number, number, number, number][] }
type Tables = {
  calibration: { bin_index: number; bin_lo: number; bin_hi: number; count: number; avg_pred: number; avg_true: number; abs_gap: number }[]
  coefficients: { feature: string; coef: number }[]
  section19: { env: string; mode: string; n: number; pose: number; pmin: number; pmax: number; map: number; dur: number }[]
  correlation: { rel: string; r: number }[]
}
type RunSeries = { t: number[]; dist: number[]; blur: number[]; inlier: number[]; features: number[]; sharp: number[]; bright: number[]; source: string }
type Frontend = { smooth: RunSeries; uneven: RunSeries }

const Loading = ({ h = 280 }: { h?: number }) => <div className="loading" style={{ height: h }} aria-busy="true">Loading data…</div>

/** small pill shown while an exhibit is playing itself */
export function AutoPill({ on, onStop, label = 'Auto-playing' }: { on: boolean; onStop: () => void; label?: string }) {
  if (!on) return null
  return <button className="autopill" onClick={onStop} title="Stop the automatic tour and explore yourself"><i aria-hidden="true" />{label} · take control</button>
}

const ticks = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

/* ========== ROC / PR threshold explorer ========== */
export function RocExplorer() {
  const d = useJSON<Roc>('roc.json')
  const [ref, w] = useWidth<HTMLDivElement>()
  const [th, setTh] = useState(0.5)
  const [mode, setMode] = useState<'roc' | 'pr'>('roc')
  const ap = useAutoplay(ref)
  const phase = useRef(0.5)
  useTicker(ap.auto && !!d, 60, () => {
    phase.current = (phase.current + 0.006) % 2
    const tri = phase.current < 1 ? phase.current : 2 - phase.current
    setTh(Math.round((0.04 + tri * 0.92) * 100) / 100)
  })
  useTicker(ap.auto && !!d, 9000, () => setMode((m) => (m === 'roc' ? 'pr' : 'roc')))
  if (!d) return <div ref={ref}><Loading /></div>
  const size = Math.min(w, 420), m = { l: 46, r: 12, t: 12, b: 40 }, iw = size - m.l - m.r, ih = size - m.t - m.b
  const X = (v: number) => m.l + v * iw, Y = (v: number) => m.t + (1 - v) * ih
  const pts = (mode === 'roc' ? d.roc : d.pr)
  const path = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join('')
  const row = d.confusion[Math.round(th * 100)]
  const [, tp, tn, fp, fn] = row
  const tpr = tp / (tp + fn), fpr = fp / (fp + tn), prec = tp + fp ? tp / (tp + fp) : 1, acc = (tp + tn) / d.n
  const mk = mode === 'roc' ? [fpr, tpr] : [tpr, prec]
  return (
    <div className="bench" ref={ref} onPointerDown={ap.takeOver} onKeyDown={ap.takeOver}>
      <div className="bench-head">
        <div className="seg" role="group" aria-label="Curve type">
          <button aria-pressed={mode === 'roc'} onClick={() => setMode('roc')}>ROC</button>
          <button aria-pressed={mode === 'pr'} onClick={() => setMode('pr')}>Precision–recall</button>
        </div>
        <AutoPill on={ap.auto} onStop={ap.takeOver} label="Sweeping threshold" />
        <span className="mono dim">{mode === 'roc' ? `ROC-AUC ${d.roc_auc}` : `PR-AUC ${d.pr_auc}`} · n = {d.n.toLocaleString()}</span>
      </div>
      <div className="roc-grid">
        <svg width={size} height={size} role="img" aria-label={`${mode === 'roc' ? 'ROC' : 'Precision-recall'} curve of the offline risk model with the operating point at threshold ${th.toFixed(2)}`}>
          {ticks(0, 1, 5).map((t) => (
            <g key={t} className="grid">
              <line x1={X(t)} x2={X(t)} y1={m.t} y2={m.t + ih} /><line x1={m.l} x2={m.l + iw} y1={Y(t)} y2={Y(t)} />
              <text x={X(t)} y={m.t + ih + 16} textAnchor="middle">{t.toFixed(1)}</text>
              <text x={m.l - 8} y={Y(t) + 4} textAnchor="end">{t.toFixed(1)}</text>
            </g>
          ))}
          {mode === 'roc' && <line className="chance" x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} />}
          {mode === 'pr' && <line className="chance" x1={X(0)} y1={Y(d.positives / d.n)} x2={X(1)} y2={Y(d.positives / d.n)} />}
          <path d={path} className="curve" />
          <line className="guide" x1={X(mk[0])} x2={X(mk[0])} y1={Y(mk[1])} y2={m.t + ih} />
          <line className="guide" x1={m.l} x2={X(mk[0])} y1={Y(mk[1])} y2={Y(mk[1])} />
          <circle cx={X(mk[0])} cy={Y(mk[1])} r={14} className="op-halo" />
          <circle cx={X(mk[0])} cy={Y(mk[1])} r={7} className="op" />
          <text x={m.l + iw / 2} y={size - 4} textAnchor="middle" className="axis">{mode === 'roc' ? 'False positive rate' : 'Recall'}</text>
          <text transform={`translate(12 ${m.t + ih / 2}) rotate(-90)`} textAnchor="middle" className="axis">{mode === 'roc' ? 'True positive rate' : 'Precision'}</text>
        </svg>
        <div className="roc-side">
          <label className="slider">
            <span>Decision threshold <b className="mono">{th.toFixed(2)}</b></span>
            <input type="range" min={0.01} max={0.99} step={0.01} value={th} onChange={(e) => setTh(+e.target.value)} />
          </label>
          <table className="confusion" aria-label="Confusion matrix at the chosen threshold">
            <thead><tr><th></th><th scope="col">Predicted degraded</th><th scope="col">Predicted stable</th></tr></thead>
            <tbody>
              <tr><th scope="row">Degraded</th><td className="good">{tp.toLocaleString()}<small>true pos.</small></td><td className="bad">{fn.toLocaleString()}<small>missed</small></td></tr>
              <tr><th scope="row">Stable</th><td className="bad">{fp.toLocaleString()}<small>false alarm</small></td><td className="good">{tn.toLocaleString()}<small>true neg.</small></td></tr>
            </tbody>
          </table>
          <dl className="kv">
            <div><dt>Recall (TPR)</dt><dd>{pct(tpr)}</dd></div>
            <div><dt>False-alarm rate</dt><dd>{pct(fpr)}</dd></div>
            <div><dt>Precision</dt><dd>{pct(prec)}</dd></div>
            <div><dt>Accuracy</dt><dd>{pct(acc)}</dd></div>
          </dl>
        </div>
      </div>
      <p className="note">Curves and counts are recomputed from the 9,460 run-held-out predictions committed to the repository (<code>section17_test_predictions.csv</code>); they reproduce the reported ROC-AUC 0.8813 and PR-AUC 0.9038, and at threshold 0.50 the published confusion matrix exactly. Points are thinned for display, not invented.</p>
    </div>
  )
}

/* ========== calibration (reliability diagram) ========== */
export function Calibration() {
  const d = useJSON<Tables>('tables.json')
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hi, setHi] = useState<number | null>(null)
  const ap = useAutoplay(ref)
  useTicker(ap.auto && !!d, 1300, () => setHi((h) => (h == null ? 0 : (h + 1) % 10)))
  if (!d) return <div ref={ref}><Loading /></div>
  const W = Math.min(w, 560), H = 300, m = { l: 46, r: 12, t: 10, b: 70 }, iw = W - m.l - m.r, ih = H - m.t - m.b
  const X = (v: number) => m.l + v * iw, Y = (v: number) => m.t + (1 - v) * ih
  const maxC = Math.max(...d.calibration.map((c) => c.count))
  const sel = hi == null ? null : d.calibration[hi]
  return (
    <div className="bench" ref={ref} onPointerDown={ap.takeOver}>
      <div className="bench-head"><span className="mono dim">ECE 0.0454 · 10 bins</span><AutoPill on={ap.auto} onStop={ap.takeOver} label="Touring bins" /></div>
      <svg width={W} height={H} role="img" aria-label="Reliability diagram: observed positive fraction versus mean predicted probability for ten bins">
        {ticks(0, 1, 5).map((t) => (
          <g key={t} className="grid"><line x1={m.l} x2={m.l + iw} y1={Y(t)} y2={Y(t)} /><text x={m.l - 8} y={Y(t) + 4} textAnchor="end">{t.toFixed(1)}</text><text x={X(t)} y={m.t + ih + 16} textAnchor="middle">{t.toFixed(1)}</text></g>
        ))}
        <line className="chance" x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} />
        {d.calibration.map((c, i) => (
          <rect key={i} x={X(c.bin_lo) + 2} width={iw / 10 - 4} y={H - 22 - (c.count / maxC) * 26} height={(c.count / maxC) * 26} className={`hist ${hi === i ? 'on' : ''}`} />
        ))}
        <polyline className="curve" points={d.calibration.map((c) => `${X(c.avg_pred)},${Y(c.avg_true)}`).join(' ')} fill="none" />
        {d.calibration.map((c, i) => (
          <circle key={i} cx={X(c.avg_pred)} cy={Y(c.avg_true)} r={hi === i ? 8 : 5.5} className="op" tabIndex={0}
            onMouseEnter={() => { ap.takeOver(); setHi(i) }} onFocus={() => { ap.takeOver(); setHi(i) }} onMouseLeave={() => setHi(null)} onBlur={() => setHi(null)}
            aria-label={`Bin ${c.bin_lo.toFixed(1)} to ${c.bin_hi.toFixed(1)}: mean predicted ${c.avg_pred.toFixed(3)}, observed ${c.avg_true.toFixed(3)}, ${c.count} samples`} />
        ))}
        <text x={m.l + iw / 2} y={m.t + ih + 34} textAnchor="middle" className="axis">Mean predicted probability</text>
        <text x={m.l} y={H - 4} className="axis small">Samples per bin</text>
      </svg>
      <p className="readout mono" aria-live="polite">{sel ? `bin ${sel.bin_lo.toFixed(1)}–${sel.bin_hi.toFixed(1)} · predicted ${sel.avg_pred.toFixed(3)} · observed ${sel.avg_true.toFixed(3)} · gap ${sel.abs_gap.toFixed(3)} · n ${sel.count}` : 'Hover or focus a point. Diagonal = perfect calibration. Reported ECE 0.0454.'}</p>
    </div>
  )
}

/* ========== controller × environment (Section 19, 60 frozen-SLAM runs) ========== */
const ENV = [
  ['smooth_reference_stable_light', 'Smooth · stable light'],
  ['smooth_reference_variable_light', 'Smooth · variable light'],
  ['uneven_disturbance_stable_light', 'Uneven · stable light'],
  ['uneven_disturbance_variable_light', 'Uneven · variable light'],
] as const
const MODE: Record<string, string> = { fixed_manual: 'Fixed manual', brightness_only: 'Brightness only', brightness_speed: 'Brightness + speed', brightness_speed_jerk: 'Brightness + speed + jerk', full_joint: 'Full joint' }

export function ControllerMatrix() {
  const d = useJSON<Tables>('tables.json')
  const [env, setEnv] = useState<string>(ENV[2][0])
  const ref = useRef<HTMLDivElement>(null)
  const ap = useAutoplay(ref)
  useTicker(ap.auto && !!d, 3400, () => setEnv((e) => ENV[(ENV.findIndex((x) => x[0] === e) + 1) % ENV.length][0]))
  if (!d) return <div ref={ref}><Loading /></div>
  const rows = d.section19.filter((r) => r.env === env)
  const base = rows.find((r) => r.mode === 'fixed_manual')!.pose
  const order = ['fixed_manual', 'brightness_only', 'brightness_speed', 'brightness_speed_jerk', 'full_joint']
  const max = 40
  return (
    <div className="bench" ref={ref}>
      <div className="tabs" role="tablist" aria-label="Environment">
        {ENV.map(([k, l]) => <button key={k} role="tab" aria-selected={env === k} onClick={() => { ap.takeOver(); setEnv(k) }}>{l}</button>)}
        <AutoPill on={ap.auto} onStop={ap.takeOver} label="Cycling environments" />
      </div>
      <ul className="hbars" aria-label="Mean pose count per run by controller mode, with min–max range over three runs">
        {order.map((k) => {
          const r = rows.find((x) => x.mode === k)!
          const ch = (r.pose / base - 1) * 100
          return (
            <li key={k} className={k === 'fixed_manual' ? 'base' : ''}>
              <span className="hb-l">{MODE[k]}</span>
              <span className="hb-track">
                <span className="hb-bar" style={{ width: `${(r.pose / max) * 100}%` }} />
                <span className="hb-range" style={{ left: `${(r.pmin / max) * 100}%`, width: `${((r.pmax - r.pmin) / max) * 100}%` }} title={`range ${r.pmin}–${r.pmax}`} />
              </span>
              <span className="hb-v mono">{fmt(r.pose)}<small>{k === 'fixed_manual' ? 'baseline' : `${ch >= 0 ? '+' : ''}${ch.toFixed(1)}%`}</small></span>
            </li>
          )
        })}
      </ul>
      <div className="axis-row mono" aria-hidden="true"><span>0</span><span>10</span><span>20</span><span>30</span><span>40 poses</span></div>
      <p className="note">Mean number of SLAM pose messages per run (3 runs per cell; whisker = min–max). Pose count reflects how much the SLAM back-end kept producing poses; it is <b>not</b> localization accuracy. Source: <code>section19_slam_grouped_summary_strict.csv</code> (frozen 2026-04-04).</p>
    </div>
  )
}

/* ========== synchronised replay of a real front-end run (Section 16) ========== */
export function FrontEndReplay() {
  const d = useJSON<Frontend>('frontend_run.json')
  const ref = useRef<HTMLDivElement>(null)
  const [laneRef, w] = useWidth<HTMLDivElement>()
  const [run, setRun] = useState<'smooth' | 'uneven'>('uneven')
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(false)
  const ap = useAutoplay(ref, 0.3)
  const playing = play || ap.auto
  const raf = useRef(0)
  const iRef = useRef(0)
  iRef.current = i
  useEffect(() => {
    if (!playing || !d) return
    let last = performance.now()
    const n = d[run].t.length
    const step = (now: number) => {
      if (now - last > 55) {
        last = now
        const nx = iRef.current + 1
        if (nx < n) { iRef.current = nx; setI(nx) }
        else { iRef.current = 0; setI(0); if (ap.auto) setRun((r) => (r === 'uneven' ? 'smooth' : 'uneven')) } // auto tour alternates floors
      }
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [playing, run, d, ap.auto])
  const take = () => { if (ap.auto) { ap.takeOver(); setPlay(true) } }
  const lanes = useMemo(() => [
    { k: 'dist', label: 'Predicted disturbance', log: true, color: 'var(--red)' },
    { k: 'blur', label: 'Blur surrogate', log: true, color: 'var(--ochre)' },
    { k: 'inlier', label: 'Feature-inlier ratio', log: false, color: 'var(--green-l)' },
  ] as const, [])
  if (!d) return <div ref={ref}><Loading h={340} /></div>
  const r = d[run]
  const n = r.t.length, idx = Math.min(i, n - 1)
  const W = w, laneH = 88, m = { l: 8, r: 8 }
  const X = (j: number) => m.l + (j / (n - 1)) * (W - m.l - m.r)
  // shared scales across both runs so the comparison is honest
  const rng = (k: 'dist' | 'blur' | 'inlier') => {
    const all = [...d.smooth[k], ...d.uneven[k]]
    return k === 'inlier' ? [Math.min(...all), 1] : [Math.log10(Math.max(0.01, Math.min(...all.filter((v) => v > 0)))), Math.log10(Math.max(...all))]
  }
  return (
    <div className="bench dark" ref={ref}>
      <div className="bench-head">
        <div className="seg" role="group" aria-label="Floor condition">
          <button aria-pressed={run === 'smooth'} onClick={() => { take(); setRun('smooth'); setI(0) }}>Smooth floor</button>
          <button aria-pressed={run === 'uneven'} onClick={() => { take(); setRun('uneven'); setI(0) }}>Uneven floor</button>
        </div>
        <span className={`rec mono ${playing ? 'on' : ''}`} aria-hidden="true"><i />{playing ? 'REPLAY' : 'PAUSED'}</span>
        <button className="ghost" onClick={() => { if (ap.auto) { ap.takeOver(); setPlay(false) } else setPlay(!play) }} aria-pressed={playing}>{playing ? 'Pause' : 'Play replay'}</button>
      </div>
      <div className="replay-grid">
      <ExperimentFootage blur={r.blur[idx]} features={r.features[idx]} inlier={r.inlier[idx]} t={r.t[idx]} run={run} />
      <div ref={laneRef} className="replay-lanes">
      <svg width={W} height={lanes.length * laneH + 8} role="img" aria-label={`Replay of three synchronised signals from the ${run} floor run at 0.15 metres per second`}>
        {lanes.map((L, li) => {
          const [a, b] = rng(L.k)
          const val = (v: number) => (L.log ? Math.log10(Math.max(0.01, v)) : v)
          const y0 = li * laneH + 8, Y = (v: number) => y0 + laneH - 12 - ((clamp(val(v), a, b) - a) / (b - a || 1)) * (laneH - 34)
          const p = r[L.k].map((v, j) => `${j ? 'L' : 'M'}${X(j).toFixed(1)},${Y(v).toFixed(1)}`).join('')
          return (
            <g key={L.k}>
              <line className="lane-sep" x1={0} x2={W} y1={y0 + laneH - 4} y2={y0 + laneH - 4} />
              <path d={p} fill="none" stroke={L.color} strokeWidth={1.4} opacity={0.35} />
              <path d={r[L.k].slice(0, idx + 1).map((v, j) => `${j ? 'L' : 'M'}${X(j).toFixed(1)},${Y(v).toFixed(1)}`).join('')} fill="none" stroke={L.color} strokeWidth={2} />
              <circle cx={X(idx)} cy={Y(r[L.k][idx])} r={4.5} fill={L.color} />
              <text x={m.l + 2} y={y0 + 12} className="lane-label">{L.label}{L.log ? ' (log scale)' : ''}</text>
              <text x={W - m.r - 2} y={y0 + 12} textAnchor="end" className="lane-val">{L.k === 'inlier' ? r.inlier[idx].toFixed(3) : fmt(r[L.k][idx], 1)}</text>
            </g>
          )
        })}
        <line className="cursor" x1={X(idx)} x2={X(idx)} y1={4} y2={lanes.length * laneH + 4} />
      </svg>
      </div>
      </div>
      <label className="slider">
        <span className="mono">t = {r.t[idx].toFixed(2)} s of {r.t[n - 1].toFixed(1)} s</span>
        <input type="range" min={0} max={n - 1} value={idx} onChange={(e) => { ap.takeOver(); setPlay(false); setI(+e.target.value) }} aria-label="Scrub through the run" />
      </label>
      <p className="note">Recorded on the TurtleBot 4 at 0.15 m/s (run 1 of each condition), resampled to a 0.25 s grid; scales are shared between the two runs. Across all 18 Section 16 runs, blur and inlier ratio correlate at r = −0.9207. Source: <code>{r.source}</code>.</p>
    </div>
  )
}

/* ========== experiment footage + recorded log values (not time-synchronised) ========== */
export function ExperimentFootage({ blur, features, inlier, t, run }: { blur: number; features: number; inlier: number; t: number; run: string }) {
  const v = useRef<HTMLVideoElement>(null)
  const ap = useAutoplay(v, 0.3)
  useEffect(() => {
    const el = v.current; if (!el) return
    if (ap.auto) el.play().catch(() => { /* autoplay refused: controls remain */ }); else if (!ap.visible) el.pause()
  }, [ap.auto, ap.visible])
  return (
    <figure className="footage">
      <div className="footage-frame">
        <video ref={v} src="media/tb4-experiment.mp4" poster="media/tb4-poster.webp" muted loop playsInline preload="metadata" controls={ap.reduced || ap.stopped}
          onPointerDown={ap.takeOver} aria-label="Experiment video: the TurtleBot 4 driving over taped bump strips on the uneven-floor course" />
        <span className="footage-tag mono" aria-hidden="true"><i />Experiment footage · TurtleBot 4</span>
      </div>
      <dl className="loghud mono" aria-label={`Recorded log values at ${t.toFixed(2)} seconds of the ${run} run`}>
        <div><dt>log t</dt><dd>{t.toFixed(1)} s</dd></div>
        <div><dt>features</dt><dd>{Math.round(features)}</dd></div>
        <div><dt>inliers</dt><dd className={inlier < 0.5 ? 'bad' : ''}>{(inlier * 100).toFixed(0)}%</dd></div>
        <div><dt>blur</dt><dd>{fmt(blur, 0)}</dd></div>
      </dl>
      <figcaption>Video recorded during the experiments (third-person view of the uneven-floor course). The values beside it come from the replayed log on the right; the video and the log are separate recordings, not time-synchronised.</figcaption>
    </figure>
  )
}

/* ========== reported-number charts (no raw data invented) ========== */
export function EarlyWarning() {
  const [vref, seen] = useInView<HTMLDivElement>()
  const rows = [
    { l: 'Visual front-end features only', v: 0.753 },
    { l: '+ proprioceptive disturbance', v: 0.828 },
  ]
  return (
    <div className={`bench grow ${seen ? 'in' : ''}`} ref={vref}>
      <ul className="hbars wide" aria-label="Two-second degradation prediction ROC-AUC">
        {rows.map((r, i) => (
          <li key={r.l} className={i ? 'hl' : ''}>
            <span className="hb-l">{r.l}</span>
            <span className="hb-track"><span className="hb-bar" style={{ width: `${r.v * 100}%` }} /><span className="hb-chance" style={{ left: '50%' }} /></span>
            <span className="hb-v mono">{seen ? r.v.toFixed(3) : '0.000'}</span>
          </li>
        ))}
      </ul>
      <div className="axis-row mono" aria-hidden="true"><span>0</span><span>0.25</span><span>0.5 chance</span><span>0.75</span><span>1.0</span></div>
      <p className="note">Two-second-ahead ROC-AUC, validated on disjoint runs (18 controlled runs) [C1]. Reported values; the left label is a paraphrase of the baseline (“without disturbance information”).</p>
    </div>
  )
}

export function IntervalChart() {
  const [ref, w] = useWidth<HTMLDivElement>()
  const lo = -1, hi = 4, W = Math.min(w, 620), H = 120, m = 24
  const X = (v: number) => m + ((v - lo) / (hi - lo)) * (W - 2 * m)
  return (
    <div className="bench" ref={ref}>
      <svg width={W} height={H} role="img" aria-label="PSNR gain of 1.70 decibels with a 95% bootstrap confidence interval from 0.15 to 3.37 decibels; zero means no gain">
        {[-1, 0, 1, 2, 3, 4].map((t) => <g key={t} className="grid"><line x1={X(t)} x2={X(t)} y1={18} y2={H - 30} /><text x={X(t)} y={H - 12} textAnchor="middle">{t > 0 ? '+' : ''}{t} dB</text></g>)}
        <line x1={X(0)} x2={X(0)} y1={12} y2={H - 30} className="zero" />
        <rect x={X(0.15)} width={X(3.37) - X(0.15)} y={44} height={16} rx={8} className="ci" />
        <circle cx={X(1.7)} cy={52} r={9} className="op-halo pulse-svg" />
        <circle cx={X(1.7)} cy={52} r={9} className="op" />
        <text x={X(1.7)} y={32} textAnchor="middle" className="lab">+1.70 dB</text>
        <text x={X(0.15)} y={78} textAnchor="middle" className="lab small">0.15</text>
        <text x={X(3.37)} y={78} textAnchor="middle" className="lab small">3.37</text>
      </svg>
      <p className="note">PSNR gain from oracle soft construction labels in a compact restorer, with 95% bootstrap CI [C2]. The interval excludes zero for this restorer, but effects were architecture-dependent and Holm-corrected exact tests remained inconclusive.</p>
    </div>
  )
}

export function Coefficients() {
  const d = useJSON<Tables>('tables.json')
  const [vref, seen] = useInView<HTMLDivElement>()
  if (!d) return <div ref={vref}><Loading h={200} /></div>
  const rows = [...d.coefficients].sort((a, b) => a.coef - b.coef)
  const max = 1.5
  return (
    <div className={`bench grow ${seen ? 'in' : ''}`} ref={vref}>
      <ul className="divbars" aria-label="Logistic model coefficients">
        {rows.map((r) => (
          <li key={r.feature}>
            <span className="mono">{r.feature}</span>
            <span className="db-track"><span className={`db-bar ${r.coef < 0 ? 'neg' : 'pos'}`} style={{ width: `${(Math.abs(r.coef) / max) * 50}%`, [r.coef < 0 ? 'right' : 'left']: '50%' } as React.CSSProperties} /></span>
            <span className="mono">{r.coef.toFixed(3)}</span>
          </li>
        ))}
      </ul>
      <p className="note">Logistic-regression coefficients for degradation risk, as committed (Section 17). Negative = associated with lower predicted risk; sharpness and feature count carry the largest weights. Note that linear speed and angular-speed proxy share an identical coefficient in the committed table.</p>
    </div>
  )
}
