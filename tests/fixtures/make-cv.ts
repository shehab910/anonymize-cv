import * as mupdf from "mupdf"

import type { Rect } from "../../src/core/types"

export interface CvLine {
  text: string
  size?: number
  x?: number
  /** Distance from the top of the page to the baseline. */
  y: number
}

export interface CvSpec {
  pages: CvLine[][]
  links?: { page: number; rect: Rect; uri: string }[]
  photo?: Rect
  author?: string
  title?: string
}

const WIDTH = 595
const HEIGHT = 842

function escapePdfString(s: string): string {
  return s.replace(/[\\()]/g, (c) => `\\${c}`)
}

/** Builds a small, real PDF CV with Helvetica text, link annotations and an optional photo. */
export function makeCv(spec: CvSpec): Uint8Array {
  const doc = new mupdf.PDFDocument()
  const font = doc.addSimpleFont(new mupdf.Font("Helvetica"))

  spec.pages.forEach((lines, index) => {
    const xobjects: Record<string, mupdf.PDFObject> = {}
    let content = ""
    if (index === 0 && spec.photo) {
      const [x0, y0, x1, y1] = spec.photo
      const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 64, 64], false)
      pix.clear(180)
      xobjects.Im1 = doc.addImage(new mupdf.Image(pix))
      content += `q ${String(x1 - x0)} 0 0 ${String(y1 - y0)} ${String(x0)} ${String(HEIGHT - y1)} cm /Im1 Do Q\n`
    }
    for (const line of lines) {
      content += `BT /F1 ${String(line.size ?? 11)} Tf ${String(line.x ?? 50)} ${String(HEIGHT - line.y)} Td (${escapePdfString(line.text)}) Tj ET\n`
    }
    const resources = doc.addObject({ Font: { F1: font }, XObject: xobjects })
    const pageObj = doc.addPage([0, 0, WIDTH, HEIGHT], 0, resources, content)
    doc.insertPage(-1, pageObj)
  })

  for (const link of spec.links ?? []) {
    const page = doc.loadPage(link.page)
    page.createLink(link.rect, link.uri)
    page.destroy()
  }
  if (spec.author) doc.setMetaData(mupdf.Document.META_INFO_AUTHOR, spec.author)
  if (spec.title) doc.setMetaData(mupdf.Document.META_INFO_TITLE, spec.title)

  const bytes = doc.saveToBuffer("compress").asUint8Array().slice()
  doc.destroy()
  return bytes
}

export function countImages(bytes: Uint8Array): number {
  const doc = mupdf.Document.openDocument(bytes, "application/pdf")
  let n = 0
  for (let i = 0; i < doc.countPages(); i++) {
    const st = doc.loadPage(i).toStructuredText("preserve-images")
    st.walk({ onImageBlock: () => {
        n++
      } })
  }
  return n
}

export function readMeta(bytes: Uint8Array, key: string): string | undefined {
  return mupdf.Document.openDocument(bytes, "application/pdf").getMetaData(key)
}

export function plainText(bytes: Uint8Array): string {
  const doc = mupdf.Document.openDocument(bytes, "application/pdf")
  let out = ""
  for (let i = 0; i < doc.countPages(); i++) {
    out += doc.loadPage(i).toStructuredText("preserve-whitespace").asText()
  }
  return out
}

/** A typical single-column CV with every kind of contact detail. */
export const standardCv: CvSpec = {
  author: "Jonathan Q. Testperson",
  title: "Jonathan Testperson CV",
  photo: [460, 40, 545, 140],
  pages: [
    [
      { text: "Jonathan Michael Testperson", size: 24, y: 60 },
      { text: "Senior Network Engineer", size: 14, y: 85 },
      { text: "Riyadh, Saudi Arabia | +966 55 123 4567 | jonathan.testperson@example.com", y: 105 },
      { text: "linkedin.com/in/jonathan-testperson | github.com/jtestperson", y: 120 },
      { text: "Iqama No: 2123456789", y: 135 },
      { text: "PROFESSIONAL SUMMARY", size: 13, y: 170 },
      { text: "Network engineer with 8 years of experience in Cisco and Fortinet.", y: 190 },
      { text: "Configured 10.20.30.40 and VLANs between 2018 - 2022 at Acme Corp.", y: 205 },
      { text: "Portfolio", y: 220 },
    ],
    [
      { text: "References available on request. Mr. Testperson can be reached by email.", y: 60 },
      { text: "Page 2 | Jonathan Testperson", size: 9, y: 800 },
    ],
  ],
  links: [
    { page: 0, rect: [50, 110, 160, 125], uri: "https://www.linkedin.com/in/jonathan-testperson" },
    { page: 0, rect: [48, 210, 100, 224], uri: "https://jonathan.example.dev" },
  ],
}
