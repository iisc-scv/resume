import { useEffect, useRef, useState } from 'react'
import { href, readEdit, useRoute, writeEdit } from './lib'
import { EditCtx, LightboxProvider } from './ui'
import { Contact, Home, Journey, NotFound, ProjectPage, Publications, Work } from './pages'
import { byId } from './data/projects'
import { useTilt } from './motion'

const NAV = [
  ['home', 'Home'],
  ['work', 'Research & projects'],
  ['publications', 'Publications'],
  ['journey', 'Journey'],
  ['contact', 'Contact'],
] as const

function ScrollBar() {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const on = () => { const h = document.documentElement; bar.current?.style.setProperty('--p', String(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight))) }
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return <div className="scrollbar" ref={bar} aria-hidden="true" />
}

export default function App() {
  const route = useRoute()
  useTilt()
  const [edit, setEdit] = useState(readEdit)
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    setMenu(false)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    const t = route.page === 'work' && route.id ? byId(route.id)?.title : NAV.find((n) => n[0] === route.page)?.[1]
    document.title = `${t && route.page !== 'home' ? t + ' — ' : ''}Subhash Chandra · Research exhibition`
    // move focus to main content for screen-reader users on route change (not on first load)
    const main = document.getElementById('main')
    if (main && performance.now() > 1500) main.focus({ preventScroll: true })
  }, [route.page, route.id])

  const page = (() => {
    switch (route.page) {
      case 'home': return <Home />
      case 'work': return route.id ? <ProjectPage id={route.id} /> : <Work />
      case 'publications': return <Publications />
      case 'journey': return <Journey />
      case 'contact': return <Contact />
      default: return <NotFound />
    }
  })()

  return (
    <EditCtx.Provider value={edit}>
      <LightboxProvider>
        <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
        {edit && <div className="editbar" role="status">Editing mode — yellow notes mark applicant-authored text and missing media. They are hidden on the public site.</div>}
        <ScrollBar />
        <header className="nav">
          <div className="wrap nav-in">
            <a className="brand" href={href('home')} aria-label="Subhash Chandra — home">
              <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 19 L8 19 L11 8 L16 26 L19 13 L22 19 L30 19" /></svg>
              <span>Subhash Chandra</span>
            </a>
            <button className="menu-btn" aria-expanded={menu} aria-controls="navlist" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
            <nav aria-label="Primary">
              <ul id="navlist" className={menu ? 'open' : ''}>
                {NAV.map(([k, l]) => (
                  <li key={k}><a href={href(k)} aria-current={route.page === k ? 'page' : undefined}>{l}</a></li>
                ))}
              </ul>
            </nav>
          </div>
        </header>
        <main id="main" tabIndex={-1}><div className="page-enter" key={route.page + (route.id || '')}>{page}</div></main>
        <footer className="foot">
          <div className="wrap foot-in">
            <div>
              <b>Subhash Chandra</b>
              <p>Ph.D. student, Computer Science, University of Oklahoma. <a href="mailto:csubhash@ou.edu">csubhash@ou.edu</a></p>
              <p className="dim small">Personal research portfolio. Not affiliated with or endorsed by MIT. All media are the author’s own unless credited; figures and data come from the linked public repositories.</p>
            </div>
            <div className="foot-links">
              {NAV.map(([k, l]) => <a key={k} href={href(k)}>{l}</a>)}
              <a href="Subhash_Chandra_CV.pdf" target="_blank" rel="noopener">CV (PDF)</a>
              <a href="../">Main site</a>
              {edit && <label className="edit-toggle"><input type="checkbox" checked={edit} onChange={(e) => { setEdit(e.target.checked); writeEdit(e.target.checked) }} /> Editing mode</label>}
            </div>
          </div>
        </footer>
      </LightboxProvider>
    </EditCtx.Provider>
  )
}
