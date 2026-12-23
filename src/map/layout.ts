import type { GraphEdge, GraphNode, Zone } from '../schemas/graph.schema'
import { ZONES } from './zones'

export const CARD_W = 140
export const CARD_H = 60
const GUTTER = 48
const ROW_GAP = 28
const PITCH_X = CARD_W + GUTTER
const PITCH_Y = CARD_H + ROW_GAP
const PANEL_PAD = 8
const PANEL_HEAD = 36
const LANES = 6

export interface Card {
  node: GraphNode
  col: number
  row: number
  x: number
  y: number
}

export interface Panel {
  zone: Zone
  label: string
  x: number
  y: number
  width: number
  height: number
}

export interface Layout {
  cards: Map<string, Card>
  panels: Panel[]
  width: number
  height: number
}

/**
 * Every card sits on one shared grid, whatever its zone. The free space between rows and columns therefore
 * lines up across the whole map, which lets edges travel through it without ever crossing a card.
 */
export function layoutMap(nodes: GraphNode[]): Layout {
  const maxRows = Math.max(5, Math.ceil(1.5 * Math.sqrt(nodes.length)))
  const zones = ZONES.map((zone) => ({ ...zone, nodes: nodes.filter((n) => n.zone === zone.id) })).filter((z) => z.nodes.length)
  const tallest = Math.max(0, ...zones.map((z) => Math.min(maxRows, z.nodes.length)))
  const cards: Layout['cards'] = new Map()
  const panels: Panel[] = []
  let firstCol = 0

  for (const zone of zones) {
    const rows = Math.min(maxRows, zone.nodes.length)
    const cols = Math.ceil(zone.nodes.length / maxRows)
    const firstRow = Math.floor((tallest - rows) / 2)
    zone.nodes.forEach((node, i) => {
      const col = firstCol + Math.floor(i / maxRows)
      const row = firstRow + (i % maxRows)
      cards.set(node.id, { node, col, row, x: col * PITCH_X, y: row * PITCH_Y })
    })
    panels.push({
      zone: zone.id,
      label: zone.label,
      x: firstCol * PITCH_X - PANEL_PAD,
      y: firstRow * PITCH_Y - PANEL_HEAD,
      width: cols * PITCH_X - GUTTER + 2 * PANEL_PAD,
      height: rows * PITCH_Y - ROW_GAP + PANEL_HEAD + 16,
    })
    firstCol += cols
  }
  return { cards, panels, width: Math.max(0, firstCol * PITCH_X - GUTTER), height: Math.max(0, tallest * PITCH_Y - ROW_GAP) }
}

export type Point = [x: number, y: number]

/** Manhattan route: horizontal and vertical segments only, through gutters and row gaps. */
export function routeEdge(source: Card, target: Card): Point[] {
  // Edges leaving one card share a lane; neighbouring rows use different ones to stay readable.
  const lane = 10 + (source.row % LANES) * 5
  const sourceY = source.y + CARD_H / 2
  const targetY = target.y + CARD_H / 2
  const forward = source.col < target.col
  const sameCol = source.col === target.col

  const exitX = forward || sameCol ? source.x + CARD_W : source.x
  const enterX = forward ? target.x : target.x + CARD_W
  const exitLane = forward || sameCol ? exitX + lane : exitX - lane
  const start: Point[] = [[exitX, sourceY], [exitLane, sourceY]]
  const end: Point[] = [[enterX, targetY]]
  if (Math.abs(source.col - target.col) <= 1) return [...start, [exitLane, targetY], ...end]

  // Columns stand in between: cross them in the gap next to the target row.
  const gapY = sourceY < targetY ? target.y - ROW_GAP / 2 : target.y + CARD_H + ROW_GAP / 2
  const enterLane = forward ? enterX - GUTTER + lane : enterX + GUTTER - lane
  return [...start, [exitLane, gapY], [enterLane, gapY], [enterLane, targetY], ...end]
}

const ARROW = 5

/** SVG path of several edges, arrowheads included: one DOM node draws them all. */
export function edgesPath(edges: GraphEdge[], cards: Layout['cards']): string {
  let d = ''
  for (const edge of edges) {
    const source = cards.get(edge.source)
    const target = cards.get(edge.target)
    if (!source || !target || source === target) continue
    const points = routeEdge(source, target)
    const [tipX, tipY] = points.at(-1)!
    const back = tipX + (points.at(-2)![0] < tipX ? -ARROW : ARROW)
    d += `M${points.map((p) => p.join(' ')).join('L')}M${back} ${tipY - ARROW}L${tipX} ${tipY}L${back} ${tipY + ARROW}`
  }
  return d
}
