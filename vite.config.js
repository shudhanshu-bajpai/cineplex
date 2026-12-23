import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { serveCatalog } from './api/catalog.js'

export default defineConfig(({ mode }) => {
  const { TMDB_READ_TOKEN } = loadEnv(mode, process.cwd(), 'TMDB_')
  function mountCatalog(server) {
    server.middlewares.use('/api/catalog', (req, res) => serveCatalog(req, res, TMDB_READ_TOKEN))
  }
  return {
    plugins: [
      react(),
      { name: 'catalog', configureServer: mountCatalog, configurePreviewServer: mountCatalog },
    ],
  }
})
