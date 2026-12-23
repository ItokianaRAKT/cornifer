import { create } from 'zustand'
import { fetchProjects, OfflineError, scanProject } from '../api/client'
import { demoGraph } from '../demo/demo-graph'
import { type Filter, visibleNodes } from '../map/visible'
import type { Graph, Projects, TreeNode, Zone } from '../schemas/graph.schema'

interface CartographyState extends Projects {
  /** Path typed or picked in the header, not necessarily scanned yet. */
  path: string
  graph: Graph | null
  demo: boolean
  scanning: boolean
  error: string | null
  hidden: ReadonlySet<Zone>
  filter: Filter
  selected: string | null
  expanded: ReadonlySet<string>
  /** A new object is a new request to move the camera. */
  camera: { target: 'fit' | 'selected' }

  init: () => Promise<void>
  setPath: (path: string) => void
  scan: () => Promise<void>
  toggleZone: (zone: Zone) => void
  setFilter: (filter: Filter) => void
  /** `center` moves the map to the card: wanted from the panels, not when the card itself is clicked. */
  select: (id: string | null, center?: boolean) => void
  toggleDir: (path: string) => void
  fit: () => void
}

const toggled = <T,>(set: ReadonlySet<T>, item: T): ReadonlySet<T> => {
  const next = new Set(set)
  if (!next.delete(item)) next.add(item)
  return next
}

const parentDirs = (path: string) => {
  const parts = path.split('/')
  return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join('/'))
}

const allDirs = (tree: TreeNode[]): string[] => tree.flatMap((n) => (n.type === 'dir' ? [n.path, ...allDirs(n.children)] : []))

/** Small projects open completely, large ones only show their first level. */
const showGraph = (graph: Graph) => ({
  graph,
  error: null,
  filter: 'none' as const,
  selected: null,
  hidden: new Set<Zone>(),
  expanded: new Set(graph.nodes.length <= 40 ? allDirs(graph.tree) : graph.tree.map((n) => n.path)),
})

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Erreur inconnue.')

export const useCartography = create<CartographyState>((set, get) => ({
  root: '',
  projects: [],
  path: '',
  graph: null,
  demo: false,
  scanning: false,
  error: null,
  hidden: new Set(),
  filter: 'none',
  selected: null,
  expanded: new Set(),
  camera: { target: 'fit' },

  init: async () => {
    try {
      const { root, projects } = await fetchProjects()
      set({ root, projects, demo: false, graph: get().demo ? null : get().graph, path: get().path || (projects[0]?.path ?? '') })
    } catch (error) {
      if (error instanceof OfflineError) set({ ...showGraph(demoGraph), demo: true })
      else set({ error: messageOf(error) })
    }
  },

  setPath: (path) => set({ path }),

  scan: async () => {
    // In demo mode the button first tries to reach the server again.
    if (get().demo) await get().init()
    const { path, demo, scanning } = get()
    if (demo || scanning || !path) return
    set({ scanning: true, error: null })
    try {
      set(showGraph(await scanProject(path)))
    } catch (error) {
      set({ error: messageOf(error) })
    } finally {
      set({ scanning: false })
    }
  },

  toggleZone: (zone) => set({ hidden: toggled(get().hidden, zone) }),
  setFilter: (filter) => set({ filter }),

  select: (id, center = false) => {
    const { graph, hidden, filter, expanded } = get()
    if (!graph || id === null) return set({ selected: null, filter: filter === 'deps' ? 'none' : filter })
    const next = { selected: id, expanded: new Set([...expanded, ...parentDirs(id)]), hidden, filter }
    const node = graph.nodes.find((n) => n.id === id)
    if (!node && filter === 'deps') next.filter = 'none'
    // The chosen module must be on the map: lift whatever hides it.
    if (node && hidden.has(node.zone)) next.hidden = toggled(hidden, node.zone)
    if (node && !visibleNodes(graph, next.hidden, filter, id).includes(node)) next.filter = 'none'
    // The dependency view is laid out again around the selection, so it is fitted instead of centred.
    set(center && node && next.filter !== 'deps' ? { ...next, camera: { target: 'selected' } } : next)
  },

  toggleDir: (path) => set({ expanded: toggled(get().expanded, path) }),
  fit: () => set({ camera: { target: 'fit' } }),
}))
