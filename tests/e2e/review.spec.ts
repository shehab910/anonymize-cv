import { expect, test } from "@playwright/test"

import { openDefaultProject, standardFixture, uploadCv } from "./fixtures"

const PHONE = "+966 55 123 4567"

test("review shows overlays, toggles a detection and verifies the cleaned file", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await page.getByTestId("cv-row").getByRole("link", { name: "Review" }).click()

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
  await expect(page.getByTestId("verified")).toBeVisible()
})

test("the name popover edits the family name and closes", async ({ page }) => {
  const cv = await standardFixture()
  await openDefaultProject(page)
  await uploadCv(page, cv)
  await page.getByTestId("cv-row").getByRole("link", { name: "Review" }).click()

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
