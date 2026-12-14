import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { STATUS_LABEL, type Media, type Status, type LinkRef } from './data/projects'
import { useInView, useReducedMotion, useVisible } from './lib'

/* ---------- edit mode context ---------- */
export const EditCtx = createContext(false)
export const useEdit = () => useContext(EditCtx)

/** Applicant-authored text. Hidden publicly when empty; shown as a writing prompt in edit mode. */
export function Narrative({ text, prompt, as = 'p' }: { text: string | null | undefined; prompt: string; as?: 'p' | 'div' }) {
  const edit = useEdit()
  if (text) { const T = as; return <T>{text}</T> }
  if (!edit) return null
  return <div className="editnote" role="note"><b>Applicant to write</b> {prompt}</div>
}
export function EditOnly({ children, title }: { children: ReactNode; title: string }) {
  if (!useEdit()) return null
  return <div className="editnote" role="note"><b>{title}</b> {children}</div>
}

/* ---------- status ---------- */
export function StatusBadge({ s }: { s: Status }) {
  return <span className={`badge st-${s}`}><i aria-hidden="true" />{STATUS_LABEL[s]}</span>
}

/* ---------- scroll reveal ---------- */
export function Reveal({ children, className = '', as = 'div', delay = 0 }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'li' | 'article'; delay?: number }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  const T = as as 'div'
  return <T ref={ref} className={`reveal ${seen ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</T>
}

/* ---------- lightbox ---------- */
type LB = { open: (items: Media[], i: number) => void }
const LightboxCtx = createContext<LB>({ open: () => {} })
export const useLightbox = () => useContext(LightboxCtx)

export function LightboxProvider({ children }: { children: ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const back = useRef<HTMLElement | null>(null)
  const [items, setItems] = useState<Media[]>([])
  const [i, setI] = useState(0)
  const open = useCallback((it: Media[], idx: number) => {
    back.current = document.activeElement as HTMLElement
    setItems(it); setI(idx)
    requestAnimationFrame(() => dlg.current?.showModal())
  }, [])
  const close = () => dlg.current?.close()
  useEffect(() => {
    const d = dlg.current; if (!d) return
    const onClose = () => { back.current?.focus?.(); document.body.classList.remove('locked') }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((x) => (x + 1) % Math.max(1, items.length))
      if (e.key === 'ArrowLeft') setI((x) => (x - 1 + items.length) % Math.max(1, items.length))
    }
    d.addEventListener('close', onClose); d.addEventListener('keydown', onKey)
    return () => { d.removeEventListener('close', onClose); d.removeEventListener('keydown', onKey) }
  }, [items.length])
  useEffect(() => { if (items.length) document.body.classList.add('locked') }, [items, i])
  const m = items[i]
  return (
    <LightboxCtx.Provider value={{ open }}>
      {children}
      <dialog ref={dlg} className="lightbox" aria-label="Image viewer" onClick={(e) => { if (e.target === dlg.current) close() }}>
        {m && (
          <figure>
            <img src={m.src} alt={m.alt} />
            <figcaption>
              <span>{m.caption}</span>
              <small>Source: {m.provenance}</small>
            </figcaption>
          </figure>
        )}
        <div className="lb-bar">
          {items.length > 1 && <>
            <button onClick={() => setI((i - 1 + items.length) % items.length)} aria-label="Previous image">←</button>
            <span className="mono">{i + 1} / {items.length}</span>
            <button onClick={() => setI((i + 1) % items.length)} aria-label="Next image">→</button>
          </>}
          <button onClick={close} className="lb-close" autoFocus>Close <kbd>Esc</kbd></button>
        </div>
      </dialog>
    </LightboxCtx.Provider>
  )
}

export function Figure({ items, index, className = '', showCaption = true }: { items: Media[]; index: number; className?: string; showCaption?: boolean }) {
  const { open } = useLightbox()
  const m = items[index]
  return (
    <figure className={`fig ${className}`}>
      <button className="fig-btn" onClick={() => open(items, index)} aria-label={`Enlarge: ${m.caption}`}>
        <img src={m.src} alt={m.alt} loading="lazy" decoding="async" />
        <span className="fig-zoom" aria-hidden="true">⤢</span>
      </button>
      {showCaption && <figcaption>{m.caption} <span className="prov">{m.provenance}</span></figcaption>}
    </figure>
  )
}

/* ---------- YouTube: muted autoplay while visible, click for sound ---------- */
/**
 * autoMuted: true  -> plays muted & looped while on screen (parent decides; one at a time)
 *            'self'-> decides itself from its own visibility
 * Under prefers-reduced-motion nothing plays until clicked.
 */
export function VideoFacade({ id, title, kind, poster, autoMuted = false }: { id: string; title: string; kind?: 'short'; poster?: string; autoMuted?: boolean | 'self' }) {
  const [clicked, setClicked] = useState(false)
  const [thumbFailed, setThumbFailed] = useState(false)
  const reduced = useReducedMotion()
  const box = useRef<HTMLElement>(null)
  const selfVisible = useVisible(box, 0.6)
  const wantAuto = !reduced && !clicked && (autoMuted === 'self' ? selfVisible : !!autoMuted)
  const watch = kind === 'short' ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`
  const thumb = poster || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  const src = clicked
    ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
    : `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&rel=0&modestbranding=1&playsinline=1`
  return (
    <figure className={`video ${kind === 'short' ? 'short' : ''}`} ref={box}>
      <div className="video-frame">
        {!thumbFailed && <img className="video-thumb" src={thumb} alt="" loading="lazy" onError={() => setThumbFailed(true)} />}
        {thumbFailed && <span className="video-fallback" aria-hidden="true"><span className="mono">youtube / {id}</span></span>}
        {(clicked || wantAuto) && (
          <iframe
            key={clicked ? 'sound' : 'muted'}
            src={src}
            title={title}
            tabIndex={clicked ? 0 : -1}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
        {!clicked && (
          <button className={`video-play ${wantAuto ? 'live' : ''}`} onClick={() => setClicked(true)} aria-label={`Play video with sound: ${title}`}>
            <span className={`play ${reduced ? '' : 'pulse'}`} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
            {wantAuto && <span className="muted-tag mono" aria-hidden="true"><i />muted preview · click for sound</span>}
          </button>
        )}
      </div>
      <figcaption>
        <span>{title}</span>
        <a href={watch} target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>
      </figcaption>
    </figure>
  )
}

export function LinkList({ links }: { links: LinkRef[] }) {
  if (!links.length) return null
  return (
    <ul className="links">
      {links.map((l) => (
        <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<span aria-hidden="true"> ↗</span></a></li>
      ))}
    </ul>
  )
}
