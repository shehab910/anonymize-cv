import * as mupdf from "mupdf"
import { describe, expect, it } from "vitest"

import { detect } from "@/core/detect"
import { extractText } from "@/core/extract"
import { redactPdf } from "@/core/redact"
import type { Detection } from "@/core/types"

import { countImages, makeCv, plainText, readMeta, standardCv } from "../fixtures/make-cv"

function run(bytes: Uint8Array, opts: { keep?: (d: Detection) => boolean; customTerms?: string[]; fileName?: string } = {}) {
  const analysis = detect(extractText(bytes), { fileName: opts.fileName ?? "cv.pdf", customTerms: opts.customTerms })
  const keep = opts.keep ?? ((d: Detection) => !d.enabledByDefault)
  const enabled = analysis.detections.filter((d) => !keep(d))
  const kept = analysis.detections.filter(keep).map((d) => d.text)
  const result = redactPdf(bytes, { detections: enabled, title: "TAL-Jonathan-ABC123", name: analysis.name, kept })
  return { analysis, result, text: plainText(result.bytes) }
}

describe("standard CV", () => {
  const bytes = makeCv(standardCv)
  const { analysis, result, text } = run(bytes)

  it("detects the name from the header", () => {
    expect(analysis.name).toMatchObject({ first: "Jonathan", others: ["Michael", "Testperson"], source: "document" })
  })

  it("finds every kind of contact detail", () => {
    const byCategory = (c: string) => analysis.detections.filter((d) => d.category === c).map((d) => d.text)
    expect(byCategory("email")).toEqual(["jonathan.testperson@example.com"])
    expect(byCategory("phone")).toEqual(["+966 55 123 4567"])
    expect(byCategory("id")).toEqual(["Iqama No: 2123456789"])
    expect(byCategory("url")).toEqual(expect.arrayContaining(["linkedin.com/in/jonathan-testperson", "github.com/jtestperson"]))
    expect(byCategory("photo")).toHaveLength(1)
    expect(analysis.links).toHaveLength(2)
  })

  it("keeps the first name and removes the rest of the name everywhere", () => {
    expect(text).toContain("Jonathan")
    expect(text).not.toMatch(/Testperson|Michael/i)
  })

  it("removes contact details for real, not just visually", () => {
    expect(text).not.toContain("@example.com")
    expect(text).not.toContain("123 4567")
    expect(text).not.toContain("2123456789")
    expect(text).not.toMatch(/linkedin\.com|github\.com/)
    expect(result.leftovers).toEqual([])
    // The raw bytes must not hide the text either (e.g. under a black box).
    const raw = new TextDecoder("latin1").decode(result.bytes)
    expect(raw).not.toMatch(/testperson/i)
  })

  it("keeps the rest of the CV intact", () => {
    for (const keep of ["Senior Network Engineer", "Riyadh, Saudi Arabia", "PROFESSIONAL SUMMARY", "10.20.30.40", "2018 - 2022", "References available on request"]) {
      expect(text).toContain(keep)
    }
  })

  it("removes the links, the photo and the metadata", () => {
    const doc = mupdf.Document.openDocument(result.bytes, "application/pdf")
    for (let i = 0; i < doc.countPages(); i++) expect(doc.loadPage(i).getLinks()).toEqual([])
    expect(countImages(bytes)).toBe(1)
    expect(countImages(result.bytes)).toBe(0)
    expect(readMeta(result.bytes, mupdf.Document.META_INFO_AUTHOR) ?? "").toBe("")
    expect(readMeta(result.bytes, mupdf.Document.META_INFO_TITLE)).toBe("TAL-Jonathan-ABC123")
  })

  it("removes the text under an identifying link", () => {
    expect(text).not.toContain("Portfolio")
  })
})

describe("user choices", () => {
  const bytes = makeCv(standardCv)

  it("keeps a detection the user switched off", () => {
    const { text, result } = run(bytes, { keep: (d) => d.category === "phone" || !d.enabledByDefault })
    expect(text).toContain("+966 55 123 4567")
    expect(result.leftovers).toEqual([])
  })

  it("removes extra terms the user added", () => {
    const { text } = run(bytes, { customTerms: ["Acme Corp"] })
    expect(text).not.toContain("Acme Corp")
    expect(text).toContain("Cisco and Fortinet")
  })
})

describe("layout variants", () => {
  it("handles a name split over two lines", () => {
    const bytes = makeCv({
      pages: [
        [
          { text: "YAZEED", size: 28, y: 50 },
          { text: "AL-QAYDHI", size: 28, y: 80 },
          { text: "Network Engineer", size: 15, y: 110 },
          { text: "yaz.q@example.com | 0554496236", y: 130 },
          { text: "Worked with Mr. Al-Qaydhi's team at Acme.", y: 200 },
        ],
      ],
    })
    const { text, analysis } = run(bytes)
    expect(analysis.name.first).toBe("YAZEED")
    expect(text).toContain("YAZEED")
    expect(text).not.toMatch(/qaydhi/i)
    expect(text).not.toContain("0554496236")
  })

  it("falls back to the file name when the header has no name", () => {
    const bytes = makeCv({
      pages: [[{ text: "CURRICULUM VITAE", size: 24, y: 50 }, { text: "Contact: jane.roe@example.com", y: 80 }, { text: "Jane Roe worked at Acme.", y: 120 }]],
    })
    const { analysis, text } = run(bytes, { fileName: "Jane_Roe_CV.pdf" })
    expect(analysis.name).toMatchObject({ first: "Jane", source: "filename" })
    expect(text).toContain("Jane")
    expect(text).not.toContain("Roe")
  })

  it("rejects password protected and non-PDF input", () => {
    expect(() => extractText(new TextEncoder().encode("not a pdf"))).toThrow()
  })
})
