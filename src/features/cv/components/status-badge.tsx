import { Alert02Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Badge } from "@/components/ui/badge"
import { Spinner } from "@/components/ui/spinner"
import type { Analysis } from "@/core/types"

import { attention } from "../analysis"
import type { CvFile } from "../store"

const attentionText = {
  "no-name": "Name not found",
  "guessed-name": "Check name",
  "no-contacts": "No contacts found",
} as const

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
  if (reason !== "none" && !file.nameOverride) {
    return (
      <Badge variant="outline" className="text-amber-700 dark:text-amber-400">
        <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} data-icon="inline-start" />
        {attentionText[reason]}
      </Badge>
    )
  }
  return (
    <Badge variant="secondary">
      <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} data-icon="inline-start" />
      Ready
    </Badge>
  )
}
