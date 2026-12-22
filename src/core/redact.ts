import * as mupdf from "mupdf"

import { findLeftovers } from "./detect"
import { extractPage, openPdf } from "./extract"
import type { ExtractedDoc, RedactionInput, RedactionResult, Rect } from "./types"

const INFO_KEYS = [
  mupdf.Document.META_INFO_AUTHOR,
  mupdf.Document.META_INFO_SUBJECT,
  mupdf.Document.META_INFO_KEYWORDS,
  mupdf.Document.META_INFO_CREATOR,
  mupdf.Document.META_INFO_PRODUCER,
]

function addRedactions(page: mupdf.PDFPage, rects: Rect[]) {
  for (const rect of rects) {
    const annot = page.createAnnotation("Redact")
    annot.setRect(rect)
  }
}

function stripDocumentLevelData(pdf: mupdf.PDFDocument, title: string) {
  for (const key of INFO_KEYS) pdf.setMetaData(key, "")
  pdf.setMetaData(mupdf.Document.META_INFO_TITLE, title)
  const root = pdf.getTrailer().get("Root")
  if (root.isDictionary()) {
    // XMP metadata, bookmarks, attachments and per-app private data can all carry the name.
    for (const key of ["Metadata", "Outlines", "PieceInfo", "OpenAction", "AA"]) root.delete(key)
    const names = root.get("Names")
    if (names.isDictionary()) names.delete("EmbeddedFiles")
  }
}

/**
 * Removes the given text and images from the PDF for real (the content stream
 * is rewritten; nothing is painted over), strips every external link and
 * document metadata, then re-reads the result to report anything left behind.
 */
export function redactPdf(bytes: Uint8Array, input: RedactionInput): RedactionResult {
  const pdf = openPdf(bytes)
  try {
    const count = pdf.countPages()
    for (let i = 0; i < count; i++) {
      const page = pdf.loadPage(i)
      const onPage = input.detections.filter((d) => d.page === i)
      const textRects = onPage.filter((d) => d.category !== "photo").flatMap((d) => d.rects)
      const photoRects = onPage.filter((d) => d.category === "photo").flatMap((d) => d.rects)

      if (textRects.length > 0) {
        addRedactions(page, textRects)
        page.applyRedactions(
          false,
          mupdf.PDFPage.REDACT_IMAGE_NONE,
          mupdf.PDFPage.REDACT_LINE_ART_NONE,
          mupdf.PDFPage.REDACT_TEXT_REMOVE,
        )
      }
      if (photoRects.length > 0) {
        addRedactions(page, photoRects)
        page.applyRedactions(
          false,
          mupdf.PDFPage.REDACT_IMAGE_REMOVE,
          mupdf.PDFPage.REDACT_LINE_ART_NONE,
          mupdf.PDFPage.REDACT_TEXT_NONE,
        )
      }
      for (const link of page.getLinks()) {
        if (link.isExternal()) page.deleteLink(link)
      }
      // Comments, sticky notes and file attachments may hold contact details too.
      for (const annot of page.getAnnotations()) {
        if (annot.getType() !== "Widget") page.deleteAnnotation(annot)
      }
      page.destroy()
    }
    stripDocumentLevelData(pdf, input.title)
    const out = pdf.saveToBuffer("garbage=4,compress,clean,sanitize").asUint8Array().slice()

    const check = openPdf(out)
    const doc: ExtractedDoc = { pages: [] }
    for (let i = 0; i < check.countPages(); i++) {
      const page = check.loadPage(i)
      doc.pages.push(extractPage(page, i))
      page.destroy()
    }
    check.destroy()
    const leftovers = findLeftovers(doc, input.name, input.kept)
    const linkCount = doc.pages.reduce((n, p) => n + p.links.length, 0)
    if (linkCount > 0) leftovers.push(`${String(linkCount)} link(s)`)
    return { bytes: out, leftovers }
  } finally {
    pdf.destroy()
  }
}
