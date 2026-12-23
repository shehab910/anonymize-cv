import { zipSync } from "fflate"

import { dedupeNames } from "@/core/naming"
import { pdf } from "@/lib/pdf-client"

import { analyze, outputBaseName, redactionInput } from "./analysis"
import type { CvFile } from "./store"

export interface OutputFile {
  originalName: string
  baseName: string
  original: Uint8Array
  redacted: Uint8Array
  removed: number
  leftovers: string[]
}

export async function buildOutputs(
  files: readonly CvFile[],
  prefix: string,
  onProgress?: (done: number, total: number) => void,
): Promise<OutputFile[]> {
  const ready = files.filter((f) => f.status === "ready")
  const names = dedupeNames(ready.map((f) => outputBaseName(prefix, f, analyze(f))))
  const out: OutputFile[] = []
  for (const [i, file] of ready.entries()) {
    const analysis = analyze(file)
    const baseName = names[i]
    if (!analysis || baseName === undefined) continue
    const input = redactionInput(prefix, file, analysis)
    const result = await pdf.redact(file.bytes, { ...input, title: baseName })
    out.push({
      originalName: file.fileName,
      baseName,
      original: file.bytes,
      redacted: result.bytes,
      removed: input.detections.length,
      leftovers: result.leftovers,
    })
    onProgress?.(i + 1, ready.length)
  }
  return out
}

function csvCell(value: string | number): string {
  const s = String(value)
  return /[",\n\r]/u.test(s) ? `"${s.replace(/"/gu, '""')}"` : s
}

/** Links each new name back to the original file name. Kept next to the originals, not inside the redacted folder. */
export function mappingCsv(outputs: readonly OutputFile[]): string {
  const rows = [["new_name", "original_file", "items_removed", "warnings"]]
  for (const o of outputs) {
    rows.push([`${o.baseName}.pdf`, o.originalName, String(o.removed), o.leftovers.join("; ")])
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n"
}

export type SaveMode = "folder" | "zip" | "downloads"

export const supportsFolderPicker = (): boolean => typeof window !== "undefined" && "showDirectoryPicker" in window
export const supportsSavePicker = (): boolean => typeof window !== "undefined" && "showSaveFilePicker" in window

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError"
}

async function writeFile(dir: FileSystemDirectoryHandle, name: string, data: Uint8Array | string) {
  const handle = await dir.getFileHandle(name, { create: true })
  const writable = await handle.createWritable()
  await writable.write(typeof data === "string" ? data : new Blob([data as Uint8Array<ArrayBuffer>]))
  await writable.close()
}

/** Writes original/ and redacted/ next to a mapping.csv into the folder the user picked. */
export async function saveToFolder(outputs: readonly OutputFile[], root: FileSystemDirectoryHandle): Promise<string> {
  const originals = await root.getDirectoryHandle("original", { create: true })
  const redacted = await root.getDirectoryHandle("redacted", { create: true })
  for (const o of outputs) {
    await writeFile(originals, `${o.baseName}.pdf`, o.original)
    await writeFile(redacted, `${o.baseName}.pdf`, o.redacted)
  }
  await writeFile(root, "mapping.csv", mappingCsv(outputs))
  return root.name
}

export function buildZip(outputs: readonly OutputFile[]): Uint8Array {
  const entries: Record<string, Uint8Array> = { "mapping.csv": new TextEncoder().encode(mappingCsv(outputs)) }
  for (const o of outputs) {
    entries[`original/${o.baseName}.pdf`] = o.original
    entries[`redacted/${o.baseName}.pdf`] = o.redacted
  }
  // PDFs are already compressed; storing is faster and barely larger.
  return zipSync(entries, { level: 0 })
}

function download(name: string, data: Uint8Array, type: string) {
  const url = URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.rel = "noopener"
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 10_000)
}

export interface SaveTarget {
  /** Where it will go, for messages: a file name, or null for the browser's downloads. */
  label: string | null
  write: (data: Uint8Array) => Promise<void>
}

/**
 * Opens the "Save as" dialog when the browser has one; otherwise falls back to a
 * normal download. Call it directly from a click: browsers only allow the dialog
 * during a user gesture, so pick the destination first and do the slow work after.
 */
export async function pickSaveTarget(name: string, type: string, description: string): Promise<SaveTarget> {
  if (supportsSavePicker()) {
    const extension = name.slice(name.lastIndexOf(".")) as `.${string}`
    const handle = await window.showSaveFilePicker({
      id: "cv-redactor-file",
      suggestedName: name,
      startIn: "downloads",
      types: [{ description, accept: { [type]: [extension] } }],
    })
    return {
      label: handle.name,
      write: async (data) => {
        const writable = await handle.createWritable()
        await writable.write(new Blob([data as Uint8Array<ArrayBuffer>], { type }))
        await writable.close()
      },
    }
  }
  return {
    label: null,
    write: (data) => {
      download(name, data, type)
      return Promise.resolve()
    },
  }
}

export function zipName(prefix: string): string {
  return `${prefix.trim() || "cvs"}-redacted.zip`
}

export function pickFolder(): Promise<FileSystemDirectoryHandle> {
  return window.showDirectoryPicker({ id: "cv-redactor", mode: "readwrite", startIn: "downloads" })
}

/** Plain browser downloads, one file at a time. The browser decides where they go. */
export async function downloadAll(outputs: readonly OutputFile[], include: "redacted" | "both"): Promise<void> {
  for (const o of outputs) {
    download(`${o.baseName}.pdf`, o.redacted, "application/pdf")
    if (include === "both") download(`${o.baseName}.original.pdf`, o.original, "application/pdf")
    // Browsers throttle bursts of downloads.
    await new Promise((r) => setTimeout(r, 250))
  }
}
