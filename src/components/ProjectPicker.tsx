import { ChevronDown, Folder } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { useCartography } from '../store/cartography.store'

// Quick feedback only: the server's path guard is the authority.
const pathSchema = (root: string) =>
  z
    .string()
    .trim()
    .max(4096)
    .refine((path) => path.startsWith(`${root}/`), `Le chemin doit être situé sous ${root}/`)
    .refine((path) => !path.split('/').includes('..'), 'Le chemin ne doit pas contenir « .. »')

export function ProjectPicker() {
  const { root, projects, path, demo, graph, setPath } = useCartography()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const matches = projects.filter((p) => p.path.toLowerCase().includes(draft.trim().toLowerCase()))

  const choose = (value: string) => {
    setPath(value)
    setOpen(false)
  }
  const submitDraft = () => {
    // A single match by name is enough, no need to type the whole path.
    const only = matches.length === 1 ? matches[0] : undefined
    if (only && !draft.includes('/')) return choose(only.path)
    const parsed = pathSchema(root).safeParse(draft)
    if (parsed.success) choose(parsed.data)
    else setError(parsed.error.issues[0]?.message ?? 'Chemin invalide.')
  }

  return (
    <div
      className="relative min-w-0 flex-1 sm:w-64 sm:flex-none"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Projet : ${path || 'aucun'}`}
        title={path}
        disabled={demo}
        onClick={() => {
          setDraft('')
          setError(null)
          setOpen(!open)
        }}
        className="flex h-10 w-full items-center gap-2 rounded-md border border-line bg-panel px-3 text-[15px] hover:border-cyan disabled:text-muted disabled:hover:border-line"
      >
        <Folder className="size-4 shrink-0" aria-hidden />
        {/* rtl keeps the end of a long path visible; bdi keeps its characters in order. */}
        <span className="flex-1 truncate text-left [direction:rtl]">
          <bdi>{demo ? graph?.project.path : path || 'Choisir un projet'}</bdi>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
      </button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-30 mt-1 rounded-md border border-line bg-panel p-2 shadow-lg sm:left-auto sm:w-96">
          <input
            autoFocus
            value={draft}
            aria-label="Nom ou chemin du projet"
            aria-invalid={error !== null}
            placeholder={`Nom, ou chemin sous ${root}/`}
            onChange={(event) => {
              setDraft(event.target.value)
              setError(null)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              submitDraft()
            }}
            className="h-9 w-full rounded border border-line px-2.5 text-sm placeholder:text-muted"
          />
          {error && (
            <p role="alert" className="px-1 pt-1.5 text-xs break-words text-red-700">
              {error}
            </p>
          )}
          <ul className="mt-2 max-h-72 overflow-y-auto" onMouseDown={(event) => event.preventDefault()}>
            {matches.map((project) => (
              <li key={project.path}>
                <button
                  type="button"
                  aria-current={project.path === path}
                  onClick={() => choose(project.path)}
                  className="w-full truncate rounded px-2.5 py-1.5 text-left text-sm hover:bg-canvas aria-[current=true]:bg-pale aria-[current=true]:font-semibold"
                >
                  {project.name}
                </button>
              </li>
            ))}
            {matches.length === 0 && (
              <li className="px-2.5 py-1.5 text-sm text-muted">Aucun projet détecté. Entrée pour utiliser ce chemin.</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
