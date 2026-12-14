import { useEffect, useRef, useState } from 'react'
import type React from 'react'

/* ---------- hash routing (GitHub Pages friendly) ---------- */
export function parseHash(h = window.location.hash) {
  const path = h.replace(/^#\/?/, '').split('?')[0]
  const parts = path.split('/').filter(Boolean)
  return { page: parts[0] || 'home', id: parts[1] || null }
}
export function useRoute() {
  const [route, setRoute] = useState(parseHash())
  useEffect(() => {
    const on = () => { nav.count++; setRoute(parseHash()) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
/** number of in-app navigations; lets “Back” use browser history only when it stays inside the site */
export const nav = { count: 0 }
export const href = (page: string, id?: string) => `#/${page}${id ? '/' + id : ''}`

/* ---------- edit mode: add ?edit to the URL, or toggle in footer ---------- */
const EDIT_KEY = 'portfolio-edit-mode'
export function readEdit(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has('edit')) return true
    return localStorage.getItem(EDIT_KEY) === '1'
  } catch { return false }
}
export function writeEdit(v: boolean) { try { localStorage.setItem(EDIT_KEY, v ? '1' : '0') } catch { /* storage unavailable */ } }

/* ---------- data loading ---------- */
const cache = new Map<string, Promise<unknown>>()
export function useJSON<T>(file: string): T | null {
  const [data, setData] = useState<T | null>(null)
  useEffect(() => {
    let live = true
    if (!cache.has(file)) cache.set(file, fetch(`data/${file}`).then((r) => { if (!r.ok) throw new Error(file); return r.json() }))
    cache.get(file)!.then((d) => live && setData(d as T)).catch(() => cache.delete(file))
    return () => { live = false }
  }, [file])
  return data
}

/* ---------- motion & visibility ---------- */
export function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => window.matchMedia?.(q).matches ?? false)
  useEffect(() => {
    const m = window.matchMedia?.(q); if (!m) return
    const on = () => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

export function useInView<T extends Element>(margin = '0px 0px -10% 0px') {
  const ref = useRef<T | null>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el || seen) return
    if (!('IntersectionObserver' in window)) { setSeen(true); return }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect() } }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [seen, margin])
  return [ref, seen] as const
}

/** true while the element is on screen (continuous, unlike useInView) */
export function useVisible(ref: React.RefObject<Element>, threshold = 0.25) {
  const [v, setV] = useState(false)
  const io = useRef<IntersectionObserver | null>(null)
  const seen = useRef<Element | null>(null)
  useEffect(() => {
    const el = ref.current
    if (el === seen.current || !('IntersectionObserver' in window)) return
    io.current?.disconnect(); seen.current = el
    if (!el) return
    io.current = new IntersectionObserver(([e]) => setV(e.isIntersecting), { threshold })
    io.current.observe(el)
  })
  useEffect(() => () => io.current?.disconnect(), [])
  return v
}

/**
 * Autoplay policy used by every exhibit: plays only while visible, never under
 * prefers-reduced-motion, and stops for good once the visitor takes control.
 */
export function useAutoplay(ref: React.RefObject<Element>, threshold = 0.25) {
  const visible = useVisible(ref, threshold)
  const reduced = useReducedMotion()
  const [stopped, setStopped] = useState(false)
  return { auto: visible && !reduced && !stopped, visible, reduced, stopped, takeOver: () => setStopped(true), resume: () => setStopped(false) }
}

/** calls fn every `ms` while `on` */
export function useTicker(on: boolean, ms: number, fn: () => void) {
  const f = useRef(fn); f.current = fn
  useEffect(() => { if (!on) return; const id = setInterval(() => f.current(), ms); return () => clearInterval(id) }, [on, ms])
}

/** measures an element's width; re-attaches if the element behind the ref changes (e.g. after data loads) */
export function useWidth<T extends Element>(initial = 640) {
  const ref = useRef<T | null>(null)
  const [w, setW] = useState(initial)
  const ro = useRef<ResizeObserver | null>(null)
  const seen = useRef<Element | null>(null)
  useEffect(() => {
    const el = ref.current
    if (el === seen.current) return
    ro.current?.disconnect(); seen.current = el
    if (!el) return
    ro.current = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.current.observe(el)
  })
  useEffect(() => () => ro.current?.disconnect(), [])
  return [ref, w] as const
}

export const fmt = (x: number, d = 2) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
