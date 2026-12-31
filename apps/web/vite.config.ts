import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // the server serves <repo>/dist (see deploy.sh), so keep the bundle at the repo root
  build: { outDir: '../../dist', emptyOutDir: true },
})
