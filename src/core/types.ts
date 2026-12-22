export type Rect = [number, number, number, number]

export interface TextChar {
  c: string
  /** x0, y0, x1, y1 in PDF page space (origin top-left, as MuPDF reports it). */
  bbox: Rect
  size: number
}

export interface TextLine {
  chars: TextChar[]
  bbox: Rect
}

export interface PageLink {
  rect: Rect
  uri: string
}

export interface PageText {
  index: number
  width: number
  height: number
  lines: TextLine[]
  images: Rect[]
  links: PageLink[]
}

export interface ExtractedDoc {
  pages: PageText[]
}

export const detectionCategories = [
  "name",
  "email",
  "phone",
  "url",
  "link",
  "id",
  "photo",
  "custom",
] as const

export type DetectionCategory = (typeof detectionCategories)[number]

export interface Detection {
  id: string
  category: DetectionCategory
  text: string
  page: number
  rects: Rect[]
  enabledByDefault: boolean
}

export interface DetectedName {
  /** First name as written in the document (case preserved). */
  first: string
  /** Every other token of the full name (middle names, family name, particles). */
  others: string[]
  /** Where the name came from, for the UI. */
  source: "document" | "filename" | "email" | "manual" | "none"
}

export interface Analysis {
  pageCount: number
  pages: { width: number; height: number }[]
  name: DetectedName
  detections: Detection[]
  /** External hyperlinks; their targets are always removed. */
  links: { page: number; uri: string }[]
}

export interface RedactionInput {
  detections: Detection[]
  /** Title written into the cleaned PDF's metadata. */
  title: string
  name: DetectedName
  /** Texts the user chose to keep; not reported as leftovers. */
  kept: string[]
}

export interface RedactionResult {
  bytes: Uint8Array
  /** Contact-like strings still present after redaction (should be empty). */
  leftovers: string[]
}
