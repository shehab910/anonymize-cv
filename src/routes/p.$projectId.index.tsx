import { ArrowLeft01Icon, Delete02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useSelector } from "@tanstack/react-store"

import { Button, buttonVariants } from "@/components/ui/button"
import { DropZone } from "@/features/cv/components/drop-zone"
import { ExportBar } from "@/features/cv/components/export-bar"
import { FilesTable } from "@/features/cv/components/files-table"
import { PrefixForm } from "@/features/cv/components/prefix-form"
import { cvStore, deleteProject } from "@/features/cv/store"
import { ConfirmDelete } from "@/features/projects/components/confirm-delete"
import { PrivacyBadge } from "@/features/projects/components/privacy-badge"
import { ProjectName } from "@/features/projects/components/project-name"
import { formatBytes } from "@/lib/format-bytes"

export const Route = createFileRoute("/p/$projectId/")({ component: Workspace })

function Workspace() {
  const project = useSelector(cvStore, (s) => s.project)
  const count = useSelector(cvStore, (s) => s.files.length)
  const bytes = useSelector(cvStore, (s) =>
    s.files.reduce((sum, f) => sum + f.bytes.byteLength, 0)
  )
  const navigate = useNavigate()

  // The parent route's loader opened the project; null only for a moment after it is deleted.
  if (!project) return null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
        <div className="flex max-w-xl min-w-0 flex-1 flex-col gap-2">
          <Link
            to="/"
            className={buttonVariants({
              variant: "ghost",
              size: "sm",
              className: "self-start",
            })}
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            All projects
          </Link>
          <div className="flex items-center gap-2">
            <ProjectName key={project.id} name={project.name} />
            <ConfirmDelete
              trigger={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete project"
                >
                  <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
                </Button>
              }
              title={`Delete “${project.name}”?`}
              description={`Its ${String(count)} CV${count === 1 ? "" : "s"} and your review choices are removed from this browser. Files you already saved elsewhere are not touched. This can't be undone.`}
              confirmLabel="Delete project"
              onConfirm={async () => {
                await deleteProject(project.id)
                await navigate({ to: "/" })
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PrivacyBadge />
            {count > 0 ? (
              <span
                className="text-xs text-muted-foreground tabular-nums"
                data-testid="project-size"
              >
                {count} CV{count === 1 ? "" : "s"}, {formatBytes(bytes)}
              </span>
            ) : null}
          </div>
        </div>
        <PrefixForm key={project.id} />
      </div>
      <DropZone compact={count > 0} />
      {count > 0 ? (
        <>
          <FilesTable projectId={project.id} />
          <ExportBar />
        </>
      ) : null}
    </div>
  )
}
