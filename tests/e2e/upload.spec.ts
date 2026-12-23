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
  await expect(row.getByRole("link", { name: cv.fileName })).toBeVisible()
})

test("the prefix is added to the new file name", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await expect(page.getByTestId("cv-row")).toContainText(`Jonathan-${cv.code}.pdf`)

  await page.getByLabel("File name prefix (optional)").fill("TAL")
  await expect(page.getByTestId("cv-row")).toContainText(`TAL-Jonathan-${cv.code}.pdf`)
})

test("clicking a row opens its review, selecting text in it doesn't", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  const projectUrl = page.url()
  const newName = page.getByTestId("cv-row").getByText(`Jonathan-${cv.code}.pdf`)

  // Dragging across the new file name selects it and stays on the project.
  const box = await newName.boundingBox()
  if (!box) throw new Error("new file name not visible")
  await page.mouse.move(box.x + 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).not.toBe("")
  await expect(page).toHaveURL(projectUrl)

  // A plain click on the same text opens the review.
  await page.evaluate(() => window.getSelection()?.removeAllRanges())
  await newName.click()
  await expect(page).toHaveURL(/\/review\//u)
  await expect(page.getByTestId("output-name")).toContainText(`Jonathan-${cv.code}`)
})
