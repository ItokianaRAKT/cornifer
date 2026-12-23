import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'

export interface AppOptions {
  root: string
  corsOrigin: string
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

export function createApp({ corsOrigin }: AppOptions) {
  const app = new Hono()

  app.use(secureHeaders())
  app.use(cors({ origin: corsOrigin, allowMethods: ['GET', 'POST'], allowHeaders: ['Content-Type'] }))
  // CORS alone does not stop DNS rebinding: reject any Host that is not local.
  app.use(async (c, next) => {
    if (!LOCAL_HOSTS.has(new URL(c.req.url).hostname)) return c.json({ error: 'Hôte non autorisé.' }, 403)
    await next()
  })

  app.notFound((c) => c.json({ error: 'Route inconnue.' }, 404))
  app.onError((error, c) => {
    console.error(error)
    return c.json({ error: 'Erreur interne du serveur.' }, 500)
  })
  return app
}
