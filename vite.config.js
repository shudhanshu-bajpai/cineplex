import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { serveCatalog } from './api/catalog.js'
import { serveParty } from './server/party.js'

export default defineConfig(({ mode }) => {
  const { TMDB_READ_TOKEN } = loadEnv(mode, process.cwd(), 'TMDB_')
  function mountApi(server) {
    server.middlewares.use('/api/catalog', (req, res) => serveCatalog(req, res, TMDB_READ_TOKEN))
    server.middlewares.use('/api/party', (req, res) => serveParty(req, res))
  }
  return {
    plugins: [
      react(),
      { name: 'catalog', configureServer: mountApi, configurePreviewServer: mountApi },
    ],
  }
})
