import { detect } from "@/core/detect"
import { buildBaseName } from "@/core/naming"
import { detectionCategories } from "@/core/types"
import type { Analysis, Detection, DetectionCategory, RedactionInput } from "@/core/types"

import type { CvFile } from "./store"

const cache = new WeakMap<object, { key: string; analysis: Analysis }>()

/** Detection is pure and fast, so it runs on the main thread from the extracted text. */
export function analyze(file: CvFile): Analysis | null {
  if (!file.extracted) return null
  const key = JSON.stringify([file.fileName, file.nameOverride, file.customTerms])
  const hit = cache.get(file.extracted)
  if (hit?.key === key) return hit.analysis
  const analysis = detect(file.extracted, {
    fileName: file.fileName,
    nameOverride: file.nameOverride,
    customTerms: file.customTerms,
  })
  cache.set(file.extracted, { key, analysis })
  return analysis
}

export function isEnabled(file: CvFile, detection: Detection): boolean {
  return file.toggles[detection.id] ?? detection.enabledByDefault
}

export function outputBaseName(prefix: string, file: CvFile, analysis: Analysis | null): string {
  return buildBaseName(prefix, analysis?.name.first ?? "", file.code)
}

export function redactionInput(prefix: string, file: CvFile, analysis: Analysis): RedactionInput {
  const enabled = analysis.detections.filter((d) => isEnabled(file, d))
  const kept = analysis.detections.filter((d) => !isEnabled(file, d)).map((d) => d.text)
  return { detections: enabled, kept, name: analysis.name, title: outputBaseName(prefix, file, analysis) }
}

export type Attention = "none" | "no-name" | "guessed-name" | "no-contacts"

/** Why a CV should be looked at before export, if at all. */
export function attention(analysis: Analysis): Attention {
  if (!analysis.name.first) return "no-name"
  if (analysis.name.source === "filename" || analysis.name.source === "email") return "guessed-name"
  const hasContact = analysis.detections.some((d) => d.category === "email" || d.category === "phone")
  return hasContact ? "none" : "no-contacts"
}

/** The categories that have at least one detection, in display order. */
export function detectedCategories(analysis: Analysis): DetectionCategory[] {
  return detectionCategories.filter((c) => analysis.detections.some((d) => d.category === c))
}
