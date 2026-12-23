import type { Rect, TextChar, TextLine } from "./types"

/**
 * Letter-spaced PDFs (some Word exports) emit near zero-width space glyphs
 * between letters, so "Ahmed" extracts as "A hmed". A real word gap is either
 * a visibly wide space glyph or a visible gap next to it; anything else is dropped.
 */
export function dropSpuriousSpaces(chars: TextChar[]): TextChar[] {
  const out: TextChar[] = []
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (ch === undefined) continue
    if (ch.c === " ") {
      const width = ch.bbox[2] - ch.bbox[0]
      const em = ch.size > 0 ? ch.size : 10
      if (width < em * 0.1) {
        const prev = out.at(-1)
        const next = chars[i + 1]
        const gap = prev && next ? next.bbox[0] - prev.bbox[2] : 0
        if (gap < em * 0.15) continue
      }
    }
    out.push(ch)
  }
  return out
}

export function lineText(line: TextLine): string {
  return line.chars.map((ch) => ch.c).join("")
}

/** Characters that render as nothing; ignored when matching patterns. */
const INVISIBLE = /[\u00AD\u200B-\u200F\u2060\uFEFF]/u

export interface SearchableLine {
  /** Text with invisible characters removed. */
  text: string
  /** text index -> index into line.chars */
  map: number[]
}

export function searchable(line: TextLine): SearchableLine {
  let text = ""
  const map: number[] = []
  line.chars.forEach((ch, i) => {
    for (const unit of ch.c) {
      if (INVISIBLE.test(unit)) continue
      text += unit
      // One map entry per UTF-16 unit, so indices into `text` line up.
      map.push(...new Array<number>(unit.length).fill(i))
    }
  })
  return { text, map }
}

export function unionRect(rects: Rect[]): Rect {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const r of rects) {
    x0 = Math.min(x0, r[0])
    y0 = Math.min(y0, r[1])
    x1 = Math.max(x1, r[2])
    y1 = Math.max(y1, r[3])
  }
  return [x0, y0, x1, y1]
}

export function rectCenterInside(inner: Rect, outer: Rect, pad = 0): boolean {
  const cx = (inner[0] + inner[2]) / 2
  const cy = (inner[1] + inner[3]) / 2
  return cx >= outer[0] - pad && cx <= outer[2] + pad && cy >= outer[1] - pad && cy <= outer[3] + pad
}
