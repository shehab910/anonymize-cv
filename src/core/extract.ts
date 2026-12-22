import * as mupdf from "mupdf"

import { dropSpuriousSpaces } from "./text"
import type { ExtractedDoc, PageLink, PageText, Rect, TextChar, TextLine } from "./types"

function quadToRect(q: mupdf.Quad): Rect {
  return [
    Math.min(q[0], q[2], q[4], q[6]),
    Math.min(q[1], q[3], q[5], q[7]),
    Math.max(q[0], q[2], q[4], q[6]),
    Math.max(q[1], q[3], q[5], q[7]),
  ]
}

export function openPdf(bytes: Uint8Array): mupdf.PDFDocument {
  const doc = mupdf.Document.openDocument(bytes, "application/pdf")
  const pdf = doc.asPDF()
  if (!pdf) {
    throw new Error("Not a PDF document")
  }
  if (pdf.needsPassword()) {
    throw new Error("This PDF is password protected")
  }
  return pdf
}

export function extractPage(page: mupdf.PDFPage, index: number): PageText {
  const bounds = page.getBounds()
  const lines: TextLine[] = []
  const images: Rect[] = []
  let current: TextChar[] | null = null
  let currentBox: Rect | null = null

  const stext = page.toStructuredText("preserve-whitespace,preserve-images")
  stext.walk({
    onImageBlock(bbox) {
      images.push([bbox[0], bbox[1], bbox[2], bbox[3]])
    },
    beginLine(bbox) {
      current = []
      currentBox = [bbox[0], bbox[1], bbox[2], bbox[3]]
    },
    onChar(c, _origin, _font, size, quad) {
      current?.push({ c, bbox: quadToRect(quad), size })
    },
    endLine() {
      if (current && currentBox && current.length > 0) {
        const chars = dropSpuriousSpaces(current)
        if (chars.length > 0) {
          lines.push({ chars, bbox: currentBox })
        }
      }
      current = null
      currentBox = null
    },
  })
  stext.destroy()

  const links: PageLink[] = []
  for (const link of page.getLinks()) {
    if (link.isExternal()) {
      const r = link.getBounds()
      links.push({ rect: [r[0], r[1], r[2], r[3]], uri: link.getURI() })
    }
  }

  return {
    index,
    width: bounds[2] - bounds[0],
    height: bounds[3] - bounds[1],
    lines,
    images,
    links,
  }
}

export function extractText(bytes: Uint8Array): ExtractedDoc {
  const pdf = openPdf(bytes)
  try {
    const pages: PageText[] = []
    const count = pdf.countPages()
    for (let i = 0; i < count; i++) {
      const page = pdf.loadPage(i)
      pages.push(extractPage(page, i))
      page.destroy()
    }
    return { pages }
  } finally {
    pdf.destroy()
  }
}

