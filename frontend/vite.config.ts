import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiPrefix = env.VITE_API_BASE_URL || '/api'
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || 'http://localhost:8080'

  return {
    plugins: [react()],
    server: {
      port: 5173,
      // Only proxy relative prefixes; absolute VITE_API_BASE_URL calls the
      // backend directly.
      proxy: apiPrefix.startsWith('/')
        ? {
            [apiPrefix]: {
              target: proxyTarget,
              changeOrigin: true,
              rewrite: (path) => path.replace(new RegExp(`^${apiPrefix}`), ''),
            },
          }
        : undefined,
    },
  }
})
