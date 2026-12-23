import { Delete02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Link, useRouter } from "@tanstack/react-router"
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { deleteProject } from "@/features/cv/store"
import { formatBytes } from "@/lib/format-bytes"

import type { ProjectSummary } from "../db"
import { ConfirmDelete } from "./confirm-delete"

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})

const column = createColumnHelper<typeof features, ProjectSummary>()

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

function DateCell({ time }: { time: number }) {
  return (
    <time
      dateTime={new Date(time).toISOString()}
      className="whitespace-nowrap text-muted-foreground"
    >
      {dateFormat.format(time)}
    </time>
  )
}

function DeleteProject({ project }: { project: ProjectSummary }) {
  const router = useRouter()
  const files = `${String(project.fileCount)} CV${project.fileCount === 1 ? "" : "s"}`
  return (
    <ConfirmDelete
      trigger={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete project ${project.name}`}
        >
          <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
        </Button>
      }
      title={`Delete “${project.name}”?`}
      description={`Its ${files} and your review choices are removed from this browser. Files you already saved elsewhere are not touched. This can't be undone.`}
      confirmLabel="Delete project"
      onConfirm={async () => {
        await deleteProject(project.id)
        await router.invalidate()
      }}
    />
  )
}

// One entry per column: add more here.
const columns = column.columns([
  column.accessor("name", {
    header: "Name",
    cell: (info) => (
      <Link
        to="/p/$projectId"
        params={{ projectId: info.row.original.id }}
        className="block max-w-96 truncate font-medium hover:underline hover:underline-offset-4"
      >
        {info.getValue()}
      </Link>
    ),
  }),
  column.accessor("fileCount", {
    header: "CVs",
    cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
  }),
  column.accessor(
    (p) => (p.fileCount === 0 ? 0 : p.reviewedCount / p.fileCount),
    {
      id: "reviewed",
      header: "Reviewed",
      cell: (info) => {
        const { reviewedCount, fileCount } = info.row.original
        const done = fileCount > 0 && reviewedCount === fileCount
        return (
          <span
            className={
              done
                ? "whitespace-nowrap text-emerald-700 tabular-nums dark:text-emerald-400"
                : "whitespace-nowrap tabular-nums"
            }
          >
            {reviewedCount} / {fileCount}
          </span>
        )
      },
    }
  ),
  column.accessor("bytes", {
    header: "Storage",
    cell: (info) => (
      <span className="whitespace-nowrap text-muted-foreground tabular-nums">
        {formatBytes(info.getValue())}
      </span>
    ),
  }),
  column.accessor("updatedAt", {
    header: "Updated",
    cell: (info) => <DateCell time={info.getValue()} />,
  }),
  column.accessor("createdAt", {
    header: "Created",
    cell: (info) => <DateCell time={info.getValue()} />,
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: (info) => (
      <div className="flex justify-end">
        <DeleteProject project={info.row.original} />
      </div>
    ),
  }),
])

function SortIndicator({ direction }: { direction: false | "asc" | "desc" }) {
  if (direction === false) return null
  return <span aria-hidden>{direction === "asc" ? "↑" : "↓"}</span>
}

/** Rows arrive newest first; headers sort. */
export function ProjectsTable({ projects }: { projects: ProjectSummary[] }) {
  const table = useTable({
    features,
    columns,
    data: projects,
    getRowId: (p) => p.id,
  })

  return (
    <div className="overflow-hidden rounded-xl border">
      <Table aria-label="Projects">
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead key={header.id}>
                  {header.column.getCanSort() ? (
                    <button
                      type="button"
                      className="flex items-center gap-1"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <table.FlexRender header={header} />
                      <SortIndicator direction={header.column.getIsSorted()} />
                    </button>
                  ) : (
                    <table.FlexRender header={header} />
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} data-testid="project-row">
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
