import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { splitCountyBoundaries } from './scripts/split-county-boundaries.js'

// One geometry file per state, generated for `vite` and `vite build` alike so no entry point can
// produce a build whose state pages have no county layer.
function countyBoundaries() {
  let root
  return {
    name: 'split-county-boundaries',
    configResolved(config) {
      root = config.root
    },
    async buildStart() {
      await splitCountyBoundaries(root)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
    countyBoundaries(),
  ],
  build: {
    rollupOptions: {
      output: {
        // Vendor code changes far less often than the app, so it gets its own files: a deploy
        // then reuses the cached chunks instead of invalidating one 900 KB bundle. Matched by
        // path because a package entry alone leaves its internals in the app chunk.
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return undefined;
          if (id.includes('/leaflet/') || id.includes('/react-leaflet/') || id.includes('/@react-leaflet/')) return 'leaflet';
          if (id.includes('/@mui/') || id.includes('/@emotion/')) return 'mui';
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/react-router') || id.includes('/scheduler/')) return 'react';
          if (id.includes('/axios/')) return 'vendor';
          return undefined;
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
