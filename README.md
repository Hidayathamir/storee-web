# storee-web

Frontend for storee backend (`../storee`). Separate repo.

Built from [bulletproof-react](https://github.com/alan2207/bulletproof-react) `apps/react-vite` (MIT, see `LICENSE`).
Next.js variants removed. Git history reset.

## Rules for AI / contributors
Read `AGENTS.md` first. Copy existing feature patterns. Do not invent new structure.

## Stack
React 18 + Vite + TypeScript (strict) + Tailwind + TanStack Query + React Router + React Hook Form + Zod.

## Run
Requires Node 20-26 (see `.nvmrc` = 22).
```bash
cp .env.example .env   # VITE_APP_API_URL=http://localhost:23001 (storee backend)
npm install
npm run dev
```

## Verify
```bash
npm run check-types && npm run lint && npm run build
npm test   # vitest run; on Node 26 prefix NODE_OPTIONS=--localstorage-file=/tmp/ls.json
```
Demo features (teams/discussions/comments/users) are upstream samples — replace per feature, keep structure.
