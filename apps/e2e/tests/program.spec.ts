import { expect, test, type Locator, type Page } from "@playwright/test"
import { ORGANIZER, PARTICIPANT } from "./support/accounts"
import { openEventList, signIn, signOut } from "./support/auth"

const camp = /Letní kemp 2027(?! – demo)/
const sunday = "Sunday, 04/07/2027"
const monday = "Monday, 05/07/2027"

async function chooseDay(page: Page, combobox: Locator, day: string) {
  await combobox.click()
  await page.getByRole("option", { name: day, exact: true }).click()
  await expect(combobox).toHaveText(day)
}

async function addBlock(
  page: Page,
  { name, start, end, place }: { name: string; start: string; end: string; place?: string },
) {
  await page.getByRole("button", { name: "Add block" }).click()
  const dialog = page.getByRole("dialog", { name: "Add block" })
  await dialog.getByLabel(/^Block name/).fill(name)
  await dialog.getByLabel(/^From/).fill(start)
  await dialog.getByLabel(/^To/).fill(end)
  if (place) {
    await dialog.getByRole("button", { name: "More options" }).click()
    await dialog.getByLabel("Place").fill(place)
  }
  await dialog.getByRole("button", { name: "Add block" }).click()
  await expect(dialog).toBeHidden()
  const toast = page
    .getByRole("region", { name: /^Notifications/ })
    .getByRole("listitem")
    .filter({ hasText: "Block saved" })
  await toast.getByRole("button", { name: "Close", exact: true }).click()
  await expect(toast).toBeHidden()
}

async function expectAgenda(page: Page, long: string, brief: string) {
  const calendar = page.getByRole("region", { name: "Program calendar" })
  for (const [name, time] of [
    [long, "07:00–08:00"],
    [brief, "07:10–07:15"],
  ]) {
    const block = calendar.getByRole("button", { name: `Show details of ${name} · ${time}` })
    await block.scrollIntoViewIfNeeded()
    await expect(block.getByText(name, { exact: true })).toBeInViewport()
    await expect(block.getByText(time, { exact: true })).toBeInViewport()
  }
  expect(
    await calendar.evaluate((element) => element.scrollWidth - element.clientWidth),
  ).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
}

async function expectDayList(page: Page, long: string, brief: string) {
  const list = page.getByRole("region", { name: "Program calendar" })
  for (const [name, start, end] of [
    [long, "07:00", "08:00"],
    [brief, "07:10", "07:15"],
  ]) {
    const item = list.getByRole("listitem").filter({
      has: page.getByRole("button", { name: `Show details of ${name} · ${start}–${end}` }),
    })
    const block = item.getByRole("button")
    await block.scrollIntoViewIfNeeded()
    await expect(block.getByText(name, { exact: true })).toBeInViewport()
    await expect(block.getByText(start, { exact: true })).toBeInViewport()
    await expect(block.getByText(end, { exact: true })).toBeInViewport()
    await expect(item).toHaveClass(/\bbg-accent\b/)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
}

test("organizer moves a short block into an overlap and the participant can read both at 360 px", async ({
  page,
}) => {
  const suffix = Date.now()
  const long = `Workshop ${String(suffix).slice(-4)}`
  const brief = `Briefing ${suffix}`
  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await page.getByRole("link", { name: camp }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: "Program", exact: true })
    .click()

  await page.setViewportSize({ width: 360, height: 800 })
  const day = page.getByRole("combobox", { name: "Day", exact: true })
  await expect(day).toHaveText(sunday)
  await chooseDay(page, day, monday)
  await addBlock(page, { name: long, start: "07:00", end: "08:00", place: "Main hall" })

  await page.setViewportSize({ width: 1280, height: 800 })
  const calendar = page.getByRole("region", { name: "Program calendar" })
  await expect(calendar.getByRole("button", { name: `Move block ${long}` })).toBeVisible()
  const start = await calendar.getByText("07:00", { exact: true }).boundingBox()
  const end = await calendar.getByText("08:00", { exact: true }).boundingBox()
  expect(end!.y - start!.y).toBe(48)
  await page.setViewportSize({ width: 360, height: 800 })

  await chooseDay(page, day, sunday)
  await addBlock(page, { name: brief, start: "09:00", end: "09:05" })

  await page.getByRole("button", { name: `Show details of ${brief} · 09:00–09:05` }).click()
  const detail = page.getByRole("dialog", { name: brief })
  await expect(detail.getByText(sunday)).toBeVisible()
  await detail.getByRole("button", { name: "Edit" }).click()
  const edit = page.getByRole("dialog", { name: "Edit block" })
  await chooseDay(page, edit.getByRole("combobox", { name: /^Day/ }), monday)
  await edit.getByLabel(/^From/).fill("07:10")
  await edit.getByLabel(/^To/).fill("07:15")
  await expect(edit.getByRole("alert")).toContainText(long)
  await edit.getByRole("button", { name: "Save changes" }).click()
  await expect(edit).toBeHidden()
  await expect(page.getByRole("button", { name: new RegExp(brief) })).toHaveCount(0)
  await chooseDay(page, day, monday)
  await expectAgenda(page, long, brief)
  await expect(page.getByRole("button", { name: `Move block ${brief}` })).toHaveCount(0)

  await page.setViewportSize({ width: 1280, height: 800 })
  const move = page.getByRole("button", { name: `Move block ${brief}` })
  await expect(move).toBeVisible()
  const organizerBlock = calendar.getByRole("article").filter({ has: move })
  const organizerBackground = await organizerBlock.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  )
  const organizerBlockWidth = (await organizerBlock.boundingBox())!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280)
  await move.press("Space")
  await move.press("ArrowDown")
  await expect(page.getByText("07:40–07:45", { exact: true })).toBeVisible()
  await move.press("Escape")
  await expect(page.getByText("07:40–07:45", { exact: true })).toHaveCount(0)

  await signOut(page, ORGANIZER)
  await expect(page).toHaveURL(/\/$/)
  await page.setViewportSize({ width: 360, height: 800 })
  await signIn(page, "participant", PARTICIPANT)
  // My applications: the rows of the event's section.
  await page.getByRole("region", { name: camp }).getByRole("link").first().click()
  await page.getByRole("link", { name: "Program", exact: true }).click()
  await expect(page.getByRole("combobox", { name: "Day", exact: true })).toHaveCount(0)
  await expect(page.getByRole("heading", { name: monday })).toBeVisible()
  await expectDayList(page, long, brief)
  await page.getByRole("button", { name: `Show details of ${brief} · 07:10–07:15` }).click()
  await expect(detail.getByText(monday)).toBeVisible()
  await expect(detail.getByText("07:10–07:15", { exact: false })).toBeVisible()
  await expect(detail.getByRole("button", { name: "Edit" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(detail).toBeHidden()

  await page.setViewportSize({ width: 1280, height: 800 })
  const participantBlock = calendar.getByRole("article").filter({
    has: page.getByRole("button", { name: `Show details of ${brief}`, exact: true }),
  })
  await expect(participantBlock).toHaveCSS("background-color", organizerBackground)
  expect((await participantBlock.boundingBox())!.width).toBeCloseTo(organizerBlockWidth)
  await expect(calendar.getByText("07:00", { exact: true })).toBeVisible()
  await expect(calendar.getByRole("heading", { name: monday })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280)
  await participantBlock.getByRole("button").click()
  await expect(detail.getByText("07:10–07:15", { exact: false })).toBeVisible()
  await expect(detail.getByRole("button", { name: "Edit" })).toHaveCount(0)
})

test("organizer copies a day and the participant sees its blocks on the destination day at 360 px", async ({
  page,
}) => {
  const source = "Tuesday, 06/07/2027"
  const target = "Saturday, 10/07/2027"
  const name = `Orienteering ${Date.now()}`

  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await page.getByRole("link", { name: camp }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: "Program", exact: true })
    .click()
  await page.setViewportSize({ width: 360, height: 800 })
  const day = page.getByRole("combobox", { name: "Day", exact: true })
  await chooseDay(page, day, source)
  await addBlock(page, { name, start: "08:30", end: "09:30" })

  await page.getByRole("button", { name: `Actions for ${source}` }).click()
  await page.getByRole("menuitem", { name: "Copy day" }).click()
  const dialog = page.getByRole("dialog", { name: "Copy day program" })
  await chooseDay(page, dialog.getByRole("combobox", { name: "Target day" }), "Sat 10 Jul 2027")
  await dialog.getByRole("button", { name: "Copy", exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(day).toHaveText(target)
  const block = page.getByRole("button", { name: `Show details of ${name} · 08:30–09:30` })
  await expect(block).toBeVisible()

  await signOut(page, ORGANIZER)
  await expect(page).toHaveURL(/\/$/)
  await signIn(page, "participant", PARTICIPANT)
  await page.getByRole("region", { name: camp }).getByRole("link").first().click()
  await page.getByRole("link", { name: "Program", exact: true }).click()
  for (const date of [source, target]) {
    await expect(page.getByRole("heading", { name: date })).toBeVisible()
  }
  // The source day and the destination day each list the block.
  await expect(block).toHaveCount(2)
})

test("the desktop calendar keeps its width and opens hidden blocks with the keyboard", async ({
  page,
}) => {
  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await page.getByRole("link", { name: camp }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: "Program", exact: true })
    .click()
  await page.setViewportSize({ width: 1280, height: 800 })
  const calendar = page.getByRole("region", { name: "Program calendar" })
  const scrollWidth = await calendar.evaluate((element) => element.scrollWidth)
  const time = { start: "06:00", end: "06:30" }
  const names = [
    `Overflow workshop ${"long title ".repeat(6)}first`,
    "Overflow workshop second",
    "Overflow workshop third",
    "Overflow workshop fourth",
  ]
  for (const name of names) await addBlock(page, { name, ...time })
  expect(await calendar.evaluate((element) => element.scrollWidth)).toBe(scrollWidth)
  await expect(
    calendar.getByRole("button", { name: /^Show details of Overflow workshop/ }),
  ).toHaveCount(2)
  const first = calendar.getByRole("button", { name: `Show details of ${names[0]}`, exact: true })
  await first.focus()
  await expect(page.getByRole("tooltip")).toContainText(names[0]!)
  const overflow = calendar.getByRole("button", { name: /^More blocks: 2/ })
  await overflow.press("Enter")
  const list = page.getByRole("dialog", { name: /06:00–06:30/ })
  await expect(list.getByRole("listitem")).toHaveCount(4)
  await page.keyboard.press("Escape")
  await expect(list).toBeHidden()
  await expect(overflow).toBeFocused()
  await overflow.press("Enter")
  await list.getByRole("button", { name: /Overflow workshop fourth ·? ?06:00/ }).press("Enter")
  const detail = page.getByRole("dialog", { name: "Overflow workshop fourth" })
  await expect(detail).toBeVisible()
  await expect(list).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(detail).toBeHidden()
  await expect(overflow).toBeFocused()
})
