import { describe, expect, it } from "vitest"

import { dropSpuriousSpaces, searchable } from "@/core/text"
import type { TextChar } from "@/core/types"

function chars(spec: [string, number, number][]): TextChar[] {
  // [char, x0, x1]
  return spec.map(([c, x0, x1]) => ({ c, bbox: [x0, 0, x1, 10], size: 10 }))
}

describe("dropSpuriousSpaces", () => {
  it("removes zero-width spaces between touching letters", () => {
    const out = dropSpuriousSpaces(chars([["A", 0, 5], [" ", 5, 5.05], ["h", 5, 9], ["m", 9, 14]]))
    expect(out.map((c) => c.c).join("")).toBe("Ahm")
  })

  it("keeps a thin space glyph that sits on a real gap", () => {
    const out = dropSpuriousSpaces(chars([["l", 0, 3], [" ", 3, 3], ["H", 9, 15]]))
    expect(out.map((c) => c.c).join("")).toBe("l H")
  })

  it("keeps normal spaces", () => {
    const out = dropSpuriousSpaces(chars([["a", 0, 5], [" ", 5, 8], ["b", 8, 13]]))
    expect(out.map((c) => c.c).join("")).toBe("a b")
  })
})

describe("searchable", () => {
  it("skips invisible characters but maps back to the right glyphs", () => {
    const line = { chars: chars([["a", 0, 5], ["\u200b", 5, 5], ["@", 5, 10], ["b", 10, 15]]), bbox: [0, 0, 15, 10] as [number, number, number, number] }
    const s = searchable(line)
    expect(s.text).toBe("a@b")
    expect(s.map).toEqual([0, 2, 3])
  })
})
