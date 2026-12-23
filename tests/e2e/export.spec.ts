import { readFile } from "node:fs/promises"

import { expect, test } from "@playwright/test"
import { strFromU8, unzipSync } from "fflate"

import { plainText } from "../fixtures/make-cv"
import { openDefaultProject, standardFixture, uploadCv } from "./fixtures"

test.beforeEach(async ({ page }) => {
  // Without the File System Access pickers the app falls back to plain downloads.
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    delete w.showSaveFilePicker
    delete w.showDirectoryPicker
  })
})

test("without file pickers, the zip is downloaded with originals, cleaned copies and a mapping", async ({ page }) => {
  const cv = await standardFixture()
  const newName = `Jonathan-${cv.code}.pdf`
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await expect(page.getByTestId("cv-row")).toContainText(newName)

  await expect(page.getByRole("button", { name: "Save to folder…" })).toHaveCount(0)
  const downloadPromise = page.waitForEvent("download")
  await page.getByRole("button", { name: "Download zip" }).click()
  // The CV isn't reviewed: saving warns first, and "Save anyway" goes ahead.
  await page.getByRole("alertdialog").getByRole("button", { name: "Save anyway" }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe("cvs-redacted.zip")

  const entries = unzipSync(new Uint8Array(await readFile(await download.path())))
  expect(Object.keys(entries).sort()).toEqual(["mapping.csv", `original/${newName}`, `redacted/${newName}`])

  const original = entries[`original/${newName}`]
  const redacted = entries[`redacted/${newName}`]
  const mapping = entries["mapping.csv"]
  if (!original || !redacted || !mapping) throw new Error("zip entry missing")

  expect(Buffer.from(original).equals(Buffer.from(cv.bytes))).toBe(true)

  const csv = strFromU8(mapping).trim().split("\r\n")
  expect(csv[0]).toBe("new_name,original_file,items_removed,warnings")
  expect(csv).toHaveLength(2)
  const [name, originalFile, removed, warnings] = (csv[1] ?? "").split(",")
  expect(name).toBe(newName)
  expect(originalFile).toBe(cv.fileName)
  expect(Number(removed)).toBeGreaterThan(0)
  expect(warnings).toBe("")

  const text = plainText(redacted)
  expect(text).toContain("Jonathan")
  expect(text).not.toMatch(/Testperson|Michael/iu)
  expect(text).not.toContain("jonathan.testperson@example.com")
  expect(text).not.toContain("123 4567")
})
