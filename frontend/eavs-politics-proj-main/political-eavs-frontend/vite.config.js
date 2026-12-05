import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Vendor code changes far less often than the app, so it gets its own files: a deploy
        // then reuses the cached chunks instead of invalidating one 900 KB bundle. Matched by
        // path because a package entry alone leaves its internals in the app chunk.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('leaflet')) return 'leaflet';
          if (id.includes('@mui/') || id.includes('@emotion/')) return 'mui';
          if (/(react-dom|react-router|scheduler|node_modules[\\/]react[\\/])/.test(id)) return 'react';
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
