import { Link, Outlet, createFileRoute, notFound } from "@tanstack/react-router"

import { buttonVariants } from "@/components/ui/button"
import { openProject } from "@/features/cv/store"

export const Route = createFileRoute("/p/$projectId")({
  loader: async ({ params }) => {
    if (!(await openProject(params.projectId))) throw notFound()
  },
  component: Outlet,
  notFoundComponent: ProjectNotFound,
})

function ProjectNotFound() {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <h1 className="font-heading text-xl font-semibold tracking-tight">Project not found</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        It may have been deleted, or it was made in another browser. Projects are only stored in the browser where you
        created them.
      </p>
      <Link to="/" className={buttonVariants({ variant: "outline" })}>
        All projects
      </Link>
    </div>
  )
}
