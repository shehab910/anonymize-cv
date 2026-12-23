import { Delete02Icon, ViewIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Link } from "@tanstack/react-router"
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

import { Button, buttonVariants } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { Analysis } from "@/core/types"
import { cn } from "@/lib/utils"

import { analyze, isEnabled, outputBaseName } from "../analysis"
import { categoryLabel, categorySwatch } from "../categories"
import { cvStore, removeFile } from "../store"
import type { CvFile } from "../store"
import { StatusBadge } from "./status-badge"

interface Row {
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
    cell: (info) => (
      <span className="block max-w-56 truncate" title={info.getValue()}>
        {info.getValue()}
      </span>
    ),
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
          <Link
            to="/review/$fileId"
            params={{ fileId: file.id }}
            className={buttonVariants({ variant: "outline", size: "sm" })}
            disabled={file.status !== "ready"}
          >
            <HugeiconsIcon icon={ViewIcon} strokeWidth={2} data-icon="inline-start" />
            Review
          </Link>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${file.fileName}`}
                  onClick={() => {
                    removeFile(file.id)
                  }}
                />
              }
            >
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
            </TooltipTrigger>
            <TooltipContent>Remove from list</TooltipContent>
          </Tooltip>
        </div>
      )
    },
  }),
])

function SortIndicator({ direction }: { direction: false | "asc" | "desc" }) {
  if (direction === false) return null
  return <span aria-hidden>{direction === "asc" ? "↑" : "↓"}</span>
}

export function FilesTable() {
  const files = useSelector(cvStore, (s) => s.files)
  const prefix = useSelector(cvStore, (s) => s.prefix)

  const data = useMemo<Row[]>(
    () =>
      files.map((file) => {
        const analysis = analyze(file)
        return { file, analysis, newName: outputBaseName(prefix, file, analysis) }
      }),
    [files, prefix],
  )

  const table = useTable({ features, columns, data, getRowId: (r) => r.file.id })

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
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} data-testid="cv-row">
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id} className="align-top whitespace-normal">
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
