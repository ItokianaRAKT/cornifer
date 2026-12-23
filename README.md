# Cornifer

Cornifer dessine la carte d'un dépôt TypeScript/JavaScript : ses modules rangés par couche, leurs imports, et ce qui cloche (fichiers orphelins, cycles, fichiers trop longs). Tout reste en local et en lecture seule.

![Carte de démonstration](docs/screenshot.png)

## Démarrer

Node.js 22.13 ou plus.

```bash
npm install
npm --prefix server install
npm run dev:all
```

Ouvrez http://localhost:5173, choisissez un projet voisin, puis « Scanner le dossier ». Le serveur écoute sur http://localhost:3003. S'il est éteint, l'interface affiche une carte de démonstration.

## Utiliser la carte

- **Déplacer, zoomer :** glisser le fond, molette ou pincement. « Tout afficher » recadre.
- **Sélectionner :** cliquer sur une carte ouvre et surligne le fichier dans l'arborescence ; cliquer sur un fichier centre sa carte.
- **Filtrer :** avec un module sélectionné, ne garde que ses dépendances directes ; sinon, ne garde que les anomalies. Les indicateurs de « Santé du code » filtrent par type.

## Configuration

| Variable | Fichier | Défaut |
| --- | --- | --- |
| `VITE_API_URL` | `.env` | `http://localhost:3003` |
| `PORT` | `server/.env` | `3003` |
| `ALLOWED_PROJECTS_ROOT` | `server/.env` | dossier parent de `cornifer/` |
| `CORS_ORIGIN` | `server/.env` | `http://localhost:5173` |

## API

| Route | Rôle |
| --- | --- |
| `GET /api/projects` | Projets détectés sous la racine autorisée |
| `POST /api/scan` `{ "path": "…" }` | Graphe complet : `nodes`, `edges`, `tree`, `health` (30 scans par minute) |
| `GET /api/file-preview?project=…&path=…` | 80 premières lignes d'un fichier |

## Sécurité

- Le code scanné est lu et analysé, jamais exécuté ni modifié.
- `server/src/security/path-guard.ts` résout les liens symboliques et refuse tout chemin hors de la racine, les dossiers système et les fichiers sensibles (`.env*`, clés, bases de données, identifiants). Le parcours ne suit aucun lien symbolique.
- Les fichiers sensibles sont reconnus à leur nom : un secret écrit dans un fichier ordinaire reste visible dans l'aperçu.
- Le serveur n'écoute que sur `127.0.0.1`, n'accepte qu'une origine CORS et refuse les en-têtes `Host` étrangers.

## Limites

- 1 500 fichiers par projet ; au-delà, la carte est partielle et l'interface le signale. Les fichiers de plus de 1 Mo ne sont pas analysés.
- L'alias `@/` est cherché dans `src/` puis à la racine de chaque dossier parent. Les autres alias de `tsconfig.json` et les imports entre paquets d'un monorepo ne sont pas suivis.
- Un `import type` compte comme une dépendance, y compris dans les cycles.
- Les points d'entrée, les tests et les fichiers de configuration ne sont jamais signalés orphelins. Un script lancé seulement par `package.json` peut l'être à tort.

## Vérifier

```bash
npm run typecheck && npm test && npm run build
npm --prefix server run typecheck && npm --prefix server test && npm --prefix server run build
```
