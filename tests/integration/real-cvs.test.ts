/**
 * Runs the whole pipeline over a folder of real CVs that never leaves your machine:
 *   CV_DIR=/path/to/cvs pnpm test:real
 * Skipped when CV_DIR is not set (e.g. in CI).
 */
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { detect } from "@/core/detect"
import { extractText } from "@/core/extract"
import { redactPdf } from "@/core/redact"
import { findEmails, findPhones } from "@/core/patterns"

const dir = process.env.CV_DIR
const files = dir ? readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".pdf")) : []

describe.skipIf(!dir)("real CVs", () => {
  it.each(files)("%s", (file) => {
    const bytes = new Uint8Array(readFileSync(join(dir ?? "", file)))
    const original = extractText(bytes)
    const analysis = detect(original, { fileName: file })
    expect(analysis.name.first.length).toBeGreaterThan(1)
    const enabled = analysis.detections.filter((d) => d.enabledByDefault)
    const kept = analysis.detections.filter((d) => !d.enabledByDefault).map((d) => d.text)
    const result = redactPdf(bytes, { detections: enabled, title: "t", name: analysis.name, kept })
    expect(result.leftovers).toEqual([])

    const after = extractText(result.bytes)
    const text = after.pages.flatMap((p) => p.lines.map((l) => l.chars.map((c) => c.c).join(""))).join("\n")
    expect(findEmails(text)).toEqual([])
    expect(findPhones(text)).toEqual([])
    expect(text.toLowerCase()).toContain(analysis.name.first.toLowerCase())
    // Redaction must not eat the CV: most of the text survives.
    const before = original.pages.reduce((n, p) => n + p.lines.reduce((m, l) => m + l.chars.length, 0), 0)
    const remaining = after.pages.reduce((n, p) => n + p.lines.reduce((m, l) => m + l.chars.length, 0), 0)
    expect(remaining / before).toBeGreaterThan(0.85)
  })
})
