import "fake-indexeddb/auto"

import { openDB } from "idb"
import { describe, expect, it } from "vitest"

import {
  addFiles,
  createProject,
  deleteFile,
  deleteProject,
  getProject,
  listProjects,
  updateFile,
  updateProject,
} from "@/features/projects/db"
import type { StoredFileWithBytes } from "@/features/projects/db"
import { formatBytes } from "@/lib/format-bytes"

function storedFile(
  projectId: string,
  fileName: string,
  bytes: number[],
  addedAt: number
): StoredFileWithBytes {
  return {
    id: crypto.randomUUID(),
    projectId,
    fileName,
    code: fileName.slice(0, 6).toUpperCase(),
    addedAt,
    nameOverride: null,
    customTerms: [],
    toggles: {},
    blob: new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  }
}

async function bytesOf(blob: Blob): Promise<number[]> {
  return [...new Uint8Array(await blob.arrayBuffer())]
}

describe("projects storage", () => {
  it("creates a project and reads it back with no files", async () => {
    const project = await createProject({ name: "Hiring round", prefix: "TAL" })
    const loaded = await getProject(project.id)
    expect(loaded?.project).toEqual(project)
    expect(loaded?.files).toEqual([])
  })

  it("returns undefined for an unknown project", async () => {
    expect(await getProject("missing")).toBeUndefined()
  })

  it("stores files with their original bytes, in upload order", async () => {
    const project = await createProject({ name: "Files", prefix: "" })
    const second = storedFile(project.id, "b.pdf", [4, 5], 2)
    const first = storedFile(project.id, "a.pdf", [1, 2, 3], 1)
    await addFiles([second, first])

    const loaded = await getProject(project.id)
    expect(loaded?.files.map((f) => f.fileName)).toEqual(["a.pdf", "b.pdf"])
    const [a, b] = loaded?.files ?? []
    if (!a || !b) throw new Error("files missing")
    expect(await bytesOf(a.blob)).toEqual([1, 2, 3])
    expect(await bytesOf(b.blob)).toEqual([4, 5])
    expect(a.code).toBe(first.code)
  })

  it("keeps review choices", async () => {
    const project = await createProject({ name: "Choices", prefix: "" })
    const file = storedFile(project.id, "cv.pdf", [1], 1)
    await addFiles([file])
    await updateFile(file.id, { toggles: { d1: false } })
    await updateFile(file.id, {
      nameOverride: { first: "Jon", others: ["Doe"] },
      customTerms: ["ACME"],
    })

    const [loaded] = (await getProject(project.id))?.files ?? []
    expect(loaded?.toggles).toEqual({ d1: false })
    expect(loaded?.nameOverride).toEqual({ first: "Jon", others: ["Doe"] })
    expect(loaded?.customTerms).toEqual(["ACME"])
    expect(await bytesOf(loaded?.blob ?? new Blob())).toEqual([1])
  })

  it("renames and changes the prefix, bumping updatedAt", async () => {
    const project = await createProject({ name: "Old", prefix: "" })
    await new Promise((r) => setTimeout(r, 5))
    await updateProject(project.id, { name: "New", prefix: "ENG" })
    const loaded = (await getProject(project.id))?.project
    expect(loaded?.name).toBe("New")
    expect(loaded?.prefix).toBe("ENG")
    expect(loaded?.createdAt).toBe(project.createdAt)
    expect(loaded?.updatedAt).toBeGreaterThan(project.updatedAt)
  })

  it("lists projects newest first with file counts", async () => {
    const older = await createProject({ name: "Older", prefix: "" })
    await new Promise((r) => setTimeout(r, 5))
    const newer = await createProject({ name: "Newer", prefix: "" })
    await addFiles([
      storedFile(newer.id, "x.pdf", [1], 1),
      storedFile(newer.id, "y.pdf", [2], 2),
    ])

    const list = await listProjects()
    const ids = list.map((p) => p.id)
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id))
    expect(list.find((p) => p.id === newer.id)?.fileCount).toBe(2)
    expect(list.find((p) => p.id === older.id)?.fileCount).toBe(0)
  })

  it("deletes a single file and leaves the rest", async () => {
    const project = await createProject({ name: "Delete file", prefix: "" })
    const keep = storedFile(project.id, "keep.pdf", [1], 1)
    const drop = storedFile(project.id, "drop.pdf", [2], 2)
    await addFiles([keep, drop])
    await deleteFile(drop.id)
    expect((await getProject(project.id))?.files.map((f) => f.id)).toEqual([
      keep.id,
    ])
  })

  it("deletes a project with all its files, leaving other projects alone", async () => {
    const doomed = await createProject({ name: "Doomed", prefix: "" })
    const other = await createProject({ name: "Other", prefix: "" })
    await addFiles([
      storedFile(doomed.id, "a.pdf", [1], 1),
      storedFile(other.id, "b.pdf", [2], 1),
    ])

    await deleteProject(doomed.id)
    expect(await getProject(doomed.id)).toBeUndefined()
    expect((await listProjects()).some((p) => p.id === doomed.id)).toBe(false)
    expect((await getProject(other.id))?.files).toHaveLength(1)
  })

  it("sums the stored PDF sizes per project, plus a little for the records", async () => {
    const project = await createProject({ name: "Sized", prefix: "" })
    const empty = await createProject({ name: "Empty", prefix: "" })
    await addFiles([
      storedFile(
        project.id,
        "a.pdf",
        Array.from({ length: 3000 }, () => 1),
        1
      ),
      storedFile(
        project.id,
        "b.pdf",
        Array.from({ length: 2000 }, () => 2),
        2
      ),
    ])

    const list = await listProjects()
    const sized = list.find((p) => p.id === project.id)?.bytes ?? 0
    const bare = list.find((p) => p.id === empty.id)?.bytes ?? 0
    expect(sized).toBeGreaterThan(5000)
    expect(sized).toBeLessThan(6000)
    expect(bare).toBeGreaterThan(0)
    expect(bare).toBeLessThan(500)
    expect((await getProject(project.id))?.files.map((f) => f.size)).toEqual([
      3000, 2000,
    ])
  })

  it("falls back to the blob's size for files stored without one", async () => {
    const project = await createProject({ name: "Old record", prefix: "" })
    const { blob, ...meta } = storedFile(
      project.id,
      "old.pdf",
      Array.from({ length: 4000 }, () => 3),
      1
    )
    const raw = await openDB("anonymize-cv", 1)
    const tx = raw.transaction(["files", "blobs"], "readwrite")
    await Promise.all([
      tx.objectStore("files").add(meta),
      tx.objectStore("blobs").add(blob, meta.id),
    ])
    await tx.done
    raw.close()

    const bytes =
      (await listProjects()).find((p) => p.id === project.id)?.bytes ?? 0
    expect(bytes).toBeGreaterThan(4000)
    expect(bytes).toBeLessThan(5000)
  })
})

describe("formatBytes", () => {
  it.each([
    [0, "0 B"],
    [-5, "0 B"],
    [Number.NaN, "0 B"],
    [999, "999 B"],
    [1000, "1 KB"],
    [1234, "1.2 KB"],
    [9960, "10 KB"],
    [340_000, "340 KB"],
    [999_600, "1 MB"],
    [1_234_567, "1.2 MB"],
    [25_000_000, "25 MB"],
    [3_500_000_000, "3.5 GB"],
  ])("%d -> %s", (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text)
  })
})
