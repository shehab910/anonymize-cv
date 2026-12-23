import { Add01Icon, Folder01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { createProject } from "@/features/cv/store"
import { PrivacyBadge } from "@/features/projects/components/privacy-badge"
import { ProjectsTable } from "@/features/projects/components/projects-table"
import { listProjects, storageEstimate } from "@/features/projects/db"
import { formatBytes } from "@/lib/format-bytes"

/**
 * On the first visit there is nothing to choose from, so the app makes one project and opens it.
 * This happens once per app start: after deleting the last project the list simply stays empty.
 */
let startupChecked = false

export const Route = createFileRoute("/")({
  loader: async () => {
    const projects = await listProjects()
    if (!startupChecked) {
      startupChecked = true
      if (projects.length === 0) {
        const project = await createProject()
        throw redirect({
          to: "/p/$projectId",
          params: { projectId: project.id },
        })
      }
    }
    return { projects, estimate: await storageEstimate() }
  },
  component: ProjectList,
})

function ProjectList() {
  const { projects, estimate } = Route.useLoaderData()
  const total = projects.reduce((sum, p) => sum + p.bytes, 0)
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)

  async function create() {
    setCreating(true)
    try {
      const project = await createProject()
      await navigate({ to: "/p/$projectId", params: { projectId: project.id } })
    } catch (error) {
      toast.error("Could not create the project", {
        description: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-xl flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Anonymise CVs
          </h1>
          <PrivacyBadge />
        </div>
        <p className="text-sm text-muted-foreground">
          Removes emails, phone numbers, profile links, ID numbers, photos and
          every name except the first, then renames the cleaned and original
          PDFs to the same code so you can match them later.
        </p>
      </div>

      <section
        className="flex flex-col gap-4"
        aria-labelledby="projects-heading"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2
              id="projects-heading"
              className="font-heading text-lg font-semibold tracking-tight"
            >
              Projects
            </h2>
            <p className="text-sm text-muted-foreground">
              Each project keeps its CVs and your review choices in this
              browser, on this device, until you delete it.
            </p>
          </div>
          <Button disabled={creating} onClick={() => void create()}>
            {creating ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <HugeiconsIcon
                icon={Add01Icon}
                strokeWidth={2}
                data-icon="inline-start"
              />
            )}
            New project
          </Button>
        </div>

        {projects.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center">
            <div className="flex size-10 items-center justify-center rounded-full bg-muted">
              <HugeiconsIcon icon={Folder01Icon} strokeWidth={2} />
            </div>
            <p className="font-medium">No projects yet</p>
            <p className="text-sm text-muted-foreground">
              Create a project, then add the CVs you want to anonymise.
            </p>
          </div>
        ) : (
          <>
            <ProjectsTable projects={projects} />
            <p
              className="text-xs text-muted-foreground"
              data-testid="storage-total"
            >
              {formatBytes(total)} in {projects.length} project
              {projects.length === 1 ? "" : "s"}
              {estimate
                ? `. This site uses ${formatBytes(estimate.usage)} of the ${formatBytes(estimate.quota)} this browser allows it.`
                : "."}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
