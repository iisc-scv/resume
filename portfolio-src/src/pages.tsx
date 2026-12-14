import { useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORIES, STATUS_LABEL, byId, coursework, earlierSites, interests, mentors, narrative, posters, projects, publications, service, talks, type Category, type Project, type Status } from './data/projects'
import { journey, KIND_LABEL, type Kind } from './data/journey'
import { href, nav, useReducedMotion, useVisible } from './lib'
import { EditOnly, Figure, LinkList, Narrative, Reveal, StatusBadge, VideoFacade, useEdit, useLightbox } from './ui'
import { CountUp, Marquee, Motif, Slideshow } from './motion'
import { Calibration, Coefficients, ControllerMatrix, EarlyWarning, FrontEndReplay, IntervalChart, RocExplorer } from './charts'
import { Gantry, GuardConsole, Heritage, PlannerExhibit, Playground, ReactiveExhibit, RobotSandbox, SignalHero } from './exhibits'
import SmokeLab from './smoke'
import Constellation from './constellation'
import Story from './story'

const FIELD = ['adaptive-slam', 'kimera', 'jetbot', 'iisc-virtual-lab', 'dice-table', 'wsn']
  .flatMap((id) => (byId(id)?.media || []).filter((m) => (m.src.includes('tb4-') || !m.src.includes('poster')) && !m.src.includes('cover') && !m.src.includes('plot-')).slice(0, 2))
const FACTS = [
  'IEEE SoutheastCon 2027 · two papers accepted',
  'ROC-AUC 0.8813 on run-held-out data',
  'r = −0.9207 · blur vs feature-inlier ratio',
  '+91.9% mean pose count, uneven floor',
  '60 frozen-SLAM runs · 5 controllers · 4 environments',
  '120 paired surgical videos',
  'SMART-TourBot · 12 tours, 0 bumper collisions',
  'Lightning talk · Imagination in Action AI Summit at MIT',
  'MIT NANDAHack · RoboAgent Guard',
  'MeitY-funded virtual physics laboratory · IISc',
  'Program Committee · Medical XR @ IEEE ISMAR 2026',
]

const ME = 'Photo supplied by the applicant'
const BEYOND: import('./data/projects').Media[] = [
  { src: 'media/cambridge-skyline.webp', alt: 'Subhash on a rooftop terrace in Cambridge at dusk with the Boston skyline behind him', caption: 'Cambridge at dusk — the Charles River and the Boston skyline.', provenance: ME },
  { src: 'media/media-lab-posters.webp', alt: 'Subhash studying MIT Media Lab Camera Culture research posters', caption: 'Reading the Camera Culture group’s research posters at the MIT Media Lab.', provenance: ME },
  { src: 'media/iia-stage.webp', alt: 'Subhash on the Imagination in Action stage', caption: 'On the Imagination in Action stage.', provenance: ME },
  { src: 'media/iia-badge.webp', alt: 'Imagination in Action AI Summit badge, April 2026', caption: 'Imagination in Action AI Summit at MIT, April 2026.', provenance: ME },
  { src: 'media/google-bayview.webp', alt: 'Subhash with a Google bike at Google Bay View', caption: 'Google Bay View — Imagination in Action, Silicon Valley.', provenance: ME },
  { src: 'media/nandini-banner.webp', alt: 'Subhash beside a Tresata NANDini banner', caption: 'Beside a “NANDini — Data for AI Agents” banner.', provenance: ME },
]

function Beyond() {
  const { open } = useLightbox()
  return (
    <section className="beyond">
      <div className="wrap">
        <div className="sec-row"><h2 className="sec">Beyond the lab</h2><p className="dim">MIT, the Media Lab and Silicon Valley — the rooms where this work is shared.</p></div>
        <div className="mosaic">
          {BEYOND.map((m, i) => (
            <Reveal key={m.src} className={`tile t${i}`} delay={i * 60}>
              <button onClick={() => open(BEYOND, i)} aria-label={`Enlarge: ${m.caption}`}>
                <img src={m.src} alt={m.alt} loading="lazy" />
                <span className="tile-cap">{m.caption}</span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

const SELECTED = ['adaptive-slam', 'surgical-smoke', 'shape-growth', 'roboagent-guard', 'heritage-digitization', 'smart-tourbot']

const allVideos = projects.flatMap((p) => (p.videos || []).map((v) => ({ ...v, project: p })))

/* =============================== HOME =============================== */
export function Home() {
  const h1 = useRef<HTMLHeadingElement>(null)
  const flag = projects.filter((p) => p.flagship)
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-text">
            <p className="kicker">Subhash Chandra · Ph.D. student, Computer Science, University of Oklahoma</p>
            <h1 ref={h1} className="sig-blur">How can intelligent systems recognize when their sensors become unreliable — and adapt how they acquire information?</h1>
            <p className="lede">I combine computational imaging, proprioceptive sensing and spatial reasoning to develop reliable perception systems for autonomous robotics, surgical extended reality (XR) and non-destructive plant phenotyping.</p>
            <div className="cta">
              <a className="btn" href={href('work')}>Enter the exhibition</a>
              <a className="btn ghost" href="Subhash_Chandra_CV.pdf" target="_blank" rel="noopener">CV (PDF)</a>
            </div>
          </div>
          <div className="portrait-stack">
            <figure className="portrait">
              <img src="media/portrait.webp" alt="Portrait of Subhash Chandra" />
            </figure>
            <div className="field-tile"><span className="mono field-label">From the field</span><Slideshow items={FIELD} interval={2600} label="Photos from projects" /></div>
          </div>
        </div>
        <div className="lab-band"><div className="wrap"><SignalHero target={h1} /></div></div>
        <Marquee items={FACTS} />
      </section>

      <section className="figures wrap" aria-label="Key figures">
        {[
          ['28,133', 'labeled samples in the offline risk evaluation'],
          ['0.8813', 'ROC-AUC on run-held-out data'],
          ['60', 'frozen-SLAM controller runs, four environments'],
          ['2', 'papers accepted, IEEE SoutheastCon 2027'],
        ].map(([v, l], i) => (
          <Reveal key={l} delay={i * 80} className="figure"><strong><CountUp value={v} /></strong><span>{l}</span></Reveal>
        ))}
      </section>

      <section className="lab-band sandbox-sec">
        <div className="wrap">
          <p className="kicker light">Lab playground · play with the ideas</p>
          <Playground />
        </div>
      </section>

      <section className="question wrap">
        <div className="q-grid">
          <h2 className="sec">One question, four threads</h2>
          <div>
            <p className="q-lead">{narrative.homeStatement}</p>
            <p className="q-vision">{narrative.vision}</p>
          </div>
        </div>
        <Constellation />
      </section>

      <section className="rooms">
        <div className="wrap"><h2 className="sec">Three rooms of current research</h2></div>
        {flag.map((p, i) => <FlagshipSpread key={p.id} p={p} n={i} />)}
      </section>

      <section className="wrap index-sec">
        <div className="sec-row"><h2 className="sec">Selected work</h2><a className="more" href={href('work')}>All {projects.length} projects →</a></div>
        <ul className="cards">{SELECTED.map((id) => <ProjectCard key={id} p={byId(id)!} />)}</ul>
      </section>

      <section className="reel-sec lab-band">
        <div className="wrap">
          <div className="sec-row"><h2 className="sec">Robots on film</h2><p className="dim">Original demonstration videos. Previews play muted while in view — click any for sound.</p></div>
          <Reel />
        </div>
      </section>

      <Beyond />


      <section className="story-sec">
        <div className="wrap"><div className="sec-row"><h2 className="sec">From a school under a tree</h2><a className="more" href={href('journey')}>The full journey →</a></div></div>
        <div className="wrap"><Story compact /></div>
      </section>

      <Groups />
    </>
  )
}

function FlagshipSpread({ p, n }: { p: Project; n: number }) {
  return (
    <Reveal as="article" className={`spread room-${p.exhibit} ${n % 2 ? 'flip' : ''} ${p.exhibit === 'gantry' ? 'wide' : ''}`}>
      <div className="wrap spread-grid">
        <div className="spread-text">
          <p className="room mono">Room {['I', 'II', 'III'][n]} · {p.years}</p>
          <h3><a href={href('work', p.id)}>{p.title}</a></h3>
          <StatusBadge s={p.status} /> <span className="dim small">{p.statusNote}</span>
          <p>{p.short}</p>
          {p.metrics && <dl className="mini-metrics">{p.metrics.slice(0, 3).map((m) => <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}</dl>}
          <a className="btn small" href={href('work', p.id)}>Open the exhibit →</a>
        </div>
        <div className="spread-media">
          {p.exhibit === 'slam' && <FrontEndReplay />}
          {p.exhibit === 'smoke' && <SmokeLab />}
          {p.exhibit === 'gantry' && <Gantry />}
        </div>
      </div>
    </Reveal>
  )
}

function Reel() {
  const sc = useRef<HTMLDivElement>(null)
  const visible = useVisible(sc, 0.5)
  const reduced = useReducedMotion()
  const [active, setActive] = useState(0)
  const [hold, setHold] = useState(false)
  const go = (dir: number) => { setHold(true); sc.current?.scrollBy({ left: dir * sc.current.clientWidth * 0.8, behavior: 'smooth' }) }
  // the item nearest the reel's left edge is the one that previews
  useEffect(() => {
    const el = sc.current; if (!el) return
    const on = () => {
      const kids = [...el.children] as HTMLElement[]
      const L = el.getBoundingClientRect().left
      let best = 0, bd = 1e9
      kids.forEach((k, i) => { const d = Math.abs(k.getBoundingClientRect().left - L); if (d < bd) { bd = d; best = i } })
      setActive(best)
    }
    el.addEventListener('scroll', on, { passive: true }); on()
    return () => el.removeEventListener('scroll', on)
  }, [])
  // auto-advance the reel every 14 s while visible, until the visitor scrolls it themselves
  useEffect(() => {
    if (!visible || reduced || hold) return
    const id = setInterval(() => {
      const el = sc.current; if (!el) return
      const next = (active + 1) % allVideos.length
      const kid = el.children[next] as HTMLElement
      el.scrollTo({ left: kid.offsetLeft - el.offsetLeft, behavior: 'smooth' })
    }, 14000)
    return () => clearInterval(id)
  }, [visible, reduced, hold, active])
  return (
    <div className="reel-wrap" onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}>
      <div className="reel" ref={sc} tabIndex={0} aria-label="Video reel; use arrow keys to scroll" onPointerDown={() => setHold(true)} onWheel={() => setHold(true)}>
        {allVideos.map((v, i) => (
          <div className={`reel-item ${v.kind === 'short' ? 'short' : ''} ${i === active ? 'active' : ''}`} key={v.id}>
            <VideoFacade id={v.id} title={v.title} kind={v.kind} autoMuted={visible && i === active} />
            <a className="mono small" href={href('work', v.project.id)}>→ {v.project.title}</a>
          </div>
        ))}
      </div>
      <div className="reel-ctl"><button className="ghost dark" onClick={() => go(-1)} aria-label="Scroll videos left">←</button><button className="ghost dark" onClick={() => go(1)} aria-label="Scroll videos right">→</button></div>
    </div>
  )
}

/* =============================== WORK INDEX =============================== */
export function WorkIndex({ compact = false }: { compact?: boolean }) {
  const [cat, setCat] = useState<Category | 'All'>(() => (sessionGet('cat') as Category) || 'All')
  const [q, setQ] = useState('')
  const list = useMemo(() => projects
    .filter((p) => cat === 'All' || p.categories.includes(cat))
    .filter((p) => !q || (p.title + ' ' + p.short + ' ' + p.context).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(!!b.flagship) - Number(!!a.flagship) || b.sortYear - a.sortYear), [cat, q])
  const pick = (c: Category | 'All') => { setCat(c); sessionSet('cat', c) }
  return (
    <div className="workindex">
      <div className="filters">
        <div className="chips" role="group" aria-label="Filter by theme">
          {(['All', ...CATEGORIES] as const).map((c) => (
            <button key={c} aria-pressed={cat === c} onClick={() => pick(c)}>{c}<span className="count">{c === 'All' ? projects.length : projects.filter((p) => p.categories.includes(c)).length}</span></button>
          ))}
        </div>
        {!compact && <label className="search"><span className="sr">Search projects</span><input type="search" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} /></label>}
      </div>
      <p className="sr" aria-live="polite">{list.length} projects shown</p>
      <ul className="cards">
        {list.map((p) => <ProjectCard key={p.id} p={p} />)}
      </ul>
      {!list.length && <p className="dim">No projects match.</p>}
    </div>
  )
}
export function ProjectCard({ p }: { p: Project }) {
  return (
    <li className={`card ${p.flagship ? 'flag' : ''}`}>
      <a href={href('work', p.id)}>
        <div className={`card-img ${p.cover ? '' : 'none'}`}>
          <CardCover p={p} />
          {p.videos?.length || p.clip ? <span className="has-video">▶ video</span> : null}
        </div>
        <div className="card-body">
          <span className="card-meta">{p.years}<i aria-hidden="true">·</i>{p.categories[0]}</span>
          <h3>{p.title}</h3>
          <p>{p.short}</p>
          <StatusBadge s={p.status} />
        </div>
      </a>
    </li>
  )
}

/** card art: cycles the project's own images while visible; imageless projects get an animated motif */
function CardCover({ p }: { p: Project }) {
  const box = useRef<HTMLDivElement>(null)
  const visible = useVisible(box, 0.4)
  const reduced = useReducedMotion()
  const imgs = (p.media || []).filter((m) => !m.tall).map((m) => m.src)
  const list = p.cover ? [p.cover, ...imgs.filter((x) => x !== p.cover)].slice(0, 4) : []
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!visible || reduced || list.length < 2) return
    const id = setInterval(() => setI((x) => (x + 1) % list.length), 2600 + (p.id.length % 5) * 300)
    return () => clearInterval(id)
  }, [visible, reduced, list.length, p.id])
  if (!list.length) return (
    <div className="cover-motif" ref={box}>
      <Motif id={p.id} />
      {p.videos?.[0] && <img className="yt-cover" src={`https://i.ytimg.com/vi/${p.videos[0].id}/hqdefault.jpg`} alt="" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />}
      <span className="glyph" aria-hidden="true">{p.glyph || p.title.split(':')[0]}</span>
    </div>
  )
  if (p.clip) return <CardClip clip={p.clip} />
  return <div className="cover-cycle" ref={box}>{list.map((src, k) => <img key={src} src={src} alt="" loading="lazy" className={k === i ? 'on' : ''} />)}</div>
}
function CardClip({ clip }: { clip: NonNullable<Project['clip']> }) {
  const v = useRef<HTMLVideoElement>(null)
  const visible = useVisible(v, 0.5)
  const reduced = useReducedMotion()
  useEffect(() => { const el = v.current; if (!el) return; if (visible && !reduced) el.play().catch(() => {}); else el.pause() }, [visible, reduced])
  return <video ref={v} className="cover-video" src={clip.src} poster={clip.poster} muted loop playsInline preload="none" aria-hidden="true" />
}

const sessionGet = (k: string) => { try { return sessionStorage.getItem('pf-' + k) } catch { return null } }
const sessionSet = (k: string, v: string) => { try { sessionStorage.setItem('pf-' + k, v) } catch { /* ignore */ } }

export function Work() {
  return (
    <div className="page wrap">
      <header className="page-head">
        <p className="kicker">Research &amp; projects</p>
        <h1>Everything built, measured or proposed</h1>
        <p className="lede">Filter by theme. Every card states its status — accepted, under review, prototype, proposed, ongoing or completed — so evidence and intent are never confused.</p>
      </header>
      <Ledger />
      <WorkIndex />
    </div>
  )
}

/* =============================== LEDGER =============================== */
function Ledger() {
  const cols: Status[] = ['accepted', 'under-review', 'prototype', 'proposed', 'ongoing']
  return (
    <section className="ledger">
      <div>
        <div className="sec-row"><h2 className="sec">Evidence ledger</h2><p className="dim">What is published, what is pending, and what is still an idea.</p></div>
        <div className="ledger-grid">
          {cols.map((c) => (
            <div key={c} className="ledger-col">
              <h3><StatusBadge s={c} /></h3>
              <ul>{projects.filter((p) => p.status === c).map((p) => <li key={p.id}><a href={href('work', p.id)}>{p.title}</a><small>{p.statusNote}</small></li>)}</ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Groups() {
  return (
    <section className="groups-sec">
      <div className="wrap">
        <div className="sec-row"><h2 className="sec">Where this goes next</h2><p className="dim">MIT Media Lab · Program in Media Arts and Sciences — groups in order of preference</p></div>
        <div className="group-grid">
          {narrative.groups.map((g) => (
            <Reveal key={g.key} className={`group g${g.preference}`} delay={g.preference * 90}>
              <span className="g-rank" aria-label={`Preference ${g.preference}`}>{g.preference}</span>
              <h3>{g.name}</h3>
              <p className="g-lead mono">{g.lead}</p>
              <Narrative text={narrative.groupStatements[g.key]} prompt={`How your work relates to ${g.name}.`} />
              <div className="g-chips">{g.projects.map((id) => <a key={id} href={href('work', id)}>{byId(id)!.title.split(/[:—]/)[0]}</a>)}</div>
            </Reveal>
          ))}
        </div>
        <div className="why">
          <h3>Why the Media Lab, and why now</h3>
          <Narrative text={narrative.whyMediaLab} prompt="Why the MIT Media Lab." />
        </div>
      </div>
      <div className="closing">
        <svg viewBox="0 0 1200 80" preserveAspectRatio="none" aria-hidden="true"><path className="closing-wave" d="M0 40 L180 40 L220 12 L260 66 L300 40 L520 40 L540 30 L560 50 L580 40 L1200 40" /></svg>
        <p className="wrap">{narrative.closing}</p>
      </div>
    </section>
  )
}

/* =============================== PROJECT PAGE =============================== */
export function ProjectPage({ id }: { id: string }) {
  const p = byId(id)
  if (!p) return <NotFound />
  const i = projects.indexOf(p)
  const prev = projects[(i - 1 + projects.length) % projects.length], next = projects[(i + 1) % projects.length]
  const back = () => (nav.count > 0 ? history.back() : (location.hash = href('work')))
  const media = p.media || []
  const vids = p.videos || []
  const showVideoInHead = !media.length && vids.length > 0
  return (
    <article className="project" key={p.id}>
      <header className="project-head">
        <div className="wrap head-grid">
          <div className="head-text">
            <button className="back" onClick={back}>← Back</button>
            <p className="kicker">{p.years} · {p.categories.join(' / ')}</p>
            <h1>{p.title}</h1>
            <p className="lede">{p.short}</p>
            <div className="status-line"><StatusBadge s={p.status} /><span>{p.statusNote}</span></div>
          </div>
          <div className="head-visual">
            {p.clip && <HeadClip clip={p.clip} />}
            {!p.clip && media.length > 0 && <HeadSlides items={media} />}
            {showVideoInHead && <VideoFacade {...vids[0]} autoMuted="self" />}
            {!media.length && !vids.length && (
              <div className="head-motif"><Motif id={p.id} /><span className="glyph-big" aria-hidden="true">{p.glyph || ''}</span><small className="mono">Illustrative animation · no data shown</small></div>
            )}
          </div>
        </div>
        {p.metrics && <div className="wrap"><dl className="metrics">{p.metrics.map((m) => <div key={m.label}><dd><CountUp value={m.value} /></dd><dt>{m.label}{m.note && <small>{m.note}</small>}</dt></div>)}</dl></div>}
      </header>

      <div className="wrap project-body">
        <aside className="facts">
          <dl>
            <dt>Context</dt><dd>{p.context}</dd>
            {p.collaborators.length > 0 && <><dt>Collaborators</dt><dd>{p.collaborators.join(', ')}</dd></>}
            <dt>Status</dt><dd>{STATUS_LABEL[p.status]}</dd>
          </dl>
          <LinkList links={p.links} />
          <EditOnly title="Media needed:">{p.missingMedia?.length ? p.missingMedia.join(' · ') : 'none listed'}</EditOnly>
          {p.confirm && <EditOnly title="Please confirm:">{p.confirm.join(' · ')}</EditOnly>}
        </aside>

        <div className="prose">
          <Section title="Question" show={!!p.question}><Narrative text={p.question} prompt="The research question in your own words." /></Section>
          <Section title="My role" show={!!p.role}><Narrative text={p.role} prompt="Your individual contribution (what you personally did)." /></Section>
          {p.method.length > 0 && <Section title="Method"><ul>{p.method.map((m) => <li key={m}>{m}</li>)}</ul></Section>}
          {p.evidence.length > 0 && <Section title="Evidence"><ul className="evidence">{p.evidence.map((m) => <li key={m}>{m}</li>)}</ul></Section>}
        </div>
      </div>

      {p.exhibit === 'slam' && (
        <section className="lab-band exhibit">
          <div className="wrap">
            <h2 className="sec">Lab bench: interrogate the data</h2>
            <div className="sandbox-intro"><h3>First, build an intuition</h3><p className="dim">A playable toy version of the problem. Then compare it with what the real robot recorded.</p><RobotSandbox /></div>
            <div className="ex-grid">
              <div className="ex-wide"><h3>Replay a real run</h3><p className="dim">Disturbance, image blur and SLAM inliers, as the robot recorded them.</p><FrontEndReplay /></div>
              <div><h3>Which controller kept SLAM producing poses?</h3><p className="dim">Five controller modes × four environments.</p><ControllerMatrix /></div>
              <div><h3>Is the probability trustworthy?</h3><p className="dim">Reliability of the predicted risk.</p><Calibration /></div>
              <div className="ex-wide"><h3>Move the decision threshold</h3><p className="dim">Offline risk model on held-out runs.</p><RocExplorer /></div>
              <div><h3>What the model relies on</h3><p className="dim">Logistic coefficients.</p><Coefficients /></div>
              <div className="ex-wide"><h3>Early warning on disjoint runs [C1]</h3><p className="dim">Two seconds ahead.</p><EarlyWarning /></div>
            </div>
          </div>
        </section>
      )}
      {p.exhibit === 'smoke' && <section className="lab-band exhibit"><div className="wrap"><h2 className="sec">What “synthetic smoke types” look like</h2><SmokeLab /></div></section>}
      {p.exhibit === 'smoke' && <section className="wrap exhibit-light"><h2 className="sec">Restoration utility, with its uncertainty</h2><IntervalChart /><EditOnly title="Paired-image slider:">Disabled until authorised real before/after surgical frames are supplied.</EditOnly></section>}
      {p.exhibit === 'gantry' && <section className="wrap exhibit-light"><h2 className="sec">How the proposed scanner would move</h2><Gantry /><EditOnly title="3D viewer:">Hidden until an authorised GLB/GLTF/PLY reconstruction is supplied.</EditOnly></section>}
      {p.exhibit === 'turntable' && <section className="wrap exhibit-light"><h2 className="sec">How an object becomes a 3D digital twin</h2><Heritage /></section>}
      {p.exhibit === 'planner' && <section className="lab-band exhibit"><div className="wrap"><h2 className="sec">Plan a tour: A* live</h2><p className="dim ex-lede">Draw walls, drop in visitors and watch the robot search, drive, wait and replan.</p><PlannerExhibit /></div></section>}
      {p.exhibit === 'reactive' && <section className="lab-band exhibit"><div className="wrap"><h2 className="sec">Behaviours in priority order, mapping as it goes</h2><p className="dim ex-lede">Drop boxes in its way or take over with the keyboard, and watch which behaviour wins.</p><ReactiveExhibit /></div></section>}
      {p.exhibit === 'guard' && <section className="lab-band exhibit"><div className="wrap"><h2 className="sec">Guard console: ten scenarios, five gates</h2><GuardConsole /></div></section>}

      {vids.length > (showVideoInHead ? 1 : 0) && (
        <section className="wrap vids"><h2 className="sec">Video</h2><div className="vid-grid">{vids.slice(showVideoInHead ? 1 : 0).map((v) => <VideoFacade key={v.id} {...v} autoMuted="self" />)}</div></section>
      )}
      {media.length > 0 && (
        <section className="wrap gallery-sec">
          <h2 className="sec">{p.id === 'adaptive-slam' ? 'Original figures' : 'Images'}</h2>
          <div className="gallery">{media.map((m, k) => <Figure key={m.src} items={media} index={k} className={m.tall ? 'tall' : ''} />)}</div>
        </section>
      )}

      <div className="wrap project-tail">
        {p.limitations.length > 0 && <Section title="Limitations and honest caveats"><ul>{p.limitations.map((m) => <li key={m}>{m}</li>)}</ul></Section>}
        <RelevanceBlock p={p} />
        <nav className="pn" aria-label="More projects">
          <a href={href('work', prev.id)}><span className="mono dim">Previous</span>{prev.title}</a>
          <a href={href('work', next.id)}><span className="mono dim">Next</span>{next.title}</a>
        </nav>
      </div>
    </article>
  )
}
function HeadClip({ clip }: { clip: NonNullable<Project['clip']> }) {
  const v = useRef<HTMLVideoElement>(null)
  const fig = useRef<HTMLElement>(null)
  const visible = useVisible(v, 0.3)
  const reduced = useReducedMotion()
  const [playing, setPlaying] = useState(false)
  const [user, setUser] = useState(false) // once the visitor takes control, stop auto play/pause
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)
  const [rate, setRate] = useState(1)
  const [muted, setMuted] = useState(true)
  useEffect(() => { const el = v.current; if (!el || user) return; if (visible && !reduced) el.play().catch(() => {}); else el.pause() }, [visible, reduced, user])
  const el = () => v.current!
  const toggle = () => { setUser(true); const x = el(); if (x.paused) x.play().catch(() => {}); else x.pause() }
  const seek = (f: number) => { setUser(true); const x = el(); if (x.duration) x.currentTime = f * x.duration }
  const cycleRate = () => { const r = rate === 1 ? 0.5 : rate === 0.5 ? 2 : 1; el().playbackRate = r; setRate(r) }
  const sound = () => { setUser(true); const x = el(); x.muted = !x.muted; setMuted(x.muted); if (!x.muted && x.paused) x.play().catch(() => {}) }
  const full = () => { const f = fig.current as HTMLElement & { webkitRequestFullscreen?: () => void }; if (document.fullscreenElement) document.exitFullscreen(); else (f.requestFullscreen?.() ?? f.webkitRequestFullscreen?.()) }
  const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seek(Math.min(1, (el().currentTime + 3) / (el().duration || 1))) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(Math.max(0, (el().currentTime - 3) / (el().duration || 1))) }
    else if (e.key === 'f') full()
    else if (e.key === 'm') sound()
  }
  return (
    <figure className={`head-clip player ${playing ? 'is-playing' : ''}`} ref={fig} tabIndex={0} onKeyDown={onKey} aria-label={`Video player: ${clip.caption}. Space to play or pause, arrow keys to skip, F for full screen.`}>
      <video ref={v} src={clip.src} poster={clip.poster} muted={muted} loop playsInline preload="metadata" aria-label={clip.caption}
        onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} />
      {!playing && <button className="player-big" onClick={toggle} aria-label="Play video"><span aria-hidden="true">▶</span></button>}
      <figcaption>{clip.caption}</figcaption>
      <div className="player-bar">
        <button onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
        <input type="range" min={0} max={1000} value={dur ? Math.round((t / dur) * 1000) : 0} onChange={(e) => seek(+e.target.value / 1000)} aria-label="Seek" style={{ ['--p' as string]: `${dur ? (t / dur) * 100 : 0}%` }} />
        <span className="mono player-time">{mmss(t)} / {mmss(dur)}</span>
        <button className="mono" onClick={cycleRate} aria-label={`Playback speed ${rate}×`}>{rate}×</button>
        <button onClick={sound} aria-label={muted ? 'Unmute' : 'Mute'}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />{muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}</svg></button>
        <button onClick={full} aria-label="Full screen"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg></button>
      </div>
    </figure>
  )
}
function HeadSlides({ items }: { items: import('./data/projects').Media[] }) {
  const { open } = useLightbox()
  return <Slideshow items={items} interval={3800} onOpen={(i) => open(items, i)} className="head-slides" label="Project images" />
}
function Section({ title, children, show = true }: { title: string; children: React.ReactNode; show?: boolean }) {
  const edit = useEdit()
  // narrative sections without text are hidden publicly, shown as prompts in edit mode
  if (!show && !edit) return null
  return <section className="psec"><h2>{title}</h2>{children}</section>
}
function RelevanceBlock({ p }: { p: Project }) {
  const edit = useEdit()
  const entries = narrative.groups.map((g) => ({ g, t: p.relevance[g.key] }))
  if (!edit && !entries.some((e) => e.t)) return null
  return (
    <section className="psec"><h2>Relevance to Media Lab groups</h2>
      {entries.map(({ g, t }) => <div key={g.key}><h3 className="small">{g.name}</h3><Narrative text={t} prompt={`Relevance of this project to ${g.name} (${g.lead}).`} /></div>)}
    </section>
  )
}

/* =============================== PUBLICATIONS =============================== */
export function Publications() {
  const [open, setOpen] = useState<string | null>('C1')
  return (
    <div className="page wrap">
      <header className="page-head"><p className="kicker">Publications</p><h1>Papers, talks and posters</h1>
        <p className="lede">Accepted papers and manuscripts under review are labelled separately. Under-review work is listed by title only, to respect review anonymity.</p></header>
      <ol className="pubs">
        {publications.map((pb) => (
          <li key={pb.key} className={open === pb.key ? 'open' : ''}>
            <button aria-expanded={open === pb.key} onClick={() => setOpen(open === pb.key ? null : pb.key)}>
              <span className="mono key">[{pb.key}]</span>
              <span className="pt">{pb.title}</span>
              <StatusBadge s={pb.status} />
            </button>
            {open === pb.key && (
              <div className="pub-detail">
                <p>{pb.authors}. “{pb.title}.” <i>{pb.venue}</i>. {STATUS_LABEL[pb.status]}.</p>
                {pb.project && <a href={href('work', pb.project)}>Related exhibit: {byId(pb.project)?.title} →</a>}
                <EditOnly title="Add when available:">DOI, camera-ready PDF, or arXiv link (only after acceptance/anonymity rules allow).</EditOnly>
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="two">
        <section><h2 className="sec">Research talks</h2><ul className="plain">{talks.map((t) => <li key={t.title}><span className="mono dim">{t.date}</span><b>{t.title}</b><span>{t.where}</span></li>)}</ul></section>
        <section><h2 className="sec">Academic posters · course projects</h2><ul className="plain">{posters.map((t) => <li key={t.text}><span className="mono dim">{t.term}</span><span>{t.text}</span><a href={href('work', t.project)}>View project →</a></li>)}</ul></section>
      </div>
      <section><h2 className="sec">Scholarly service and peer review</h2><ul className="plain">{service.map((s) => <li key={s}>{s}</li>)}</ul></section>
    </div>
  )
}

/* =============================== JOURNEY =============================== */
export function Journey() {
  const kinds = Object.keys(KIND_LABEL) as Kind[]
  const [on, setOn] = useState<Set<Kind>>(new Set(kinds))
  const toggle = (k: Kind) => { const s = new Set(on); s.has(k) ? s.delete(k) : s.add(k); setOn(s.size ? s : new Set(kinds)) }
  const items = journey.filter((j) => on.has(j.kind))
  const ol = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const on = () => {
      const el = ol.current; if (!el) return
      const r = el.getBoundingClientRect(), mid = window.innerHeight * 0.55
      el.style.setProperty('--prog', String(Math.max(0, Math.min(1, (mid - r.top) / r.height))))
    }
    on(); window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [])
  const years = Array.from(new Set(items.filter((j) => /\d/.test(j.when)).map((j) => Math.floor(j.year))))
  return (
    <div className="page journey">
      <figure className="journey-banner"><img src="media/cambridge-skyline.webp" alt="Subhash on a rooftop terrace in Cambridge at dusk, with the Charles River and the Boston skyline" /><figcaption className="mono">Cambridge, at dusk</figcaption></figure>
      <div className="wrap"><header className="page-head"><p className="kicker">Journey</p><h1>From a rural farming family to research in robotic perception</h1>
        <p className="lede">A curated timeline from the CV. Filter by type, or jump to a year.</p>
        <div className="chips" role="group" aria-label="Filter timeline">{kinds.map((k) => <button key={k} aria-pressed={on.has(k)} onClick={() => toggle(k)} className={`k-${k}`}>{KIND_LABEL[k]}</button>)}</div>
        <nav className="years mono" aria-label="Jump to year">{years.map((y) => <a key={y} href={`#/journey`} onClick={(e) => { e.preventDefault(); document.getElementById('y' + y)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}>{y}</a>)}</nav>
      </header></div>
      <div className="wrap"><Story /></div>
      <div className="wrap"><h2 className="sec tl-title">The record</h2></div>
      <ol className="timeline wrap" ref={ol}>
        {items.map((j, k) => {
          const first = items.findIndex((x) => Math.floor(x.year) === Math.floor(j.year)) === k
          return (
            <Reveal as="li" key={j.title} className={`tl k-${j.kind} ${j.image ? 'has-img' : ''}`}>
              <span className="tl-when mono" id={first ? 'y' + Math.floor(j.year) : undefined}>{j.when}</span>
              <div className="tl-body">
                <span className="tl-kind">{KIND_LABEL[j.kind]}{j.place ? ` · ${j.place}` : ''}</span>
                <h3>{j.title}</h3>
                <p>{j.detail}</p>
                {j.project && <a href={href('work', j.project)}>See the project →</a>}
              </div>
              {j.image && <img src={j.image} alt={j.imageAlt || ''} loading="lazy" />}
            </Reveal>
          )
        })}
      </ol>
      <section className="wrap coursework">
        <h2 className="sec">M.S. coursework</h2>
        <p className="dim">University of Oklahoma · M.S. Computer Science conferred 15 May 2026 · GPA 3.89 / 4.00</p>
        <ul>{coursework.map((c) => <li key={c}>{c}</li>)}</ul>
      </section>
      <section className="wrap mentors">
        <h2 className="sec">Advisors and mentors</h2>
        <ul>{mentors.map((m) => (
          <li key={m.name}>{m.url ? <a href={m.url} target="_blank" rel="noopener noreferrer"><b>{m.name}</b></a> : <b>{m.name}</b>}<span>{m.role}</span><small className="mono">{m.where}</small></li>
        ))}</ul>
      </section>
    </div>
  )
}

/* =============================== CONTACT =============================== */
export function Contact() {
  const [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText('csubhash@ou.edu'); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { setCopied(false) } }
  const L = [
    ['GitHub', 'https://github.com/subhashchandra001'],
    ['LinkedIn', 'https://www.linkedin.com/in/subhash-chandra-981684158/'],
    ['Academic website', 'https://iisc-scv.github.io/resume/'],
    ['AIROU lab profile', 'https://airou.cs.ou.edu/airou/team/subhash-chandra/'],
    ['Article: radar-based SLAM', 'https://medium.com/@subhashc.iisc/lost-in-the-fog-my-journey-into-radar-based-slam-c4232ff42fd3'],
  ]
  return (
    <div className="page wrap contact">
      <header className="page-head contact-head"><div><p className="kicker">Contact</p><h1>Let’s talk about perception that knows its limits.</h1></div>
        <figure className="contact-photo"><img src="media/media-lab-posters.webp" alt="Subhash studying MIT Media Lab Camera Culture research posters" /><figcaption className="mono">At the MIT Media Lab</figcaption></figure></header>
      <div className="contact-grid">
        <div>
          <p className="big-mail"><a href="mailto:csubhash@ou.edu">csubhash@ou.edu</a></p>
          <button className="btn ghost" onClick={copy}>{copied ? 'Copied' : 'Copy email address'}</button>
          <p className="dim">School of Computer Science, University of Oklahoma · Norman, OK, USA</p>
          <a className="btn" href="Subhash_Chandra_CV.pdf" target="_blank" rel="noopener">Download CV (PDF)</a>
        </div>
        <ul className="links big">{L.map(([l, u]) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer">{l} <span aria-hidden="true">↗</span></a></li>)}</ul>
      </div>
      <div className="contact-more">
        <section><h2 className="sec">Off the clock</h2><ul className="interests">{interests.map((i) => <li key={i}>{i}</li>)}</ul></section>
        <section><h2 className="sec">Earlier sites</h2><ul className="links">{earlierSites.map((e) => <li key={e.url}><a href={e.url}>{e.label}<span aria-hidden="true"> ↗</span></a></li>)}</ul></section>
      </div>
    </div>
  )
}

export function NotFound() {
  return <div className="page wrap"><h1>Not found</h1><p>That page doesn’t exist. <a href={href('work')}>Browse all projects →</a></p></div>
}
