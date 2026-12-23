import { Check, Info, type LucideIcon, RefreshCw, Search, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import type { Filter } from '../map/visible'
import { ZONES } from '../map/zones'
import { useCartography } from '../store/cartography.store'

const plural = (count: number, one: string, many: string) => `${count} ${count < 2 ? one : many}`

function HealthButton({ kind, count, label, Icon }: { kind: Filter; count: number; label: string; Icon: LucideIcon }) {
  const { filter, setFilter } = useCartography()
  const alert = count > 0 && kind !== 'large'
  const Shown = count === 0 ? Check : Icon
  return (
    <button
      type="button"
      disabled={count === 0}
      aria-pressed={filter === kind}
      onClick={() => setFilter(filter === kind ? 'none' : kind)}
      className={`flex min-h-10 w-full items-center gap-2.5 rounded-md border px-3 py-2 text-left text-[15px] enabled:hover:border-cyan aria-pressed:ring-2 aria-pressed:ring-cyan ${
        alert ? 'border-warn-line/60 bg-warn-pale text-warn' : 'border-line bg-canvas/60'
      }`}
    >
      <Shown className={`size-4 shrink-0 ${count === 0 ? 'text-green-700' : ''}`} aria-hidden />
      {label}
    </button>
  )
}

function ModuleSearch() {
  const { graph, select } = useCartography()
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const matches = needle ? (graph?.nodes.filter((n) => n.id.toLowerCase().includes(needle)).slice(0, 8) ?? []) : []
  const pick = (id: string) => {
    select(id, true)
    setQuery('')
  }
  return (
    <form
      className="relative border-t border-line p-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (matches[0]) pick(matches[0].id)
      }}
      onKeyDown={(event) => event.key === 'Escape' && setQuery('')}
    >
      {needle && (
        <ul className="absolute inset-x-4 bottom-full z-20 mb-[-8px] rounded-md border border-line bg-panel p-1 shadow-lg">
          {matches.map((node) => (
            <li key={node.id}>
              <button
                type="button"
                title={node.id}
                onClick={() => pick(node.id)}
                className="w-full rounded px-2 py-1.5 text-left text-sm break-all hover:bg-pale focus-visible:bg-pale"
              >
                {node.id}
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="px-2 py-1.5 text-sm text-muted">Aucun module trouvé.</li>}
        </ul>
      )}
      <label className="flex h-10 items-center gap-2.5 rounded-md border border-line px-3 focus-within:border-cyan">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          disabled={!graph}
          aria-label="Rechercher un module"
          placeholder="Rechercher un module..."
          className="w-full min-w-0 text-[15px] outline-none placeholder:text-muted"
        />
      </label>
    </form>
  )
}

export function ZonesPanel() {
  const { graph, hidden, toggleZone } = useCartography()
  const counts = Map.groupBy(graph?.nodes ?? [], (n) => n.zone)
  const { orphans, cycles, large } = graph?.health ?? { orphans: [], cycles: [], large: [] }

  return (
    <aside className="flex min-h-0 flex-col border-line bg-panel max-lg:border-t lg:border-r">
      <div className="min-h-0 flex-1 overflow-y-auto p-5 lg:p-6">
        <h2 className="mb-4 text-base font-semibold">Zones du dépôt</h2>
        <div className="space-y-1">
          {ZONES.filter((zone) => zone.id !== 'other' || counts.has('other')).map((zone) => (
            <label key={zone.id} className="flex min-h-8 cursor-pointer items-center gap-2.5 text-[15px]">
              <input
                type="checkbox"
                checked={!hidden.has(zone.id)}
                onChange={() => toggleZone(zone.id)}
                className="size-[18px] shrink-0 accent-cobalt"
              />
              {zone.label} ({counts.get(zone.id)?.length ?? 0})
            </label>
          ))}
        </div>
        {graph && (
          <>
            <hr className="my-6 border-line" />
            <h2 className="mb-3 text-base font-semibold">Santé du code</h2>
            <div className="space-y-2">
              <HealthButton
                kind="orphans"
                count={orphans.length}
                label={plural(orphans.length, 'fichier orphelin', 'fichiers orphelins')}
                Icon={TriangleAlert}
              />
              <HealthButton
                kind="cycles"
                count={cycles.length}
                label={plural(cycles.length, 'cycle détecté', 'cycles détectés')}
                Icon={RefreshCw}
              />
              <HealthButton
                kind="large"
                count={large.length}
                label={`${plural(large.length, 'fichier volumineux', 'fichiers volumineux')} >\u00a0300\u00a0l.`}
                Icon={Info}
              />
            </div>
          </>
        )}
      </div>
      <ModuleSearch />
    </aside>
  )
}
