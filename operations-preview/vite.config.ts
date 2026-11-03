import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// An independent frontend bundle containing only OperationsHubPage and its
// component dependencies. Does not rebuild or deploy the production LYNX Worker.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) },
  },
  build: {
    outDir: fileURLToPath(new URL('../dist-operations-preview', import.meta.url)),
    emptyOutDir: true,
  },
})
