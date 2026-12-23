import fs from 'node:fs/promises'
import path from 'node:path'
import { isIgnoredDir } from './security/path-guard'

const subfolders = async (dir: string) =>
  (await fs.readdir(dir, { withFileTypes: true }).catch(() => []))
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !isIgnoredDir(e.name))
    .map((e) => path.join(dir, e.name))

async function isProject(dir: string) {
  const names = await fs.readdir(dir).catch((): string[] => [])
  return names.includes('package.json') || names.includes('.git')
}

/** Folders of the root that hold a package.json or a Git repository, themselves or one level below. */
export async function listProjects(root: string) {
  const realRoot = await fs.realpath(root)
  const dirs = await subfolders(realRoot)
  const detected = await Promise.all(
    dirs.map(async (dir) => (await isProject(dir)) || (await Promise.all((await subfolders(dir)).map(isProject))).includes(true)),
  )
  const projects = dirs
    .filter((_, i) => detected[i])
    .map((dir) => ({ name: path.basename(dir), path: dir }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { root: realRoot, projects }
}
