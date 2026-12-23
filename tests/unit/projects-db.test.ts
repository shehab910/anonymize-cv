import "fake-indexeddb/auto"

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

function storedFile(projectId: string, fileName: string, bytes: number[], addedAt: number): StoredFileWithBytes {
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
    await updateFile(file.id, { nameOverride: { first: "Jon", others: ["Doe"] }, customTerms: ["ACME"] })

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
    await addFiles([storedFile(newer.id, "x.pdf", [1], 1), storedFile(newer.id, "y.pdf", [2], 2)])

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
    expect((await getProject(project.id))?.files.map((f) => f.id)).toEqual([keep.id])
  })

  it("deletes a project with all its files, leaving other projects alone", async () => {
    const doomed = await createProject({ name: "Doomed", prefix: "" })
    const other = await createProject({ name: "Other", prefix: "" })
    await addFiles([storedFile(doomed.id, "a.pdf", [1], 1), storedFile(other.id, "b.pdf", [2], 1)])

    await deleteProject(doomed.id)
    expect(await getProject(doomed.id)).toBeUndefined()
    expect((await listProjects()).some((p) => p.id === doomed.id)).toBe(false)
    expect((await getProject(other.id))?.files).toHaveLength(1)
  })
})
