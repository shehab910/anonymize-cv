import { Spinner } from "@/components/ui/spinner"
import type { Detection } from "@/core/types"
import { useObjectUrl } from "@/hooks/use-object-url"
import { cn } from "@/lib/utils"

import { categoryLabel, categoryOverlay } from "../categories"

interface PagePreviewProps {
  pageIndex: number
  width: number
  height: number
  image: { data: Blob | undefined; isPending: boolean }
  /** Detections to draw; omit for the cleaned view. */
  detections?: Detection[]
  isEnabled?: (d: Detection) => boolean
  onToggle?: (d: Detection) => void
  highlighted?: string | null
}

export function PagePreview({ pageIndex, width, height, image, detections, isEnabled, onToggle, highlighted }: PagePreviewProps) {
  const url = useObjectUrl(image.data)
  const pct = (v: number, total: number) => `${String((v / total) * 100)}%`

  return (
    <figure
      className="relative w-full overflow-hidden rounded-lg border bg-white shadow-sm"
      style={{ aspectRatio: `${String(width)} / ${String(height)}` }}
      aria-label={`Page ${String(pageIndex + 1)}`}
    >
      {url ? (
        <img src={url} alt={`Page ${String(pageIndex + 1)}`} className="absolute inset-0 size-full" draggable={false} />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          {image.isPending ? <Spinner className="size-6" /> : null}
        </div>
      )}
      {detections?.flatMap((d) =>
        d.rects.map((r, i) => {
          const on = isEnabled?.(d) ?? true
          return (
            <button
              key={`${d.id}:${String(i)}`}
              type="button"
              aria-pressed={on}
              aria-label={`${on ? "Keep" : "Remove"} ${categoryLabel[d.category]}: ${d.text}`}
              title={`${categoryLabel[d.category]}: ${d.text}\nClick to ${on ? "keep" : "remove"}`}
              onClick={() => onToggle?.(d)}
              className={cn(
                "absolute rounded-[2px] border transition-opacity",
                categoryOverlay[d.category],
                !on && "border-dashed bg-transparent opacity-60",
                highlighted === d.id && "ring-2 ring-primary ring-offset-1",
              )}
              style={{
                left: pct(r[0] - 1, width),
                top: pct(r[1] - 1, height),
                width: pct(r[2] - r[0] + 2, width),
                height: pct(r[3] - r[1] + 2, height),
              }}
            />
          )
        }),
      )}
    </figure>
  )
}
