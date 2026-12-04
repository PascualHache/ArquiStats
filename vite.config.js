import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Served from https://pascualhache.github.io/ArquiStats/
export default defineConfig({
  base: '/ArquiStats/',
  plugins: [react()],
})
