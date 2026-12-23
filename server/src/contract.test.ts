import path from 'node:path'
import { expect, it } from 'vitest'
import { graphSchema, projectsSchema } from '../../src/schemas/graph.schema'
import { createApp } from './app'

it('answers with what the frontend schemas expect, on Cornifer itself', async () => {
  const project = path.resolve(import.meta.dirname, '../..')
  const app = createApp({ root: path.dirname(project), corsOrigin: 'http://localhost:5173' })
  projectsSchema.parse(await (await app.request('/api/projects')).json())

  const response = await app.request('/api/scan', { method: 'POST', body: JSON.stringify({ path: project }) })
  const graph = graphSchema.parse(await response.json())
  expect(graph.edges).toContainEqual({ source: 'src/main.tsx', target: 'src/App.tsx' })
  expect(graph.health).toEqual({ orphans: [], cycles: [], large: expect.any(Array) })
})
