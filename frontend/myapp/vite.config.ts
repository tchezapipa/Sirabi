import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// SIRABI - frontend na porta 3008
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3008,
    strictPort: true,
  },
  preview: {
    port: 3008,
    strictPort: true,
  },
})
