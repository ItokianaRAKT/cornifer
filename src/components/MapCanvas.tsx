import { Database, FileCode, Minus, Maximize, Plus, TriangleAlert, X } from 'lucide-react'
import { memo, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { type Card, CARD_H, CARD_W, edgesPath, layoutMap } from '../map/layout'
import { type Filter, visibleNodes } from '../map/visible'
import { useCartography } from '../store/cartography.store'

const MIN_ZOOM = 0.05
const MAX_ZOOM = 2.5
const MARGIN = 36

const FILTER_LABELS: Record<Exclude<Filter, 'none' | 'deps'>, string> = {
  anomalies: 'Fichiers avec une anomalie',
  orphans: 'Fichiers orphelins',
  cycles: 'Fichiers pris dans un cycle',
  large: 'Fichiers volumineux',
}

interface View {
  x: number
  y: number
  zoom: number
}

function shortLabel(id: string) {
  const parts = id.split('/')
  const label = parts.slice(-2).join('/')
  return label.length > 21 ? parts.at(-1)! : label
}

type CardState = 'selected' | 'linked' | 'orphan' | 'idle'
const CARD_STYLES: Record<CardState, string> = {
  selected: 'border-2 border-cobalt bg-pale shadow-md',
  linked: 'border-cyan bg-pale/60',
  orphan: 'border-warn-line bg-warn-pale',
  idle: 'border-line bg-panel hover:border-cyan',
}

const ModuleCard = memo(function ModuleCard({ card, state, orphan }: { card: Card; state: CardState; orphan: boolean }) {
  const select = useCartography((s) => s.select)
  const Icon = orphan ? TriangleAlert : card.node.zone === 'database' ? Database : FileCode
  return (
    <button
      type="button"
      data-module={card.node.id}
      title={`${card.node.id} · ${card.node.lines} lignes`}
      aria-pressed={state === 'selected'}
      onClick={(event) => {
        event.stopPropagation()
        select(card.node.id)
      }}
      style={{ left: card.x, top: card.y, width: CARD_W, height: CARD_H }}
      className={`absolute flex flex-col items-center justify-center gap-1 rounded-md border px-1.5 text-xs font-medium ${CARD_STYLES[state]}`}
    >
      <Icon className={`size-4 ${orphan ? 'text-warn-line' : ''}`} aria-hidden />
      <span className="max-w-full truncate">{shortLabel(card.node.id)}</span>
      {(state === 'selected' || orphan) && (
        <span
          className={`absolute -bottom-2.5 rounded-full px-2 py-0.5 text-[10px] leading-3 font-semibold whitespace-nowrap text-white ${
            state === 'selected' ? 'bg-cobalt' : 'bg-amber-700'
          }`}
        >
          {state === 'selected' ? (orphan ? 'Sélectionné · Orphelin' : 'Sélectionné') : 'Orphelin — 0 import'}
        </span>
      )}
    </button>
  )
})

export function MapCanvas() {
  const { graph, hidden, filter, selected, camera, scanning, setFilter, select } = useCartography()
  const container = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const dragged = useRef(false)
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 })
  /** Only camera moves are animated: a drag or a wheel must stick to the hand. */
  const [animated, setAnimated] = useState(false)

  // Outside of the dependency view, selecting a card must not recompute the layout.
  const focus = filter === 'deps' ? selected : null
  const layout = useMemo(
    () => (graph ? layoutMap(visibleNodes(graph, hidden, filter, focus)) : null),
    [graph, hidden, filter, focus],
  )
  const orphans = useMemo(() => new Set(graph?.health.orphans), [graph])
  const linked = useMemo(
    () => new Set(graph?.edges.flatMap((e) => (e.source === selected ? e.target : e.target === selected ? e.source : []))),
    [graph, selected],
  )
  const paths = useMemo(() => {
    if (!graph || !layout) return null
    const active = graph.edges.filter((e) => e.source === selected || e.target === selected)
    return {
      base: edgesPath(graph.edges, layout.cards),
      orphan: edgesPath(graph.edges.filter((e) => orphans.has(e.source)), layout.cards),
      active: edgesPath(active, layout.cards),
    }
  }, [graph, layout, orphans, selected])

  const move = (next: (view: View, box: DOMRect) => View, animate = false) => {
    const box = container.current?.getBoundingClientRect()
    if (!box) return
    setAnimated(animate)
    setView((current) => next(current, box))
  }

  /** Zooms while keeping the given point of the canvas still; its centre by default. */
  const zoomBy = (factor: number, clientX?: number, clientY?: number, animate = false) =>
    move((v, box) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * factor))
      const px = clientX === undefined ? box.width / 2 : clientX - box.left
      const py = clientY === undefined ? box.height / 2 : clientY - box.top
      return { zoom, x: px - ((px - v.x) * zoom) / v.zoom, y: py - ((py - v.y) * zoom) / v.zoom }
    }, animate)

  const fit = () => {
    if (!layout) return
    move((_, box) => {
      // Column titles and badges overflow the grid.
      const [width, height] = [layout.width + 2 * MARGIN, layout.height + 2 * MARGIN]
      const zoom = Math.max(MIN_ZOOM, Math.min(1.25, box.width / width, box.height / height))
      return { zoom, x: (box.width - layout.width * zoom) / 2, y: (box.height - layout.height * zoom) / 2 }
    }, true)
  }

  const centerOn = (id: string | null) => {
    const card = id && layout?.cards.get(id)
    if (!card) return
    move((v, box) => {
      const zoom = v.zoom < 0.7 ? 1 : v.zoom
      return { zoom, x: box.width / 2 - (card.x + CARD_W / 2) * zoom, y: box.height / 2 - (card.y + CARD_H / 2) * zoom }
    }, true)
  }

  useEffect(fit, [layout])
  // Declared after the fit: when a selection also changes the layout, centring wins.
  useEffect(() => (camera.target === 'fit' ? fit() : centerOn(selected)), [camera])

  useEffect(() => {
    const element = container.current
    if (!element) return
    // React registers wheel listeners as passive, which forbids preventDefault.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomBy(Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.0015)), event.clientX, event.clientY)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    if (pointers.current.size === 0) dragged.current = false
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }
  const onPointerMove = (event: PointerEvent) => {
    const last = pointers.current.get(event.pointerId)
    if (!last) return
    const [dx, dy] = [event.clientX - last.x, event.clientY - last.y]
    if (!dragged.current && Math.hypot(dx, dy) < 4) return
    // Captured only once the drag is real, otherwise the card would never receive its click.
    if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId)
    dragged.current = true
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y)
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y)
      if (before > 0) zoomBy(after / before, (event.clientX + other.x) / 2, (event.clientY + other.y) / 2)
    } else move((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }
  const onPointerEnd = (event: PointerEvent) => pointers.current.delete(event.pointerId)

  const toolClass = 'grid size-9 place-items-center rounded hover:bg-canvas disabled:opacity-50'
  return (
    <section aria-label="Carte des modules" className="relative min-h-0 overflow-hidden max-lg:h-[65vh]">
      <div
        ref={container}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={(event) => !dragged.current && onPointerEnd(event)}
        onClickCapture={(event) => {
          if (dragged.current) event.stopPropagation()
        }}
        onClick={() => select(null)}
        className="map-grid absolute inset-0 cursor-grab touch-none overflow-clip select-none active:cursor-grabbing"
      >
        {layout && paths && (
          <div
            className={`absolute top-0 left-0 origin-top-left ${animated ? 'motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out' : ''}`}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
            onFocus={(event) => {
              // Keyboard users must see the card they reach.
              const id = event.target.matches(':focus-visible') && event.target.dataset.module
              if (id) centerOn(id)
            }}
          >
            {layout.panels.map((panel) => (
              <div
                key={panel.zone}
                style={{ left: panel.x, top: panel.y, width: panel.width, height: panel.height }}
                className="absolute rounded-lg border border-line bg-panel/70 pt-1.5 text-center text-[11px] font-semibold whitespace-nowrap uppercase"
              >
                {panel.label}
              </div>
            ))}
            <svg width="1" height="1" className="pointer-events-none absolute top-0 left-0 overflow-visible" fill="none" aria-hidden>
              <path d={paths.base} className={selected ? 'stroke-slate-300' : 'stroke-slate-400'} strokeWidth="1.25" />
              <path d={paths.orphan} className="stroke-warn-line" strokeWidth="1.5" />
              <path d={paths.active} className="stroke-cobalt" strokeWidth="2" />
            </svg>
            {[...layout.cards.values()].map((card) => {
              const { id } = card.node
              const orphan = orphans.has(id)
              const state = id === selected ? 'selected' : linked.has(id) ? 'linked' : orphan ? 'orphan' : 'idle'
              return <ModuleCard key={id} card={card} state={state} orphan={orphan} />
            })}
          </div>
        )}
      </div>

      {!layout?.cards.size && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center text-muted">
          {scanning
            ? 'Relevé du terrain en cours…'
            : graph
              ? 'Aucun module à afficher avec ces filtres.'
              : 'Choisissez un projet puis lancez « Scanner le dossier » pour dessiner sa carte.'}
        </p>
      )}
      {filter !== 'none' && (
        <button
          type="button"
          onClick={() => setFilter('none')}
          title="Retirer le filtre"
          className="absolute top-4 left-4 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-md border border-cyan bg-panel px-3 py-1.5 text-sm font-medium text-cobalt shadow-sm hover:bg-pale"
        >
          <span className="truncate">{filter === 'deps' ? `Dépendances directes de ${shortLabel(selected ?? '')}` : FILTER_LABELS[filter]}</span>
          <X className="size-4 shrink-0" aria-hidden />
        </button>
      )}
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center rounded-lg border border-line bg-panel p-0.5 shadow-md">
        <button type="button" className={toolClass} disabled={!layout} aria-label="Zoomer" onClick={() => zoomBy(1.25, undefined, undefined, true)}>
          <Plus className="size-4" />
        </button>
        <button type="button" className={toolClass} disabled={!layout} aria-label="Dézoomer" onClick={() => zoomBy(0.8, undefined, undefined, true)}>
          <Minus className="size-4" />
        </button>
        <button type="button" className={toolClass} disabled={!layout} aria-label="Recadrer la carte" onClick={fit}>
          <Maximize className="size-4" />
        </button>
        <output className="w-14 pr-2 text-right text-sm tabular-nums">{Math.round(view.zoom * 100)}%</output>
      </div>
    </section>
  )
}
