import type { Zone } from '../schemas/graph'

export const isTestFile = (file: string) => /\.(test|spec|e2e)\.[cm]?[jt]sx?$|(^|\/)(__tests__|tests?|e2e)\//.test(file)
export const isToolingFile = (file: string) => /\.config\.[cm]?[jt]s$|\.d\.[cm]?ts$/.test(file)

const DATABASE = /(^|\/)(db|database|prisma|drizzle|migrations|entities|repositories)\/|(^|\/)(sqlite|database|db)\.\w+$/
const SERVER =
  /(^|\/)(server|backend|routes?|routers?|controllers?|middlewares?)\/|(^|\/)(app|pages)\/(.*\/)?api\/|(^|\/)(server|middleware)\.\w+$|\/route\.[jt]s$/
const STORE_FILE = /(^|\/)use[A-Z][^/]*$|\.(store|schema|slice|context)\.\w+$/

const FOLDERS: Record<string, Zone> = {
  ...Object.fromEntries(
    ['store', 'stores', 'schema', 'schemas', 'hooks', 'types', 'models', 'context', 'contexts', 'state'].map((f) => [f, 'stores']),
  ),
  ...Object.fromEntries(
    ['api', 'utils', 'util', 'lib', 'libs', 'helpers', 'services', 'client', 'config', 'core'].map((f) => [f, 'api']),
  ),
  ...Object.fromEntries(
    ['pages', 'views', 'components', 'screens', 'layouts', 'templates', 'features', 'ui', 'app'].map((f) => [f, 'pages']),
  ),
}

/** Architectural zone of a module, deduced from its path only. The closest folder wins. */
export function classify(file: string): Zone {
  if (isTestFile(file) || isToolingFile(file)) return 'other'
  if (DATABASE.test(file)) return 'database'
  if (SERVER.test(file)) return 'server'
  if (STORE_FILE.test(file)) return 'stores'
  const folder = file.split('/').slice(0, -1).findLast((name) => Object.hasOwn(FOLDERS, name))
  if (folder) return FOLDERS[folder]!
  return /\.[jt]sx$/.test(file) ? 'pages' : 'other'
}
