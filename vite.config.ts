import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
}

// Fast Refresh and HMR inject inline scripts and styles: relax the CSP in dev only, never in the build.
const devCsp: Plugin = {
  name: 'dev-csp',
  apply: 'serve',
  transformIndexHtml: (html, { server }) =>
    server
      ? html
          .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
          .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
      : html,
}

// The backend CORS policy only accepts http://localhost:5173, for dev and preview alike.
const server = { headers, port: 5173, strictPort: true }

export default defineConfig({
  plugins: [react(), tailwindcss(), devCsp],
  server,
  preview: server,
  // The CSP has no data: source, so never inline assets.
  build: { assetsInlineLimit: 0 },
})
