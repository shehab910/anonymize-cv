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
  AGPL: the header GitHub icon links to the source (defaults to the repo; forks override with
  `VITE_SOURCE_URL`). The footer is "© 2026 Anonymize CV · Open source under AGPL-3.0" + "Developed by
  Shehab Ihab" (LinkedIn). Don't put attribution to Claude/Anthropic anywhere.
- Licensing / suite: the **whole repo is AGPL-3.0-or-later**, no monorepo split. Other tools copy
  what they need from here. The tool is deployed separately; the main webapp only links to it.
- In the PDF: header keeps **first name only**; contacts removed with nothing in their place.
- Remove: last name everywhere, profile photos, ID/Iqama numbers. **Keep** DOB, nationality, city.
- Review step: user can toggle each detection, edit the name, add custom terms.
- Name form: second field is "Family name" (only the last significant part is removed on its own;
  middle names are not matched standalone, by the user's choice).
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
- **Work must never disappear on its own.** Everything is saved as **projects**; deleting is
  always explicit with a confirm (a default project may be created automatically).
- User rule: **never use the TypeScript `any` type**.

## Status (2026-12-23)
Working and committed on `main`, pushed:
- **Projects** (IndexedDB via `idb`, `src/features/projects/db.ts`; stores `projects`, `files`,
  `blobs`). `/` = project table (Name, CVs, Storage, Updated, Created, delete; add columns in
  `projects-table.tsx`), `/p/$projectId` = workspace, `/p/$projectId/review/$fileId` = review.
  Every review change is written through; `extracted` is not stored (re-extracted on load).
  `navigator.storage.persist()` on create/add. Deletes (CV, project, all CVs) always confirm.
  Choices: default name "Untitled project" (rename inline); prefix per project, seeded from the
  last-used prefix (localStorage). A default project is created once per app start only when there
  are none; deleting the last one leaves the empty list until the next start.
- **Review page (compact layout, user liked it):** save buttons + Verified badge in the top bar;
  name is one clickable line opening the name form in a popover (info tooltips per field; the field
  is labelled "Family name"); hint on the tabs row; groups collapsed with Expand/Collapse all;
  "Remove other text" pinned at the bottom; `use-viewport-fit.ts` caps the sidebar to the viewport.
- Upload → review → cleaned preview with leftover check → Save to folder / zip / downloads.
- `pnpm check` = `tsc -b` + eslint + knip + vitest (110 tests). `pnpm test:e2e` (9 Playwright specs)
  and `CV_DIR=/mnt/c/Users/shehab/Downloads/testcvs pnpm test:real` (11/11) pass. CI runs check + e2e.
- `vercel.json`: SPA rewrite, strict CSP, security headers; `vite preview` mirrors them.

## Next tasks (in order)
1. Ideas the user mentioned for later: more project-table columns (e.g. review status per project).
   No e2e test covers Expand/Collapse all yet.
2. Before deploying: make the GitHub repo public (AGPL). Optional: `pnpm approve` for pending
   build scripts.

## Dev environment (WSL2, mirrored networking)
- Open the dev server from Windows at **http://127.0.0.1:5174** (`pnpm dev --port 5174`).
  Port 5173 (and 3000) are taken by old Windows `netsh portproxy` rules pointing at a stale WSL IP;
  the user can remove them from an admin PowerShell. Windows `localhost` tries `::1` first and
  hangs, so use `127.0.0.1`.
- The app needs a secure context (https, localhost or 127.0.0.1): `crypto.subtle` and the save
  pickers don't exist on plain http LAN addresses.
- WSLg Chromium has no GTK in WSL, so its file picker doesn't open; use Windows Chrome.
- jq is installed at `~/.local/bin/jq`.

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
