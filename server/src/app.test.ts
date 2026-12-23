import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { scanProject } from './analyzer/scan'
import { createApp } from './app'
import type { Graph } from './schemas/graph'
import { isSecretFile, resolveProject } from './security/path-guard'

let base: string
let root: string
const newApp = () => createApp({ root, corsOrigin: 'http://localhost:5173' })
const scan = (target: string, app = newApp()) =>
  app.request('/api/scan', { method: 'POST', body: JSON.stringify({ path: target }) })
const preview = (file: string, project = 'demo') =>
  newApp().request(`/api/file-preview?${new URLSearchParams({ project, path: file })}`)

beforeAll(async () => {
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'cornifer-')))
  root = path.join(base, 'root')
  const files: Record<string, string> = {
    'root/demo/package.json': '{}',
    'root/demo/src/main.tsx': "import './a'\n",
    'root/demo/src/a.ts': "import { b } from '@/b'\nexport const a = b\n",
    'root/demo/src/b.ts': "import './a'\nexport const b = 1\n",
    'root/demo/src/dead.ts': 'x\n'.repeat(301),
    'root/demo/.env.local': 'SECRET=1',
    'root/demo/server.pem': 'KEY',
    'root/demo/node_modules/x/index.js': 'export {}',
    'root/notes/todo.txt': 'not a project',
    'root-sibling/secret.txt': 'outside',
  }
  for (const [file, content] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(base, file)), { recursive: true })
    await fs.writeFile(path.join(base, file), content)
  }
  await fs.symlink(path.join(base, 'root-sibling'), path.join(root, 'escape'))
  await fs.symlink(path.join(base, 'root-sibling/secret.txt'), path.join(root, 'demo/link.txt'))
  await fs.symlink(path.join(root, 'demo/.env.local'), path.join(root, 'demo/harmless.txt'))
})
afterAll(() => fs.rm(base, { recursive: true }))

describe('path guard', () => {
  it.each(['..', '../root-sibling', 'demo/../../root-sibling', '/etc', '/root', '.', 'escape', 'demo/node_modules'])(
    'refuses to scan %s',
    async (target) => expect((await scan(target)).status).toBe(403),
  )

  it('refuses system folders even when the root would allow them', async () => {
    await expect(resolveProject('/', '/etc')).rejects.toThrow('Dossier système')
  })

  it.each(['../../root-sibling/secret.txt', '/etc/passwd', 'link.txt', 'harmless.txt', '.env.local', 'server.pem', 'node_modules/x/index.js'])(
    'refuses to preview %s',
    async (file) => expect((await preview(file)).status).toBe(403),
  )

  it('recognises secret files', () => {
    const secrets = ['.env', '.ENV.production', 'a.key', 'data.db', 'data.db-wal', 'id_rsa', '.npmrc', 'credentials.json', '.vapid-keys.json']
    expect(secrets.filter((name) => !isSecretFile(name))).toEqual([])
    expect(['env.ts', 'keys.ts', 'db.ts', 'credentials.ts'].filter(isSecretFile)).toEqual([])
  })
})

describe('API', () => {
  it('lists detected projects only', async () => {
    const body = (await (await newApp().request('/api/projects')).json()) as { projects: { name: string }[] }
    expect(body.projects.map((p) => p.name)).toEqual(['demo'])
  })

  it('returns the graph without ignored or secret files', async () => {
    const response = await scan('demo')
    expect(response.status).toBe(200)
    const graph = (await response.json()) as Graph
    expect(graph.nodes.map((n) => n.id)).toEqual(['src/a.ts', 'src/b.ts', 'src/dead.ts', 'src/main.tsx'])
    expect(graph.edges).toHaveLength(3)
    expect(graph.health).toEqual({
      orphans: ['src/dead.ts'],
      cycles: [['src/a.ts', 'src/b.ts']],
      large: ['src/dead.ts'],
    })
    expect(graph.tree.map((n) => n.name)).toEqual(['src', 'package.json'])
    expect(graph.truncated).toBe(false)
  })

  it('stops at the file limit', async () => {
    const graph = await scanProject(path.join(root, 'demo'), 2)
    expect(graph.truncated).toBe(true)
  })

  it('previews 80 lines at most', async () => {
    const body = (await (await preview('src/dead.ts')).json()) as { content: string; totalLines: number }
    expect(body.content.split('\n')).toHaveLength(80)
    expect(body.totalLines).toBe(301)
  })

  it('rejects invalid bodies, foreign hosts and foreign origins', async () => {
    const app = newApp()
    expect((await app.request('/api/scan', { method: 'POST', body: '{' })).status).toBe(400)
    expect((await app.request('http://evil.test/api/projects')).status).toBe(403)
    const response = await app.request('/api/projects', { headers: { Origin: 'http://evil.test' } })
    expect(response.headers.get('access-control-allow-origin')).not.toBe('http://evil.test')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('rate limits scans', async () => {
    const app = newApp()
    const statuses = []
    for (let i = 0; i < 31; i++) statuses.push((await scan('..', app)).status)
    expect(statuses.slice(-2)).toEqual([403, 429])
  })
})
