import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves the app under /ArquiStats/; Vercel (which sets VERCEL=1 at build time)
// serves it from the domain root.
export default defineConfig({
  base: process.env.VERCEL ? '/' : '/ArquiStats/',
  plugins: [react()],
})
