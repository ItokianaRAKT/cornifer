import path from 'node:path'

const EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.cjs', '.d.ts']

function resolveBase(base: string, files: ReadonlySet<string>): string | null {
  // TypeScript ESM sources import './a.js' while the file on disk is a.ts.
  const stem = base.replace(/\.([cm]?)jsx?$/, '')
  const candidates = [
    base,
    ...EXTENSIONS.map((ext) => base + ext),
    ...(stem === base ? [] : EXTENSIONS.map((ext) => stem + ext)),
    ...EXTENSIONS.map((ext) => path.posix.join(base, `index${ext}`)),
  ]
  return candidates.find((candidate) => files.has(candidate)) ?? null
}

/** Resolves a relative or `@/` specifier to a scanned module; null for packages and unknown files. */
export function resolveImport(from: string, specifier: string, files: ReadonlySet<string>): string | null {
  const target = specifier.replace(/[?#].*$/, '')
  const dir = path.posix.dirname(from)
  if (/^\.\.?(\/|$)/.test(target)) return resolveBase(path.posix.join(dir, target), files)
  if (!target.startsWith('@/')) return null

  // shortcut: `@/` is looked up in src/ then at the root of each parent folder, read tsconfig `paths` if a project maps it elsewhere.
  for (let base = dir; ; base = path.posix.dirname(base)) {
    const found =
      resolveBase(path.posix.join(base, 'src', target.slice(2)), files) ??
      resolveBase(path.posix.join(base, target.slice(2)), files)
    if (found || base === '.') return found
  }
}
