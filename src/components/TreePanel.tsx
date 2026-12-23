import { Eye, File, FolderOpen, Search, TriangleAlert, Triangle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { TreeNode } from '../schemas/graph.schema'
import { useCartography } from '../store/cartography.store'
import { PreviewDialog } from './PreviewDialog'

const number = new Intl.NumberFormat('fr-FR')

/** Keeps the files whose path matches, along with their folders. */
function filterTree(tree: TreeNode[], needle: string): TreeNode[] {
  return tree.flatMap((node) => {
    if (node.type === 'file') return node.path.toLowerCase().includes(needle) ? [node] : []
    const children = filterTree(node.children, needle)
    return children.length ? [{ ...node, children }] : []
  })
}

const countFiles = (tree: TreeNode[]): number => tree.reduce((sum, n) => sum + (n.type === 'file' ? 1 : countFiles(n.children)), 0)

function Branch({ nodes, orphans, openAll }: { nodes: TreeNode[]; orphans: ReadonlySet<string>; openAll: boolean }) {
  const { expanded, selected, toggleDir, select } = useCartography()
  return (
    <ul className="tree">
      {nodes.map((node) => {
        const isSelected = node.path === selected
        const isOpen = openAll || expanded.has(node.path)
        return (
          <li key={node.path}>
            {node.type === 'dir' ? (
              <button type="button" aria-expanded={isOpen} onClick={() => toggleDir(node.path)} className="tree-row hover:bg-canvas">
                <Triangle className={`size-2 shrink-0 fill-current text-muted ${isOpen ? 'rotate-180' : 'rotate-90'}`} aria-hidden />
                <span className="truncate">{node.name}/</span>
                {!isOpen && <span className="text-muted">({countFiles(node.children)})</span>}
              </button>
            ) : (
              <button
                type="button"
                aria-current={isSelected}
                title={node.path}
                onClick={() => select(node.path, true)}
                className={`tree-row ${isSelected ? 'tree-selected text-cobalt' : 'hover:bg-canvas'}`}
              >
                <File className="size-3.5 shrink-0" aria-hidden />
                <span className={`truncate ${isSelected ? 'font-semibold underline underline-offset-2' : ''}`}>{node.name}</span>
                <span className={`shrink-0 ${isSelected ? 'font-semibold' : 'text-muted'}`}>· {number.format(node.lines)} l.</span>
                {orphans.has(node.path) && (
                  <span className="flex shrink-0 items-center gap-1 text-warn">
                    <TriangleAlert className="size-3" aria-hidden />
                    Orphelin
                  </span>
                )}
              </button>
            )}
            {isOpen && node.children.length > 0 && <Branch nodes={node.children} orphans={orphans} openAll={openAll} />}
          </li>
        )
      })}
    </ul>
  )
}

function FileLinks({ label, ids }: { label: string; ids: string[] }) {
  const select = useCartography((s) => s.select)
  return (
    <p>
      <strong className="font-semibold">{label} : </strong>
      {ids.length === 0 && 'aucun'}
      {ids.map((id, i) => (
        <span key={id}>
          {i > 0 && ', '}
          <button type="button" title={id} onClick={() => select(id, true)} className="text-left break-all hover:text-cobalt hover:underline">
            {id.split('/').slice(-2).join('/')}
          </button>
        </span>
      ))}
    </p>
  )
}

function Summary({ path }: { path: string }) {
  const { graph, demo } = useCartography()
  const [previewing, setPreviewing] = useState(false)
  if (!graph) return null
  const node = graph.nodes.find((n) => n.id === path)
  return (
    <section aria-label="Fichier sélectionné" className="max-h-56 shrink-0 space-y-1 overflow-y-auto border-t border-line bg-canvas/60 px-5 py-4 text-[13px]">
      <p>
        <strong className="font-semibold">Fichier sélectionné : </strong>
        <span className="break-all">{path}</span>
      </p>
      {node ? (
        <>
          <FileLinks label="Importé par" ids={graph.edges.filter((e) => e.target === path).map((e) => e.source)} />
          <FileLinks label="Dépendances" ids={graph.edges.filter((e) => e.source === path).map((e) => e.target)} />
          {node.exports.length > 0 && (
            <p>
              <strong className="font-semibold">Exports : </strong>
              <span className="break-words">{node.exports.join(', ')}</span>
            </p>
          )}
        </>
      ) : (
        <p className="text-muted">Ce fichier n’est pas un module TS/JS : il n’apparaît pas sur la carte.</p>
      )}
      {!demo && (
        <button type="button" onClick={() => setPreviewing(true)} className="flex items-center gap-1.5 pt-1 font-semibold text-cobalt hover:underline">
          <Eye className="size-3.5" aria-hidden />
          Aperçu du fichier
        </button>
      )}
      {previewing && <PreviewDialog project={graph.project.path} path={path} onClose={() => setPreviewing(false)} />}
    </section>
  )
}

export function TreePanel() {
  const { graph, selected } = useCartography()
  const [query, setQuery] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const needle = query.trim().toLowerCase()
  const tree = useMemo(() => (graph && needle ? filterTree(graph.tree, needle) : (graph?.tree ?? [])), [graph, needle])
  const orphans = useMemo(() => new Set(graph?.health.orphans), [graph])
  const lines = useMemo(() => graph?.nodes.reduce((sum, n) => sum + n.lines, 0) ?? 0, [graph])

  // A search that hides the file selected on the map would break the synchronisation.
  useEffect(() => {
    if (selected) setQuery((current) => (selected.toLowerCase().includes(current.trim().toLowerCase()) ? current : ''))
  }, [selected])

  useEffect(() => {
    const box = scroller.current
    const row = box?.querySelector('[aria-current="true"]')
    if (!box || !row) return
    // Scrolls this panel only: scrollIntoView would also move the page on small screens.
    const [outer, inner] = [box.getBoundingClientRect(), row.getBoundingClientRect()]
    if (inner.top < outer.top || inner.bottom > outer.bottom) {
      box.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2
    }
  }, [selected, query])

  return (
    <aside className="flex min-h-0 flex-col border-line bg-panel max-lg:max-h-[80vh] max-lg:border-t lg:border-l">
      <div className="p-5 pb-3 lg:pt-6">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold">
          <FolderOpen className="size-[18px]" aria-hidden />
          Arborescence du projet
        </h2>
        <p className="mt-1.5 text-sm text-muted">
          {graph ? `${number.format(countFiles(graph.tree))} fichiers · ${number.format(lines)} lignes de code` : 'Aucun projet scanné'}
        </p>
        <label className="mt-3 flex h-9 items-center gap-2.5 rounded-md border border-line px-3 focus-within:border-cyan">
          <Search className="size-4 shrink-0 text-muted" aria-hidden />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            disabled={!graph}
            aria-label="Filtrer les fichiers"
            placeholder="Filtrer les fichiers..."
            className="w-full min-w-0 text-sm outline-none placeholder:text-muted"
          />
        </label>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto pr-3 pb-4 pl-5 text-[13px]">
        <Branch nodes={tree} orphans={orphans} openAll={needle !== ''} />
        {needle && tree.length === 0 && <p className="text-muted">Aucun fichier trouvé.</p>}
      </div>
      {selected && <Summary key={selected} path={selected} />}
    </aside>
  )
}
