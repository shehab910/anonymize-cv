# Handoff: Anonymize CV (local-first, in-browser CV redactor)

## Goal
A browser-only tool that takes CV PDFs (any layout), removes contact info (emails, phones,
profile links/handles, ID/Iqama numbers, photos, hyperlinks, metadata) and every name part
except the first name, then renames the cleaned and the original PDF to
`[PREFIX-]Firstname-CODE.pdf` (CODE = 6-char Crockford base32 of SHA-256 of the original bytes).
Will be deployed to Vercel as a static SPA.

## Decisions already made with the user (do not re-ask)
- Name: the site/project is **Anonymize CV** (package `anonymize-cv`, page title "Anonymize CV").
- Redaction: **MuPDF WASM true redaction** (`mupdf` npm, AGPL), no black boxes, layout kept.
  AGPL means the repo should be public; footer shows a source link via `VITE_SOURCE_URL`.
- Growth into a multi-tool suite: the tool is **deployed separately** (own subdomain or own
  path with its own build). The main webapp only **links** to it and never imports it as a
  package, which keeps the main webapp outside the AGPL. Planned monorepo split:
  `packages/ui` (shared shadcn/theme, MIT, no MuPDF), `packages/redactor-core` (the pure
  `src/core/{detect,patterns,name,text,naming}.ts`, MIT, importable by the main app),
  `apps/anonymize-cv` (AGPL: MuPDF `extract.ts`/`redact.ts`, worker, UI). No MuPDF code may
  ever go into an MIT package.
- In the PDF: header keeps **first name only**; contacts removed with nothing in their place.
- Remove: last name everywhere, profile photos, ID/Iqama numbers. **Keep** DOB, nationality, city.
- Review step: user can toggle each detection, edit the name, add custom terms.
- Saving: the **user chooses where to save**. Chromium: "Save to folder…" (showDirectoryPicker →
  `original/`, `redacted/`, `mapping.csv`), "Save as zip…" (showSaveFilePicker). Non-zip
  individual downloads as a fallback/option. Pickers must open **before** the slow work
  (user-activation), which is how `export-bar.tsx` and the review page already do it.
- Stack: Vite 8 SPA + TanStack Router (file routes) / Query / Table **v9** / Store, shadcn
  (preset `b6YWivFA9I` → base-mira style, Base UI, Hugeicons, `cn` package), Tailwind v4,
  react-hook-form + zod 4, pnpm 12 (`~/.local/bin/pnpm`; add it to PATH), git.
- Tests use **synthetic fixtures only**. Real CVs live at
  `/mnt/c/Users/shehab/Downloads/testcvs` (Windows `C:\Users\shehab\Downloads\testcvs`) and are only
  used via `CV_DIR=... npx vitest run tests/integration/real-cvs.test.ts`. Never commit PDFs
  (`*.pdf` is gitignored).
- User rule: **never use the TypeScript `any` type**.

## Status
Done and verified (2026-12-23):
- Core detection + MuPDF redaction (`src/core/*`), UI, worker. The app runs end to end in the
  browser: upload, table, review overlays, toggles, name edit, custom terms, cleaned preview,
  Save to folder, Save as zip, fallback downloads. 10 of the 11 real CVs ran through the UI cleanly.
- `pnpm check` (`tsc -b` + eslint with every plugin + vitest, 88 tests) passes.
  `pnpm test:e2e` (4 Playwright specs: upload/rename, review/toggle/verified, zip export with
  the pickers deleted, redacted text check) passes. `CV_DIR=... pnpm test:real`: 11/11 pass.
- `vercel.json` (SPA rewrite, strict CSP, security headers, immutable `/assets`). `vite preview`
  reads the same headers from `vercel.json`, and the CSP was checked against WASM, the worker and the preview.
- Renamed to Anonymize CV; README; LICENSE (AGPL-3.0); scaffold leftovers removed.

Remaining / ideas:
1. Monorepo split per the decision above (pnpm workspace: `packages/ui`, `packages/redactor-core`,
   `apps/anonymize-cv`). Give the MIT packages their own LICENSE and keep the root/app AGPL.
2. Set `VITE_SOURCE_URL` and make the repo public before deploying (AGPL).
3. Optional: `pnpm approve` for pending build scripts; a repo CLAUDE.md; remove the unused shadcn
   components (`empty`, `scroll-area`, `switch`); run e2e in CI (needs `npx playwright install chromium`).

## Gotchas learned
- Letter-spaced Word PDFs emit ~0-width spaces; `dropSpuriousSpaces` fixes this (keep it).
- Zero-width chars inside emails are handled by `searchable()` index mapping.
- Two `applyRedactions` passes: text (images untouched), then photos (text untouched).
- Save with `garbage=4,compress,clean,sanitize` (never incremental) so the removed text is gone.
- TanStack Table is **v9** (`useTable`, `tableFeatures`, `table.FlexRender`); its docs are in
  `node_modules/@tanstack/react-table/skills/`. TanStack Store uses `createStore` + `useSelector`.
- Base UI components use the `render` prop, not `asChild`.
- Node can't run these TS files directly (no extensions); use `npx tsx file.mts` or vitest.
- MuPDF loads WASM with top-level await; the worker posts `pdf-worker:ready` after
  `Comlink.expose` and `pdf-client.ts` waits for it, otherwise early messages are dropped.
- Zod is set to `jitless` in `main.tsx` so it doesn't trip the CSP (no `unsafe-eval`).
- Vite 8 refuses a second `vite preview` of the same project; stop stray previews before `pnpm test:e2e`.
