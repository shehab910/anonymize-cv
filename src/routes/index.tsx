import { SecurityLockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { createFileRoute } from "@tanstack/react-router"
import { useSelector } from "@tanstack/react-store"

import { Badge } from "@/components/ui/badge"
import { DropZone } from "@/features/cv/components/drop-zone"
import { ExportBar } from "@/features/cv/components/export-bar"
import { FilesTable } from "@/features/cv/components/files-table"
import { PrefixForm } from "@/features/cv/components/prefix-form"
import { cvStore } from "@/features/cv/store"

export const Route = createFileRoute("/")({ component: Workspace })

function Workspace() {
  const count = useSelector(cvStore, (s) => s.files.length)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
        <div className="flex max-w-xl flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Anonymise CVs
            </h1>
            <Badge variant="secondary">
              <HugeiconsIcon
                icon={SecurityLockIcon}
                strokeWidth={2}
                data-icon="inline-start"
              />
              Files never leave your browser
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Removes emails, phone numbers, profile links, ID numbers, photos and
            every name except the first, then renames the cleaned and original
            PDFs to the same code so you can match them later.
          </p>
        </div>
        <PrefixForm />
      </div>
      <DropZone compact={count > 0} />
      {count > 0 ? (
        <>
          <FilesTable />
          <ExportBar />
        </>
      ) : null}
    </div>
  )
}
