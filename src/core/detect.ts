import {
  detectNameFromDocument,
  detectNameFromEmail,
  detectNameFromFilename,
  familyName,
  splitNameTokens,
} from "./name"
import type { NameLineRef } from "./name"
import {
  SOCIAL_HOSTS,
  SOCIAL_LABEL,
  escapeRegExp,
  findEmails,
  findBareIds,
  findHandles,
  findIds,
  findLabelledIds,
  findPhones,
  findUrls,
} from "./patterns"
import type { Match } from "./patterns"
import { rectCenterInside, searchable, unionRect } from "./text"
import type { Analysis, DetectedName, Detection, DetectionCategory, ExtractedDoc, Rect, TextLine } from "./types"

export interface NameOverride {
  first: string
  others: string[]
}

export interface DetectOptions {
  fileName: string
  nameOverride?: NameOverride | null
  customTerms?: readonly string[]
}

const FREE = 0
const CLAIMED = 1
const PROTECTED = 2

interface CharRun {
  page: number
  line: number
  start: number
  /** exclusive */
  end: number
}

/** Tracks which characters already belong to a detection, so detections never overlap. */
class Claims {
  private readonly state = new Map<string, Uint8Array>()
  private readonly doc: ExtractedDoc

  constructor(doc: ExtractedDoc) {
    this.doc = doc
  }

  private flags(page: number, line: number): Uint8Array {
    const key = `${String(page)}:${String(line)}`
    let f = this.state.get(key)
    if (!f) {
      f = new Uint8Array(this.line(page, line).chars.length)
      this.state.set(key, f)
    }
    return f
  }

  line(page: number, line: number): TextLine {
    const l = this.doc.pages[page]?.lines[line]
    if (!l) throw new Error(`No line ${String(line)} on page ${String(page)}`)
    return l
  }

  protect(run: CharRun) {
    const f = this.flags(run.page, run.line)
    for (let i = run.start; i < run.end; i++) f[i] = PROTECTED
  }

  /** Claims the free characters of a run; returns the contiguous free sub-runs, trimmed of spaces. */
  claim(run: CharRun): CharRun[] {
    const f = this.flags(run.page, run.line)
    const chars = this.line(run.page, run.line).chars
    const out: CharRun[] = []
    let i = run.start
    while (i < run.end) {
      while (i < run.end && f[i] !== FREE) i++
      let j = i
      while (j < run.end && f[j] === FREE) j++
      let s = i
      let e = j
      while (s < e && chars[s]?.c.trim() === "") s++
      while (e > s && chars[e - 1]?.c.trim() === "") e--
      if (e > s) {
        for (let k = s; k < e; k++) f[k] = CLAIMED
        out.push({ page: run.page, line: run.line, start: s, end: e })
      }
      i = j
    }
    return out
  }
}

function runText(claims: Claims, run: CharRun): string {
  return claims
    .line(run.page, run.line)
    .chars.slice(run.start, run.end)
    .map((c) => c.c)
    .join("")
}

function runRect(claims: Claims, run: CharRun): Rect {
  const chars = claims.line(run.page, run.line).chars.slice(run.start, run.end)
  const r = unionRect(chars.map((c) => c.bbox))
  // Inset slightly so neighbouring glyphs whose boxes touch are not removed.
  const first = chars[0]
  const last = chars.at(-1)
  const insetL = first ? Math.min(0.8, (first.bbox[2] - first.bbox[0]) * 0.2) : 0
  const insetR = last ? Math.min(0.8, (last.bbox[2] - last.bbox[0]) * 0.2) : 0
  const h = r[3] - r[1]
  return [r[0] + insetL, r[1] + h * 0.15, r[2] - insetR, r[3] - h * 0.15]
}

function matchToRun(page: number, line: number, map: number[], m: Match): CharRun | null {
  const a = map[m.start]
  const b = map[m.end - 1]
  if (a === undefined || b === undefined) return null
  return { page, line, start: a, end: b + 1 }
}

function hostOf(uri: string): string {
  try {
    return new URL(uri).hostname.toLowerCase()
  } catch {
    return ""
  }
}

export function isSocialHost(host: string): boolean {
  return SOCIAL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
}

function resolveName(doc: ExtractedDoc, options: DetectOptions): { name: DetectedName; lines: NameLineRef[] } {
  if (options.nameOverride && options.nameOverride.first.trim() !== "") {
    return {
      name: {
        first: options.nameOverride.first.trim(),
        others: options.nameOverride.others.map((o) => o.trim()).filter(Boolean),
        source: "manual",
      },
      lines: [],
    }
  }
  const first = doc.pages[0]
  const fromDoc = first ? detectNameFromDocument(first) : null
  if (fromDoc) return fromDoc
  const fromFile = detectNameFromFilename(options.fileName)
  if (fromFile) return { name: fromFile, lines: [] }
  for (const page of doc.pages) {
    for (const line of page.lines) {
      const email = findEmails(searchable(line).text)[0]
      if (email) {
        const fromEmail = detectNameFromEmail(email.text)
        if (fromEmail) return { name: fromEmail, lines: [] }
      }
    }
  }
  return { name: { first: "", others: [], source: "none" }, lines: [] }
}

/** Every contact detail, name part, link and photo to remove from a CV. */
export function detect(doc: ExtractedDoc, options: DetectOptions): Analysis {
  const claims = new Claims(doc)
  const detections: Detection[] = []
  const { name, lines: nameLines } = resolveName(doc, options)

  const push = (
    category: DetectionCategory,
    id: string,
    runs: CharRun[],
    enabledByDefault = true,
    textOverride?: string,
  ) => {
    const claimed = runs
      .flatMap((r) => claims.claim(r))
      .filter((r) => /[\p{L}\p{N}]/u.test(runText(claims, r)))
    const first = claimed[0]
    if (!first) return
    detections.push({
      id,
      category,
      text: textOverride ?? claimed.map((r) => runText(claims, r)).join(" "),
      page: first.page,
      rects: claimed.map((r) => runRect(claims, r)),
      enabledByDefault,
    })
  }

  // 1. The name line: keep the first name, drop every other token.
  for (const ref of nameLines) {
    const line = claims.line(ref.page, ref.line)
    const { text, map } = searchable(line)
    const tokens = splitNameTokens(text)
    const isFirstNameLine = ref === nameLines[0]
    const firstToken = isFirstNameLine ? tokens[0] : undefined
    let cut = 0
    if (firstToken) {
      const at = text.indexOf(firstToken)
      const protectedEnd = map[at + firstToken.length - 1]
      if (at >= 0 && protectedEnd !== undefined) {
        claims.protect({ page: ref.page, line: ref.line, start: 0, end: protectedEnd + 1 })
        cut = protectedEnd + 1
      }
    }
    push("name", `name:${String(ref.page)}:${String(ref.line)}`, [
      { page: ref.page, line: ref.line, start: cut, end: line.chars.length },
    ])
  }

  // 2. Pattern based contact details, line by line.
  const nameParts = [name.first, ...familyName(name.others)].filter((p) => p.length >= 3)
  const finders: [DetectionCategory, (t: string) => Match[]][] = [
    ["id", findLabelledIds],
    ["email", findEmails],
    ["url", findUrls],
    ["phone", findPhones],
    ["id", findBareIds],
    ["url", (t) => findHandles(t, nameParts)],
  ]
  doc.pages.forEach((page, p) => {
    page.lines.forEach((line, l) => {
      const { text, map } = searchable(line)
      for (const [category, find] of finders) {
        for (const m of find(text)) {
          const run = matchToRun(p, l, map, m)
          if (run) push(category, `${category}:${String(p)}:${String(l)}:${String(run.start)}`, [run])
        }
      }
    })
  })

  // 3. The full name and the family name wherever else they appear.
  const patterns: { re: RegExp; keepFirst: boolean }[] = []
  if (name.first && name.others.length > 0) {
    const phrase = [name.first, ...name.others].map(escapeRegExp).join(String.raw`[\s\-–]+`)
    patterns.push({ re: new RegExp(String.raw`(?<!\p{L})${phrase}(?!\p{L})`, "giu"), keepFirst: true })
  }
  for (const stem of familyName(name.others)) {
    patterns.push({
      re: new RegExp(String.raw`(?<!\p{L})(?:(?:al|el)[\s\-–]?)?${escapeRegExp(stem)}(?!\p{L})`, "giu"),
      keepFirst: false,
    })
  }
  for (const { re, keepFirst } of patterns) {
    doc.pages.forEach((page, p) => {
      page.lines.forEach((line, l) => {
        const { text, map } = searchable(line)
        for (const m of text.matchAll(re)) {
          const start = keepFirst ? m.index + name.first.length : m.index
          const run = matchToRun(p, l, map, { start, end: m.index + m[0].length, text: m[0] })
          if (run) push("name", `name:${String(p)}:${String(l)}:${String(run.start)}`, [run])
        }
      })
    })
  }

  // 4. Hyperlinks: their target is always stripped; the text under them is removed when it identifies.
  const links: Analysis["links"] = []
  doc.pages.forEach((page, p) => {
    page.links.forEach((link, k) => {
      links.push({ page: p, uri: link.uri })
      const runs: CharRun[] = []
      page.lines.forEach((line, l) => {
        let start = -1
        line.chars.forEach((ch, i) => {
          const inside = rectCenterInside(ch.bbox, link.rect, 1)
          if (inside && start < 0) start = i
          if (!inside && start >= 0) {
            runs.push({ page: p, line: l, start, end: i })
            start = -1
          }
        })
        if (start >= 0) runs.push({ page: p, line: l, start, end: line.chars.length })
      })
      const text = runs.map((r) => runText(claims, r)).join(" ")
      const uri = link.uri.toLowerCase()
      const lowerText = text.toLowerCase()
      const identifying =
        /^(?:mailto|tel|sms|callto|skype|whatsapp):/u.test(uri) ||
        isSocialHost(hostOf(link.uri)) ||
        nameParts.some((part) => uri.includes(part.toLowerCase()) || lowerText.includes(part.toLowerCase())) ||
        SOCIAL_LABEL.test(text) ||
        findEmails(text).length > 0 ||
        findUrls(text).length > 0 ||
        findPhones(text).length > 0
      push("link", `link:${String(p)}:${String(k)}`, runs, identifying)
    })
  })

  // 5. Head shots: a medium-sized, roughly square picture in the top half of page one.
  const firstPage = doc.pages[0]
  firstPage?.images.forEach((img, i) => {
    const w = img[2] - img[0]
    const h = img[3] - img[1]
    const ratio = w / h
    if (w >= 40 && h >= 40 && w <= 260 && h <= 300 && ratio > 0.55 && ratio < 1.8 && img[1] < firstPage.height * 0.5) {
      detections.push({ id: `photo:0:${String(i)}`, category: "photo", text: "Photo", page: 0, rects: [img], enabledByDefault: true })
    }
  })

  // 6. Anything the user asked to remove.
  for (const term of options.customTerms ?? []) {
    const trimmed = term.trim()
    if (trimmed.length === 0) continue
    const re = new RegExp(escapeRegExp(trimmed).replace(/\s+/gu, String.raw`\s+`), "giu")
    doc.pages.forEach((page, p) => {
      page.lines.forEach((line, l) => {
        const { text, map } = searchable(line)
        for (const m of text.matchAll(re)) {
          const run = matchToRun(p, l, map, { start: m.index, end: m.index + m[0].length, text: m[0] })
          if (run) push("custom", `custom:${String(p)}:${String(l)}:${String(run.start)}`, [run])
        }
      })
    })
  }

  detections.sort((a, b) => a.page - b.page || (a.rects[0]?.[1] ?? 0) - (b.rects[0]?.[1] ?? 0))
  return {
    pageCount: doc.pages.length,
    pages: doc.pages.map((p) => ({ width: p.width, height: p.height })),
    name,
    detections,
    links,
  }
}

/** Run only the contact detectors on a cleaned document, to verify nothing slipped through. */
export function findLeftovers(doc: ExtractedDoc, name: DetectedName, allowed: readonly string[]): string[] {
  const allow = new Set(allowed.map((a) => a.toLowerCase().replace(/\s+/gu, "")))
  const stems = familyName(name.others)
  const out: string[] = []
  for (const page of doc.pages) {
    for (const line of page.lines) {
      const { text } = searchable(line)
      const found = [...findEmails(text), ...findPhones(text), ...findIds(text), ...findUrls(text)].map((m) => m.text)
      for (const stem of stems) {
        const re = new RegExp(String.raw`(?<!\p{L})(?:(?:al|el)[\s\-–]?)?${escapeRegExp(stem)}(?!\p{L})`, "giu")
        for (const m of text.matchAll(re)) found.push(m[0])
      }
      for (const f of found) {
        if (!allow.has(f.toLowerCase().replace(/\s+/gu, ""))) out.push(f)
      }
    }
  }
  return [...new Set(out)]
}
