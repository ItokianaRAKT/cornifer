import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import { scanProject } from './analyzer/scan'
import { countLines, readText } from './analyzer/walk'
import { listProjects } from './projects'
import { graphSchema, previewQuerySchema, scanRequestSchema } from './schemas/graph'
import { PathGuardError, resolveProject, resolveProjectFile } from './security/path-guard'
import { rateLimit } from './security/rate-limit'

export interface AppOptions {
  root: string
  corsOrigin: string
}

const PREVIEW_LINES = 80
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

export function createApp({ root, corsOrigin }: AppOptions) {
  const app = new Hono()

  app.use(secureHeaders())
  app.use(cors({ origin: corsOrigin, allowMethods: ['GET', 'POST'], allowHeaders: ['Content-Type'] }))
  // CORS alone does not stop DNS rebinding: reject any Host that is not local.
  app.use(async (c, next) => {
    if (!LOCAL_HOSTS.has(new URL(c.req.url).hostname)) return c.json({ error: 'Hôte non autorisé.' }, 403)
    await next()
  })

  app.get('/api/projects', async (c) => c.json(await listProjects(root)))

  app.post('/api/scan', rateLimit(30, 60_000), async (c) => {
    const body = scanRequestSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Requête invalide.' }, 400)
    return c.json(graphSchema.parse(await scanProject(await resolveProject(root, body.data.path))))
  })

  app.get('/api/file-preview', async (c) => {
    const query = previewQuerySchema.safeParse(c.req.query())
    if (!query.success) return c.json({ error: 'Requête invalide.' }, 400)
    const project = await resolveProject(root, query.data.project)
    const text = await readText(await resolveProjectFile(project, query.data.path))
    if (text === null) return c.json({ error: 'Fichier binaire ou trop volumineux.' }, 415)
    return c.json({
      path: query.data.path,
      content: text.split('\n').slice(0, PREVIEW_LINES).join('\n'),
      totalLines: countLines(text),
    })
  })

  app.notFound((c) => c.json({ error: 'Route inconnue.' }, 404))
  app.onError((error, c) => {
    if (error instanceof PathGuardError) return c.json({ error: error.message }, error.status)
    console.error(error)
    return c.json({ error: 'Erreur interne du serveur.' }, 500)
  })
  return app
}
