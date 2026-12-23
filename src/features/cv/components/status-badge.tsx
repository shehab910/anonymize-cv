import { Alert02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Badge } from "@/components/ui/badge"
import { Spinner } from "@/components/ui/spinner"
import type { Analysis } from "@/core/types"

import { attention } from "../analysis"
import type { CvFile } from "../store"
import { ReviewBadge } from "./review-badge"

const attentionText = {
  "no-name": "Name not found",
  "guessed-name": "Check name",
  "no-contacts": "No contacts found",
} as const

/** Reading or failed CVs show that; the rest show their review status, plus a hint if one needs a closer look. */
export function StatusBadge({ file, analysis }: { file: CvFile; analysis: Analysis | null }) {
  if (file.status === "reading") {
    return (
      <Badge variant="secondary">
        <Spinner data-icon="inline-start" />
        Reading
      </Badge>
    )
  }
  if (file.status === "error" || !analysis) {
    return <Badge variant="destructive">{file.error ?? "Error"}</Badge>
  }
  const reason = attention(analysis)
  const hint = reason !== "none" && !file.nameOverride && !file.reviewed
  return (
    <span className="flex flex-col items-start gap-1">
      <ReviewBadge file={file} />
      {hint ? (
        <span className="flex items-center gap-1 text-xs whitespace-nowrap text-amber-700 dark:text-amber-400">
          <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} className="size-3" />
          {attentionText[reason]}
        </span>
      ) : null}
    </span>
  )
}
