import { lineText } from "./text"
import type { DetectedName, PageText, TextLine } from "./types"

const HONORIFICS = /^(?:eng|engr|dr|mr|mrs|ms|miss|prof|sir)\.?$/iu
const PARTICLES = new Set(["al", "el", "bin", "bint", "ibn", "abu", "abo", "bn", "de", "da", "di", "van", "von", "der", "le", "la"])

/** Words that disqualify a line from being the candidate's name. */
const NOT_A_NAME =
  /\b(?:resume|résumé|cv|c\.v|curriculum|vitae|profile|summary|objective|experience|education|skills|contact|engineer|engineering|developer|manager|specialist|administrator|analyst|consultant|architect|designer|network|networks|security|senior|junior|lead|officer|technician|intern|bachelor|degree|master|university|saudi|arabia|riyadh|jeddah|dammam|cairo|egypt|email|phone|mobile|address|page|updated|personal|information|details|about|me|services|support|it)\b/iu

const TOKEN = /^[\p{L}][\p{L}'’.\-–]*$/u

export function splitNameTokens(text: string): string[] {
  return text
    .trim()
    .split(/\s+/u)
    .map((t) => t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""))
    .filter((t) => t.length > 0 && !HONORIFICS.test(t))
}

export function isNameLike(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 3 || trimmed.length > 60) return false
  if (/[\d@:/|•,()]/u.test(trimmed)) return false
  if (NOT_A_NAME.test(trimmed)) return false
  const tokens = splitNameTokens(trimmed)
  if (tokens.length < 1 || tokens.length > 6) return false
  return tokens.every((t) => TOKEN.test(t) && (isCapitalised(t) || PARTICLES.has(t.toLowerCase())))
}

/** "Jane", "JANE" and caseless scripts (Arabic) pass; "worked" does not. */
function isCapitalised(token: string): boolean {
  const first = token.charAt(0)
  return first.toLocaleUpperCase() === first
}

function lineSize(line: TextLine): number {
  return Math.max(...line.chars.map((c) => c.size))
}

export interface NameLineRef {
  page: number
  line: number
}

export interface NameDetection {
  name: DetectedName
  lines: NameLineRef[]
}

/**
 * The name is almost always the largest text near the top of page one.
 * Names split over two lines ("YAZEED" / "AL-QAYDHI") are merged.
 */
export function detectNameFromDocument(page: PageText): NameDetection | null {
  const topLimit = page.height * 0.4
  const candidates = page.lines
    .map((line, index) => ({ line, index, size: lineSize(line), text: lineText(line) }))
    .filter((c) => c.line.bbox[1] < topLimit && c.text.trim().length > 0)

  if (candidates.length === 0) return null
  const bodySizes = page.lines.map(lineSize).sort((a, b) => a - b)
  const median = bodySizes[Math.floor(bodySizes.length / 2)] ?? 10

  const ranked = candidates
    .filter((c) => isNameLike(c.text))
    .sort((a, b) => b.size - a.size || a.line.bbox[1] - b.line.bbox[1])
  const best = ranked[0]
  if (!best) return null
  // A name that is not larger than the body text and not on top is unlikely.
  const isTopLine = candidates.slice(0, 3).some((c) => c.index === best.index)
  if (best.size < median * 1.1 && !isTopLine) return null

  const lines: NameLineRef[] = [{ page: page.index, line: best.index }]
  let tokens = splitNameTokens(best.text)

  if (tokens.length === 1) {
    const partner = ranked.find(
      (c) =>
        c.index !== best.index &&
        Math.abs(c.size - best.size) < 0.6 &&
        Math.abs(c.line.bbox[1] - best.line.bbox[1]) < best.size * 2.5,
    )
    if (partner) {
      const partnerFirst = partner.line.bbox[1] < best.line.bbox[1]
      lines.splice(partnerFirst ? 0 : 1, 0, { page: page.index, line: partner.index })
      const partnerTokens = splitNameTokens(partner.text)
      tokens = partnerFirst ? [...partnerTokens, ...tokens] : [...tokens, ...partnerTokens]
    }
  }

  const [first, ...others] = tokens
  if (!first) return null
  return { name: { first, others, source: "document" }, lines }
}

const FILENAME_NOISE =
  /^(?:cv|resume|résumé|updated|update|final|new|copy|eng|network|engineer|senior|junior|services|specialist|developer|v\d*|\d+|of|the|and|for|my)$/iu

export function detectNameFromFilename(fileName: string): DetectedName | null {
  const base = fileName.replace(/\.pdf$/iu, "")
  const tokens = base
    // JaneDoeResume -> Jane Doe Resume, but keep AlGhwinm / ElSayed together
    .replace(/(\p{L}+?)(?=\p{Lu}\p{Ll})/gu, (part: string) => (/^(?:al|el)$/iu.test(part) || !/\p{Ll}$/u.test(part) ? part : `${part} `))
    .split(/[\s_.\-–()[\]]+/u)
    .map((t) => t.replace(/\d+$/u, ""))
    .filter((t) => t.length > 1 && /^\p{L}+$/u.test(t) && !FILENAME_NOISE.test(t))
  const [first, ...others] = tokens
  if (!first) return null
  return { first, others, source: "filename" }
}

export function detectNameFromEmail(email: string): DetectedName | null {
  const local = email.split("@")[0] ?? ""
  const [first, ...others] = local.split(/[._\-\d]+/u).filter((t) => t.length > 1)
  if (!first) return null
  return { first, others, source: "email" }
}

/** The family name and its variants, e.g. "Al-Johni" -> stem "johni". */
export function surnameStems(others: string[]): string[] {
  const stems = new Set<string>()
  for (const token of others) {
    if (PARTICLES.has(token.toLowerCase())) continue
    const stem = token.replace(/^(?:al|el)[\s\-–]?(?=\p{L}{3,})/iu, "")
    if (stem.length >= 3) stems.add(stem)
  }
  return [...stems]
}

export function familyName(others: string[]): string[] {
  const significant = others.filter((t) => !PARTICLES.has(t.toLowerCase()))
  const last = significant.at(-1)
  return last ? surnameStems([last]) : []
}

export function toTitleCase(s: string): string {
  return s
    .toLocaleLowerCase()
    .replace(/(^|[\s\-–'’])(\p{L})/gu, (_m: string, sep: string, ch: string) => sep + ch.toLocaleUpperCase())
}
