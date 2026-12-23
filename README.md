# Cornifer

Cornifer draws the map of a TypeScript/JavaScript repository: its modules arranged by layer, their imports, and what looks wrong (orphan files, cycles, overly long files). Everything stays local and read-only. The interface is in French.

![Cornifer's map of its own repository: layers and imports in the centre, code health on the left, file tree on the right](docs/screenshot.png)

## Part of the Hallownest Toolset

This project is part of a personal suite of focused developer and productivity tools inspired by characters from *Hollow Knight*:

- **[Sentinel](https://github.com/ItokianaRAKT/sentinel)** *(Hornet Sentinel)* — Semantic pre-commit guard and context recap CLI for Git repositories.
- **[Sly](https://github.com/ItokianaRAKT/sly)** *(The Great Nailsage)* — Daily opportunity hunter and AI-filtered tracker for remote jobs, internships, and grants.
- **[Nailsmith](https://github.com/ItokianaRAKT/nailsmith)** *(The Nailsmith)* — Bilingual tailored resume builder that selects your best projects and exports crisp A4 PDFs.
- **Cornifer** *(The Cartographer)* — Read-only codebase cartographer with orthogonal dependency graphs and synchronized file tree inspection.

## Getting started

Requires Node.js 22.13 or later.

```bash
npm install
npm --prefix server install
npm run dev:all
```

Open http://localhost:5173, choose a neighbouring project, then click "Scanner le dossier" (scan the folder). The server listens on http://localhost:3003. If it is not running, the interface shows a demo map.

## Using the map

- **Pan and zoom:** drag the background, use the wheel or pinch. "Tout afficher" (show all) fits the map to the view.
- **Select:** clicking a card opens and highlights the file in the tree; clicking a file centres its card.
- **Filter:** with a module selected, keeps only its direct dependencies; otherwise, keeps only the anomalies. The "Santé du code" (code health) indicators filter by type.

## Configuration

| Variable | File | Default |
| --- | --- | --- |
| `VITE_API_URL` | `.env` | `http://localhost:3003` |
| `PORT` | `server/.env` | `3003` |
| `ALLOWED_PROJECTS_ROOT` | `server/.env` | parent folder of `cornifer/` |
| `CORS_ORIGIN` | `server/.env` | `http://localhost:5173` |

## API

| Route | Purpose |
| --- | --- |
| `GET /api/projects` | Projects detected under the allowed root |
| `POST /api/scan` `{ "path": "…" }` | Full graph: `nodes`, `edges`, `tree`, `health` (30 scans per minute) |
| `GET /api/file-preview?project=…&path=…` | First 80 lines of a file |

## Security

- Scanned code is read and parsed, never executed or modified.
- `server/src/security/path-guard.ts` resolves symbolic links and refuses any path outside the root, system folders and sensitive files (`.env*`, keys, databases, credentials). The file walk follows no symbolic links.
- Sensitive files are recognised by name: a secret written in an ordinary file remains visible in the preview.
- The server only listens on `127.0.0.1`, accepts a single CORS origin and refuses foreign `Host` headers.

## Limits

- 1,500 files per project; beyond that, the map is partial and the interface says so. Files over 1 MB are not analysed.
- The `@/` alias is looked up in `src/`, then at the root of each parent folder. Other `tsconfig.json` aliases and imports between monorepo packages are not followed.
- An `import type` counts as a dependency, including in cycles.
- Entry points, tests and configuration files are never reported as orphans. A script launched only from `package.json` may be, wrongly.

## Checks

```bash
npm run typecheck && npm test && npm run build
npm --prefix server run typecheck && npm --prefix server test && npm --prefix server run build
```
