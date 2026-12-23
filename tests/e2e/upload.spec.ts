import { expect, test } from "@playwright/test"

import { openDefaultProject, standardFixture, uploadCv } from "./fixtures"

test("an uploaded CV gets a row with the first name and content code", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)

  const row = page.getByTestId("cv-row")
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(cv.fileName)
  await expect(row).toContainText(`Jonathan-${cv.code}.pdf`)
  await expect(row.getByRole("link", { name: "Review" })).toBeVisible()
})

test("the prefix is added to the new file name", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await expect(page.getByTestId("cv-row")).toContainText(`Jonathan-${cv.code}.pdf`)

  await page.getByLabel("File name prefix (optional)").fill("TAL")
  await expect(page.getByTestId("cv-row")).toContainText(`TAL-Jonathan-${cv.code}.pdf`)
})
