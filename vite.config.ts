import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
  build: {
    chunkSizeWarningLimit: 700,  // main bundle includes ReactFlow + WebGL shaders
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
})
