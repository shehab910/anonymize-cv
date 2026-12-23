import * as Comlink from "comlink"
import * as mupdf from "mupdf"

import { extractText, openPdf } from "@/core/extract"
import { redactPdf } from "@/core/redact"
import type { ExtractedDoc, RedactionInput, RedactionResult } from "@/core/types"

const api = {
  extract(bytes: Uint8Array): ExtractedDoc {
    return extractText(bytes)
  },

  /** Renders one page to PNG at the given scale (1 = 72 dpi). */
  render(bytes: Uint8Array, pageIndex: number, scale: number): Uint8Array {
    const pdf = openPdf(bytes)
    try {
      const page = pdf.loadPage(pageIndex)
      const pixmap = page.toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false, true)
      const png = pixmap.asPNG().slice()
      pixmap.destroy()
      page.destroy()
      return Comlink.transfer(png, [png.buffer])
    } finally {
      pdf.destroy()
    }
  },

  redact(bytes: Uint8Array, input: RedactionInput): RedactionResult {
    const result = redactPdf(bytes, input)
    return Comlink.transfer(result, [result.bytes.buffer])
  },
}

export type PdfWorkerApi = typeof api

Comlink.expose(api)
// Tell the page we are listening; see pdf-client.ts.
self.postMessage("pdf-worker:ready")
