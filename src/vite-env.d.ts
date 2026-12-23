/// <reference types="vite/client" />
/// <reference types="@types/wicg-file-system-access" />

interface ImportMetaEnv {
  readonly VITE_SOURCE_URL?: string
  /** "1" only in the Playwright build: turns on the hooks in src/features/cv/e2e-hooks.ts. */
  readonly VITE_E2E_HOOKS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
