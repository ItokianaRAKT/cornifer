import type { Graph, GraphNode, Zone } from '../schemas/graph.schema'

export type Filter = 'none' | 'deps' | 'anomalies' | 'orphans' | 'cycles' | 'large'

/** Modules left on the map once the zones and the active filter are applied. */
export function visibleNodes(graph: Graph, hidden: ReadonlySet<Zone>, filter: Filter, selected: string | null): GraphNode[] {
  const { orphans, cycles, large } = graph.health
  const anomalies = { orphans, cycles: cycles.flat(), large }
  let ids: string[] | null = null
  if (filter === 'deps') {
    ids = [selected ?? '']
    for (const { source, target } of graph.edges) {
      if (source === selected) ids.push(target)
      if (target === selected) ids.push(source)
    }
  } else if (filter === 'anomalies') ids = Object.values(anomalies).flat()
  else if (filter !== 'none') ids = anomalies[filter]

  const only = ids && new Set(ids)
  return graph.nodes.filter((n) => !hidden.has(n.zone) && (!only || only.has(n.id)))
}
