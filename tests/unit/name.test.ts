import { describe, expect, it } from "vitest"

import {
  detectNameFromDocument,
  detectNameFromEmail,
  detectNameFromFilename,
  familyName,
  isNameLike,
  toTitleCase,
} from "@/core/name"
import type { PageText, TextLine } from "@/core/types"

function line(text: string, size: number, y: number): TextLine {
  const chars = Array.from(text).map((c, i) => ({ c, size, bbox: [50 + i * size * 0.5, y, 50 + (i + 1) * size * 0.5, y + size] as [number, number, number, number] }))
  return { chars, bbox: [50, y, 50 + text.length * size * 0.5, y + size] }
}

function page(lines: TextLine[]): PageText {
  return { index: 0, width: 595, height: 842, lines, images: [], links: [] }
}

describe("isNameLike", () => {
  it.each(["Abdulaziz Altheyab", "YASSER MOHAMAD AL–JOHNI", "Ahmed Abdullah Al Hamdi", "O'Brien", "Eng. Khalid Aljuaid"])(
    "accepts %j",
    (s) => {
      expect(isNameLike(s)).toBe(true)
    },
  )

  it.each(["Network Engineer", "PROFESSIONAL SUMMARY", "Riyadh, Saudi Arabia", "x@y.com", "Curriculum Vitae", "0555"])(
    "rejects %j",
    (s) => {
      expect(isNameLike(s)).toBe(false)
    },
  )
})

describe("detectNameFromDocument", () => {
  it("picks the largest line at the top", () => {
    const result = detectNameFromDocument(
      page([line("Senior Network Engineer", 14, 80), line("Jane Doe", 24, 40), line("Body text here", 10, 200)]),
    )
    expect(result?.name).toEqual({ first: "Jane", others: ["Doe"], source: "document" })
    expect(result?.lines).toEqual([{ page: 0, line: 1 }])
  })

  it("merges a name split over two lines", () => {
    const result = detectNameFromDocument(page([line("YAZEED", 28, 47), line("AL-QAYDHI", 28, 78), line("Engineer", 15, 112)]))
    expect(result?.name.first).toBe("YAZEED")
    expect(result?.name.others).toEqual(["AL-QAYDHI"])
    expect(result?.lines).toHaveLength(2)
  })

  it("strips honorifics", () => {
    expect(detectNameFromDocument(page([line("Eng. Khalid Aljuaid", 30, 40)]))?.name.first).toBe("Khalid")
  })

  it("returns null when nothing looks like a name", () => {
    expect(detectNameFromDocument(page([line("CURRICULUM VITAE", 24, 40)]))).toBeNull()
  })
})

describe("fallbacks", () => {
  it.each([
    ["Abdulaziz Altheyab CV0-.pdf", "Abdulaziz", ["Altheyab"]],
    ["Abdullah_AlGhwinm_CV_Updated.pdf", "Abdullah", ["AlGhwinm"]],
    ["NETWORK-Engineer-Khalid Aljuaid.pdf", "Khalid", ["Aljuaid"]],
    ["JaneDoeResume.pdf", "Jane", ["Doe"]],
  ])("reads the name from the file name %j", (file, first, others) => {
    expect(detectNameFromFilename(file)).toEqual({ first, others, source: "filename" })
  })

  it("gives up on a generic file name", () => {
    expect(detectNameFromFilename("resume.pdf")).toBeNull()
  })

  it("reads the name from an email address", () => {
    expect(detectNameFromEmail("jane.doe92@example.com")).toEqual({ first: "jane", others: ["doe"], source: "email" })
  })
})

describe("familyName", () => {
  it("strips the Al- particle and ignores middle names", () => {
    expect(familyName(["MOHAMAD", "AL–JOHNI"])).toEqual(["JOHNI"])
    expect(familyName(["Abdullah", "Al", "Hamdi"])).toEqual(["Hamdi"])
    expect(familyName(["Altheyab"])).toEqual(["theyab"])
  })
})

describe("toTitleCase", () => {
  it("title-cases words and hyphenated parts", () => {
    expect(toTitleCase("ABDUL-AZIZ")).toBe("Abdul-Aziz")
    expect(toTitleCase("yasser")).toBe("Yasser")
  })
})
