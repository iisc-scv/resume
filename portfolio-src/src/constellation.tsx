/*
 * Research constellation: the central question → four research threads (the
 * applicant's own framing in the Statement of Objectives) → projects → the
 * Media Lab groups each direction feeds. Tours itself while visible; hover,
 * focus or tap takes over. Projects are links.
 */
import { useMemo, useRef, useState } from 'react'
import { byId, narrative, threads } from './data/projects'
import { href, useAutoplay, useTicker, useWidth } from './lib'
import { AutoPill } from './charts'

const W = 1280, H = 640
const short = (t: string) => { const s = t.split(/[:—]/)[0].trim(); return s.length > 30 ? s.slice(0, 28) + '…' : s }
const COLORS = ['#2f6a90', '#b8693e', '#a7823a', '#4f7f7a']

export default function Constellation() {
  const box = useRef<HTMLDivElement>(null)
  const [wref, w] = useWidth<HTMLDivElement>(1000)
  const ap = useAutoplay(box, 0.3)
  const [active, setActive] = useState<number | null>(0)
  useTicker(ap.auto, 3200, () => setActive((a) => ((a ?? -1) + 1) % threads.length))

  const layout = useMemo(() => {
    const projs: { id: string; t: number; y: number }[] = []
    threads.forEach((th, t) => th.projects.forEach((id) => projs.push({ id, t, y: 0 })))
    const top = 46, bot = H - 46
    projs.forEach((p, i) => (p.y = top + (i * (bot - top)) / (projs.length - 1)))
    const ty = threads.map((_, t) => { const ys = projs.filter((p) => p.t === t).map((p) => p.y); return ys.reduce((a, b) => a + b, 0) / ys.length })
    const gy = narrative.groups.map((_, i) => 170 + i * 150)
    return { projs, ty, gy }
  }, [])
  const X = { q: 120, t: 360, p: 690, g: 1050 }
  const curve = (x1: number, y1: number, x2: number, y2: number) => { const m = (x1 + x2) / 2; return `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}` }
  const take = (t: number | null) => { ap.takeOver(); setActive(t) }
  const isOn = (t: number) => active === null || active === t
  const groupOn = (key: string) => active === null || threads[active].groups.includes(key)

  if (w < 720) {
    // compact list version for phones
    return (
      <div className="constel-m" ref={(el) => { (box as React.MutableRefObject<HTMLDivElement | null>).current = el; (wref as React.MutableRefObject<HTMLDivElement | null>).current = el }}>
        {threads.map((th, t) => (
          <button key={th.id} className={`cm-thread ${active === t ? 'on' : ''}`} style={{ '--c': COLORS[t] } as React.CSSProperties} onClick={() => take(t)} aria-expanded={active === t}>
            <span className="mono">Thread {t + 1}</span><b>{th.title}</b>
            {active === t && <span className="cm-list">{th.projects.map((id) => <a key={id} href={href('work', id)} onClick={(e) => e.stopPropagation()}>{short(byId(id)!.title)}</a>)}</span>}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="constel" ref={(el) => { (box as React.MutableRefObject<HTMLDivElement | null>).current = el; (wref as React.MutableRefObject<HTMLDivElement | null>).current = el }} onMouseLeave={() => !ap.auto && setActive(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map from the central research question through four research threads to projects and the three MIT Media Lab groups">
        <defs>
          <radialGradient id="qglow"><stop offset="0" stopColor="#e3553f" stopOpacity=".35" /><stop offset="1" stopColor="#e3553f" stopOpacity="0" /></radialGradient>
        </defs>
        {/* column captions */}
        {[['Question', X.q], ['Research threads', X.t + 97], ['Projects', X.p + 90], ['Media Lab groups', X.g + 73]].map(([l, x]) => <text key={l as string} x={x as number} y={18} textAnchor="middle" className="cs-col">{l}</text>)}
        {/* edges */}
        {threads.map((th, t) => (
          <g key={th.id} className={`cs-edges ${isOn(t) ? 'on' : ''}`} style={{ '--c': COLORS[t] } as React.CSSProperties}>
            <path d={curve(X.q + 94, H / 2, X.t - 10, layout.ty[t])} />
            {layout.projs.filter((p) => p.t === t).map((p) => <path key={p.id} d={curve(X.t + 204, layout.ty[t], X.p - 10, p.y)} />)}
            {active === t && !ap.reduced && layout.projs.filter((p) => p.t === t).map((p, k) => (
              <circle key={p.id} r={4} className="cs-pulse">
                <animateMotion dur="1.8s" begin={`${k * 0.18}s`} repeatCount="indefinite" path={curve(X.q + 94, H / 2, X.t - 10, layout.ty[t]) + ' ' + curve(X.t + 204, layout.ty[t], X.p - 10, p.y).replace('M', 'L')} />
              </circle>
            ))}
          </g>
        ))}
        {narrative.groups.map((g, gi) => g.projects.map((pid) => {
          const p = layout.projs.find((q) => q.id === pid); if (!p) return null
          const on = active !== null && p.t === active
          return <path key={g.key + pid} d={curve(X.p + 232, p.y, X.g - 40, layout.gy[gi])} className={`cs-gedge ${on ? 'on' : ''}`} style={{ '--c': COLORS[p.t] } as React.CSSProperties} />
        }))}
        {/* question */}
        <g className="cs-q">
          <circle cx={X.q} cy={H / 2} r={140} fill="url(#qglow)" className={ap.reduced ? '' : 'cs-breathe'} />
          <circle cx={X.q} cy={H / 2} r={92} />
          {['How can a system', 'recognize that its', 'sensing is failing,', 'and change how', 'it looks?'].map((l, i) => <text key={l} x={X.q} y={H / 2 - 30 + i * 17} textAnchor="middle">{l}</text>)}
        </g>
        {/* threads */}
        {threads.map((th, t) => {
          const words = th.title.split(' '), lines: string[] = []; let cur = ''
          words.forEach((wd) => { if ((cur + ' ' + wd).trim().length > 21) { lines.push(cur.trim()); cur = wd } else cur += ' ' + wd }); lines.push(cur.trim())
          return (
            <g key={th.id} className={`cs-thread ${isOn(t) ? 'on' : ''} ${active === t ? 'act' : ''}`} style={{ '--c': COLORS[t] } as React.CSSProperties}
              tabIndex={0} role="button" aria-pressed={active === t} aria-label={th.title}
              onMouseEnter={() => take(t)} onFocus={() => take(t)} onClick={() => take(t)}>
              <rect x={X.t - 10} y={layout.ty[t] - 14 - lines.length * 9} width={214} height={28 + lines.length * 18} rx={14} />
              <text x={X.t + 6} y={layout.ty[t] - lines.length * 9 + 2} className="cs-tn">{t + 1}</text>
              {lines.map((l, i) => <text key={i} x={X.t + 26} y={layout.ty[t] - lines.length * 9 + 4 + i * 18}>{l}</text>)}
            </g>
          )
        })}
        {/* projects */}
        {layout.projs.map((p) => {
          const pr = byId(p.id)!
          return (
            <a key={p.id} href={href('work', p.id)} className={`cs-proj ${isOn(p.t) ? 'on' : ''}`} style={{ '--c': COLORS[p.t] } as React.CSSProperties}>
              <circle cx={X.p} cy={p.y} r={6} />
              <text x={X.p + 14} y={p.y + 4}>{short(pr.title)}</text>
            </a>
          )
        })}
        {/* groups */}
        {narrative.groups.map((g, gi) => (
          <g key={g.key} className={`cs-group ${groupOn(g.key) ? 'on' : ''}`}>
            <rect x={X.g - 40} y={layout.gy[gi] - 34} width={226} height={68} rx={16} />
            <text x={X.g - 24} y={layout.gy[gi] - 8} className="cs-gn">{g.preference}</text>
            <text x={X.g} y={layout.gy[gi] - 6} className="cs-gt">{g.name}</text>
            <text x={X.g} y={layout.gy[gi] + 14} className="cs-gl">{g.lead}</text>
          </g>
        ))}
      </svg>
      <div className="constel-foot"><AutoPill on={ap.auto} onStop={() => take(null)} label="Touring threads" /></div>
      <p className="constel-cap">{active === null ? 'Hover a thread to trace it. Click any project to open it.' : <>Thread {active + 1}: <b>{threads[active].title}</b> — {threads[active].projects.length} projects</>}</p>
    </div>
  )
}
