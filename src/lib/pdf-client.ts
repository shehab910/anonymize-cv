import * as Comlink from "comlink"

import type { RedactionInput } from "@/core/types"
import type { PdfWorkerApi } from "@/worker/pdf.worker"

let remote: Promise<Comlink.Remote<PdfWorkerApi>> | null = null

/**
 * MuPDF loads its WASM with top-level await, and messages that reach a module worker
 * before its top-level code has run can be dropped. So wait for the worker to say it
 * is listening before sending anything.
 */
function worker(): Promise<Comlink.Remote<PdfWorkerApi>> {
  remote ??= new Promise((resolve, reject) => {
    const w = new Worker(new URL("../worker/pdf.worker.ts", import.meta.url), { type: "module", name: "pdf" })
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.data !== "pdf-worker:ready") return
      w.removeEventListener("message", onMessage)
      resolve(Comlink.wrap<PdfWorkerApi>(w))
    }
    w.addEventListener("message", onMessage)
    w.addEventListener(
      "error",
      (event) => {
        remote = null
        reject(new Error(event.message || "The PDF worker failed to start"))
      },
      { once: true },
    )
  })
  return remote
}

/** All PDF work happens in a Web Worker, on a copy of the bytes, entirely in the browser. */
export const pdf = {
  extract: async (bytes: Uint8Array) => (await worker()).extract(bytes.slice()),
  render: async (bytes: Uint8Array, page: number, scale: number) => (await worker()).render(bytes.slice(), page, scale),
  redact: async (bytes: Uint8Array, input: RedactionInput) => (await worker()).redact(bytes.slice(), input),
}
