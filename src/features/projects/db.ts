import { openDB } from "idb"
import type { DBSchema, IDBPDatabase, IDBPObjectStore, StoreNames } from "idb"

import type { NameOverride } from "@/core/detect"

/**
 * Projects live in this browser's IndexedDB and nowhere else. Nothing here deletes data on its own:
 * only `deleteProject` and `deleteFile` remove anything, and the UI calls them after a confirm.
 */

export interface Project {
  id: string
  name: string
  /** Epoch milliseconds. */
  createdAt: number
  updatedAt: number
  prefix: string
}

export interface ProjectSummary extends Project {
  fileCount: number
  /** Roughly what the project takes in this browser: its original PDFs plus their records. */
  bytes: number
  /** How many of its CVs are marked reviewed. */
  reviewedCount: number
}

/** Whether someone has gone through a CV. Changing its choices afterwards keeps it reviewed. */
export interface ReviewState {
  reviewed: boolean
  /** Epoch milliseconds of the last time it was marked reviewed; null while it isn't. */
  reviewedAt: number | null
}

/** The review choices for one CV: everything the user can change after upload. */
export interface FileChoices {
  nameOverride: NameOverride | null
  customTerms: string[]
  /** Detection id -> enabled. Missing ids use the detection's default. */
  toggles: Record<string, boolean>
}

interface StoredFile extends FileChoices {
  id: string
  projectId: string
  fileName: string
  /** Short hash of the original bytes. */
  code: string
  /** Keeps upload order. */
  addedAt: number
  /** Byte size of the original PDF. Set by `addFiles`; missing on files stored before it existed. */
  size?: number
  /** Missing on files stored before review tracking existed: those count as not reviewed. */
  reviewed?: boolean
  reviewedAt?: number | null
}

export interface StoredFileWithBytes extends StoredFile {
  /** The original PDF, untouched. */
  blob: Blob
}

/** A loaded file: review state is always present, whatever the record's age. */
export type LoadedFile = StoredFileWithBytes & ReviewState

function reviewState(file: StoredFile): ReviewState {
  const reviewed = file.reviewed === true
  return { reviewed, reviewedAt: reviewed ? (file.reviewedAt ?? null) : null }
}

interface Schema extends DBSchema {
  projects: { key: string; value: Project }
  files: { key: string; value: StoredFile; indexes: { byProject: string } }
  /** Kept apart from `files` so saving a toggle doesn't rewrite megabytes of PDF. */
  blobs: { key: string; value: Blob }
}

const DB_NAME = "anonymize-cv"
const DB_VERSION = 1

let connection: Promise<IDBPDatabase<Schema>> | null = null

function db(): Promise<IDBPDatabase<Schema>> {
  connection ??= openDB<Schema>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore("projects", { keyPath: "id" })
      database
        .createObjectStore("files", { keyPath: "id" })
        .createIndex("byProject", "projectId")
      database.createObjectStore("blobs")
    },
  })
  return connection
}

/** Newest activity first. */
export async function listProjects(): Promise<ProjectSummary[]> {
  const database = await db()
  const tx = database.transaction(["projects", "files", "blobs"])
  const projects = await tx.objectStore("projects").getAll()
  const index = tx.objectStore("files").index("byProject")
  const blobs = tx.objectStore("blobs")
  const summaries = await Promise.all(
    projects.map(async (p) => {
      const files = await index.getAll(p.id)
      const sizes = await Promise.all(
        // Older records lack `size`; a Blob's size is known without reading its bytes.
        files.map(
          async (f) =>
            (f.size ?? (await blobs.get(f.id))?.size ?? 0) +
            JSON.stringify(f).length
        )
      )
      return {
        ...p,
        fileCount: files.length,
        bytes: sizes.reduce((sum, n) => sum + n, JSON.stringify(p).length),
        reviewedCount: files.filter((f) => reviewState(f).reviewed).length,
      }
    })
  )
  await tx.done
  return summaries.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getProject(
  id: string
): Promise<{ project: Project; files: LoadedFile[] } | undefined> {
  const database = await db()
  const tx = database.transaction(["projects", "files", "blobs"])
  const project = await tx.objectStore("projects").get(id)
  if (!project) return undefined
  const metas = await tx.objectStore("files").index("byProject").getAll(id)
  const blobs = tx.objectStore("blobs")
  const files = await Promise.all(
    metas.map(async (meta) => {
      const blob = await blobs.get(meta.id)
      return blob ? { ...meta, ...reviewState(meta), blob } : null
    })
  )
  await tx.done
  return {
    project,
    files: files
      .filter((f) => f !== null)
      .sort((a, b) => a.addedAt - b.addedAt),
  }
}

export async function createProject(
  init: Pick<Project, "name" | "prefix">
): Promise<Project> {
  const now = Date.now()
  const project: Project = {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    ...init,
  }
  await (await db()).add("projects", project)
  return project
}

export async function updateProject(
  id: string,
  change: Partial<Pick<Project, "name" | "prefix">>
): Promise<void> {
  const database = await db()
  const tx = database.transaction("projects", "readwrite")
  const project = await tx.store.get(id)
  if (project)
    await tx.store.put({ ...project, ...change, updatedAt: Date.now() })
  await tx.done
}

/** Removes the project and every file in it. */
export async function deleteProject(id: string): Promise<void> {
  const database = await db()
  const tx = database.transaction(["projects", "files", "blobs"], "readwrite")
  const fileIds = await tx
    .objectStore("files")
    .index("byProject")
    .getAllKeys(id)
  await Promise.all([
    tx.objectStore("projects").delete(id),
    ...fileIds.flatMap((fileId) => [
      tx.objectStore("files").delete(fileId),
      tx.objectStore("blobs").delete(fileId),
    ]),
  ])
  await tx.done
}

type ProjectStore = IDBPObjectStore<
  Schema,
  ArrayLike<StoreNames<Schema>>,
  "projects",
  "readwrite"
>

/** Marks the project as changed now. */
async function touch(store: ProjectStore, projectId: string) {
  const project = await store.get(projectId)
  if (project) await store.put({ ...project, updatedAt: Date.now() })
}

export async function addFiles(
  files: readonly StoredFileWithBytes[]
): Promise<void> {
  if (files.length === 0) return
  const database = await db()
  const tx = database.transaction(["projects", "files", "blobs"], "readwrite")
  const projectIds = new Set<string>()
  await Promise.all(
    files.flatMap(({ blob, ...meta }) => {
      projectIds.add(meta.projectId)
      return [
        tx.objectStore("files").add({ ...meta, size: blob.size }),
        tx.objectStore("blobs").add(blob, meta.id),
      ]
    })
  )
  await Promise.all(
    [...projectIds].map((id) => touch(tx.objectStore("projects"), id))
  )
  await tx.done
}

/** Changes a file's choices and/or review state; whatever isn't in `change` is kept. */
export async function updateFile(
  id: string,
  change: Partial<FileChoices & ReviewState>
): Promise<void> {
  const database = await db()
  const tx = database.transaction(["projects", "files"], "readwrite")
  const file = await tx.objectStore("files").get(id)
  if (file) {
    await tx.objectStore("files").put({ ...file, ...change })
    await touch(tx.objectStore("projects"), file.projectId)
  }
  await tx.done
}

export async function deleteFile(id: string): Promise<void> {
  const database = await db()
  const tx = database.transaction(["projects", "files", "blobs"], "readwrite")
  const file = await tx.objectStore("files").get(id)
  await Promise.all([
    tx.objectStore("files").delete(id),
    tx.objectStore("blobs").delete(id),
  ])
  if (file) await touch(tx.objectStore("projects"), file.projectId)
  await tx.done
}

/** Asks the browser not to evict this site's storage under pressure. Safe to call repeatedly. */
export async function requestPersistence(): Promise<void> {
  try {
    if (
      typeof navigator === "undefined" ||
      !("storage" in navigator) ||
      typeof navigator.storage.persist !== "function"
    )
      return
    if (await navigator.storage.persisted()) return
    await navigator.storage.persist()
  } catch {
    // Not supported or refused: data still stays until the browser needs the space.
  }
}
