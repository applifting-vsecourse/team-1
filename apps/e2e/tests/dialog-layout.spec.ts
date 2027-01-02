import { expect, type Locator, type Page, test } from "@playwright/test"
import { MOUNTAIN_ORGANIZER, ORGANIZER } from "./support/accounts"
import { openEventList, signIn } from "./support/auth"

async function openEventSection(
  page: Page,
  section: string,
  width: number,
  height: number,
  event = { account: ORGANIZER, name: /Letní kemp 2027(?! – demo)/ },
) {
  await signIn(page, "organizer", event.account)
  await openEventList(page)
  await page.getByRole("link", { name: event.name }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: section })
    .click()
  await page.setViewportSize({ width, height })
}

async function closeSavedToast(page: Page, title: string) {
  const toast = page
    .getByRole("region", { name: /^Notifications/ })
    .getByRole("listitem")
    .filter({ hasText: title })
  await toast.getByRole("button", { name: "Close", exact: true }).click()
  await expect(toast).toBeHidden()
}

async function addBlock(page: Page, description = "", time?: { start: string; end: string }) {
  const name = `E2E block ${Date.now()}`
  await page.getByRole("button", { name: "Add block", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Add block" })
  await dialog.getByLabel("Block name").fill(name)
  if (description) {
    await dialog.getByRole("button", { name: "More options" }).click()
    await dialog.getByLabel("Description").fill(description)
  }
  if (time) {
    await dialog.getByLabel(/^From/).fill(time.start)
    await dialog.getByLabel(/^To/).fill(time.end)
  }
  await dialog.getByRole("button", { name: "Add block" }).click()
  await expect(dialog).toBeHidden()
  await closeSavedToast(page, "Block saved")
  return name
}

async function openBlock(page: Page, name: string, action: "Edit" | "Delete block") {
  await page.getByRole("button", { name: `Show details of ${name}` }).click()
  await page
    .getByRole("dialog", { name })
    .getByRole("button", { name: action, exact: true })
    .click()
}

async function expectDialogToFit(dialog: Locator, width: number, height: number, top = 0) {
  // Measure the border box and any horizontal overflow after the opening animation.
  await expect
    .poll(() =>
      dialog.evaluate(
        (element, bounds) => {
          const rect = element.getBoundingClientRect()
          return (
            rect.left >= 0 &&
            rect.right <= bounds.width &&
            rect.top >= bounds.top &&
            rect.bottom <= bounds.top + bounds.height &&
            element.scrollWidth <= element.clientWidth + 1
          )
        },
        { width, height, top },
      ),
    )
    .toBe(true)
}

async function expectCenteredDialog(dialog: Locator, width: number, height: number) {
  await expectDialogToFit(dialog, width, height)
  await expect
    .poll(() =>
      dialog.evaluate(
        (element, viewport) => {
          const rect = element.getBoundingClientRect()
          return (
            rect.left >= 12 &&
            Math.abs(rect.left + rect.right - viewport.width) <= 2 &&
            Math.abs(rect.top + rect.bottom - viewport.height) <= 2
          )
        },
        { width, height },
      ),
    )
    .toBe(true)
}

async function expectScrollable(dialog: Locator) {
  await expect
    .poll(() => dialog.evaluate((element) => element.scrollHeight - element.clientHeight))
    .toBeGreaterThan(0)
}

async function simulateVisualViewport(page: Page, height: number, offsetTop = 0) {
  // Keep the layout viewport intact while emulating the area left by a software keyboard.
  await page.evaluate(
    ({ height, offsetTop }) => {
      const viewport = window.visualViewport
      if (!viewport) throw new Error("Chromium must expose VisualViewport")
      Object.defineProperties(viewport, {
        height: { value: height },
        offsetTop: { value: offsetTop },
      })
      viewport.dispatchEvent(new Event("resize"))
      viewport.dispatchEvent(new Event("scroll"))
    },
    { height, offsetTop },
  )
}

async function expectActionOrder(
  secondary: Locator,
  primary: Locator,
  direction: "column" | "row",
) {
  await (direction === "column" ? secondary : primary).scrollIntoViewIfNeeded()
  await expect(secondary).toBeInViewport()
  await expect(primary).toBeInViewport()
  const first = await secondary.boundingBox()
  const second = await primary.boundingBox()
  if (!first || !second) throw new Error("Both dialog actions must have a visible box")
  if (direction === "column") {
    expect(second.y + second.height).toBeLessThanOrEqual(first.y)
    expect(Math.abs(first.x - second.x)).toBeLessThanOrEqual(1)
  } else {
    expect(first.x + first.width).toBeLessThanOrEqual(second.x)
    expect(Math.abs(first.y - second.y)).toBeLessThanOrEqual(1)
  }
}

async function openCopyPreview(page: Page, width: number) {
  // Below lg the section's secondary actions are in the toolbar's „⋯“ menu (F6).
  if (width < 1024) {
    await page.getByRole("button", { name: "More actions" }).click()
    await page.getByRole("menuitem", { name: "Copy program" }).click()
  } else {
    await page.getByRole("button", { name: "Copy program" }).click()
  }
  const dialog = page.getByRole("dialog", { name: "Copy program" })
  await dialog.getByRole("combobox", { name: "Source term" }).click()
  await page.getByRole("option").first().click()
  return dialog
}

async function selectTerm(page: Page, name: RegExp) {
  await page.getByRole("combobox", { name: "Term", exact: true }).click()
  await page.getByRole("option", { name }).click()
}

async function confirmRepeatIfOffered(page: Page) {
  // A term with existing assignments asks for confirmation before showing the draft.
  const repeat = page.getByRole("dialog", { name: "Propose distribution?" })
  const draft = page.getByRole("heading", { name: "Proposed distribution" })
  await expect(repeat.or(draft)).toBeVisible()
  if (await repeat.isVisible()) {
    await repeat.getByRole("button", { name: "Propose distribution", exact: true }).press("Enter")
  }
}

async function confirmRoomProposal(
  page: Page,
  width: number,
  title: string,
  action: string,
  published = false,
) {
  const launch = page.getByRole("button", { name: action, exact: true })
  await launch.click()
  const dialog = page.getByRole("dialog", { name: title })
  if (published) {
    await expect(dialog.getByRole("alert")).toContainText("The distribution is already published")
  }
  const back = dialog.getByRole("button", {
    name: published ? "Back" : "Back to the proposal",
    exact: true,
  })
  const confirm = dialog.getByRole("button", { name: action, exact: true })
  await expectDialogToFit(dialog, width, 480)
  await expectActionOrder(back, confirm, width === 360 ? "column" : "row")
  await back.click()
  await expect(dialog).toBeHidden()
  await launch.click()
  await confirm.click()
  await expect(dialog).toBeHidden()
}

test("room proposal heading clears the sticky navigation at tablet width", async ({ page }) => {
  await openEventSection(page, "Accommodation", 900, 600)
  await selectTerm(page, /1\. týden/)
  const navigation = page.getByRole("navigation", { name: "Event sections" })
  const title = page.getByRole("heading", { name: "Proposed distribution" })

  await page.getByRole("button", { name: "Propose distribution" }).click()
  await confirmRepeatIfOffered(page)

  await expect(title).toBeFocused()
  await expect(title).toBeInViewport({ ratio: 1 })
  await expect
    .poll(async () => {
      const [heading, nav] = await Promise.all([title.boundingBox(), navigation.boundingBox()])
      return heading !== null && nav !== null && heading.y >= nav.y + nav.height
    })
    .toBe(true)
})

for (const [index, width] of [360, 1280].entries()) {
  const direction = width === 360 ? "column" : "row"
  test(`short confirmation fits and can be closed or completed at ${width} px`, async ({
    page,
  }) => {
    await openEventSection(page, "Program", width, 800)
    const name = await addBlock(page, "", { start: "04:00", end: "05:00" })
    await page.getByRole("button", { name: `Show details of ${name}` }).click()
    const detail = page.getByRole("dialog", { name })
    const deleteBlock = detail.getByRole("button", { name: "Delete block" })
    await expectActionOrder(deleteBlock, detail.getByRole("button", { name: "Edit" }), direction)
    await deleteBlock.click()
    const dialog = page.getByRole("dialog", { name: "Delete block?" })
    const primary = dialog.getByRole("button", { name: "Delete block" })
    await expectDialogToFit(dialog, width, 800)
    await expectActionOrder(
      dialog.getByRole("button", { name: "Close", exact: true }).first(),
      primary,
      direction,
    )
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await openBlock(page, name, "Delete block")
    await primary.click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole("button", { name: `Show details of ${name}` })).toHaveCount(0)
  })

  test(`program copy preview fits and completes at ${width} px`, async ({ page }) => {
    await openEventSection(page, "Program", width, 480)
    await addBlock(page)
    await page.getByRole("combobox", { name: "Term", exact: true }).click()
    await page.getByRole("option").last().click()
    await addBlock(page)
    const dialog = await openCopyPreview(page, width)
    const copy = dialog.getByRole("button", { name: "Copy program", exact: true })
    await expectDialogToFit(dialog, width, 480)
    const source = dialog.getByRole("combobox", { name: "Source term" })
    const target = dialog.getByText("Target term", { exact: true })
    const summary = dialog.getByRole("heading", { name: "After copying" })
    await expect(summary).toBeVisible()
    const sourceBox = await source.boundingBox()
    const targetBox = await target.boundingBox()
    const summaryBox = await summary.boundingBox()
    if (!sourceBox || !targetBox || !summaryBox) {
      throw new Error("The source, target and summary must have visible boxes")
    }
    expect(sourceBox.y + sourceBox.height).toBeLessThan(targetBox.y)
    expect(targetBox.y + targetBox.height).toBeLessThan(summaryBox.y)
    expect(Math.abs(sourceBox.x - targetBox.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(targetBox.x - summaryBox.x)).toBeLessThanOrEqual(1)
    await expectActionOrder(dialog.getByRole("button", { name: "Cancel" }), copy, direction)
    await dialog.getByRole("button", { name: "Cancel" }).click()
    await expect(dialog).toBeHidden()
    await openCopyPreview(page, width)
    await copy.click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(/^Copied \d+ blocks?$/)).toBeVisible()
  })

  test(`program day and block copy open as dialogs at ${width} px`, async ({ page }) => {
    await openEventSection(page, "Program", width, 800)
    const name = await addBlock(page, "", { start: "05:00", end: "06:00" })
    const dayMenu = page.getByRole("button", {
      name: "Actions for Sunday, 04/07/2027",
      exact: true,
    })
    await dayMenu.click()
    await page.getByRole("menuitem", { name: "Copy day", exact: true }).click()
    const day = page.getByRole("dialog", { name: "Copy day program" })
    await expectCenteredDialog(day, width, 800)
    await expectActionOrder(
      day.getByRole("button", { name: "Cancel" }),
      day.getByRole("button", { name: "Copy", exact: true }),
      direction,
    )
    await page.keyboard.press("Escape")
    await expect(day).toBeHidden()
    await expect(dayMenu).toBeFocused()

    const menu = page.getByRole("button", { name: `Actions for ${name}`, exact: true })
    await menu.click()
    await page.getByRole("menuitem", { name: "Copy block", exact: true }).click()
    const block = page.getByRole("dialog", { name: "Copy block", exact: true })
    await expectCenteredDialog(block, width, 800)
    await expectActionOrder(
      block.getByRole("button", { name: "Cancel" }),
      block.getByRole("button", { name: "Copy", exact: true }),
      direction,
    )
    await block.getByRole("combobox", { name: "Target day" }).click()
    await page.getByRole("option", { name: "Mon, 05/07/2027" }).click()
    await block.getByRole("button", { name: "Copy", exact: true }).click()
    await expect(block).toBeHidden()
    await expect(page.getByText("Block copied", { exact: true })).toBeVisible()
  })

  test(`program edit can validate, scroll and save at ${width} px`, async ({ page }) => {
    await openEventSection(page, "Program", width, 800)
    const name = await addBlock(page, "", { start: "03:00", end: "04:00" })
    await openBlock(page, name, "Edit")
    const dialog = page.getByRole("dialog", { name: "Edit block" })
    const nameField = dialog.getByLabel("Block name")
    await nameField.fill("")
    const visibleHeight = width === 360 ? 360 : 800
    await simulateVisualViewport(page, visibleHeight)
    await expectDialogToFit(dialog, width, visibleHeight)
    const save = dialog.getByRole("button", { name: "Save changes" })
    await save.click()
    const message = dialog.getByText("Enter the block name.")
    await message.scrollIntoViewIfNeeded()
    await expect(message).toBeInViewport()
    await nameField.fill(`${name} edited`)
    await dialog.getByRole("button", { name: "More options" }).click()
    await dialog.getByLabel("Place").fill("Meeting point")
    await dialog.getByLabel("Description").fill("Bring a notebook.")
    await expectActionOrder(
      dialog.getByRole("button", { name: "Close", exact: true }).first(),
      save,
      direction,
    )
    await save.click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole("button", { name: `Show details of ${name} edited` })).toBeVisible()
    await closeSavedToast(page, "Block saved")
    await openBlock(page, `${name} edited`, "Edit")
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
  })

  test(`room copy preview fits, scrolls and replaces rooms at ${width} px`, async ({ page }) => {
    // Use separate targets and set the source to the same capacity before each copy.
    await openEventSection(page, "Accommodation", width, 480, {
      account: MOUNTAIN_ORGANIZER,
      name: /Zimní kurz 2027/,
    })
    const editExtraBeds = async () => {
      await page.getByRole("button", { name: "Room actions – A", exact: true }).click()
      await page
        .getByRole(width === 360 ? "button" : "menuitem", { name: "Edit extra beds" })
        .click()
      return page.getByRole("dialog", { name: "Extra beds in room A" })
    }
    const target = index === 0 ? /První týden/ : /Druhý týden/
    // A retry finds the extra beds the first attempt copied here; the preview below counts without.
    await selectTerm(page, target)
    const targetExtraBeds = await editExtraBeds()
    await expect(targetExtraBeds).toBeVisible()
    const removeCopied = targetExtraBeds.getByRole("button", { name: "Remove extra beds" })
    if (await removeCopied.isVisible()) await removeCopied.click()
    else await targetExtraBeds.getByRole("button", { name: "Cancel", exact: true }).click()
    await expect(targetExtraBeds).toBeHidden()

    await selectTerm(page, /Třetí týden/)
    const sourceExtraBeds = await editExtraBeds()
    await expectCenteredDialog(sourceExtraBeds, width, 480)
    await expectActionOrder(
      sourceExtraBeds.getByRole("button", { name: "Cancel", exact: true }),
      sourceExtraBeds.getByRole("button", { name: "Save", exact: true }),
      direction,
    )
    await sourceExtraBeds.getByRole("spinbutton", { name: "Number of extra beds" }).fill("2")
    await sourceExtraBeds.getByRole("button", { name: "Save", exact: true }).click()
    await expect(sourceExtraBeds).toBeHidden()

    await selectTerm(page, target)
    const launch = async () => {
      // A menu still animating out would close the one opened now.
      await expect(page.getByRole("menu")).toHaveCount(0)
      await page.getByRole("button", { name: "More actions" }).click()
      await page.getByRole("menuitem", { name: "Copy rooms from term…" }).click()
    }
    await launch()
    const dialog = page.getByRole("dialog", { name: "Copy rooms to the term" })
    const cancel = dialog.getByRole("button", { name: "Cancel", exact: true })
    const back = dialog.getByRole("button", { name: "Back", exact: true })
    const next = dialog.getByRole("button", { name: "Next", exact: true })
    await expectDialogToFit(dialog, width, 480)
    await expectActionOrder(cancel, next, direction)
    await cancel.click()
    await expect(dialog).toBeHidden()
    await launch()
    await dialog.getByRole("combobox", { name: "Source term" }).click()
    await page.getByRole("option", { name: /Třetí týden/ }).click()
    await expect(dialog.getByText("Copied source")).toBeVisible()
    const extraBeds = dialog.getByRole("checkbox", { name: "Copy extra beds as well" })
    await expect(extraBeds).not.toBeChecked()
    await next.click()
    await expectDialogToFit(dialog, width, 480)
    if (width === 360) await expectScrollable(dialog)
    await expectActionOrder(back, dialog.getByRole("button", { name: "Add 2 rooms" }), direction)
    await expect(dialog.getByRole("status")).toContainText("Rooms: 4 · Beds: 16")
    await back.click()
    await extraBeds.check()
    await next.click()
    await expect(dialog.getByRole("status")).toContainText("Rooms: 4 · Beds: 18 (extra beds: 2)")
    await dialog.getByRole("radio", { name: "Replace the existing rooms" }).click()
    await expect(dialog.getByRole("status")).toContainText("Rooms: 2 · Beds: 10 (extra beds: 2)")
    if (width === 360) {
      await back.click()
      await extraBeds.uncheck()
      await next.click()
      await expect(dialog.getByRole("status")).toContainText("Rooms: 2 · Beds: 8.")
    }
    await dialog.getByRole("button", { name: "Replace rooms" }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText("2 rooms copied", { exact: true })).toBeVisible()
    const copiedExtraBeds = await editExtraBeds()
    const removeExtraBeds = copiedExtraBeds.getByRole("button", { name: "Remove extra beds" })
    if (width === 360) {
      await expect(removeExtraBeds).toBeHidden()
    } else {
      await expect(removeExtraBeds).toBeVisible()
      await expect(
        copiedExtraBeds.getByRole("spinbutton", { name: "Number of extra beds" }),
      ).toHaveValue("2")
    }
  })

  test(`opening meal schedule dialogs centers them at ${width} px`, async ({ page }) => {
    const height = 800
    await openEventSection(page, "Meals", width, height)
    await page.getByRole("radio", { name: "Meals and times" }).click()

    await page.getByRole("button", { name: "Add meal", exact: true }).click()
    const add = page.getByRole("dialog", { name: "Add meal", exact: true })
    await expectCenteredDialog(add, width, height)
    await expectActionOrder(
      add.getByRole("button", { name: "Cancel", exact: true }),
      add.getByRole("button", { name: "Save", exact: true }),
      direction,
    )
    await add.getByRole("button", { name: "Cancel", exact: true }).click()
    await expect(add).toBeHidden()

    await page
      .getByRole("button", { name: /^Edit meal · / })
      .first()
      .click()
    const edit = page.getByRole("dialog", { name: "Edit meal", exact: true })
    await expectCenteredDialog(edit, width, height)
    await expectActionOrder(
      edit.getByRole("button", { name: "Cancel", exact: true }),
      edit.getByRole("button", { name: "Save", exact: true }),
      direction,
    )
    await page.keyboard.press("Escape")
    await expect(edit).toBeHidden()
  })

  test(`room proposal dialogs can edit, discard and save at ${width} px`, async ({ page }) => {
    await openEventSection(page, "Accommodation", width, 480)
    await selectTerm(page, new RegExp(`${index + 1}\\. týden`))
    const views = page.getByRole("radiogroup", { name: "Accommodation view" })
    const rooms = views.getByRole("radio", { name: "Rooms" })
    const assignment = views.getByRole("radio", { name: "Assignment" })
    const launch = page.getByRole("button", { name: "Propose distribution" })
    const proposalHeading = page.getByRole("heading", { name: "Proposed distribution" })
    const publication = page.getByRole("switch", { name: "Publish the room assignment" })

    await rooms.click()
    await expect(rooms).toBeChecked()
    await expect(publication).not.toBeChecked()
    await publication.click()
    await expect(publication).toBeChecked()
    await assignment.click()
    await expect(publication).toBeChecked()
    await publication.click()
    await expect(publication).not.toBeChecked()
    await rooms.click()

    await launch.click()
    await confirmRepeatIfOffered(page)
    await expect(proposalHeading).toBeFocused()
    await expect(proposalHeading).toBeInViewport({ ratio: 1 })
    await expect(publication).toBeVisible()
    await expect(launch).toBeHidden()
    await views.getByRole("radio", { name: "Individual requests" }).click()
    await expect(views.getByRole("radio", { name: "Individual requests" })).toBeChecked()
    await assignment.click()
    await expect(page.getByRole("button", { name: "Add room", exact: true })).toBeHidden()
    await expect(publication).toBeVisible()
    await rooms.click()
    const edit = page.getByRole("button", { name: /^Edit assignment:/ }).first()
    const editLabel = await edit.getAttribute("aria-label")
    if (!editLabel) throw new Error("Missing participant on the draft edit button")
    await edit.click()
    const dialog = page.getByRole("dialog", { name: "Edit assignment" })
    const cancel = dialog.getByRole("button", { name: "Cancel" })
    const apply = dialog.getByRole("button", { name: "Use in proposal" })
    await expectDialogToFit(dialog, width, 480)
    await expectActionOrder(cancel, apply, direction)
    await cancel.click()
    await expect(dialog).toBeHidden()
    await edit.click()
    if (width === 360) await expectScrollable(dialog)
    const freeBed = dialog.getByText(/ · bed \d+$/).last()
    const targetRoom = (await freeBed.innerText()).split(" · bed ")[0]
    await freeBed.click()
    await apply.click()
    await expect(dialog).toBeHidden()

    await assignment.click()
    await rooms.click()
    const destination = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: targetRoom, exact: true }) })
    await expect(destination.getByRole("button", { name: editLabel, exact: true })).toBeVisible()

    await confirmRoomProposal(page, width, "Discard the proposal?", "Discard proposal")
    await expect(rooms).toBeChecked()
    await publication.click()
    await expect(publication).toBeChecked()
    await assignment.click()
    await launch.press("Enter")
    await confirmRepeatIfOffered(page)
    await expect(proposalHeading).toBeFocused()
    await expect(proposalHeading).toBeInViewport({ ratio: 1 })
    await rooms.click()
    await confirmRoomProposal(page, width, "Save the distribution?", "Save distribution", true)
    await expect(page.getByText("Distribution saved", { exact: true })).toBeVisible()
    await expect(publication).toBeChecked()
    await publication.click()
    await expect(publication).not.toBeChecked()

    await launch.click()
    const repeatDialog = page.getByRole("dialog", { name: "Propose distribution?" })
    await repeatDialog.getByRole("button", { name: "Propose distribution", exact: true }).click()
    await expect(proposalHeading).toBeFocused()
    await confirmRoomProposal(page, width, "Discard the proposal?", "Discard proposal")
  })

  test(`payment cancellation and meal editing order actions for ${width} px`, async ({ page }) => {
    await openEventSection(page, "Applications", width, 800)
    await page.getByRole("searchbox", { name: "Search applications" }).fill("Tomáš Dvořák")
    await expect(page.getByRole("heading", { name: "1 application", exact: true })).toBeVisible()
    // The phone card has no payment action: its arrow opens the detail, where the payment is recorded.
    await page.getByRole("link", { name: /^Application detail · / }).click()
    await page.getByRole("link", { name: /^Payment history/ }).click()
    await expect(page.getByRole("heading", { name: "Payment history" })).toBeVisible()
    const lineMenu = page.getByRole("button", { name: /^More actions: Payment · / })
    await lineMenu.click()
    await page.getByRole("menuitem", { name: "Cancel record", exact: true }).click()
    const payment = page.getByRole("dialog", { name: "Cancel this payment record?" })
    const back = payment.getByRole("button", { name: "Back", exact: true })
    await expect(back).toBeFocused()
    await expectActionOrder(back, payment.getByRole("button", { name: "Cancel record" }), direction)
    await back.click()
    await expect(payment).toBeHidden()
    await expect(lineMenu).toBeFocused()
    await page.getByRole("link", { name: "Back to the application" }).click()

    const logistics = page.getByRole("region", { name: "Logistics" })
    await logistics.getByRole("button", { name: "Edit meals for Tomáš Dvořák" }).click()
    const meals = page.getByRole("dialog", { name: "Edit meal preferences" })
    const cancel = meals.getByRole("button", { name: "Cancel", exact: true })
    const save = meals.getByRole("button", { name: "Save meals" })
    await expectActionOrder(cancel, save, direction)
    await cancel.focus()
    await page.keyboard.press("Tab")
    await expect(save).toBeFocused()
    await cancel.click()
    await expect(meals).toBeHidden()
  })

  test(`unused transport confirmation puts Cancel before Delete option at ${width} px`, async ({
    page,
  }) => {
    await openEventSection(page, "Transport", width, 800)
    await selectTerm(page, new RegExp(`${index + 1}\\. týden`))
    const menu = page.getByRole("button", { name: "Actions for transport Own transport" })
    const add = page.getByRole("button", { name: "Add transport", exact: true })
    // isVisible() does not wait: a retry must see the loaded list first.
    await expect(add).toBeVisible()
    if (!(await menu.isVisible())) {
      await add.click()
      const editor = page.getByRole("dialog", { name: "Add transport" })
      await editor.getByRole("radio", { name: "Own transport" }).click()
      await editor.getByRole("button", { name: "Next" }).click()
      await editor.getByRole("button", { name: "Add transport" }).click()
      await expect(editor).toBeHidden()
      await closeSavedToast(page, "Transport details saved.")
    }

    const item = page.getByRole("menuitem", { name: "Delete", exact: true })
    // The closed dialog restores focus late, which can dismiss a menu opened right after it.
    const open = async () => {
      await expect(async () => {
        if (!(await item.isVisible())) await menu.click()
        await item.click({ timeout: 2000 })
      }).toPass()
    }
    await open()
    const dialog = page.getByRole("dialog", { name: "Delete transport option?" })
    const cancel = dialog.getByRole("button", { name: "Cancel", exact: true })
    const remove = dialog.getByRole("button", { name: "Delete option" })
    await expectActionOrder(cancel, remove, "row")
    await cancel.click()
    await expect(dialog).toBeHidden()
    await open()
    await remove.click()
    await expect(dialog).toBeHidden()
    await expect(menu).toHaveCount(0)
  })
}

test("participant details stay reachable when the mobile visual viewport pans", async ({
  page,
}) => {
  await openEventSection(page, "Applications", 360, 800)
  await page
    .getByRole("link", { name: /^Application detail/ })
    .first()
    .click()
  await page.getByRole("button", { name: /^Edit details: / }).click()
  const dialog = page.getByRole("dialog", { name: "Edit participant details" })
  await dialog.getByLabel("First name").fill("")
  await simulateVisualViewport(page, 360, 80)
  await expectDialogToFit(dialog, 360, 360, 80)
  await dialog.getByRole("button", { name: "Save changes" }).click()
  await expect(dialog.getByText("Enter the first name.")).toBeVisible()
  const close = dialog.getByRole("button", { name: "Close", exact: true })
  await close.scrollIntoViewIfNeeded()
  await expect.poll(async () => (await close.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual(80)
  await close.click()
  await expect(dialog).toBeHidden()
})
