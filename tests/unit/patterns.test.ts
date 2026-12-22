import { describe, expect, it } from "vitest"

import { findEmails, findHandles, findIds, findPhones, findUrls } from "@/core/patterns"

const texts = (ms: { text: string }[]) => ms.map((m) => m.text)

describe("findEmails", () => {
  it.each([
    ["Email: jane.doe@example.com", "jane.doe@example.com"],
    ["Riyadh | 0564441170 | azizalduwah@gmail.com |linkedin", "azizalduwah@gmail.com"],
    ["• Email: yasser0@gmail.com • Phone", "yasser0@gmail.com"],
    ["a.a.alhamdi@hotmail.com | 0566", "a.a.alhamdi@hotmail.com"],
    ["mail me (first+cv@sub.example.co.uk).", "first+cv@sub.example.co.uk"],
  ])("finds the address in %j", (input, expected) => {
    expect(texts(findEmails(input))).toEqual([expected])
  })

  it("ignores text without an address", () => {
    expect(findEmails("Network @ scale with 99.9% uptime")).toEqual([])
  })
})

describe("findPhones", () => {
  it.each([
    "+966 567 536 607",
    "0564441170",
    "0594 969 591",
    "+966 5633 847 69",
    "+966598586473",
    "Mobile: +20 1126036276",
    "(+966) 55-123-4567",
    "00966 55 123 4567",
    "Phone 555 123 4567",
  ])("detects %j", (input) => {
    expect(findPhones(input)).toHaveLength(1)
  })

  it.each([
    "2018 - 2022",
    "02/2021 – 10/2021",
    "08/2024 - 03/2025",
    "1996-01-29",
    "Configured 192.168.100.254 gateway",
    "Saved 1500000 riyals",
    "Version 12.4.25",
  ])("ignores %j", (input) => {
    expect(findPhones(input)).toEqual([])
  })

  it("does not include the surrounding separators", () => {
    expect(texts(findPhones("Riyadh | 0594 969 591 | x@y.com"))).toEqual(["0594 969 591"])
  })
})

describe("findUrls", () => {
  it.each([
    ["linkedin.com/in/abdulaziz-alduwah ", "linkedin.com/in/abdulaziz-alduwah"],
    ["LinkedIn: www.linkedin.com/in/eng-yazeed-3b0a", "LinkedIn: www.linkedin.com/in/eng-yazeed-3b0a"],
    ["see https://janedoe.dev/work.", "https://janedoe.dev/work"],
    ["github.com/shehab910", "github.com/shehab910"],
    ["janedoe.dev/portfolio", "janedoe.dev/portfolio"],
  ])("finds the link in %j", (input, expected) => {
    expect(texts(findUrls(input))).toContain(expected)
  })

  it("does not treat technology names as links", () => {
    expect(findUrls("Built with ASP.NET/Core, Node.js and TCP/IP")).toEqual([])
  })
})

describe("findIds", () => {
  it.each([
    ["Iqama No: 2123456789", "Iqama No: 2123456789"],
    ["National ID: 1098765432", "National ID: 1098765432"],
    ["Passport Number A12345678", "Passport Number A12345678"],
    ["ID 29801011234567", "29801011234567"],
  ])("finds the ID in %j", (input, expected) => {
    expect(texts(findIds(input))).toContain(expected)
  })

  it("ignores ordinary numbers", () => {
    expect(findIds("Managed 120 devices across 3 sites since 2019")).toEqual([])
  })
})

describe("findHandles", () => {
  it("finds a profile handle made of name parts", () => {
    expect(texts(findHandles("  Faisal-al-sulami  ", ["Faisal", "sulami"]))).toEqual(["Faisal-al-sulami"])
  })

  it("ignores hyphenated words that are not the candidate's", () => {
    expect(findHandles("high-availability goal-oriented", ["Faisal", "sulami"])).toEqual([])
  })
})
