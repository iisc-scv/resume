/*
 * Scroll story — chapters condensed from the applicant's Personal Statement,
 * each paired with an animated, hand-drawn style SVG scene (illustration, not
 * photography). The stage is sticky; the active chapter is the one nearest the
 * middle of the viewport.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { href } from './lib'

type Ch = { k: string; title: string; text: string; sky: string }
const CH: Ch[] = [
  { k: 'Monsoon', title: 'A village with no school and no electricity', sky: '#cfd8d4', text: 'I was born in a remote village in India. My father farms a small plot with no tubewell and no electricity for irrigation, so every season our harvest rested on rain that no one could predict or measure.' },
  { k: 'Under a tree', title: 'School on an empty urea sack', sky: '#e7e0c8', text: 'I began school late, at a government primary school with no roof and one teacher for all five classes — sitting under a tree on a bori, an empty urea sack brought from home, while our teacher wrote on a blackboard on a three-legged stand.' },
  { k: 'Engineering', title: 'Paying my own way', sky: '#e5dccd', text: 'A competitive rank in the engineering entrance examination earned me a place at a government engineering college. My family could not afford the fees, so I tutored other students and paid my own tuition. Teaching began as a necessity and became a commitment.' },
  { k: 'IISc', title: 'Research becomes a path', sky: '#d9e2e8', text: 'JEST 2018 opened the door to the Indian Institute of Science. There I led a virtual-reality physics laboratory with a spoken AI assistant — the kind of laboratory I never had as a student — and took it to schoolchildren and their teachers.' },
  { k: 'Visa', title: 'A barrier is a problem to solve', sky: '#dfe3ea', text: 'My first F-1 visa interview ended in rejection because I could not show enough financial support. I secured an education loan, applied again, and received my visa.' },
  { k: 'MIT', title: 'Reading until morning', sky: '#1f2a3a', text: 'In 2026 my research was selected for presentation at MIT. By day I listened to researchers and innovators; at night I read until morning in an MIT library — a long way from a urea sack under a tree.' },
  { k: 'Shape Growth', title: 'Back to the soil', sky: '#dfe6da', text: 'My agricultural roots led me to co-found Shape Growth: non-destructive plant measurement that I hope will one day serve small farms like my father’s, as well as large research laboratories.' },
]

const S = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 600 440" className="scene-svg" aria-hidden="true">{children}</svg>
const ground = (c = '#b9a77f') => <path d="M0 360 Q150 340 300 356 T600 350 V440 H0Z" fill={c} />

function Scene({ i }: { i: number }) {
  switch (i) {
    case 0: return (<S>
      <g className="cloud-drift"><ellipse cx="180" cy="90" rx="90" ry="34" fill="#7d8a88" /><ellipse cx="250" cy="78" rx="70" ry="30" fill="#8b9896" /><ellipse cx="420" cy="110" rx="80" ry="28" fill="#7d8a88" /></g>
      <g className="rain">{Array.from({ length: 28 }, (_, k) => <line key={k} x1={110 + (k * 13) % 380} y1={120 + (k * 37) % 60} x2={104 + (k * 13) % 380} y2={136 + (k * 37) % 60} style={{ animationDelay: `${(k % 7) * 0.13}s` }} />)}</g>
      {ground('#a99c6e')}
      {Array.from({ length: 9 }, (_, k) => <path key={k} d={`M${40 + k * 62} 440 L${150 + k * 38} 360`} stroke="#8d7f55" strokeWidth="3" />)}
      <g transform="translate(70 300)"><rect width="70" height="52" fill="#c98d62" stroke="#141613" strokeWidth="2.5" /><path d="M-10 4 L35 -30 L80 4Z" fill="#8a5a3a" stroke="#141613" strokeWidth="2.5" /><rect x="26" y="22" width="18" height="30" fill="#141613" /></g>
      <g transform="translate(470 318)"><rect width="56" height="40" fill="#d1a37c" stroke="#141613" strokeWidth="2.5" /><path d="M-8 2 L28 -24 L64 2Z" fill="#8a5a3a" stroke="#141613" strokeWidth="2.5" /></g>
      <g className="sprout" transform="translate(300 360)"><path d="M0 0 V-26" stroke="#2c6b52" strokeWidth="3" /><path d="M0 -18 q-14 -8 -20 -2 q10 8 20 2 M0 -24 q14 -10 20 -2 q-10 8 -20 2" fill="#2c6b52" /></g>
    </S>)
    case 1: return (<S>
      {ground('#c2ad7d')}
      <rect x="120" y="170" width="26" height="190" fill="#6b4a2f" /><path d="M146 230 q40 -30 70 -24" stroke="#6b4a2f" strokeWidth="12" fill="none" />
      <g className="sway">{[[133, 140, 90], [70, 170, 60], [200, 160, 70], [140, 90, 60], [240, 200, 50]].map(([x, y, r], k) => <circle key={k} cx={x} cy={y} r={r} fill={k % 2 ? '#3f7a52' : '#2c6b52'} />)}</g>
      <g transform="translate(360 200)"><line x1="20" y1="90" x2="-10" y2="170" stroke="#141613" strokeWidth="4" /><line x1="110" y1="90" x2="140" y2="170" stroke="#141613" strokeWidth="4" /><line x1="65" y1="90" x2="65" y2="172" stroke="#141613" strokeWidth="4" />
        <rect x="0" y="0" width="130" height="92" fill="#1f2b24" stroke="#6b4a2f" strokeWidth="6" />
        <path className="chalk" d="M16 26 h30 M16 46 c10 -14 20 14 30 0 s20 -14 30 0 M70 26 h18 m6 0 h18 M16 70 h60" stroke="#f3f0e8" strokeWidth="2.5" fill="none" /></g>
      {[[210, 352], [256, 358], [302, 352], [256, 336]].map(([x, y], k) => <rect key={k} x={x} y={y} width="40" height="14" rx="2" fill="#e8e1cf" stroke="#141613" strokeWidth="1.5" />)}
      <g className="leaf-fall">{[0, 1, 2].map((k) => <ellipse key={k} cx={180 + k * 60} cy={120} rx="5" ry="3" fill="#3f7a52" style={{ animationDelay: `${k * 1.4}s` }} />)}</g>
    </S>)
    case 2: return (<S>
      {ground('#cdbf9f')}
      <g transform="translate(150 170)"><path d="M-20 40 L150 -10 L320 40Z" fill="#b9a382" stroke="#141613" strokeWidth="2.5" /><rect x="0" y="40" width="300" height="150" fill="#e8dfcc" stroke="#141613" strokeWidth="2.5" />
        {[20, 80, 140, 200, 260].map((x) => <rect key={x} x={x} y="56" width="20" height="134" fill="#d4c7ad" stroke="#141613" strokeWidth="1.5" />)}<rect x="125" y="120" width="50" height="70" fill="#6b4a2f" /></g>
      <g className="eqs">{['∑', 'x²', '∫', 'π', 'f(x)', '√'].map((t, k) => <text key={k} x={90 + k * 85} y={110 + (k % 2) * 30} style={{ animationDelay: `${k * 0.5}s` }}>{t}</text>)}</g>
    </S>)
    case 3: return (<S>
      <rect x="0" y="330" width="600" height="110" fill="#c7cdd0" />
      <g transform="translate(120 160)"><circle cx="60" cy="30" r="28" fill="#c98d62" /><rect x="34" y="18" width="54" height="22" rx="8" fill="#141613" /><path d="M20 160 Q60 60 100 160Z" fill="#2c6b52" /></g>
      <g className="spin3d" transform="translate(410 170)"><g className="cube"><rect x="-50" y="-50" width="100" height="100" fill="none" stroke="#e3553f" strokeWidth="3" /><rect x="-30" y="-70" width="100" height="100" fill="none" stroke="#e3553f" strokeWidth="2" opacity=".6" /><path d="M-50 -50 L-30 -70 M50 -50 L70 -70 M50 50 L70 30 M-50 50 L-30 30" stroke="#e3553f" strokeWidth="2" opacity=".6" /></g></g>
      <g className="pendulum" style={{ transformOrigin: '300px 110px' }}><line x1="300" y1="110" x2="300" y2="250" stroke="#141613" strokeWidth="2" /><circle cx="300" cy="258" r="14" fill="#d39a2c" stroke="#141613" strokeWidth="2" /></g>
      <line x1="250" y1="110" x2="350" y2="110" stroke="#141613" strokeWidth="4" />
      <g className="voice">{[0, 1, 2].map((k) => <path key={k} d={`M${190 + k * 14} 170 q10 12 0 24`} stroke="#2c6b52" strokeWidth="3" fill="none" style={{ animationDelay: `${k * 0.25}s` }} />)}</g>
    </S>)
    case 4: return (<S>
      <path d="M60 330 Q300 40 540 300" stroke="#9aa7b4" strokeWidth="2" strokeDasharray="6 8" fill="none" />
      <circle cx="60" cy="330" r="8" fill="#e3553f" /><text x="38" y="362" className="sc-lab">India</text>
      <circle cx="540" cy="300" r="8" fill="#2c6b52" /><text x="510" y="332" className="sc-lab">U.S.</text>
      <g className="plane-fly"><path d="M-14 0 L14 0 M0 0 L-8 -10 M0 0 L-8 10 M-12 0 L-16 -6 M-12 0 L-16 6" stroke="#141613" strokeWidth="3" strokeLinecap="round" />
        <animateMotion dur="5s" repeatCount="indefinite" rotate="auto" path="M60 330 Q300 40 540 300" /></g>
      <g className="stamp s1" transform="translate(120 120) rotate(-10)"><rect width="120" height="54" rx="6" fill="none" stroke="#c8372d" strokeWidth="4" /><text x="60" y="35" textAnchor="middle" fill="#c8372d" className="sc-stamp">REFUSED</text></g>
      <g className="stamp s2" transform="translate(370 120) rotate(8)"><rect width="120" height="54" rx="6" fill="none" stroke="#2c6b52" strokeWidth="4" /><text x="60" y="35" textAnchor="middle" fill="#2c6b52" className="sc-stamp">ISSUED</text></g>
    </S>)
    case 5: return (<S>
      <rect width="600" height="440" fill="#1f2a3a" />
      {Array.from({ length: 22 }, (_, k) => <circle key={k} cx={(k * 97) % 600} cy={(k * 53) % 180 + 10} r={k % 3 ? 1.4 : 2.2} fill="#fff" className="twinkle" style={{ animationDelay: `${(k % 5) * 0.6}s` }} />)}
      <circle cx="500" cy="70" r="26" fill="#f3ecd2" /><circle cx="512" cy="62" r="24" fill="#1f2a3a" />
      <g transform="translate(60 150)"><rect width="200" height="230" fill="#2a3648" stroke="#e9e6dc" strokeWidth="2" />
        {[0, 1, 2, 3].map((r) => Array.from({ length: 9 }, (_, k) => <rect key={r + '-' + k} x={10 + k * 20} y={14 + r * 54} width={14} height={40} fill={['#c8372d', '#2c6b52', '#d39a2c', '#5a7fb0', '#e9e6dc'][(r + k) % 5]} opacity=".8" />))}</g>
      <defs><radialGradient id="lampg"><stop offset="0" stopColor="#ffd98a" stopOpacity=".75" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient></defs>
      <g transform="translate(330 250)"><circle cx="80" cy="10" r="130" fill="url(#lampg)" className="lamp-glow" /><path d="M60 -90 h40 l14 34 h-68z" fill="#2c6b52" /><line x1="80" y1="-56" x2="80" y2="40" stroke="#e9e6dc" strokeWidth="3" />
        <path d="M10 60 q70 -24 140 0 v14 q-70 -24 -140 0z" fill="#f3f0e8" /><line x1="80" y1="50" x2="80" y2="74" stroke="#9aa7b4" /></g>
      <rect x="0" y="390" width="600" height="50" fill="#2a3648" />
    </S>)
    default: return (<S>
      <circle cx="480" cy="110" r="44" fill="#f0c96a" className="sun-rise" />
      {ground('#a7b48a')}
      {Array.from({ length: 6 }, (_, k) => <g key={k} className="grow" style={{ animationDelay: `${k * 0.3}s`, transformOrigin: `${80 + k * 90}px 360px` }}>
        <path d={`M${80 + k * 90} 360 V${300 - (k % 3) * 14}`} stroke="#2c6b52" strokeWidth="4" />
        <path d={`M${80 + k * 90} ${330 - (k % 3) * 8} q-24 -14 -30 -2 q14 12 30 2 M${80 + k * 90} ${312 - (k % 3) * 10} q24 -16 30 -2 q-14 12 -30 2`} fill="#3f7a52" /></g>)}
      <g className="scan-sweep"><line x1="40" y1="220" x2="560" y2="220" stroke="#e3553f" strokeWidth="2.5" /><rect x="40" y="220" width="520" height="22" fill="#e3553f" opacity=".12" /></g>
      <path d="M30 200 V360 M570 200 V360 M30 200 H570" stroke="#141613" strokeWidth="5" fill="none" />
    </S>)
  }
}

export default function Story({ compact = false }: { compact?: boolean }) {
  const [act, setAct] = useState(0)
  const refs = useRef<(HTMLElement | null)[]>([])
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setAct(Number((e.target as HTMLElement).dataset.i)) }), { rootMargin: '-45% 0px -45% 0px' })
    refs.current.forEach((el) => el && io.observe(el))
    return () => io.disconnect()
  }, [])
  const list = compact ? CH.filter((_, i) => [0, 1, 3, 5, 6].includes(i)) : CH
  return (
    <section className={`story ${compact ? 'compact' : ''}`} aria-label="Story">
      <div className="story-stage" style={{ background: list[Math.min(act, list.length - 1)].sky }}>
        {list.map((c, i) => <div key={c.k} className={`scene ${i === act ? 'on' : ''}`}><Scene i={CH.indexOf(c)} /></div>)}
        <div className="story-dots" aria-hidden="true">{list.map((c, i) => <i key={c.k} className={i === act ? 'on' : ''} />)}</div>
        <span className={`story-kicker mono ${CH.indexOf(list[act]) === 5 ? 'light' : ''}`}>{String(act + 1).padStart(2, '0')} · {list[act].k}</span>
      </div>
      <div className="story-text">
        {list.map((c, i) => (
          <article key={c.k} data-i={i} ref={(el) => { refs.current[i] = el }} className={`chapter ${i === act ? 'on' : ''}`}>
            <span className="mono">{c.k}</span>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
          </article>
        ))}
        <p className="story-end">“Where a person starts does not determine what they can invent.”{compact && <a href={href('journey')}> Read the whole journey →</a>}</p>
      </div>
    </section>
  )
}
