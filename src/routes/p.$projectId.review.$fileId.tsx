import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  Download04Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useQueries, useQuery } from "@tanstack/react-query"
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useSelector } from "@tanstack/react-store"
import { useEffect, useEffectEvent, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Kbd } from "@/components/ui/kbd"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import {
  analyze,
  detectedCategories,
  isEnabled,
  outputBaseName,
  redactionInput,
} from "@/features/cv/analysis"
import { CustomTermsForm } from "@/features/cv/components/custom-terms-form"
import { DetectionList } from "@/features/cv/components/detection-list"
import { NameEditor } from "@/features/cv/components/name-form"
import { PagePreview } from "@/features/cv/components/page-preview"
import { ReviewToggle } from "@/features/cv/components/review-badge"
import { isAbort, pickSaveTarget } from "@/features/cv/export"
import {
  originalPageQuery,
  redactedPageQuery,
  redactedQuery,
} from "@/features/cv/queries"
import {
  cvStore,
  reviewedCount,
  setReviewed,
  setToggle,
} from "@/features/cv/store"
import type { CvFile } from "@/features/cv/store"
import { detectionCategories } from "@/core/types"
import type { DetectionCategory, RedactionInput } from "@/core/types"
import { forcedLeftovers } from "@/features/cv/e2e-hooks"
import { storeGroupsChoice, storedGroupsChoice } from "@/features/cv/review-prefs"
import { pdf } from "@/lib/pdf-client"

export const Route = createFileRoute("/p/$projectId/review/$fileId")({
  component: ReviewPage,
})

function ReviewPage() {
  const { projectId, fileId } = Route.useParams()
  const files = useSelector(cvStore, (s) => s.files)
  const index = files.findIndex((f) => f.id === fileId)
  const file = files[index]

  if (!file) {
    return (
      <ReviewMessage projectId={projectId} title="CV not found">
        It may have been deleted from this project.
      </ReviewMessage>
    )
  }
  if (file.status === "reading") {
    return (
      <ReviewMessage projectId={projectId} title={file.fileName}>
        <span className="inline-flex items-center gap-2">
          <Spinner /> Reading the PDF…
        </span>
      </ReviewMessage>
    )
  }
  if (file.status === "error") {
    return (
      <ReviewMessage projectId={projectId} title={file.fileName}>
        {file.error ?? "Could not read this PDF"}
      </ReviewMessage>
    )
  }

  return (
    <Review
      key={file.id}
      projectId={projectId}
      file={file}
      prev={files[index - 1]}
      next={files[index + 1]}
      position={index + 1}
      total={files.length}
      reviewed={reviewedCount(files)}
    />
  )
}

function ReviewMessage({
  projectId,
  title,
  children,
}: {
  projectId: string
  title: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <h1 className="font-heading text-xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">{children}</p>
      <Link
        to="/p/$projectId"
        params={{ projectId }}
        className={buttonVariants({ variant: "outline" })}
      >
        Back to the project
      </Link>
    </div>
  )
}

type View = "detections" | "cleaned"

const EMPTY_INPUT: RedactionInput = {
  detections: [],
  kept: [],
  name: { first: "", others: [], source: "none" },
  title: "",
}

interface ReviewProps {
  projectId: string
  file: CvFile
  prev: CvFile | undefined
  next: CvFile | undefined
  position: number
  total: number
  /** How many CVs in the project are reviewed. */
  reviewed: number
}

/** Keys typed here belong to the field or control, not to the page shortcut. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable]") !== null
  )
}

/** Enter on a focused button or link already activates it. */
function isControl(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest("button, a, [role=button], [role=checkbox], [role=tab]") !==
      null
  )
}

function overlayOpen(): boolean {
  return (
    document.querySelector("[role=dialog], [role=alertdialog], [role=menu]") !==
    null
  )
}

function Review({
  projectId,
  file,
  prev,
  next,
  position,
  total,
  reviewed,
}: ReviewProps) {
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const prefix = useSelector(cvStore, (s) => s.prefix)
  const [view, setView] = useState<View>("detections")
  const [hovered, setHovered] = useState<string | null>(null)
  // Expand all / Collapse all is remembered across CVs and reloads; single groups are not.
  const [openGroups, setOpenGroups] = useState<ReadonlySet<DetectionCategory>>(
    () =>
      new Set(storedGroupsChoice() === "expanded" ? detectionCategories : [])
  )
  const analysis = analyze(file)
  const input = useMemo(
    () => (analysis ? redactionInput(prefix, file, analysis) : null),
    [analysis, file, prefix]
  )
  const baseName = outputBaseName(prefix, file, analysis)

  const originals = useQueries({
    queries: (analysis?.pages ?? []).map((_, i) => originalPageQuery(file, i)),
  })
  const redactedOptions = redactedQuery(file, input ?? EMPTY_INPUT)
  const redacted = useQuery({ ...redactedOptions, enabled: input !== null })
  const cleanedPages = useQueries({
    queries: (analysis?.pages ?? []).map((_, i) => ({
      ...redactedPageQuery(
        file,
        redacted.data?.bytes,
        redactedOptions.queryKey,
        i
      ),
      enabled: view === "cleaned" && redacted.data !== undefined,
    })),
  })

  const leftovers = redacted.data
    ? [...redacted.data.leftovers, ...forcedLeftovers()]
    : []
  const checking = input !== null && redacted.isPending

  const markAndAdvance = () => {
    setConfirmOpen(false)
    setReviewed(file.id, true)
    if (next)
      void navigate({
        to: "/p/$projectId/review/$fileId",
        params: { projectId, fileId: next.id },
      })
    else void navigate({ to: "/p/$projectId", params: { projectId } })
  }

  const primary = () => {
    // The leftover check takes a moment; the button is disabled until it has an answer.
    if (checking) return
    if (leftovers.length > 0) setConfirmOpen(true)
    else markAndAdvance()
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return
    if (event.key !== "Enter" && event.key !== "ArrowRight") return
    if (isTypingTarget(event.target) || overlayOpen()) return
    if (event.key === "Enter" && isControl(event.target)) return
    event.preventDefault()
    primary()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      onKeyDown(event)
    }
    window.addEventListener("keydown", listener)
    return () => {
      window.removeEventListener("keydown", listener)
    }
  }, [])

  if (!analysis || !input) return null

  const save = async (kind: "redacted" | "original") => {
    try {
      // Pick the destination first: the dialog only opens while handling the click.
      const target = await pickSaveTarget(
        `${baseName}.pdf`,
        "application/pdf",
        "PDF document"
      )
      const bytes =
        kind === "original"
          ? file.bytes
          : (redacted.data ?? (await pdf.redact(file.bytes, input))).bytes
      await target.write(bytes)
      toast.success(`Saved ${target.label ?? `${baseName}.pdf`}`)
    } catch (error) {
      if (!isAbort(error))
        toast.error("Could not save", {
          description: error instanceof Error ? error.message : String(error),
        })
    }
  }

  const categories = detectedCategories(analysis)
  const allOpen =
    categories.length > 0 && categories.every((c) => openGroups.has(c))

  return (
    // On wide screens the page fills the window and never scrolls: only the CV view does.
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/p/$projectId"
          params={{ projectId }}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            strokeWidth={2}
            data-icon="inline-start"
          />
          All CVs
        </Link>
        <Separator orientation="vertical" className="h-5" />
        <div className="flex min-w-0 flex-col">
          <div className="flex min-w-0 items-center gap-2">
            <h1
              className="truncate font-mono text-sm font-medium"
              data-testid="output-name"
            >
              {baseName}.pdf
            </h1>
            <ReviewToggle file={file} />
          </div>
          <p className="truncate text-xs text-muted-foreground">
            from {file.fileName}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void save("redacted")}
          >
            <HugeiconsIcon
              icon={Download04Icon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Save cleaned PDF…
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void save("original")}
          >
            Save renamed original…
          </Button>
          <Separator orientation="vertical" className="mx-1 h-5" />
          <div
            className="flex w-40 flex-col gap-1"
            data-testid="review-progress"
          >
            <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
              <span className="font-medium">
                {reviewed} of {total} reviewed
              </span>
              <span className="text-muted-foreground">
                CV {position} of {total}
              </span>
            </div>
            <Progress
              value={total === 0 ? 0 : (reviewed / total) * 100}
              aria-label="CVs reviewed"
            />
          </div>
          <Separator orientation="vertical" className="mx-1 h-5" />
          {prev ? (
            <Link
              to="/p/$projectId/review/$fileId"
              params={{ projectId, fileId: prev.id }}
              className={buttonVariants({
                variant: "outline",
                size: "icon-sm",
              })}
              aria-label="Previous CV"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
            </Link>
          ) : (
            <Button
              variant="outline"
              size="icon-sm"
              disabled
              aria-label="Previous CV"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
            </Button>
          )}
          <Button
            size="sm"
            disabled={checking}
            onClick={primary}
            title="Enter or →"
            aria-keyshortcuts="Enter ArrowRight"
          >
            {next ? "Mark reviewed & next" : "Mark reviewed & finish"}
            {/* The spinner takes the icon's slot so the label doesn't move while it loads. */}
            {checking ? (
              <Spinner data-icon="inline-end" className="size-3" />
            ) : next ? (
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                strokeWidth={2}
                data-icon="inline-end"
              />
            ) : (
              <HugeiconsIcon
                icon={Tick02Icon}
                strokeWidth={2}
                data-icon="inline-end"
              />
            )}
            <Kbd
              aria-hidden
              className="ml-0.5 h-4 min-w-4 bg-primary-foreground/15 text-primary-foreground/80"
            >
              ↵
            </Kbd>
          </Button>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mark as reviewed anyway?</AlertDialogTitle>
            <AlertDialogDescription>
              Some removed details were still found in the cleaned file:{" "}
              {leftovers.join(", ")}. Mark as reviewed anyway?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button onClick={markAndAdvance}>Mark reviewed anyway</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[minmax(0,1fr)]">
        <section className="flex min-h-0 flex-col gap-3" aria-label="Preview">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <ButtonGroup aria-label="Preview mode">
              <Button
                variant={view === "detections" ? "default" : "outline"}
                aria-pressed={view === "detections"}
                onClick={() => {
                  setView("detections")
                }}
              >
                Original with highlights
              </Button>
              <Button
                variant={view === "cleaned" ? "default" : "outline"}
                aria-pressed={view === "cleaned"}
                onClick={() => {
                  setView("cleaned")
                }}
              >
                Cleaned result
              </Button>
            </ButtonGroup>
            <p className="text-xs text-muted-foreground">
              {view === "detections"
                ? "Highlighted items will be removed. Click a highlight to keep it."
                : "This is exactly what the cleaned PDF contains."}
            </p>
          </div>
          {leftovers.length > 0 ? (
            <Alert variant="destructive">
              <AlertTitle>Still found in the cleaned file</AlertTitle>
              <AlertDescription>{leftovers.join(", ")}</AlertDescription>
            </Alert>
          ) : null}
          <div
            className="-mx-1 min-h-0 flex-1 px-1 lg:overflow-y-auto"
            data-testid="cv-view"
          >
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-1">
              {analysis.pages.map((p, i) =>
                view === "detections" ? (
                  <PagePreview
                    key={`o${String(i)}`}
                    pageIndex={i}
                    width={p.width}
                    height={p.height}
                    image={{
                      data: originals[i]?.data,
                      isPending: originals[i]?.isPending ?? true,
                    }}
                    detections={analysis.detections.filter((d) => d.page === i)}
                    isEnabled={(d) => isEnabled(file, d)}
                    onToggle={(d) => {
                      setToggle(file.id, [d.id], !isEnabled(file, d))
                    }}
                    highlighted={hovered}
                  />
                ) : (
                  <PagePreview
                    key={`c${String(i)}`}
                    pageIndex={i}
                    width={p.width}
                    height={p.height}
                    image={{ data: cleanedPages[i]?.data, isPending: true }}
                  />
                )
              )}
            </div>
          </div>
        </section>

        <aside
          className="flex min-h-0 flex-col p-px"
          data-testid="review-sidebar"
        >
          <Card className="min-h-0">
            <CardHeader>
              <CardTitle>Removed items</CardTitle>
              {categories.length > 0 ? (
                <CardAction>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      storeGroupsChoice(allOpen ? "collapsed" : "expanded")
                      setOpenGroups(allOpen ? new Set() : new Set(categories))
                    }}
                  >
                    <HugeiconsIcon
                      icon={allOpen ? ArrowUp01Icon : ArrowDown01Icon}
                      strokeWidth={2}
                      data-icon="inline-start"
                    />
                    {allOpen ? "Collapse all" : "Expand all"}
                  </Button>
                </CardAction>
              ) : null}
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
              <NameEditor
                fileId={file.id}
                name={analysis.name}
                overridden={file.nameOverride !== null}
              />
              <Separator />
              {/* pb-1 leaves room for the checkboxes' enlarged hit areas, which would otherwise overflow by a few px. */}
              <div
                className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1"
                data-testid="removed-items"
              >
                <DetectionList
                  file={file}
                  analysis={analysis}
                  onHover={setHovered}
                  open={openGroups}
                  onOpenChange={(category, open) => {
                    setOpenGroups((prev) => {
                      const next = new Set(prev)
                      if (open) next.add(category)
                      else next.delete(category)
                      return next
                    })
                  }}
                />
              </div>
              {analysis.links.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {analysis.links.length} hyperlink
                  {analysis.links.length === 1 ? "" : "s"} will be removed,
                  along with the document metadata.
                </p>
              ) : null}
              <Separator />
              <CustomTermsForm fileId={file.id} terms={file.customTerms} />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
