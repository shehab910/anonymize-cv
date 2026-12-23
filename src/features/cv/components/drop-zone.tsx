import { CloudUploadIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { addFiles } from "../store"

async function handleFiles(list: FileList | null) {
  const files = [...(list ?? [])].filter(
    (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
  )
  const skipped = (list?.length ?? 0) - files.length
  if (files.length === 0) {
    toast.error("Only PDF files are supported")
    return
  }
  // crypto.subtle (file codes) and the save pickers exist only in secure contexts (https).
  if (!window.isSecureContext) {
    toast.error("Open this page over https", {
      description:
        "The browser turns off the hashing this app needs on plain http addresses.",
    })
    return
  }
  let result: Awaited<ReturnType<typeof addFiles>>
  try {
    result = await addFiles(files)
  } catch (error) {
    toast.error("Could not read the files", {
      description: error instanceof Error ? error.message : String(error),
    })
    return
  }
  if (result.duplicates.length > 0) {
    toast.info(
      `Skipped ${String(result.duplicates.length)} duplicate file(s)`,
      { description: result.duplicates.join(", ") }
    )
  }
  const rejected = result.rejected.length + skipped
  if (rejected > 0) {
    toast.error(`Skipped ${String(rejected)} file(s) that are not PDFs`)
  }
}

export function DropZone({ compact = false }: { compact?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <section
      aria-label="Add CVs"
      data-dragging={dragging}
      onDragEnter={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        void handleFiles(e.dataTransfer.files)
      }}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed text-center transition-colors",
        "data-[dragging=true]:border-primary data-[dragging=true]:bg-muted",
        compact ? "flex-row px-4 py-3" : "px-6 py-14"
      )}
    >
      {compact ? null : (
        <div className="flex size-10 items-center justify-center rounded-full bg-muted">
          <HugeiconsIcon
            icon={CloudUploadIcon}
            strokeWidth={2}
            className="size-5"
          />
        </div>
      )}
      <div className={cn("flex flex-col gap-1", compact && "flex-1 text-left")}>
        <p className="text-sm font-medium">Drop CV PDFs here</p>
        <p className="text-xs text-muted-foreground">
          Any layout works. Files are read in this tab and are never uploaded.
        </p>
      </div>
      <Button
        variant={compact ? "outline" : "default"}
        onClick={() => {
          inputRef.current?.click()
        }}
      >
        Choose files
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        data-testid="file-input"
        onChange={(e) => {
          void handleFiles(e.currentTarget.files).finally(() => {
            if (inputRef.current) inputRef.current.value = ""
          })
        }}
      />
    </section>
  )
}
