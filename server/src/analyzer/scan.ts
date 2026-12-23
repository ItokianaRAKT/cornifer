import path from 'node:path'
import type { Graph, GraphEdge, GraphNode } from '../schemas/graph'
import { classify } from './classify'
import { findCycles, findOrphans, LARGE_FILE_LINES } from './health'
import { isModule, parseModule } from './parse'
import { resolveImport } from './resolve'
import { countLines, walk } from './walk'

/** Builds the module graph of a folder already validated by the path guard. Read-only. */
export async function scanProject(project: string, maxFiles?: number): Promise<Graph> {
  const { tree, contents, truncated } = await walk(project, maxFiles)
  const ids = [...contents.keys()].filter(isModule).sort()
  const files = new Set(ids)
  const nodes: GraphNode[] = []
  const edges: GraphEdge[] = []

  for (const id of ids) {
    const source = contents.get(id)!
    const { imports, exports } = parseModule(id, source)
    nodes.push({ id, zone: classify(id), lines: countLines(source), exports })
    const targets = new Set(imports.map((specifier) => resolveImport(id, specifier, files)))
    for (const target of targets) if (target) edges.push({ source: id, target })
  }

  return {
    project: { name: path.basename(project), path: project },
    nodes,
    edges,
    tree,
    health: {
      orphans: findOrphans(nodes, edges),
      cycles: findCycles(nodes, edges),
      large: nodes.filter((n) => n.lines > LARGE_FILE_LINES).map((n) => n.id),
    },
    truncated,
  }
}
