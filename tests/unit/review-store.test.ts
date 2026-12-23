import "fake-indexeddb/auto"

import { openDB } from "idb"
import { beforeEach, describe, expect, it, vi } from "vitest"

import * as db from "@/features/projects/db"
import {
  addCustomTerm,
  addFiles,
  createProject,
  cvStore,
  firstUnreviewed,
  openProject,
  reviewedCount,
  setNameOverride,
  setReviewed,
  setToggle,
} from "@/features/cv/store"

// The store reads PDFs in a Web Worker; these tests only care about what gets stored.
vi.mock("@/lib/pdf-client", () => ({
  pdf: { extract: vi.fn(() => Promise.resolve({ pages: [] })) },
}))

function pdfFile(name: string): File {
  return new File([`%PDF-1.4 ${name} ${crypto.randomUUID()}`], name, { type: "application/pdf" })
}

/** Lets the store's background writes reach IndexedDB. */
async function settle() {
  await new Promise((r) => setTimeout(r, 20))
}

async function storedFiles(projectId: string) {
  return (await db.getProject(projectId))?.files ?? []
}

async function openFresh(names: string[]) {
  const project = await createProject("Review test")
  await openProject(project.id)
  await addFiles(names.map(pdfFile))
  return project
}

beforeEach(() => {
  cvStore.setState(() => ({ project: null, files: [], prefix: "" }))
})

describe("review state", () => {
  it("new CVs start not reviewed", async () => {
    const project = await openFresh(["a.pdf"])
    expect(cvStore.state.files.map((f) => f.reviewed)).toEqual([false])
    expect((await storedFiles(project.id)).map((f) => [f.reviewed, f.reviewedAt])).toEqual([[false, null]])
  })

  it("marking reviewed is stored with a time and survives reopening", async () => {
    const project = await openFresh(["a.pdf", "b.pdf"])
    const [a] = cvStore.state.files
    if (!a) throw new Error("file missing")
    const before = Date.now()
    setReviewed(a.id, true)
    expect(cvStore.state.files[0]?.reviewed).toBe(true)
    await settle()

    const [storedA, storedB] = await storedFiles(project.id)
    expect(storedA?.reviewed).toBe(true)
    expect(storedA?.reviewedAt).toBeGreaterThanOrEqual(before)
    expect(storedB?.reviewed).toBe(false)

    cvStore.setState(() => ({ project: null, files: [], prefix: "" }))
    await openProject(project.id)
    expect(cvStore.state.files.map((f) => f.reviewed)).toEqual([true, false])
  })

  it("marking again is harmless and unmarking clears the time", async () => {
    const project = await openFresh(["a.pdf"])
    const id = cvStore.state.files[0]?.id ?? ""
    setReviewed(id, true)
    setReviewed(id, true)
    expect(cvStore.state.files[0]?.reviewed).toBe(true)
    setReviewed(id, false)
    await settle()
    const [stored] = await storedFiles(project.id)
    expect(stored?.reviewed).toBe(false)
    expect(stored?.reviewedAt).toBeNull()
  })

  it("editing a reviewed CV keeps it reviewed", async () => {
    const project = await openFresh(["a.pdf"])
    const id = cvStore.state.files[0]?.id ?? ""
    setReviewed(id, true)
    setToggle(id, ["d1"], false)
    setNameOverride(id, { first: "Jon", others: ["Doe"] })
    addCustomTerm(id, "ACME")
    await settle()

    expect(cvStore.state.files[0]?.reviewed).toBe(true)
    const [stored] = await storedFiles(project.id)
    expect(stored?.reviewed).toBe(true)
    expect(stored?.toggles).toEqual({ d1: false })
    expect(stored?.customTerms).toEqual(["ACME"])
  })

  it("counts reviewed CVs and finds the first one left, in project order", async () => {
    await openFresh(["a.pdf", "b.pdf", "c.pdf"])
    const [a, b, c] = cvStore.state.files
    if (!a || !b || !c) throw new Error("files missing")
    expect(firstUnreviewed(cvStore.state.files)?.id).toBe(a.id)
    setReviewed(a.id, true)
    setReviewed(c.id, true)
    expect(reviewedCount(cvStore.state.files)).toBe(2)
    expect(firstUnreviewed(cvStore.state.files)?.id).toBe(b.id)
    setReviewed(b.id, true)
    expect(firstUnreviewed(cvStore.state.files)).toBeUndefined()
  })
})

describe("review state in storage", () => {
  it("records stored before review tracking count as not reviewed", async () => {
    const project = await db.createProject({ name: "Old", prefix: "" })
    const id = crypto.randomUUID()
    const raw = await openDB("anonymize-cv", 1)
    const tx = raw.transaction(["files", "blobs"], "readwrite")
    await Promise.all([
      tx.objectStore("files").add({
        id,
        projectId: project.id,
        fileName: "old.pdf",
        code: "OLD000",
        addedAt: 1,
        nameOverride: null,
        customTerms: [],
        toggles: {},
      }),
      tx.objectStore("blobs").add(new Blob([new Uint8Array([1])]), id),
    ])
    await tx.done
    raw.close()

    const [loaded] = await storedFiles(project.id)
    expect(loaded?.reviewed).toBe(false)
    expect(loaded?.reviewedAt).toBeNull()
    expect((await db.listProjects()).find((p) => p.id === project.id)?.reviewedCount).toBe(0)
  })

  it("lists how many CVs of each project are reviewed", async () => {
    const project = await openFresh(["a.pdf", "b.pdf", "c.pdf"])
    const [a, b] = cvStore.state.files
    if (!a || !b) throw new Error("files missing")
    setReviewed(a.id, true)
    setReviewed(b.id, true)
    await settle()
    const summary = (await db.listProjects()).find((p) => p.id === project.id)
    expect(summary?.fileCount).toBe(3)
    expect(summary?.reviewedCount).toBe(2)
  })
})
