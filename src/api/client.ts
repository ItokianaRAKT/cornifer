import { z } from 'zod'
import { graphSchema, previewSchema, projectsSchema } from '../schemas/graph.schema'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3003'

/** The backend cannot be reached: the interface falls back to the demo map. */
export class OfflineError extends Error {}

async function request<T>(schema: z.ZodType<T>, path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(API_URL + path, init)
  } catch {
    throw new OfflineError('Serveur Cornifer injoignable.')
  }
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const failure = z.object({ error: z.string() }).safeParse(body)
    throw new Error(failure.success ? failure.data.error : `Erreur ${response.status} du serveur.`)
  }
  const result = schema.safeParse(body)
  if (!result.success) throw new Error('Réponse inattendue du serveur.')
  return result.data
}

export const fetchProjects = () => request(projectsSchema, '/api/projects')

export const scanProject = (path: string) =>
  request(graphSchema, '/api/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  })

export const fetchPreview = (project: string, path: string) =>
  request(previewSchema, `/api/file-preview?${new URLSearchParams({ project, path })}`)
