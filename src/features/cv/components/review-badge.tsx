import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Badge, badgeVariants } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

import { setReviewed } from "../store"
import type { CvFile } from "../store"

const toReview =
  "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
const reviewed =
  "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"

function Label({ isReviewed }: { isReviewed: boolean }) {
  return isReviewed ? (
    <>
      Reviewed
      <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} data-icon="inline-end" />
    </>
  ) : (
    "To review"
  )
}

/** Read-only review status, for tables. */
export function ReviewBadge({ file }: { file: Pick<CvFile, "reviewed"> }) {
  return (
    <Badge variant="outline" className={file.reviewed ? reviewed : toReview} data-testid="review-status">
      <Label isReviewed={file.reviewed} />
    </Badge>
  )
}

/** The review status as a button: clicking flips it, so a mistaken mark can be undone. */
export function ReviewToggle({ file }: { file: Pick<CvFile, "id" | "reviewed"> }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            data-testid="review-status"
            className={cn(
              badgeVariants({ variant: "outline" }),
              "cursor-pointer",
              file.reviewed
                ? cn(reviewed, "hover:bg-emerald-100 dark:hover:bg-emerald-500/25")
                : cn(toReview, "hover:bg-amber-100 dark:hover:bg-amber-500/25"),
            )}
            onClick={() => {
              setReviewed(file.id, !file.reviewed)
            }}
          />
        }
      >
        <Label isReviewed={file.reviewed} />
      </TooltipTrigger>
      <TooltipContent>{file.reviewed ? "Click to mark as not reviewed" : "Click to mark as reviewed"}</TooltipContent>
    </Tooltip>
  )
}
