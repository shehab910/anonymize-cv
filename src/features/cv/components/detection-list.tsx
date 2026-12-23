import { ArrowDown01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import type { Analysis, Detection } from "@/core/types"
import { cn } from "@/lib/utils"

import { detectedCategories, isEnabled } from "../analysis"
import { categoryLabel, categorySwatch } from "../categories"
import { setToggle } from "../store"
import type { CvFile } from "../store"

interface DetectionListProps {
  file: CvFile
  analysis: Analysis
  onHover: (id: string | null) => void
  /** The groups that are expanded; all start collapsed. */
  open: ReadonlySet<Detection["category"]>
  onOpenChange: (category: Detection["category"], open: boolean) => void
}

export function DetectionList({ file, analysis, onHover, open, onOpenChange }: DetectionListProps) {
  const groups = detectedCategories(analysis).map((category) => ({
    category,
    items: analysis.detections.filter((d) => d.category === category),
  }))

  if (groups.length === 0) {
    return <p className="text-xs text-muted-foreground">Nothing was detected. Add text to remove below.</p>
  }

  return (
    <div className="flex flex-col gap-1">
      {groups.map(({ category, items }) => {
        const enabledCount = items.filter((d) => isEnabled(file, d)).length
        const label = categoryLabel[category]
        return (
          <Collapsible
            key={category}
            className="flex flex-col"
            data-testid={`group-${category}`}
            open={open.has(category)}
            onOpenChange={(next) => {
              onOpenChange(category, next)
            }}
          >
            <div className="flex items-center gap-2">
              <Checkbox
                aria-label={`Remove all: ${label}`}
                checked={enabledCount === items.length}
                indeterminate={enabledCount > 0 && enabledCount < items.length}
                onCheckedChange={(checked) => {
                  setToggle(
                    file.id,
                    items.map((d) => d.id),
                    checked,
                  )
                }}
              />
              <CollapsibleTrigger className="group/trigger flex min-w-0 flex-1 items-center gap-2 rounded-sm py-1 text-left text-xs font-medium outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50">
                <span className={cn("size-2 shrink-0 rounded-full", categorySwatch[category])} aria-hidden />
                <span className="truncate">{label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {enabledCount}/{items.length}
                </span>
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  strokeWidth={2}
                  className="ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform group-data-panel-open/trigger:rotate-180"
                />
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent>
              <ul className="flex flex-col gap-1 pt-1 pb-2 pl-6">
                {items.map((d) => (
                  <DetectionItem key={d.id} file={file} detection={d} onHover={onHover} />
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        )
      })}
    </div>
  )
}

function DetectionItem({
  file,
  detection,
  onHover,
}: {
  file: CvFile
  detection: Detection
  onHover: (id: string | null) => void
}) {
  const id = `det-${detection.id}`
  const on = isEnabled(file, detection)
  return (
    <li
      className="flex items-start gap-2"
      onMouseEnter={() => {
        onHover(detection.id)
      }}
      onMouseLeave={() => {
        onHover(null)
      }}
    >
      <Checkbox
        id={id}
        checked={on}
        onCheckedChange={(checked) => {
          setToggle(file.id, [detection.id], checked)
        }}
      />
      <label htmlFor={id} className={cn("min-w-0 flex-1 text-xs break-all", !on && "text-muted-foreground line-through")}>
        {detection.text}
        <span className="ml-1.5 text-muted-foreground">p{detection.page + 1}</span>
      </label>
    </li>
  )
}
