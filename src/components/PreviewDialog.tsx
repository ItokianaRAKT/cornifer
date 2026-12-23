import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fetchPreview } from '../api/client'
import type { Preview } from '../schemas/graph.schema'

export function PreviewDialog({ project, path, onClose }: { project: string; path: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    dialog.current?.showModal()
    fetchPreview(project, path).then(setPreview, (reason: Error) => setError(reason.message))
  }, [project, path])

  const shown = preview?.content.split('\n').length ?? 0
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      aria-label={`Aperçu de ${path}`}
      className="m-auto w-[min(56rem,calc(100vw-2rem))] rounded-lg border border-line bg-panel text-ink shadow-xl backdrop:bg-ink/40"
    >
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{path}</h2>
        {preview && preview.totalLines > shown && (
          <span className="shrink-0 text-xs text-muted">
            {shown} premières lignes sur {preview.totalLines}
          </span>
        )}
        <button type="button" aria-label="Fermer" onClick={() => dialog.current?.close()} className="rounded p-1 hover:bg-canvas">
          <X className="size-4" />
        </button>
      </div>
      {error ? (
        <p role="alert" className="p-4 text-sm text-red-700">
          {error}
        </p>
      ) : (
        <pre tabIndex={0} className="max-h-[70vh] overflow-auto p-4 text-xs leading-5">
          {preview?.content ?? 'Lecture…'}
        </pre>
      )}
    </dialog>
  )
}
