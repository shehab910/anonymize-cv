import { describe, expect, it } from "vitest"

import { PREFIX_PATTERN, buildBaseName, contentCode, dedupeNames, fileSafeName } from "@/core/naming"

describe("contentCode", () => {
  it("is a stable 6 character Crockford base32 code", async () => {
    const bytes = new TextEncoder().encode("hello")
    const a = await contentCode(bytes)
    expect(a).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/)
    expect(await contentCode(bytes)).toBe(a)
  })

  it("changes when the content changes", async () => {
    const a = await contentCode(new TextEncoder().encode("hello"))
    const b = await contentCode(new TextEncoder().encode("hello!"))
    expect(a).not.toBe(b)
  })
})

describe("buildBaseName", () => {
  it("joins prefix, first name and code", () => {
    expect(buildBaseName("TAL", "ABDULAZIZ", "7F3K9Q")).toBe("TAL-Abdulaziz-7F3K9Q")
  })

  it("omits an empty prefix", () => {
    expect(buildBaseName("", "jane", "AAAAAA")).toBe("Jane-AAAAAA")
    expect(buildBaseName("  ", "jane", "AAAAAA")).toBe("Jane-AAAAAA")
  })
})

describe("fileSafeName", () => {
  it("removes characters that are unsafe in file names", () => {
    expect(fileSafeName("Jo/hn:")).toBe("John")
    expect(fileSafeName("عبدالله")).toBe("عبدالله")
    expect(fileSafeName("***")).toBe("Candidate")
  })
})

describe("PREFIX_PATTERN", () => {
  it.each(["TAL", "job_42", "Q4-NET"])("accepts %j", (p) => {
    expect(PREFIX_PATTERN.test(p)).toBe(true)
  })
  it.each(["has space", "slash/", "-lead", "trail-"])("rejects %j", (p) => {
    expect(PREFIX_PATTERN.test(p)).toBe(false)
  })
})

describe("dedupeNames", () => {
  it("suffixes repeated names", () => {
    expect(dedupeNames(["A", "B", "a", "A"])).toEqual(["A", "B", "a-2", "A-3"])
  })
})
