import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' makes the build work from any GitHub Pages path
// (user.github.io/repo/, or a sub-folder such as /resume/portfolio/).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 600, rollupOptions: { input: { main: 'index.html', sandbox: 'sandbox.html' } } },
})
