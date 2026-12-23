import path from 'node:path'
import { z } from 'zod'

// Both src/ and dist/ sit one level below server/, itself inside cornifer/.
const defaultRoot = path.resolve(import.meta.dirname, '../../..')

export const config = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3003),
    ALLOWED_PROJECTS_ROOT: z.string().min(1).default(defaultRoot),
    CORS_ORIGIN: z.url().default('http://localhost:5173'),
  })
  .parse(process.env)
