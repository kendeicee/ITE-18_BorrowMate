import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      // Proxy API calls to the Laravel backend in development.
      // Frontend should call `/api/...`, which Vite forwards to http://localhost:8000/api/...
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // In production, output the built SPA into the Laravel public directory
    // so Apache/XAMPP can serve it as the main frontend.
    outDir: '../backend/public',
    emptyOutDir: false, // avoid wiping other Laravel public assets
  },
})

