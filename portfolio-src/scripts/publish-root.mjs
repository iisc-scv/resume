// Copies the production build (dist/) to the repository root, which GitHub Pages serves.
// Only the files this site owns are replaced; document/, img/, classic.html, gallary.html etc. are untouched.
import { cpSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dist = join(here, '..', 'dist')
const root = join(here, '..', '..')
if (!existsSync(join(dist, 'index.html'))) { console.error('Run "npm run build" first.'); process.exit(1) }
for (const name of ['assets', 'media', 'data', 'index.html', 'Subhash_Chandra_CV.pdf']) rmSync(join(root, name), { recursive: true, force: true })
for (const name of readdirSync(dist)) cpSync(join(dist, name), join(root, name), { recursive: true })
console.log('Published dist/ to', root)
