import { serve } from '@hono/node-server'
import { createApp } from './app'
import { config } from './config'

const app = createApp({ root: config.ALLOWED_PROJECTS_ROOT, corsOrigin: config.CORS_ORIGIN })

// Loopback only: this server exposes source code.
serve({ fetch: app.fetch, port: config.PORT, hostname: '127.0.0.1' }, ({ port }) =>
  console.log(`Cornifer server: http://localhost:${port} (root: ${config.ALLOWED_PROJECTS_ROOT})`),
)
