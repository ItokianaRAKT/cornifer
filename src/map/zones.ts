import type { Zone } from '../schemas/graph.schema'

/** Left-to-right order of the columns on the map. */
export const ZONES: { id: Zone; label: string }[] = [
  { id: 'pages', label: 'Pages / Views' },
  { id: 'stores', label: 'Stores & Schemas' },
  { id: 'api', label: 'API Client / Utils' },
  { id: 'server', label: 'Server Routes' },
  { id: 'database', label: 'Database' },
  { id: 'other', label: 'Autres (tests, config)' },
]
