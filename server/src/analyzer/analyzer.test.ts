import { describe, expect, it } from 'vitest'
import type { GraphEdge, GraphNode } from '../schemas/graph'
import { classify } from './classify'
import { findCycles, findOrphans } from './health'
import { parseModule } from './parse'
import { resolveImport } from './resolve'
import { countLines } from './walk'

const nodes = (...ids: string[]): GraphNode[] => ids.map((id) => ({ id, zone: 'other', lines: 1, exports: [] }))
const edges = (...pairs: string[]): GraphEdge[] =>
  pairs.map((pair) => {
    const [source, target] = pair.split('>')
    return { source: source!, target: target! }
  })

describe('parseModule', () => {
  it('extracts every kind of import and export', () => {
    const source = `
      import a from './a'
      import type { B } from '@/b'
      export * from './c'
      export { d } from './d'
      const e = await import('./e'), f = require('./f')
      new Worker(new URL('./g.ts', import.meta.url))
      // import x from './comment'
      const s = "import y from './string'"
      export const one = <T,>(x: T) => x
      export default function View() { return <p>import z from './jsx'</p> }
    `
    const { imports, exports } = parseModule('view.tsx', source)
    expect(imports.sort()).toEqual(['./a', './c', './d', './e', './f', './g.ts', '@/b'])
    expect(exports.sort()).toEqual(['*', 'd', 'default', 'one'])
  })

  it('reads JSX in .js files and survives broken code', () => {
    expect(parseModule('a.js', "import b from './b'; export default () => <b/>").imports).toEqual(['./b'])
    expect(() => parseModule('a.ts', 'import { from from from')).not.toThrow()
  })
})

describe('resolveImport', () => {
  const files = new Set(['src/a.ts', 'src/ui/index.tsx', 'src/ui/Card.tsx', 'web/src/x.ts', 'web/src/deep/y.ts', 'lib/z.ts'])
  it.each([
    ['src/ui/Card.tsx', '../a', 'src/a.ts'],
    ['src/ui/Card.tsx', '../a.js', 'src/a.ts'],
    ['src/a.ts', './ui', 'src/ui/index.tsx'],
    ['src/ui/Card.tsx', '.', 'src/ui/index.tsx'],
    ['src/ui/Card.tsx', '@/a', 'src/a.ts'],
    ['web/src/deep/y.ts', '@/x', 'web/src/x.ts'],
    ['src/a.ts', '@/lib/z', 'lib/z.ts'],
    ['src/a.ts', 'react', null],
    ['src/a.ts', '../../outside', null],
    ['src/a.ts', './missing', null],
  ])('%s imports %s', (from, specifier, expected) => {
    expect(resolveImport(from, specifier, files)).toBe(expected)
  })
})

it.each([
  ['src/pages/Home.tsx', 'pages'],
  ['src/App.tsx', 'pages'],
  ['src/hooks/useAuth.ts', 'stores'],
  ['src/components/useToast.ts', 'stores'],
  ['src/schemas/offer.ts', 'stores'],
  ['src/features/auth/api/client.ts', 'api'],
  ['server/src/routes/offers.ts', 'server'],
  ['server/src/db/sqlite.ts', 'database'],
  ['src/app/api/users/route.ts', 'server'],
  ['vite.config.ts', 'other'],
  ['server/src/app.test.ts', 'other'],
])('classifies %s as %s', (file, zone) => expect(classify(file)).toBe(zone))

it('finds orphans but spares entry points and tests', () => {
  const all = nodes('src/main.tsx', 'src/App.tsx', 'server/index.ts', 'vite.config.ts', 'a.test.ts', 'used.ts', 'dead.ts', 'self.ts')
  expect(findOrphans(all, edges('src/main.tsx>used.ts', 'self.ts>self.ts'))).toEqual(['dead.ts', 'self.ts'])
})

it('finds cycles, not diamonds', () => {
  expect(findCycles(nodes('a', 'b', 'c', 'd'), edges('a>b', 'a>c', 'b>d', 'c>d'))).toEqual([])
  expect(findCycles(nodes('a', 'b', 'c', 'x'), edges('x>a', 'a>b', 'b>c', 'c>a'))).toEqual([['a', 'b', 'c']])
  expect(findCycles(nodes('a'), edges('a>a'))).toEqual([['a']])
})

it('counts lines', () => expect(['', 'a', 'a\n', 'a\n\nb'].map(countLines)).toEqual([0, 1, 1, 3]))
