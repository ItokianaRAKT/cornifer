import { Loader2, Maximize, Zap } from 'lucide-react'
import { useCartography } from '../store/cartography.store'
import { ProjectPicker } from './ProjectPicker'

function Compass() {
  return (
    <svg viewBox="0 0 32 32" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <circle cx="16" cy="16" r="11" />
      <path d="M16 2v5M16 25v5M2 16h5M25 16h5M20.5 11.5l-2.7 6.3-6.3 2.7 2.7-6.3z" />
    </svg>
  )
}

export function Header() {
  const { graph, scanning, path, demo, filter, selected, scan, fit, setFilter } = useCartography()
  const isModule = graph?.nodes.some((n) => n.id === selected) ?? false
  const toolClass =
    'flex h-9 items-center gap-2 rounded-md px-3 text-[15px] font-medium hover:bg-pale disabled:opacity-50 disabled:hover:bg-transparent'

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-panel px-4 py-4 lg:h-[88px] lg:flex-nowrap lg:px-7">
      <h1 className="mr-auto flex items-center gap-2.5 text-2xl font-bold tracking-tight">
        <Compass />
        CORNIFER
      </h1>
      <form
        className="flex w-full min-w-0 gap-3 sm:w-auto"
        onSubmit={(event) => {
          event.preventDefault()
          void scan()
        }}
      >
        <ProjectPicker />
        <button
          type="submit"
          disabled={scanning || (!path && !demo)}
          className="flex h-10 shrink-0 items-center gap-2 rounded-md bg-cobalt px-3 text-[15px] font-semibold text-white hover:bg-cyan disabled:opacity-60"
        >
          {scanning && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {demo ? 'Reconnecter' : 'Scanner le dossier'}
        </button>
      </form>
      <div className="flex items-center rounded-md bg-canvas p-0.5">
        <button type="button" className={toolClass} disabled={!graph} onClick={fit} title="Recadrer toute la carte">
          <Maximize className="size-4" aria-hidden />
          Tout afficher
        </button>
        <button
          type="button"
          className={`${toolClass} aria-pressed:bg-pale aria-pressed:text-cobalt`}
          disabled={!graph}
          aria-pressed={filter !== 'none'}
          onClick={() => setFilter(filter !== 'none' ? 'none' : isModule ? 'deps' : 'anomalies')}
          title={isModule ? 'Dépendances directes du module sélectionné' : 'Fichiers avec une anomalie'}
        >
          <Zap className="size-4" aria-hidden />
          Filtrer
        </button>
      </div>
    </header>
  )
}
