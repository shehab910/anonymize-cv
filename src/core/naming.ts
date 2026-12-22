import { toTitleCase } from "./name"

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

export const CODE_LENGTH = 6

/** Short, stable code derived from the original file's bytes (SHA-256, Crockford base32). */
export async function contentCode(bytes: Uint8Array, length = CODE_LENGTH): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>))
  let bits = 0
  let value = 0
  let out = ""
  for (const byte of digest) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5 && out.length < length) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31] ?? ""
      bits -= 5
    }
    if (out.length >= length) break
  }
  return out
}

/** Letters and digits only, title-cased: "ABDUL-AZIZ" -> "Abdul-Aziz". */
export function fileSafeName(first: string): string {
  const cleaned = toTitleCase(first.normalize("NFKC"))
    .replace(/[^\p{L}\p{N}\-]+/gu, "")
    .replace(/-+/gu, "-")
    .replace(/^-|-$/gu, "")
  return cleaned.length > 0 ? cleaned : "Candidate"
}

export const PREFIX_PATTERN = /^[\p{L}\p{N}_]+(?:[-_][\p{L}\p{N}]+)*$/u

export function buildBaseName(prefix: string, first: string, code: string): string {
  const parts = [prefix.trim(), fileSafeName(first), code].filter((p) => p.length > 0)
  return parts.join("-")
}

/** Makes names unique within a batch by appending -2, -3 … */
export function dedupeNames(names: string[]): string[] {
  const seen = new Map<string, number>()
  return names.map((n) => {
    const key = n.toLowerCase()
    const count = (seen.get(key) ?? 0) + 1
    seen.set(key, count)
    return count === 1 ? n : `${n}-${String(count)}`
  })
}
