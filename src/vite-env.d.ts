/// <reference types="vite/client" />
/// <reference types="@types/wicg-file-system-access" />

interface ImportMetaEnv {
  readonly VITE_SOURCE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
