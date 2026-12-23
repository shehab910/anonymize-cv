import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"

import { contentCode } from "../../src/core/naming"
import { makeCv, standardCv } from "../fixtures/make-cv"

export interface FixtureCv {
  /** Name the file is uploaded under. */
  fileName: string
  bytes: Uint8Array
  /** The 6-character content code the app derives from the bytes. */
  code: string
}

/** Builds the synthetic CV in memory: nothing is written to disk. */
export async function standardFixture(fileName = "Jonathan Testperson CV.pdf"): Promise<FixtureCv> {
  const bytes = makeCv(standardCv)
  return { fileName, bytes, code: await contentCode(bytes) }
}

/** Same CV with different bytes (another author in the metadata), so it isn't a duplicate. */
export async function variantFixture(fileName: string, author: string): Promise<FixtureCv> {
  const bytes = makeCv({ ...standardCv, author })
  return { fileName, bytes, code: await contentCode(bytes) }
}

export async function uploadCvs(page: Page, cvs: readonly FixtureCv[]): Promise<void> {
  await page.getByTestId("file-input").setInputFiles(
    cvs.map((cv) => ({ name: cv.fileName, mimeType: "application/pdf", buffer: Buffer.from(cv.bytes) })),
  )
}

export async function uploadCv(page: Page, cv: FixtureCv): Promise<void> {
  await page.getByTestId("file-input").setInputFiles({
    name: cv.fileName,
    mimeType: "application/pdf",
    buffer: Buffer.from(cv.bytes),
  })
}

/** A fresh browser context has no projects, so the app opens a new default project. */
export async function openDefaultProject(page: Page): Promise<void> {
  await page.goto("/")
  await expect(page).toHaveURL(/\/p\/[^/]+$/u)
  await expect(page.getByLabel("Project name")).toHaveValue("Untitled project")
}
