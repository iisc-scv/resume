// Copies the production build (dist/) to mit/ in the repository, served by GitHub Pages at
// https://iisc-scv.github.io/resume/mit/ . The main site at the repository root is untouched.
import { cpSync, rmSync, existsSync, readdirSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dist = join(here, '..', 'dist')
const root = join(here, '..', '..', 'mit')
if (!existsSync(join(dist, 'index.html'))) { console.error('Run "npm run build" first.'); process.exit(1) }
rmSync(root, { recursive: true, force: true })
mkdirSync(root, { recursive: true })
for (const name of readdirSync(dist)) cpSync(join(dist, name), join(root, name), { recursive: true })
console.log('Published dist/ to', root)
