import { ArrowDown01Icon, Download04Icon, FileZipIcon, FolderOpenIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useNavigate } from "@tanstack/react-router"
import { useSelector } from "@tanstack/react-store"
import { useState } from "react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { ConfirmDelete } from "@/features/projects/components/confirm-delete"

import {
  buildOutputs,
  buildZip,
  downloadAll,
  isAbort,
  pickFolder,
  pickSaveTarget,
  saveToFolder,
  supportsFolderPicker,
  supportsSavePicker,
  zipName,
} from "../export"
import type { OutputFile } from "../export"
import { cvStore, firstUnreviewed, removeAllFiles } from "../store"

type Action = "folder" | "zip" | "download-redacted" | "download-both"

function reportLeftovers(outputs: OutputFile[]) {
  const flagged = outputs.filter((o) => o.leftovers.length > 0)
  if (flagged.length > 0) {
    toast.warning(`${String(flagged.length)} file(s) may still contain contact details`, {
      description: flagged.map((o) => `${o.baseName}: ${o.leftovers.join(", ")}`).join("\n"),
      duration: 15_000,
    })
  }
}

export function ExportBar() {
  const files = useSelector(cvStore, (s) => s.files)
  const prefix = useSelector(cvStore, (s) => s.prefix)
  const [progress, setProgress] = useState<number | null>(null)
  const ready = files.filter((f) => f.status === "ready")
  const busy = progress !== null || files.some((f) => f.status === "reading")
  const canPickFolder = supportsFolderPicker()
  const projectId = useSelector(cvStore, (s) => s.project?.id)
  const navigate = useNavigate()
  /** The save the user asked for while some CVs aren't reviewed yet; the warning is open while set. */
  const [warned, setWarned] = useState<Action | null>(null)
  const unreviewed = files.filter((f) => !f.reviewed).length
  const nextUp = firstUnreviewed(files)

  /** Warns (doesn't block) when CVs aren't reviewed. The picker then opens from the "Save anyway" click. */
  function request(action: Action) {
    if (unreviewed > 0) setWarned(action)
    else void run(action)
  }

  async function run(action: Action) {
    setProgress(0)
    try {
      // Ask for the destination first: pickers only open while handling the click.
      const folder = action === "folder" ? await pickFolder() : null
      const zipTarget =
        action === "zip" ? await pickSaveTarget(zipName(prefix), "application/zip", "Zip archive") : null
      const outputs = await buildOutputs(files, prefix, (done, total) => {
        setProgress(Math.round((done / total) * 100))
      })
      if (folder) {
        const where = await saveToFolder(outputs, folder)
        toast.success(`Saved ${String(outputs.length)} CV(s) to “${where}”`, {
          description: "original/ and redacted/ share the same file names; mapping.csv links them to the old names.",
        })
      } else if (zipTarget) {
        await zipTarget.write(buildZip(outputs))
        toast.success(`Saved a zip with ${String(outputs.length)} CV(s)`, zipTarget.label ? { description: zipTarget.label } : undefined)
      } else {
        await downloadAll(outputs, action === "download-both" ? "both" : "redacted")
        toast.success(`Downloaded ${String(outputs.length)} CV(s)`)
      }
      reportLeftovers(outputs)
    } catch (error) {
      if (!isAbort(error)) {
        toast.error("Export failed", { description: error instanceof Error ? error.message : String(error) })
      }
    } finally {
      setProgress(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Save {ready.length} cleaned CV{ready.length === 1 ? "" : "s"}</CardTitle>
        <CardDescription>
          {canPickFolder
            ? "Pick a folder and the originals and cleaned copies are written into original/ and redacted/ with matching names."
            : "This browser can't write to a folder you pick. “Save as zip” asks where to save if your browser is set to “Always ask where to save files”."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2">
        {canPickFolder ? (
          <Button size="lg" disabled={busy || ready.length === 0} onClick={() => { request("folder") }}>
            <HugeiconsIcon icon={FolderOpenIcon} strokeWidth={2} data-icon="inline-start" />
            Save to folder…
          </Button>
        ) : null}
        <ButtonGroup>
          <Button
            size="lg"
            variant={canPickFolder ? "outline" : "default"}
            disabled={busy || ready.length === 0}
            onClick={() => { request("zip") }}
          >
            <HugeiconsIcon icon={FileZipIcon} strokeWidth={2} data-icon="inline-start" />
            {supportsSavePicker() ? "Save as zip…" : "Download zip"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-lg"
                  variant={canPickFolder ? "outline" : "default"}
                  disabled={busy || ready.length === 0}
                  aria-label="More save options"
                />
              }
            >
              <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={2} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem onClick={() => { request("download-redacted") }}>
                <HugeiconsIcon icon={Download04Icon} strokeWidth={2} />
                Download cleaned PDFs (no zip)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { request("download-both") }}>
                <HugeiconsIcon icon={Download04Icon} strokeWidth={2} />
                Download cleaned + renamed originals
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
        <ConfirmDelete
          trigger={
            <Button variant="ghost" size="lg" className="ml-auto" disabled={busy}>
              Delete all CVs
            </Button>
          }
          title={`Delete all ${String(files.length)} CV${files.length === 1 ? "" : "s"}?`}
          description="They are removed from this project and from this browser, with your review choices. The project itself stays. This can't be undone."
          confirmLabel="Delete all"
          onConfirm={removeAllFiles}
        />
        {progress !== null ? <Progress value={progress} className="basis-full" aria-label="Export progress" /> : null}
      </CardContent>
      <AlertDialog
        open={warned !== null}
        onOpenChange={(open) => {
          if (!open) setWarned(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {unreviewed === 1 ? "1 CV isn't reviewed yet" : `${String(unreviewed)} CVs aren't reviewed yet`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              You can save now, but it's worth a quick look at each CV first to check what gets removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="outline"
              onClick={() => {
                setWarned(null)
                if (nextUp && projectId)
                  void navigate({ to: "/p/$projectId/review/$fileId", params: { projectId, fileId: nextUp.id } })
              }}
            >
              Review them
            </Button>
            <Button
              onClick={() => {
                const action = warned
                setWarned(null)
                // Runs inside this click, so the save picker still gets the user's gesture.
                if (action) void run(action)
              }}
            >
              Save anyway
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
