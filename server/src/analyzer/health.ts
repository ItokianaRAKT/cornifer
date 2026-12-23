import type { GraphEdge, GraphNode } from '../schemas/graph'
import { isTestFile, isToolingFile } from './classify'

export const LARGE_FILE_LINES = 300

/** Files that a tool or a framework loads by itself: nobody is expected to import them. */
const ENTRY_POINT =
  /(^|\/)(main|index|App|_app|_document|_layout|middleware)\.[cm]?[jt]sx?$|(^|\/)app\/(.*\/)?(page|layout|route|loading|error|not-found|template|default)\.[jt]sx?$/

const isEntryPoint = (file: string) => ENTRY_POINT.test(file) || isTestFile(file) || isToolingFile(file)

export function findOrphans(nodes: GraphNode[], edges: GraphEdge[]): string[] {
  const imported = new Set(edges.filter((e) => e.source !== e.target).map((e) => e.target))
  return nodes.map((n) => n.id).filter((id) => !imported.has(id) && !isEntryPoint(id))
}

/** DFS with three colours: each back edge closes one cycle, returned as the path between its two ends. */
export function findCycles(nodes: GraphNode[], edges: GraphEdge[]): string[][] {
  const targets = Map.groupBy(edges, (e) => e.source)
  const done = new Set<string>()
  const stack: string[] = []
  const onStack = new Set<string>()
  const cycles: string[][] = []

  const visit = (id: string) => {
    stack.push(id)
    onStack.add(id)
    for (const { target } of targets.get(id) ?? []) {
      if (onStack.has(target)) cycles.push(stack.slice(stack.indexOf(target)))
      else if (!done.has(target)) visit(target)
    }
    stack.pop()
    onStack.delete(id)
    done.add(id)
  }
  for (const { id } of nodes) if (!done.has(id)) visit(id)
  return cycles
}
