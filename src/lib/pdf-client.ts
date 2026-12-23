import * as Comlink from "comlink"

import type { RedactionInput } from "@/core/types"
import type { PdfWorkerApi } from "@/worker/pdf.worker"

let remote: Comlink.Remote<PdfWorkerApi> | null = null

function worker(): Comlink.Remote<PdfWorkerApi> {
  remote ??= Comlink.wrap<PdfWorkerApi>(
    new Worker(new URL("../worker/pdf.worker.ts", import.meta.url), { type: "module", name: "pdf" }),
  )
  return remote
}

/** All PDF work happens in a Web Worker, on a copy of the bytes, entirely in the browser. */
export const pdf = {
  extract: (bytes: Uint8Array) => worker().extract(bytes.slice()),
  render: (bytes: Uint8Array, page: number, scale: number) => worker().render(bytes.slice(), page, scale),
  redact: (bytes: Uint8Array, input: RedactionInput) => worker().redact(bytes.slice(), input),
}
