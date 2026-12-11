import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative asset paths so the built index.html resolves its JS/CSS when
  // loaded from chrome-extension://<id>/index.html.
  base: './',
})
