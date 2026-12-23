import type { Graph, TreeNode, Zone } from '../schemas/graph.schema'

const FILES: [id: string, zone: Zone, lines: number, imports: string[]][] = [
  ['src/main.tsx', 'pages', 24, ['src/App.tsx']],
  ['src/App.tsx', 'pages', 142, ['src/pages/Dashboard.tsx', 'src/pages/OfferList.tsx']],
  ['src/pages/Dashboard.tsx', 'pages', 340, ['src/stores/useOffer.ts', 'src/hooks/useAuth.ts', 'src/schemas/offer.ts']],
  ['src/pages/OfferList.tsx', 'pages', 118, ['src/stores/useOffer.ts']],
  ['src/stores/useOffer.ts', 'stores', 92, ['src/api/client.ts', 'src/api/offers.ts', 'src/utils/url-guard.ts']],
  ['src/hooks/useAuth.ts', 'stores', 74, ['src/api/client.ts']],
  ['src/schemas/offer.ts', 'stores', 46, []],
  ['src/api/client.ts', 'api', 128, ['src/utils/url-guard.ts']],
  ['src/api/offers.ts', 'api', 82, ['src/api/client.ts', 'src/schemas/offer.ts', 'src/utils/url-guard.ts']],
  ['src/utils/url-guard.ts', 'api', 84, ['src/schemas/offer.ts']],
  ['src/utils/old-mock.ts', 'api', 34, ['src/schemas/offer.ts']],
  ['server/src/index.ts', 'server', 96, ['server/src/routes/offers.ts', 'server/src/middleware/auth.ts']],
  ['server/src/routes/offers.ts', 'server', 112, ['server/src/db/sqlite.ts', 'server/src/db/schema.ts']],
  ['server/src/middleware/auth.ts', 'server', 64, ['server/src/db/sqlite.ts', 'src/utils/url-guard.ts']],
  ['server/src/db/sqlite.ts', 'database', 74, ['server/src/db/schema.ts']],
  ['server/src/db/schema.ts', 'database', 58, []],
]

function buildTree(): TreeNode[] {
  const root: TreeNode[] = []
  for (const [id, , lines] of FILES) {
    let level = root
    const parts = id.split('/')
    parts.forEach((name, i) => {
      const path = parts.slice(0, i + 1).join('/')
      let node = level.find((n) => n.path === path)
      if (!node) {
        const isFile = i === parts.length - 1
        node = { name, path, type: isFile ? 'file' : 'dir', lines: isFile ? lines : 0, children: [] }
        level.push(node)
      }
      level = node.children
    })
  }
  return root
}

/** Shown when the backend is not running. */
export const demoGraph: Graph = {
  project: { name: 'démo', path: '/demo/projet-exemple' },
  nodes: FILES.map(([id, zone, lines]) => ({ id, zone, lines, exports: [] })),
  edges: FILES.flatMap(([source, , , imports]) => imports.map((target) => ({ source, target }))),
  tree: buildTree(),
  health: { orphans: ['src/utils/old-mock.ts'], cycles: [], large: ['src/pages/Dashboard.tsx'] },
  truncated: false,
}
