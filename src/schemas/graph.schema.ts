import { z } from 'zod'

export const zoneSchema = z.enum(['pages', 'stores', 'api', 'server', 'database', 'other'])

const nodeSchema = z.object({
  /** Path relative to the project, with forward slashes. */
  id: z.string(),
  zone: zoneSchema,
  lines: z.number().int().nonnegative(),
  exports: z.array(z.string()),
})

const edgeSchema = z.object({ source: z.string(), target: z.string() })

const treeNodeSchema = z.object({
  name: z.string(),
  path: z.string(),
  type: z.enum(['dir', 'file']),
  lines: z.number().int().nonnegative(),
  get children() {
    return z.array(treeNodeSchema)
  },
})

export const graphSchema = z.object({
  project: z.object({ name: z.string(), path: z.string() }),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
  tree: z.array(treeNodeSchema),
  health: z.object({
    orphans: z.array(z.string()),
    cycles: z.array(z.array(z.string())),
    large: z.array(z.string()),
  }),
  /** True when the project holds more than MAX_FILES files: the graph is then partial. */
  truncated: z.boolean(),
})


export type Zone = z.infer<typeof zoneSchema>
export type GraphNode = z.infer<typeof nodeSchema>
export type GraphEdge = z.infer<typeof edgeSchema>
export type TreeNode = z.infer<typeof treeNodeSchema>
export type Graph = z.infer<typeof graphSchema>

export const projectsSchema = z.object({
  root: z.string(),
  projects: z.array(z.object({ name: z.string(), path: z.string() })),
})

export const previewSchema = z.object({ path: z.string(), content: z.string(), totalLines: z.number() })

export type Projects = z.infer<typeof projectsSchema>
export type Preview = z.infer<typeof previewSchema>
