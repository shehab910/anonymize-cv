import { createStore } from "@tanstack/react-store"
import { toast } from "sonner"

import type { NameOverride } from "@/core/detect"
import { contentCode } from "@/core/naming"
import type { ExtractedDoc } from "@/core/types"
import * as db from "@/features/projects/db"
import type { FileChoices, Project, ReviewState } from "@/features/projects/db"
import { pdf } from "@/lib/pdf-client"

type CvStatus = "reading" | "ready" | "error"

export interface CvFile extends FileChoices, ReviewState {
  id: string
  fileName: string
  bytes: Uint8Array
  /** Short hash of the original bytes; part of both output names. */
  code: string
  addedAt: number
  status: CvStatus
  error?: string
  /** Not stored: extraction runs again in the worker whenever a project is opened. */
  extracted?: ExtractedDoc
}

/** The open project. Every change is written through to IndexedDB. */
export interface CvState {
  project: Project | null
  files: CvFile[]
  prefix: string
}

const PREFIX_KEY = "cv-redactor:prefix"

/** New projects start with the prefix used last. */
function lastUsedPrefix(): string {
  try {
    return localStorage.getItem(PREFIX_KEY) ?? ""
  } catch {
    return ""
  }
}

export const cvStore = createStore<CvState>({ project: null, files: [], prefix: "" })

/** Writes in the background; a failure is shown instead of silently losing the change. */
function persist(write: Promise<void>) {
  write.catch((error: unknown) => {
    toast.error("Could not save your changes in this browser", {
      description: error instanceof Error ? error.message : String(error),
    })
  })
}

function update(id: string, change: (file: CvFile) => Partial<CvFile>) {
  cvStore.setState((s) => ({
    ...s,
    files: s.files.map((f) => (f.id === id ? { ...f, ...change(f) } : f)),
  }))
}

function choices(id: string): FileChoices | undefined {
  const file = cvStore.state.files.find((f) => f.id === id)
  return file ? { nameOverride: file.nameOverride, customTerms: file.customTerms, toggles: file.toggles } : undefined
}

/** Changes a file's review choices in memory and in the database. */
function updateChoices(id: string, change: (file: CvFile) => Partial<FileChoices>) {
  update(id, change)
  const next = choices(id)
  if (next) persist(db.updateFile(id, next))
}

async function extractAll(files: readonly CvFile[]) {
  await Promise.all(
    files.map(async (f) => {
      try {
        const extracted = await pdf.extract(f.bytes)
        update(f.id, () => ({ status: "ready", extracted }))
      } catch (error) {
        update(f.id, () => ({
          status: "error",
          error: error instanceof Error ? error.message : "Could not read this PDF",
        }))
      }
    }),
  )
}

let opening: { id: string; promise: Promise<boolean> } | null = null

/** Loads a project into the store (once) and starts reading its PDFs. False if it doesn't exist. */
export function openProject(id: string): Promise<boolean> {
  if (cvStore.state.project?.id === id) return Promise.resolve(true)
  if (opening?.id === id) return opening.promise
  const promise = (async () => {
    try {
      const stored = await db.getProject(id)
      if (!stored) return false
      const files = await Promise.all(
        stored.files.map(async ({ blob, projectId: _projectId, ...meta }): Promise<CvFile> => ({
          ...meta,
          bytes: new Uint8Array(await blob.arrayBuffer()),
          status: "reading",
        })),
      )
      cvStore.setState(() => ({ project: stored.project, files, prefix: stored.project.prefix }))
      void extractAll(files)
      return true
    } finally {
      opening = null
    }
  })()
  opening = { id, promise }
  return promise
}

const DEFAULT_PROJECT_NAME = "Untitled project"

export async function createProject(name = DEFAULT_PROJECT_NAME): Promise<Project> {
  void db.requestPersistence()
  return db.createProject({ name, prefix: lastUsedPrefix() })
}

export async function deleteProject(id: string): Promise<void> {
  await db.deleteProject(id)
  if (cvStore.state.project?.id === id) cvStore.setState(() => ({ project: null, files: [], prefix: "" }))
}

export function renameProject(input: string) {
  const name = input.trim() || DEFAULT_PROJECT_NAME
  const { project } = cvStore.state
  if (!project || project.name === name) return
  cvStore.setState((s) => ({ ...s, project: { ...project, name } }))
  persist(db.updateProject(project.id, { name }))
}

function isPdf(bytes: Uint8Array): boolean {
  // "%PDF" may be preceded by junk in the first 1 KB.
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024))
  return head.includes("%PDF-")
}

export interface AddResult {
  added: number
  duplicates: string[]
  rejected: string[]
}

/** Adds PDFs to the open project. They are stored before they show up, so a reload keeps them. */
export async function addFiles(files: readonly File[]): Promise<AddResult> {
  const { project } = cvStore.state
  if (!project) throw new Error("No project is open")
  const result: AddResult = { added: 0, duplicates: [], rejected: [] }
  const fresh: CvFile[] = []
  const now = Date.now()
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isPdf(bytes)) {
      result.rejected.push(file.name)
      continue
    }
    const code = await contentCode(bytes)
    const known = [...cvStore.state.files, ...fresh].some((f) => f.code === code)
    if (known) {
      result.duplicates.push(file.name)
      continue
    }
    fresh.push({
      id: crypto.randomUUID(),
      fileName: file.name,
      bytes,
      code,
      addedAt: now + fresh.length,
      status: "reading",
      nameOverride: null,
      customTerms: [],
      toggles: {},
      reviewed: false,
      reviewedAt: null,
    })
  }
  result.added = fresh.length
  if (fresh.length === 0) return result

  void db.requestPersistence()
  await db.addFiles(
    fresh.map((f) => ({
      id: f.id,
      projectId: project.id,
      fileName: f.fileName,
      code: f.code,
      addedAt: f.addedAt,
      nameOverride: f.nameOverride,
      customTerms: f.customTerms,
      toggles: f.toggles,
      reviewed: f.reviewed,
      reviewedAt: f.reviewedAt,
      blob: new Blob([f.bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }),
    })),
  )
  // The user may have switched projects while the files were being stored.
  if (cvStore.state.project?.id !== project.id) return result
  cvStore.setState((s) => ({ ...s, files: [...s.files, ...fresh] }))
  await extractAll(fresh)
  return result
}

export async function removeFile(id: string): Promise<void> {
  await db.deleteFile(id)
  cvStore.setState((s) => ({ ...s, files: s.files.filter((f) => f.id !== id) }))
}

export async function removeAllFiles(): Promise<void> {
  const ids = cvStore.state.files.map((f) => f.id)
  for (const id of ids) await db.deleteFile(id)
  cvStore.setState((s) => ({ ...s, files: s.files.filter((f) => !ids.includes(f.id)) }))
}

export function setPrefix(prefix: string) {
  try {
    localStorage.setItem(PREFIX_KEY, prefix)
  } catch {
    // Private mode: new projects just start without a prefix.
  }
  const { project } = cvStore.state
  if (!project || project.prefix === prefix) return
  cvStore.setState((s) => ({ ...s, prefix, project: { ...project, prefix } }))
  persist(db.updateProject(project.id, { prefix }))
}

export function setToggle(id: string, detectionIds: readonly string[], enabled: boolean) {
  updateChoices(id, (f) => ({
    toggles: { ...f.toggles, ...Object.fromEntries(detectionIds.map((d) => [d, enabled])) },
  }))
}

export function setNameOverride(id: string, nameOverride: NameOverride | null) {
  updateChoices(id, () => ({ nameOverride }))
}

export function addCustomTerm(id: string, term: string) {
  updateChoices(id, (f) => ({ customTerms: f.customTerms.includes(term) ? f.customTerms : [...f.customTerms, term] }))
}

export function removeCustomTerm(id: string, term: string) {
  updateChoices(id, (f) => ({ customTerms: f.customTerms.filter((t) => t !== term) }))
}

/** Marks a CV reviewed or not. Idempotent: marking a reviewed CV again only refreshes its time. */
export function setReviewed(id: string, reviewed: boolean) {
  const state: ReviewState = { reviewed, reviewedAt: reviewed ? Date.now() : null }
  update(id, () => state)
  persist(db.updateFile(id, state))
}

/** The first CV in project order that isn't reviewed yet. */
export function firstUnreviewed(files: readonly CvFile[]): CvFile | undefined {
  return files.find((f) => !f.reviewed)
}

export function reviewedCount(files: readonly CvFile[]): number {
  return files.filter((f) => f.reviewed).length
}
