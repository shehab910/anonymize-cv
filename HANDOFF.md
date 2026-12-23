# Handoff: CV Redactor (local-first, in-browser)

## Goal
A browser-only tool that takes CV PDFs (any layout), removes contact info (emails, phones,
profile links/handles, ID/Iqama numbers, photos, hyperlinks, metadata) and every name part
except the first name, then renames the cleaned and the original PDF to
`[PREFIX-]Firstname-CODE.pdf` (CODE = 6-char Crockford base32 of SHA-256 of the original bytes).
Will be deployed to Vercel as a static SPA.

## Decisions already made with the user (do not re-ask)
- Redaction: **MuPDF WASM true redaction** (`mupdf` npm, AGPL), no black boxes, layout kept.
  AGPL means the repo should be public; footer shows a source link via `VITE_SOURCE_URL`.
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
Done and verified:
- `src/core/*`: pure detection (`detect.ts`, `patterns.ts`, `name.ts`, `text.ts`, `naming.ts`)
  + MuPDF code (`extract.ts`, `redact.ts`). 88 unit/integration tests pass (`npx vitest run`);
  all 11 real CVs pass with zero leftovers.
- UI is written: `src/routes/{__root,index,review.$fileId}.tsx`, `src/features/cv/**`,
  worker `src/worker/pdf.worker.ts` (Comlink) + `src/lib/pdf-client.ts`.
- `npx vite build` succeeds (WASM is bundled), `npx tsc -b` is clean.

Not done yet (next session):
1. **Run the app and fix runtime issues** (`pnpm dev`, drive it with Playwright MCP): upload,
   table, review overlays, toggles, cleaned preview, all three save paths. The UI has never run.
2. **ESLint flat config** (`eslint.config.js` is still the scaffold): typescript-eslint
   `strictTypeChecked` + `stylisticTypeChecked` (with `no-explicit-any: error`),
   `@eslint-react/eslint-plugin` (recommended-type-checked), `eslint-plugin-react-hooks`,
   `eslint-plugin-react-refresh`, `eslint-plugin-better-tailwindcss` (entryPoint `src/index.css`),
   `eslint-plugin-shadcn` (`base-recommended`, the project uses Base UI), `eslint-plugin-jsx-a11y`,
   `@tanstack/eslint-plugin-router`, `@tanstack/eslint-plugin-query`. All are installed. Ignore
   `src/routeTree.gen.ts` and `dist`. Decide how strictly to lint generated `src/components/ui`.
   Then make `pnpm lint` pass.
3. **Playwright e2e** (`@playwright/test` installed, browsers not yet): config with
   `webServer: pnpm build && pnpm preview`; generate a fixture PDF with
   `tests/fixtures/make-cv.ts` → upload via `[data-testid=file-input]`, assert the row
   (`data-testid=cv-row`) and new name, open review, toggle a detection, check
   `[data-testid=verified]`, and test the download path by deleting
   `showSaveFilePicker`/`showDirectoryPicker` in `addInitScript`, then unzip and assert
   `original/` + `redacted/` + `mapping.csv`.
4. `package.json` scripts: `test`, `test:real`, `test:e2e`, `lint`, `typecheck`, `check` (all of them).
5. `vercel.json`: SPA rewrite to `/index.html`; headers with a strict CSP
   (`default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:;
   img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:;
   connect-src 'self'; frame-ancestors 'none'`) plus long cache for `/assets/*`.
   Verify the CSP doesn't break the WASM in `pnpm preview`.
6. README (usage, privacy model, AGPL note, `CV_DIR` real-CV test), remove the scaffold README.
7. Optional: `pnpm approve` for pending build scripts; a CLAUDE.md for the repo.

## Gotchas learned
- Letter-spaced Word PDFs emit ~0-width spaces; `dropSpuriousSpaces` fixes this (keep it).
- Zero-width chars inside emails are handled by `searchable()` index mapping.
- Two `applyRedactions` passes: text (images untouched), then photos (text untouched).
- Save with `garbage=4,compress,clean,sanitize` (never incremental) so the removed text is gone.
- TanStack Table is **v9** (`useTable`, `tableFeatures`, `table.FlexRender`); its docs are in
  `node_modules/@tanstack/react-table/skills/`. TanStack Store uses `createStore` + `useSelector`.
- Base UI components use the `render` prop, not `asChild`.
- Node can't run these TS files directly (no extensions); use `npx tsx file.mts` or vitest.
