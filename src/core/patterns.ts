/**
 * Regular expressions and validators for contact details found in CVs.
 * Every exported finder returns [start, end) ranges into the given string.
 */

export interface Match {
  start: number
  end: number
  text: string
}

const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"’”•|]+$/u

function collect(text: string, re: RegExp, accept?: (m: string, index: number) => boolean): Match[] {
  const out: Match[] = []
  for (const m of text.matchAll(re)) {
    let value = m[0]
    const index = m.index
    value = value.replace(TRAILING_PUNCTUATION, "")
    if (value.length === 0) continue
    if (accept && !accept(value, index)) continue
    out.push({ start: index, end: index + value.length, text: value })
  }
  return out
}

const EMAIL = /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}/gu

export function findEmails(text: string): Match[] {
  return collect(text, EMAIL)
}

export const SOCIAL_HOSTS = [
  "linkedin.com",
  "github.com",
  "github.io",
  "gitlab.com",
  "bitbucket.org",
  "twitter.com",
  "x.com",
  "facebook.com",
  "fb.com",
  "instagram.com",
  "behance.net",
  "dribbble.com",
  "medium.com",
  "stackoverflow.com",
  "kaggle.com",
  "leetcode.com",
  "t.me",
  "wa.me",
  "credly.com",
  "youtube.com",
  "tiktok.com",
  "snapchat.com",
  "about.me",
  "linktr.ee",
  "calendly.com",
  "wuzzuf.net",
  "bayt.com",
  "upwork.com",
  "fiverr.com",
] as const

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const URL_CHARS = String.raw`[^\s|,;<>()\[\]"'•]`

const EXPLICIT_URL = new RegExp(String.raw`\b(?:https?:\/\/|www\.)${URL_CHARS}+`, "giu")
const SOCIAL_URL = new RegExp(
  String.raw`(?<![\p{L}\d.@-])(?:[a-z0-9-]+\.)*(?:${SOCIAL_HOSTS.map(escapeRe).join("|")})(?:\/${URL_CHARS}*)?`,
  "giu",
)
/** Lower-case domain followed by a path, e.g. "myname.dev/portfolio". Case-sensitive on purpose: "ASP.NET/Core" stays. */
const BARE_URL_WITH_PATH = new RegExp(
  String.raw`(?<![\p{L}\d.@-])(?:[a-z0-9-]+\.)+(?:com|net|org|io|dev|me|co|sa|ai|app|xyz|tech|eg|info|site|online|page|so|tv|us|ae|uk)\/${URL_CHARS}+`,
  "gu",
)
const LABELLED_PROFILE =
  /\b(?:linked\s?in|github|gitlab|twitter|portfolio|website|web\s?site|blog|behance|skype|telegram|whats\s?app|discord)\s*[:：]\s*[^\s|,;•]+/giu

export function findUrls(text: string): Match[] {
  return [
    ...collect(text, LABELLED_PROFILE),
    ...collect(text, EXPLICIT_URL),
    ...collect(text, SOCIAL_URL),
    ...collect(text, BARE_URL_WITH_PATH),
  ]
}

const PHONE_CANDIDATE = /(?:\(\s*\+?\d{1,4}\s*\)|\+)?\s?\d[\d\s().\-–/]{6,}\d/gu
const PHONE_LABEL = /\b(?:phone|mobile|mob|tel|telephone|cell|whats\s?app|contact|call)\b|☎|📞/iu
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/u
const YEAR_RANGE = /^(?:19|20)\d{2}\s*[-–/]\s*(?:(?:19|20)\d{2}|\d{2})$/u

export function findPhones(text: string): Match[] {
  const labelled = PHONE_LABEL.test(text)
  return collect(text, PHONE_CANDIDATE, (value) => {
    const trimmed = value.trim()
    const digits = trimmed.replace(/\D/g, "")
    if (digits.length < 9 || digits.length > 15) return false
    if (IPV4.test(trimmed) || YEAR_RANGE.test(trimmed)) return false
    // Dates like 2019-01-29 or 01/02/2020, and ranges like 02/2021 – 10/2021
    if (/^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/u.test(trimmed)) return false
    const years = trimmed.match(/(?<!\d)(?:19|20)\d{2}(?!\d)/gu) ?? []
    if (years.length >= 2 && /[/–-]/u.test(trimmed) && !/^[(+]/u.test(trimmed)) return false
    const international = /^[(+]/u.test(trimmed) || trimmed.startsWith("00")
    const trunk = trimmed.startsWith("0")
    // Saudi / regional mobile written without the trunk zero: 5XXXXXXXX
    const bareMobile = /^5\d{8}$/u.test(digits)
    return international || trunk || bareMobile || labelled
  }).map((m) => {
    // the candidate may start with whitespace consumed by \s?
    const lead = m.text.length - m.text.trimStart().length
    return { start: m.start + lead, end: m.end, text: m.text.trim() }
  })
}

const ID_LABELLED =
  /\b(?:national\s*id|id\s*(?:no|number|#)|identity\s*(?:no|number)|iqama|passport|civil\s*id|residen(?:ce|cy)\s*(?:permit|id)|ssn|social\s*security|emirates\s*id|driving\s*licen[cs]e|driver'?s?\s*licen[cs]e)(?:\s*(?:id|no|number|#))?\.?\s*[:#.\-–]?\s*[A-Z]{0,2}\d[\d\s-]{4,}\d/giu
/** Saudi national ID / Iqama: 10 digits starting with 1 or 2. */
const SAUDI_ID = /(?<!\d)[12]\d{9}(?!\d)/gu
/** Egyptian national ID: 14 digits starting with 2 or 3. */
const EGYPT_ID = /(?<!\d)[23]\d{13}(?!\d)/gu

export function findLabelledIds(text: string): Match[] {
  return collect(text, ID_LABELLED)
}

export function findBareIds(text: string): Match[] {
  return [...collect(text, SAUDI_ID), ...collect(text, EGYPT_ID)]
}

export function findIds(text: string): Match[] {
  return [...findLabelledIds(text), ...findBareIds(text)]
}

/** Something like "Faisal-al-sulami" or "john_doe92": one token with separators. */
const HANDLE = /(?<![\p{L}\d@./-])[\p{L}\d]+(?:[-_.][\p{L}\d]+)+(?![\p{L}\d@/-])/gu

export function findHandles(text: string, nameParts: string[]): Match[] {
  const parts = nameParts.map((p) => p.toLowerCase()).filter((p) => p.length >= 3)
  if (parts.length === 0) return []
  return collect(text, HANDLE, (value) => {
    const lower = value.toLowerCase()
    return parts.some((p) => lower.includes(p))
  })
}

export const SOCIAL_LABEL =
  /^[\s•·|:\-–]*(?:linked\s?in|github|gitlab|twitter|x|portfolio|website|web\s?site|blog|behance|dribbble|medium|stack\s?overflow|kaggle|facebook|instagram|telegram|whats\s?app|skype|email|e-mail|mail|phone|mobile|my\s+\w+)[\s•·|:\-–]*$/iu

export function escapeRegExp(s: string): string {
  return escapeRe(s)
}
