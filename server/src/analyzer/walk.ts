import fs from 'node:fs/promises'
import path from 'node:path'
import type { TreeNode } from '../schemas/graph'
import { isIgnoredDir, isSecretFile } from '../security/path-guard'

export const MAX_FILES = 1500
const MAX_FILE_BYTES = 1_000_000

export interface WalkResult {
  tree: TreeNode[]
  /** Content of the text files, by path relative to the project. */
  contents: Map<string, string>
  truncated: boolean
}

/** Reads a text file; null when it is binary or too large to be worth analysing. */
export async function readText(file: string): Promise<string | null> {
  if ((await fs.stat(file)).size > MAX_FILE_BYTES) return null
  const buffer = await fs.readFile(file)
  return buffer.includes(0) ? null : buffer.toString('utf8')
}

export const countLines = (text: string) =>
  text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0)

/** Breadth-first, so that a truncated scan still covers the top of the project. Symlinks are never followed. */
export async function walk(project: string, maxFiles = MAX_FILES): Promise<WalkResult> {
  const root: TreeNode = { name: '', path: '', type: 'dir', lines: 0, children: [] }
  const contents = new Map<string, string>()
  const queue = [root]
  let files = 0
  let truncated = false

  for (const dir of queue) {
    if (truncated) break
    // An unreadable folder must not fail the whole scan.
    const entries = await fs.readdir(path.join(project, dir.path), { withFileTypes: true }).catch(() => [])
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const { name } = entry
      const node: TreeNode = {
        name,
        path: dir.path ? `${dir.path}/${name}` : name,
        type: entry.isDirectory() ? 'dir' : 'file',
        lines: 0,
        children: [],
      }
      if (entry.isDirectory() && !isIgnoredDir(name)) {
        dir.children.push(node)
        queue.push(node)
      } else if (entry.isFile() && !isSecretFile(name)) {
        if (files === maxFiles) {
          truncated = true
          break
        }
        files++
        dir.children.push(node)
        const text = await readText(path.join(project, node.path)).catch(() => null)
        if (text !== null) {
          node.lines = countLines(text)
          contents.set(node.path, text)
        }
      }
    }
    dir.children.sort((a, b) => a.type.localeCompare(b.type))
  }
  return { tree: root.children, contents, truncated }
}
