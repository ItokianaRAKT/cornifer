import { expect, it } from 'vitest'
import { demoGraph } from '../demo/demo-graph'
import { graphSchema, type GraphNode } from '../schemas/graph.schema'
import { CARD_H, CARD_W, edgesPath, layoutMap, routeEdge } from './layout'
import { visibleNodes } from './visible'
import { ZONES } from './zones'

const many: GraphNode[] = Array.from({ length: 70 }, (_, i) => ({
  id: `f${i}`,
  zone: ZONES[(i * i) % ZONES.length]!.id,
  lines: 1,
  exports: [],
}))

it('routes every edge at right angles without crossing a card', () => {
  const cards = [...layoutMap(many).cards.values()]
  expect(cards).toHaveLength(many.length)
  for (const source of cards) {
    for (const target of cards) {
      if (source === target) continue
      const points = routeEdge(source, target)
      points.slice(1).forEach(([x2, y2], i) => {
        const [x1, y1] = points[i]!
        if (x1 !== x2 && y1 !== y2) throw new Error(`Diagonal from ${source.node.id} to ${target.node.id}`)
        const hit = cards.find(
          (c) =>
            Math.max(x1, x2) > c.x && Math.min(x1, x2) < c.x + CARD_W && Math.max(y1, y2) > c.y && Math.min(y1, y2) < c.y + CARD_H,
        )
        if (hit) throw new Error(`${source.node.id} to ${target.node.id} crosses ${hit.node.id}`)
      })
    }
  }
})

it('only emits straight SVG commands', () => {
  expect(edgesPath(demoGraph.edges, layoutMap(demoGraph.nodes).cards)).toMatch(/^[ML\d .-]+$/)
})

it('ships a demo graph that matches the contract', () => {
  expect(graphSchema.parse(demoGraph)).toEqual(demoGraph)
})

it('filters by zone, direct dependencies and anomalies', () => {
  const ids = (...args: [Parameters<typeof visibleNodes>[1], Parameters<typeof visibleNodes>[2], string | null]) =>
    visibleNodes(demoGraph, ...args).map((n) => n.id)
  expect(ids(new Set(), 'none', null)).toHaveLength(demoGraph.nodes.length)
  expect(ids(new Set(['pages', 'stores', 'api', 'server']), 'none', null)).toEqual(['server/src/db/sqlite.ts', 'server/src/db/schema.ts'])
  expect(ids(new Set(), 'deps', 'src/hooks/useAuth.ts')).toEqual(['src/pages/Dashboard.tsx', 'src/hooks/useAuth.ts', 'src/api/client.ts'])
  expect(ids(new Set(), 'anomalies', null)).toEqual(['src/pages/Dashboard.tsx', 'src/utils/old-mock.ts'])
})
