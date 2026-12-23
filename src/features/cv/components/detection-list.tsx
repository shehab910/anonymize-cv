import { Checkbox } from "@/components/ui/checkbox"
import { detectionCategories } from "@/core/types"
import type { Analysis, Detection } from "@/core/types"
import { cn } from "@/lib/utils"

import { isEnabled } from "../analysis"
import { categoryLabel, categorySwatch } from "../categories"
import { setToggle } from "../store"
import type { CvFile } from "../store"

interface DetectionListProps {
  file: CvFile
  analysis: Analysis
  onHover: (id: string | null) => void
}

export function DetectionList({ file, analysis, onHover }: DetectionListProps) {
  const groups = detectionCategories
    .map((category) => ({ category, items: analysis.detections.filter((d) => d.category === category) }))
    .filter((g) => g.items.length > 0)

  if (groups.length === 0) {
    return <p className="text-xs text-muted-foreground">Nothing was detected. Add text to remove below.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      {groups.map(({ category, items }) => {
        const enabledCount = items.filter((d) => isEnabled(file, d)).length
        const groupId = `group-${category}`
        return (
          <fieldset key={category} className="flex flex-col gap-1.5">
            <legend className="mb-1.5 flex w-full items-center gap-2">
              <Checkbox
                id={groupId}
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
              <label htmlFor={groupId} className="flex items-center gap-2 text-xs font-medium">
                <span className={cn("size-2 rounded-full", categorySwatch[category])} aria-hidden />
                {categoryLabel[category]}
                <span className="text-muted-foreground">
                  {enabledCount}/{items.length}
                </span>
              </label>
            </legend>
            <ul className="flex flex-col gap-1 pl-6">
              {items.map((d) => (
                <DetectionItem key={d.id} file={file} detection={d} onHover={onHover} />
              ))}
            </ul>
          </fieldset>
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
