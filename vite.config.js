import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base: the same build works on GitHub Pages (/ArquiStats/) and on Vercel (domain root).
// Safe because routing lives in the URL hash, so index.html is always served from the app root.
export default defineConfig({
  base: './',
  plugins: [react()],
})
