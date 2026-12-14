// Stand-alone robot sandbox, embedded in the main academic site with an <iframe>.
import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/source-serif-4/600.css'
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/600.css'
import '@fontsource/jetbrains-mono/400.css'
import './styles.css'
import SlamSim3D from './slamsim3d'

const root = document.getElementById('root')!
createRoot(root).render(<React.StrictMode><SlamSim3D embed /></React.StrictMode>)

// tell the host page how tall we are, so its iframe never scrolls
const report = () => window.parent?.postMessage({ type: 'robot-sandbox-height', h: Math.ceil(document.documentElement.scrollHeight) }, '*')
new ResizeObserver(report).observe(document.body)
window.addEventListener('load', report)
