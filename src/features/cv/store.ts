import { createStore } from "@tanstack/react-store"

import type { NameOverride } from "@/core/detect"
import { contentCode } from "@/core/naming"
import type { ExtractedDoc } from "@/core/types"
import { pdf } from "@/lib/pdf-client"

export type CvStatus = "reading" | "ready" | "error"

export interface CvFile {
  id: string
  fileName: string
  bytes: Uint8Array
  /** Short hash of the original bytes; part of both output names. */
  code: string
  status: CvStatus
  error?: string
  extracted?: ExtractedDoc
  nameOverride: NameOverride | null
  customTerms: string[]
  /** Detection id -> enabled. Missing ids use the detection's default. */
  toggles: Record<string, boolean>
}

export interface CvState {
  files: CvFile[]
  prefix: string
}

const PREFIX_KEY = "cv-redactor:prefix"

function initialPrefix(): string {
  try {
    return localStorage.getItem(PREFIX_KEY) ?? ""
  } catch {
    return ""
  }
}

export const cvStore = createStore<CvState>({ files: [], prefix: initialPrefix() })

function update(id: string, change: (file: CvFile) => Partial<CvFile>) {
  cvStore.setState((s) => ({
    ...s,
    files: s.files.map((f) => (f.id === id ? { ...f, ...change(f) } : f)),
  }))
}

export function isPdf(bytes: Uint8Array): boolean {
  // "%PDF" may be preceded by junk in the first 1 KB.
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024))
  return head.includes("%PDF-")
}

export interface AddResult {
  added: number
  duplicates: string[]
  rejected: string[]
}

export async function addFiles(files: readonly File[]): Promise<AddResult> {
  const result: AddResult = { added: 0, duplicates: [], rejected: [] }
  const fresh: CvFile[] = []
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isPdf(bytes)) {
      result.rejected.push(file.name)
      continue
    }
    const code = await contentCode(bytes)
    const known = [...cvStore.state.files, ...fresh].some((f) => f.code === code)
    if (known) {
      result.duplicates.push(file.name)
      continue
    }
    fresh.push({
      id: crypto.randomUUID(),
      fileName: file.name,
      bytes,
      code,
      status: "reading",
      nameOverride: null,
      customTerms: [],
      toggles: {},
    })
  }
  result.added = fresh.length
  cvStore.setState((s) => ({ ...s, files: [...s.files, ...fresh] }))

  await Promise.all(
    fresh.map(async (f) => {
      try {
        const extracted = await pdf.extract(f.bytes)
        update(f.id, () => ({ status: "ready", extracted }))
      } catch (error) {
        update(f.id, () => ({
          status: "error",
          error: error instanceof Error ? error.message : "Could not read this PDF",
        }))
      }
    }),
  )
  return result
}

export function removeFile(id: string) {
  cvStore.setState((s) => ({ ...s, files: s.files.filter((f) => f.id !== id) }))
}

export function clearFiles() {
  cvStore.setState((s) => ({ ...s, files: [] }))
}

export function setPrefix(prefix: string) {
  try {
    localStorage.setItem(PREFIX_KEY, prefix)
  } catch {
    // Private mode: the prefix just isn't remembered.
  }
  cvStore.setState((s) => ({ ...s, prefix }))
}

export function setToggle(id: string, detectionIds: readonly string[], enabled: boolean) {
  update(id, (f) => ({
    toggles: { ...f.toggles, ...Object.fromEntries(detectionIds.map((d) => [d, enabled])) },
  }))
}

export function setNameOverride(id: string, nameOverride: NameOverride | null) {
  update(id, () => ({ nameOverride }))
}

export function addCustomTerm(id: string, term: string) {
  update(id, (f) => ({ customTerms: f.customTerms.includes(term) ? f.customTerms : [...f.customTerms, term] }))
}

export function removeCustomTerm(id: string, term: string) {
  update(id, (f) => ({ customTerms: f.customTerms.filter((t) => t !== term) }))
}
