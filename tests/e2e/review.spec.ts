import { expect, test } from "@playwright/test"

import { openDefaultProject, standardFixture, uploadCv, uploadCvs, variantFixture } from "./fixtures"

const PHONE = "+966 55 123 4567"

test("review shows overlays, toggles a detection and checks the cleaned file", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await page.getByTestId("cv-row").getByRole("link", { name: cv.fileName }).click()

  await expect(page).toHaveURL(/\/review\//u)
  await expect(page.getByTestId("output-name")).toContainText(`Jonathan-${cv.code}`)

  const preview = page.getByRole("region", { name: "Preview" })
  await expect(preview.getByRole("img", { name: "Page 1" })).toBeVisible()
  await expect(preview.getByRole("button", { name: /^Keep Email: / })).toBeVisible()

  // Groups start collapsed; open Phone to see its items.
  const phoneGroup = page.getByTestId("group-phone")
  await expect(phoneGroup.getByRole("checkbox", { name: "Remove all: Phone" })).toBeChecked()
  await phoneGroup.getByRole("button", { name: /^Phone/u }).click()

  // Click the phone highlight to keep it, then click again to remove it.
  const phoneOn = preview.getByRole("button", { name: `Keep Phone: ${PHONE}` })
  const phoneOff = preview.getByRole("button", { name: `Remove Phone: ${PHONE}` })
  const phoneCheckbox = page.getByRole("checkbox", { name: new RegExp(`^${PHONE.replace(/\+/gu, "\\+")}`, "u") })
  await expect(phoneOn).toHaveAttribute("aria-pressed", "true")
  await expect(phoneCheckbox).toBeChecked()

  await phoneOn.click()
  await expect(phoneOff).toHaveAttribute("aria-pressed", "false")
  await expect(phoneCheckbox).not.toBeChecked()

  await phoneOff.click()
  await expect(phoneOn).toHaveAttribute("aria-pressed", "true")
  await expect(phoneCheckbox).toBeChecked()

  await page.getByRole("button", { name: "Cleaned result" }).click()
  await expect(page.getByRole("button", { name: "Cleaned result" })).toHaveAttribute("aria-pressed", "true")
  await expect(preview.getByRole("img", { name: "Page 1" })).toBeVisible()
  await expect(preview.getByRole("button", { name: /^Keep / })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /^Mark reviewed/u })).toBeEnabled()
  await expect(page.getByText("Still found in the cleaned file")).toHaveCount(0)
})

test("the name popover edits the family name and closes", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await page.getByTestId("cv-row").getByRole("link", { name: cv.fileName }).click()

  const summary = page.getByTestId("name-summary")
  await expect(summary).toContainText("Jonathan")
  await expect(summary.locator("s")).toHaveText("Michael Testperson")

  await expect(summary).toHaveAccessibleName(/^Edit name: /u)
  await summary.click()
  const family = page.getByRole("textbox", { name: "Family name" })
  await expect(family).toHaveValue("Michael Testperson")
  await family.fill("Testperson")
  await page.getByRole("button", { name: "Apply name" }).click()

  await expect(family).toBeHidden()
  await expect(summary.locator("s")).toHaveText("Testperson")
  await expect(page.getByRole("textbox", { name: "Remove other text" })).toBeInViewport()
})

test("the review page fits the window: only the CV view scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 })
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await page.getByTestId("cv-row").getByRole("link", { name: cv.fileName }).click()
  await expect(page.getByRole("region", { name: "Preview" }).getByRole("img", { name: "Page 1" })).toBeVisible()

  const sizes = await page.evaluate(() => {
    const root = document.scrollingElement
    const view = document.querySelector<HTMLElement>("[data-testid=cv-view]")
    return {
      page: [root?.scrollHeight, root?.clientHeight],
      view: [view?.scrollHeight ?? 0, view?.clientHeight ?? 0] as const,
    }
  })
  expect(sizes.page[0]).toBe(sizes.page[1])
  expect(sizes.view[0]).toBeGreaterThan(sizes.view[1])
  await expect(page.getByRole("contentinfo")).toBeInViewport()
  await expect(page.getByRole("button", { name: /^Mark reviewed/u })).toBeInViewport()
})

test("Expand all / Collapse all opens every group and is remembered", async ({ page }) => {
  const first = await standardFixture("First.pdf")
  const second = await variantFixture("Second.pdf", "Second author")
  await openDefaultProject(page)
  await uploadCvs(page, [first, second])
  await page.getByRole("link", { name: "Start review" }).click()

  const sidebar = page.getByTestId("review-sidebar")
  const triggers = page.getByTestId("removed-items").locator("button[aria-expanded]")
  await expect(triggers.first()).toBeVisible()
  const groups = await triggers.count()
  expect(groups).toBeGreaterThan(1)
  await expect(page.getByTestId("removed-items").locator("button[aria-expanded=true]")).toHaveCount(0)

  await sidebar.getByRole("button", { name: "Expand all" }).click()
  await expect(page.getByTestId("removed-items").locator("button[aria-expanded=true]")).toHaveCount(groups)
  await expect(page.getByTestId("group-phone").getByText(PHONE)).toBeVisible()

  // The choice carries over to the next CV and survives a reload.
  await page.getByRole("button", { name: "Mark reviewed & next" }).click()
  await expect(page.getByTestId("output-name")).toContainText(second.code)
  await expect(page.getByTestId("removed-items").locator("button[aria-expanded=true]")).toHaveCount(groups)
  await page.reload()
  await expect(page.getByTestId("removed-items").locator("button[aria-expanded=true]")).toHaveCount(groups)

  await sidebar.getByRole("button", { name: "Collapse all" }).click()
  await expect(page.getByTestId("removed-items").locator("button[aria-expanded=true]")).toHaveCount(0)
  await expect(page.getByTestId("group-phone").getByText(PHONE)).toBeHidden()
  await page.reload()
  await expect(triggers.first()).toBeVisible()
  await expect(page.getByTestId("removed-items").locator("button[aria-expanded=true]")).toHaveCount(0)
  await expect(sidebar.getByRole("button", { name: "Expand all" })).toBeVisible()
})
