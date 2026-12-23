import { Delete02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Link, useNavigate } from "@tanstack/react-router"
import { useSelector } from "@tanstack/react-store"
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import { useMemo } from "react"
import type { MouseEvent } from "react"

import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { Analysis } from "@/core/types"
import { ConfirmDelete } from "@/features/projects/components/confirm-delete"
import { cn } from "@/lib/utils"

import { analyze, isEnabled, outputBaseName } from "../analysis"
import { categoryLabel, categorySwatch } from "../categories"
import { cvStore, removeFile } from "../store"
import type { CvFile } from "../store"
import { StatusBadge } from "./status-badge"

interface Row {
  projectId: string
  file: CvFile
  analysis: Analysis | null
  newName: string
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
})

const column = createColumnHelper<typeof features, Row>()

function RemovedSummary({ row }: { row: Row }) {
  const { analysis, file } = row
  if (!analysis) return <span className="text-muted-foreground">—</span>
  const counts = new Map<keyof typeof categoryLabel, number>()
  for (const d of analysis.detections) {
    if (isEnabled(file, d)) counts.set(d.category, (counts.get(d.category) ?? 0) + 1)
  }
  if (counts.size === 0) return <span className="text-muted-foreground">Nothing</span>
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1">
      {[...counts].map(([category, count]) => (
        <li key={category} className="flex items-center gap-1.5 whitespace-nowrap">
          <span className={cn("size-2 rounded-full", categorySwatch[category])} aria-hidden />
          {categoryLabel[category]}
          {count > 1 ? <span className="text-muted-foreground">×{count}</span> : null}
        </li>
      ))}
    </ul>
  )
}

const columns = column.columns([
  column.accessor((r) => r.file.fileName, {
    id: "original",
    header: "Original file",
    cell: (info) => {
      const { file, projectId } = info.row.original
      if (file.status !== "ready") {
        return (
          <span className="block max-w-56 truncate" title={info.getValue()}>
            {info.getValue()}
          </span>
        )
      }
      return (
        <Link
          to="/p/$projectId/review/$fileId"
          params={{ projectId, fileId: file.id }}
          className="block max-w-56 truncate"
          title={info.getValue()}
        >
          {info.getValue()}
        </Link>
      )
    },
  }),
  column.accessor((r) => r.analysis?.name.first ?? "", {
    id: "name",
    header: "Kept name",
    cell: (info) => {
      const name = info.row.original.analysis?.name
      if (!name) return null
      return (
        <span className="flex flex-col">
          <span className="font-medium">{name.first || "—"}</span>
          {name.others.length > 0 ? (
            <span className="text-muted-foreground line-through">{name.others.join(" ")}</span>
          ) : null}
        </span>
      )
    },
  }),
  column.accessor("newName", {
    header: "New file name",
    cell: (info) => <span className="font-mono">{info.getValue()}.pdf</span>,
  }),
  column.display({
    id: "removed",
    header: "Will be removed",
    cell: (info) => <RemovedSummary row={info.row.original} />,
  }),
  column.display({
    id: "status",
    header: "Status",
    cell: (info) => <StatusBadge file={info.row.original.file} analysis={info.row.original.analysis} />,
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: (info) => {
      const { file } = info.row.original
      return (
        <div className="flex justify-end gap-1">
          <Tooltip>
            <ConfirmDelete
              trigger={
                <TooltipTrigger
                  render={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${file.fileName}`} />}
                >
                  <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
                </TooltipTrigger>
              }
              title={`Delete ${file.fileName}?`}
              description="The CV and your review choices for it are removed from this browser. This can't be undone."
              confirmLabel="Delete CV"
              onConfirm={() => removeFile(file.id)}
            />
            <TooltipContent>Delete from project</TooltipContent>
          </Tooltip>
        </div>
      )
    },
  }),
])

const interactive = 'button, a, input, label, select, textarea, [role="menuitem"], [role="checkbox"]'

/** A plain click on a row opens its review; clicks on controls, modified clicks and text selection don't. */
function shouldOpenRow(event: MouseEvent<HTMLTableRowElement>): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  const target = event.target
  // Clicks inside portalled dialogs still bubble through React; only count ones really in the row.
  if (!(target instanceof Element) || !event.currentTarget.contains(target)) return false
  if (target.closest(interactive)) return false
  const selection = window.getSelection()
  return !selection || selection.isCollapsed || selection.toString() === ""
}

function SortIndicator({ direction }: { direction: false | "asc" | "desc" }) {
  if (direction === false) return null
  return <span aria-hidden>{direction === "asc" ? "↑" : "↓"}</span>
}

export function FilesTable({ projectId }: { projectId: string }) {
  const files = useSelector(cvStore, (s) => s.files)
  const prefix = useSelector(cvStore, (s) => s.prefix)

  const data = useMemo<Row[]>(
    () =>
      files.map((file) => {
        const analysis = analyze(file)
        return { projectId, file, analysis, newName: outputBaseName(prefix, file, analysis) }
      }),
    [files, prefix, projectId],
  )

  const table = useTable({ features, columns, data, getRowId: (r) => r.file.id })
  const navigate = useNavigate()

  return (
    <div className="overflow-hidden rounded-xl border">
      <Table>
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
          {table.getRowModel().rows.map((row) => {
            const { file } = row.original
            const ready = file.status === "ready"
            return (
              <TableRow
                key={row.id}
                data-testid="cv-row"
                className={ready ? "cursor-pointer" : undefined}
                onClick={
                  ready
                    ? (event) => {
                        if (!shouldOpenRow(event)) return
                        void navigate({ to: "/p/$projectId/review/$fileId", params: { projectId, fileId: file.id } })
                      }
                    : undefined
                }
              >
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id} className="align-top whitespace-normal">
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
