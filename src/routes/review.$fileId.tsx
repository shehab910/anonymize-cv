import { ArrowLeft01Icon, ArrowRight01Icon, CheckmarkCircle02Icon, Download04Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useQueries, useQuery } from "@tanstack/react-query"
import { Link, Navigate, createFileRoute } from "@tanstack/react-router"
import { useSelector } from "@tanstack/react-store"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { analyze, isEnabled, outputBaseName, redactionInput } from "@/features/cv/analysis"
import { CustomTermsForm } from "@/features/cv/components/custom-terms-form"
import { DetectionList } from "@/features/cv/components/detection-list"
import { NameForm } from "@/features/cv/components/name-form"
import { PagePreview } from "@/features/cv/components/page-preview"
import { isAbort, pickSaveTarget } from "@/features/cv/export"
import { originalPageQuery, redactedPageQuery, redactedQuery } from "@/features/cv/queries"
import { cvStore, setToggle } from "@/features/cv/store"
import type { CvFile } from "@/features/cv/store"
import type { RedactionInput } from "@/core/types"
import { pdf } from "@/lib/pdf-client"

export const Route = createFileRoute("/review/$fileId")({ component: ReviewPage })

function ReviewPage() {
  const { fileId } = Route.useParams()
  const files = useSelector(cvStore, (s) => s.files)
  const index = files.findIndex((f) => f.id === fileId)
  const file = files[index]

  // Files live only in memory: after a reload there is nothing to review.
  if (!file || file.status !== "ready") return <Navigate to="/" />

  return <Review key={file.id} file={file} prev={files[index - 1]} next={files[index + 1]} position={index + 1} total={files.length} />
}

type View = "detections" | "cleaned"

const EMPTY_INPUT: RedactionInput = { detections: [], kept: [], name: { first: "", others: [], source: "none" }, title: "" }

interface ReviewProps {
  file: CvFile
  prev: CvFile | undefined
  next: CvFile | undefined
  position: number
  total: number
}

function Review({ file, prev, next, position, total }: ReviewProps) {
  const prefix = useSelector(cvStore, (s) => s.prefix)
  const [view, setView] = useState<View>("detections")
  const [hovered, setHovered] = useState<string | null>(null)
  const analysis = analyze(file)
  const input = useMemo(() => (analysis ? redactionInput(prefix, file, analysis) : null), [analysis, file, prefix])
  const baseName = outputBaseName(prefix, file, analysis)

  const originals = useQueries({
    queries: (analysis?.pages ?? []).map((_, i) => originalPageQuery(file, i)),
  })
  const redactedOptions = redactedQuery(file, input ?? EMPTY_INPUT)
  const redacted = useQuery({ ...redactedOptions, enabled: input !== null })
  const cleanedPages = useQueries({
    queries: (analysis?.pages ?? []).map((_, i) => ({
      ...redactedPageQuery(file, redacted.data?.bytes, redactedOptions.queryKey, i),
      enabled: view === "cleaned" && redacted.data !== undefined,
    })),
  })

  if (!analysis || !input) return null

  const save = async (kind: "redacted" | "original") => {
    try {
      // Pick the destination first: the dialog only opens while handling the click.
      const target = await pickSaveTarget(`${baseName}.pdf`, "application/pdf", "PDF document")
      const bytes = kind === "original" ? file.bytes : (redacted.data ?? (await pdf.redact(file.bytes, input))).bytes
      await target.write(bytes)
      toast.success(`Saved ${target.label ?? `${baseName}.pdf`}`)
    } catch (error) {
      if (!isAbort(error)) toast.error("Could not save", { description: error instanceof Error ? error.message : String(error) })
    }
  }

  const leftovers = redacted.data?.leftovers ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} data-icon="inline-start" />
          All CVs
        </Link>
        <Separator orientation="vertical" className="h-5" />
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate font-mono text-sm font-medium" data-testid="output-name">
            {baseName}.pdf
          </h1>
          <p className="truncate text-xs text-muted-foreground">from {file.fileName}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {position} of {total}
          </span>
          <ButtonGroup>
            {prev ? (
              <Link to="/review/$fileId" params={{ fileId: prev.id }} className={buttonVariants({ variant: "outline", size: "icon-sm" })} aria-label="Previous CV">
                <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
              </Link>
            ) : (
              <Button variant="outline" size="icon-sm" disabled aria-label="Previous CV">
                <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
              </Button>
            )}
            {next ? (
              <Link to="/review/$fileId" params={{ fileId: next.id }} className={buttonVariants({ variant: "outline", size: "icon-sm" })} aria-label="Next CV">
                <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} />
              </Link>
            ) : (
              <Button variant="outline" size="icon-sm" disabled aria-label="Next CV">
                <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} />
              </Button>
            )}
          </ButtonGroup>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="flex flex-col gap-3" aria-label="Preview">
          <ButtonGroup aria-label="Preview mode">
            <Button variant={view === "detections" ? "default" : "outline"} aria-pressed={view === "detections"} onClick={() => { setView("detections") }}>
              Original with highlights
            </Button>
            <Button variant={view === "cleaned" ? "default" : "outline"} aria-pressed={view === "cleaned"} onClick={() => { setView("cleaned") }}>
              Cleaned result
            </Button>
          </ButtonGroup>
          <p className="text-xs text-muted-foreground">
            {view === "detections"
              ? "Highlighted items will be removed. Click a highlight to keep it."
              : "This is exactly what the cleaned PDF contains."}
          </p>
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
            {analysis.pages.map((p, i) =>
              view === "detections" ? (
                <PagePreview
                  key={`o${String(i)}`}
                  pageIndex={i}
                  width={p.width}
                  height={p.height}
                  image={{ data: originals[i]?.data, isPending: originals[i]?.isPending ?? true }}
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
              ),
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-4 p-px *:shrink-0 lg:sticky lg:top-4 lg:max-h-[calc(100svh-2rem)] lg:self-start lg:overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle>Save</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {redacted.isPending ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Spinner /> Checking the cleaned file…
                </p>
              ) : leftovers.length > 0 ? (
                <Alert variant="destructive">
                  <AlertTitle>Still found in the cleaned file</AlertTitle>
                  <AlertDescription>{leftovers.join(", ")}</AlertDescription>
                </Alert>
              ) : (
                <p className="flex items-center gap-2 text-xs text-muted-foreground" data-testid="verified">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} className="size-4 text-emerald-600" />
                  Verified: no emails, phones, IDs, links or surname left.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void save("redacted")}>
                  <HugeiconsIcon icon={Download04Icon} strokeWidth={2} data-icon="inline-start" />
                  Save cleaned PDF…
                </Button>
                <Button variant="outline" onClick={() => void save("original")}>
                  Save renamed original…
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Name</CardTitle>
            </CardHeader>
            <CardContent>
              <NameForm fileId={file.id} name={analysis.name} overridden={file.nameOverride !== null} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Removed items</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <DetectionList file={file} analysis={analysis} onHover={setHovered} />
              {analysis.links.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {analysis.links.length} hyperlink{analysis.links.length === 1 ? "" : "s"} will be removed, along with the
                  document metadata.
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
