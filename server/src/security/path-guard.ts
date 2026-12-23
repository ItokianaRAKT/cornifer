import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export class PathGuardError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 = 403,
  ) {
    super(message)
  }
}

const SYSTEM_DIRS = [
  ...['/etc', '/root', '/proc', '/sys', '/dev', '/boot'],
  ...['.ssh', '.aws', '.gnupg', '.kube', '.docker'].map((dir) => path.join(os.homedir(), dir)),
]

const IGNORED_DIRS = new Set([
  ...['node_modules', '.git', 'dist', 'build', '.next', 'out', 'coverage', 'target', 'vendor'],
  ...['.venv', 'venv', '__pycache__', '.turbo', '.cache', '.expo', '.vite', '.vercel'],
  ...['.ssh', '.aws', '.gnupg'],
])

const SECRET_FILE =
  /^\.env|^\.(npmrc|netrc|pgpass|git-credentials)$|^id_(rsa|dsa|ecdsa|ed25519)|^credentials$|(secret|credential|vapid|private-?key|service-?account).*\.(json|ya?ml|toml|ini|conf|txt)$|\.(pem|key|p12|pfx|jks|keystore|db|db-\w+|sqlite3?|sqlite3?-\w+)$/i

export const isIgnoredDir = (name: string) => IGNORED_DIRS.has(name.toLowerCase())
export const isSecretFile = (name: string) => SECRET_FILE.test(name)

const isInside = (parent: string, child: string) => {
  const relative = path.relative(parent, child)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

async function realpath(target: string) {
  if (target.includes('\0')) throw new PathGuardError('Chemin invalide.', 400)
  try {
    return await fs.realpath(target)
  } catch {
    throw new PathGuardError('Chemin introuvable.', 404)
  }
}

/** Resolves a project folder and guarantees that its real location is strictly below the allowed root. */
export async function resolveProject(root: string, input: string): Promise<string> {
  const realRoot = await realpath(root)
  const lexical = path.resolve(realRoot, input)
  // Checked before touching the disk, so that the answer never reveals what exists outside the root.
  if (!isInside(realRoot, lexical) && !isInside(path.resolve(root), lexical)) {
    throw new PathGuardError('Chemin hors du dossier autorisé.')
  }
  const project = await realpath(lexical)
  if (project === realRoot || !isInside(realRoot, project)) {
    throw new PathGuardError('Chemin hors du dossier autorisé.')
  }
  if (SYSTEM_DIRS.some((dir) => isInside(dir, project))) throw new PathGuardError('Dossier système interdit.')
  if (path.relative(realRoot, project).split(path.sep).some(isIgnoredDir)) {
    throw new PathGuardError('Ce dossier est exclu de l’analyse.')
  }
  if (!(await fs.stat(project)).isDirectory()) throw new PathGuardError('Ce chemin n’est pas un dossier.', 400)
  return project
}

/** Resolves a file of an already resolved project, refusing escapes, symlinks to the outside and secrets. */
export async function resolveProjectFile(project: string, input: string): Promise<string> {
  const lexical = path.resolve(project, input)
  if (!isInside(project, lexical)) throw new PathGuardError('Fichier hors du projet.')
  const file = await realpath(lexical)
  if (!isInside(project, file)) throw new PathGuardError('Fichier hors du projet.')

  // Both names count: a symlink must not disguise a secret, nor a secret name be served.
  const segments = [lexical, file].flatMap((p) => path.relative(project, p).split(path.sep))
  if (segments.some((name) => isIgnoredDir(name) || isSecretFile(name))) {
    throw new PathGuardError('Fichier sensible ou exclu.')
  }
  if (!(await fs.stat(file)).isFile()) throw new PathGuardError('Ce chemin n’est pas un fichier.', 400)
  return file
}
