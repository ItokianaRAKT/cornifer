import { useEffect } from 'react'
import { Header } from './components/Header'
import { MapCanvas } from './components/MapCanvas'
import { TreePanel } from './components/TreePanel'
import { ZonesPanel } from './components/ZonesPanel'
import { useCartography } from './store/cartography.store'

export function App() {
  const { init, demo, error, graph } = useCartography()
  useEffect(() => void init(), [init])

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <Header />
      {error && (
        <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800 lg:px-7">
          {error}
        </p>
      )}
      {demo && (
        <p role="status" className="border-b border-line bg-pale px-4 py-2 text-sm lg:px-7">
          <strong>Mode démo :</strong> le serveur Cornifer ne répond pas, cette carte est un exemple. Lancez{' '}
          <code>npm run dev:all</code> puis cliquez sur « Reconnecter ».
        </p>
      )}
      {graph?.truncated && (
        <p role="status" className="border-b border-warn-line/40 bg-warn-pale px-4 py-2 text-sm text-warn lg:px-7">
          Projet trop grand : seuls les 1 500 premiers fichiers ont été lus, les orphelins signalés peuvent être faux.
        </p>
      )}
      <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)_300px] xl:grid-cols-[268px_minmax(0,1fr)_336px]">
        <div className="contents max-lg:[&>aside]:order-1">
          <ZonesPanel />
        </div>
        <MapCanvas />
        <div className="contents max-lg:[&>aside]:order-2">
          <TreePanel />
        </div>
      </main>
    </div>
  )
}
