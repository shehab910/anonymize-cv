import { expect, test } from "@playwright/test"

import { openDefaultProject, standardFixture, uploadCvs, variantFixture } from "./fixtures"

test("marking CVs reviewed moves through the project and is remembered", async ({ page }) => {
  const first = await standardFixture("First.pdf")
  const second = await variantFixture("Second.pdf", "Second author")
  await openDefaultProject(page)
  const projectUrl = page.url()
  await uploadCvs(page, [first, second])
  const rows = page.getByTestId("cv-row")
  await expect(rows).toHaveCount(2)
  await expect(rows.getByTestId("review-status")).toHaveText(["To review", "To review"])
  await expect(page.getByText("0 of 2 reviewed")).toBeVisible()

  await page.getByRole("link", { name: "Start review" }).click()
  await expect(page.getByTestId("output-name")).toContainText(first.code)
  await expect(page.getByTestId("review-status")).toHaveText("To review")
  await expect(page.getByText("0 of 2 reviewed")).toBeVisible()
  await page.getByRole("button", { name: "Mark reviewed & next" }).click()

  // Second CV: Enter does the same as the button; on the last CV it finishes.
  await expect(page.getByTestId("output-name")).toContainText(second.code)
  await expect(page.getByText("1 of 2 reviewed")).toBeVisible()
  const finish = page.getByRole("button", { name: "Mark reviewed & finish" })
  await expect(finish).toBeEnabled()
  await page.keyboard.press("Enter")

  await expect(page).toHaveURL(projectUrl)
  await expect(rows.getByTestId("review-status")).toHaveText(["Reviewed", "Reviewed"])
  await expect(page.getByRole("button", { name: "All reviewed" })).toBeDisabled()

  await page.reload()
  await expect(rows.getByTestId("review-status")).toHaveText(["Reviewed", "Reviewed"])

  await page.getByRole("link", { name: "All projects" }).click()
  await expect(page.getByTestId("project-row").getByRole("cell", { name: "2 / 2" })).toBeVisible()

  // The status badge on the review page undoes a mark.
  await page.goto(projectUrl)
  await rows.nth(1).getByRole("link", { name: second.fileName }).click()
  const status = page.getByTestId("review-status")
  await expect(status).toHaveText("Reviewed")
  await status.click()
  await expect(status).toHaveText("To review")
  await expect(page.getByText("1 of 2 reviewed")).toBeVisible()
  await page.getByRole("link", { name: "All CVs" }).click()
  await expect(rows.getByTestId("review-status")).toHaveText(["Reviewed", "To review"])
  await expect(page.getByRole("link", { name: "Continue review (1 left)" })).toBeVisible()
})

test("typing in a field doesn't trigger the review shortcut", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCvs(page, [cv])
  await page.getByRole("link", { name: "Start review" }).click()
  await expect(page.getByRole("button", { name: "Mark reviewed & finish" })).toBeEnabled()

  const field = page.getByRole("textbox", { name: "Remove other text" })
  await field.fill("ACME")
  await field.press("Enter")
  await field.press("ArrowRight")
  await expect(page).toHaveURL(/\/review\//u)
  await expect(page.getByTestId("review-status")).toHaveText("To review")
})

test("saving with CVs not reviewed warns first", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    delete w.showSaveFilePicker
    delete w.showDirectoryPicker
  })
  const first = await standardFixture("First.pdf")
  const second = await variantFixture("Second.pdf", "Second author")
  await openDefaultProject(page)
  await uploadCvs(page, [first, second])
  await expect(page.getByTestId("cv-row")).toHaveCount(2)

  let downloads = 0
  page.on("download", () => {
    downloads += 1
  })
  await page.getByRole("button", { name: "Download zip" }).click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toContainText("2 CVs aren't reviewed yet")
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole("button", { name: "Download zip" }).click()
  await dialog.getByRole("button", { name: "Review them" }).click()
  await expect(page).toHaveURL(/\/review\//u)
  await expect(page.getByTestId("output-name")).toContainText(first.code)
  expect(downloads).toBe(0)
})
