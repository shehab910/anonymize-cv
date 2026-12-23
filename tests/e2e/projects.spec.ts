import { expect, test } from "@playwright/test"

import { openDefaultProject, standardFixture, uploadCv } from "./fixtures"

const PHONE = "+966 55 123 4567"

test("uploaded CVs, review choices, name and prefix survive a reload", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  const projectUrl = page.url()

  const name = page.getByLabel("Project name")
  await name.fill("Backend hiring")
  await name.press("Enter")
  await page.getByLabel("File name prefix (optional)").fill("ENG")
  await uploadCv(page, cv)
  await expect(page.getByTestId("cv-row")).toContainText(`ENG-Jonathan-${cv.code}.pdf`)

  await page.getByTestId("cv-row").getByRole("link", { name: cv.fileName }).click()
  const preview = page.getByRole("region", { name: "Preview" })
  await preview.getByRole("button", { name: `Keep Phone: ${PHONE}` }).click()
  await expect(preview.getByRole("button", { name: `Remove Phone: ${PHONE}` })).toBeVisible()
  const reviewUrl = page.url()

  await page.reload()
  await expect(page).toHaveURL(reviewUrl)
  await expect(page.getByTestId("output-name")).toContainText(`ENG-Jonathan-${cv.code}`)
  await expect(page.getByRole("region", { name: "Preview" }).getByRole("button", { name: `Remove Phone: ${PHONE}` })).toBeVisible()

  await page.goto(projectUrl)
  await expect(page.getByLabel("Project name")).toHaveValue("Backend hiring")
  await expect(page.getByLabel("File name prefix (optional)")).toHaveValue("ENG")
  await expect(page.getByTestId("cv-row")).toHaveCount(1)
  await expect(page.getByTestId("cv-row")).toContainText(cv.fileName)

  await page.getByRole("link", { name: "All projects" }).click()
  const row = page.getByTestId("project-row")
  await expect(row).toHaveCount(1)
  await expect(row).toContainText("Backend hiring")
  await expect(row.getByRole("cell", { name: "1", exact: true })).toBeVisible()
})

test("deleting a CV asks first and it stays gone after a reload", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await expect(page.getByTestId("cv-row")).toHaveCount(1)

  await page.getByRole("button", { name: `Delete ${cv.fileName}` }).click()
  const dialog = page.getByRole("alertdialog")
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByTestId("cv-row")).toHaveCount(1)

  await page.getByRole("button", { name: `Delete ${cv.fileName}` }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete CV" }).click()
  await expect(page.getByTestId("cv-row")).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel("Project name")).toBeVisible()
  await expect(page.getByTestId("cv-row")).toHaveCount(0)
})

test("deleting a project asks first, removes it and its link stops working", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  const projectUrl = page.url()
  await uploadCv(page, cv)
  await expect(page.getByTestId("cv-row")).toHaveCount(1)

  await page.getByRole("button", { name: "Delete project" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete project" }).click()

  // Back on the list, which stays empty: the default project is not silently recreated.
  await expect(page).toHaveURL(/\/$/u)
  await expect(page.getByText("No projects yet")).toBeVisible()
  await expect(page.getByTestId("project-row")).toHaveCount(0)

  await page.goto(projectUrl)
  await expect(page.getByRole("heading", { name: "Project not found" })).toBeVisible()

  // A new app start with no projects opens a fresh default project; the deleted one stays gone.
  await page.getByRole("link", { name: "All projects" }).click()
  await expect(page).toHaveURL(/\/p\/[^/]+$/u)
  expect(page.url()).not.toBe(projectUrl)
  await expect(page.getByTestId("cv-row")).toHaveCount(0)
})

test("New project creates a second, separate project", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await expect(page.getByTestId("cv-row")).toHaveCount(1)
  const first = page.url()

  await page.getByRole("link", { name: "All projects" }).click()
  await page.getByRole("button", { name: "New project" }).click()
  await expect(page).not.toHaveURL(first)
  await expect(page).toHaveURL(/\/p\/[^/]+$/u)
  await expect(page.getByTestId("cv-row")).toHaveCount(0)

  await page.getByRole("link", { name: "All projects" }).click()
  await expect(page.getByTestId("project-row")).toHaveCount(2)
})
