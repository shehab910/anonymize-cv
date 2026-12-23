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
- **Work must never disappear on its own.** Everything is saved as **projects** that the user
  creates and deletes **explicitly** (see task 1).
- User rule: **never use the TypeScript `any` type**.

## Status (2026-12-23)
Working and committed on `main` (pushed up to the CI action bump; later commits are local only,
push them):
- Upload → table → review (overlays, toggles, name edit, custom terms) → cleaned preview with
  leftover check → Save to folder / zip / downloads. Header: GitHub icon + theme toggle; privacy
  badge sits next to the page heading; prefix input has a fixed width so it no longer moves.
- Uploading on a non-secure origin (plain http that isn't localhost) shows "Open this page over https".
- `pnpm check` = `tsc -b` + eslint (all plugins) + knip + vitest (88 tests). `pnpm test:e2e`
  (4 Playwright specs) and `CV_DIR=/mnt/c/Users/shehab/Downloads/testcvs pnpm test:real` (11/11) pass.
  CI (`.github/workflows/ci.yml`) runs check + e2e.
- `vercel.json`: SPA rewrite, strict CSP, security headers; `vite preview` mirrors them.

## Next tasks (in order)
1. **Persistent projects (top priority; the user lost work on a page refresh).** Today all CVs live
   in memory (`cvStore` in `src/features/cv/store.ts`; only the prefix is in localStorage), so a
   refresh wipes everything. Build:
   - Projects stored in **IndexedDB**: per project an id, name, created/updated time, prefix, and
     its files (original bytes as Blob, fileName, code, nameOverride, customTerms, toggles).
     Don't persist `extracted`; re-run extraction in the worker on load.
   - **Explicit only:** "New project" creates one; deleting a project or a file needs an explicit
     action with a confirm dialog. Never auto-clear, never delete on navigation or refresh.
   - Routes along the lines of `/` = project list, `/p/$projectId` = workspace,
     `/p/$projectId/review/$fileId`; reopening restores everything, review state included.
   - Call `navigator.storage.persist()` so the browser doesn't evict the data; update the README
     privacy section (files are stored only in this browser, on this device, until deleted).
   - Tests: unit tests for the storage layer; e2e: upload → reload → still there; delete → gone.
   - Small details not decided yet (default project name, prefix per project vs global): choose
     sensibly and mention them in the summary.
2. **Review page: save vertical space.** At 1440×900 the sidebar needs ~1090px but has ~870px, so
   "Removed items" is cut off and "Remove other text" is hidden. Proposal given to the user (they
   haven't picked yet, so confirm before building):
   - Save card (~140px) → into the top bar next to "1 of 1 ‹ ›"; Verified becomes a badge by the
     file name.
   - Name card (~250px) → one line at the top of Removed items ("Name: Jonathan ~~Michael
     Testperson~~ ✎"), the pencil opens the same form in a popover.
   - "Highlighted items will be removed…" hint → same row as the Original/Cleaned tabs.
   - Removed-items groups collapsed by default (group checkbox still toggles all).
   - "Remove other text" input pinned to the bottom of the sidebar.
3. **Name field label (open question for the user).** "Other names (removed everywhere)" is
   inaccurate: outside the full-name phrase only the family name (last significant part, with
   Al-/El- variants) is removed everywhere; a standalone middle name is not. Either relabel to
   "Family name" or also match middle names on their own (risk: common words).
4. Before deploying: make the GitHub repo public (AGPL). Optional: `pnpm approve` for pending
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
