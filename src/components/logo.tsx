import { cn } from "@/lib/utils"

/** The app mark (same shape as public/favicon.svg), drawn with theme colors. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("size-6 shrink-0", className)}
    >
      <rect width="32" height="32" rx="7" className="fill-foreground" />
      <rect
        x="8"
        y="10"
        width="16"
        height="3"
        rx="1.5"
        className="fill-background"
      />
      <rect
        x="8"
        y="16"
        width="10"
        height="3"
        rx="1.5"
        className="fill-background"
      />
      <rect
        x="8"
        y="22"
        width="13"
        height="3"
        rx="1.5"
        className="fill-muted-foreground"
      />
    </svg>
  )
}
