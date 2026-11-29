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
  { name, start, end }: { name: string; start: string; end: string },
) {
  await page.getByRole("button", { name: "Add block" }).click()
  const dialog = page.getByRole("dialog", { name: "Add block" })
  await dialog.getByLabel(/^Block name/).fill(name)
  await dialog.getByLabel(/^From/).fill(start)
  await dialog.getByLabel(/^To/).fill(end)
  await dialog.getByRole("button", { name: "Add block" }).click()
  await expect(dialog).toBeHidden()
}

async function expectAgenda(page: Page, long: string, brief: string) {
  const calendar = page.getByRole("region", { name: "Program calendar" })
  for (const [name, time] of [
    [long, "09:00–10:00"],
    [brief, "09:10–09:15"],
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

test("organizer moves a short block into an overlap and the participant can read both at 360 px", async ({
  page,
}) => {
  const suffix = Date.now()
  const long = `Workshop ${suffix}`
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
  await addBlock(page, { name: brief, start: "09:00", end: "09:05" })
  await chooseDay(page, day, monday)
  await addBlock(page, { name: long, start: "09:00", end: "10:00" })
  await chooseDay(page, day, sunday)

  await page.getByRole("button", { name: `Show details of ${brief} · 09:00–09:05` }).click()
  const detail = page.getByRole("dialog", { name: brief })
  await expect(detail.getByText(sunday)).toBeVisible()
  await detail.getByRole("button", { name: "Edit" }).click()
  const edit = page.getByRole("dialog", { name: "Edit block" })
  await chooseDay(page, edit.getByRole("combobox", { name: /^Day/ }), monday)
  await edit.getByLabel(/^From/).fill("09:10")
  await edit.getByLabel(/^To/).fill("09:15")
  await expect(edit.getByRole("alert")).toContainText(long)
  await edit.getByRole("button", { name: "Save changes" }).click()
  await expect(edit).toBeHidden()
  await expect(page.getByRole("button", { name: new RegExp(brief) })).toHaveCount(0)
  await chooseDay(page, day, monday)
  await expectAgenda(page, long, brief)
  await expect(page.getByRole("button", { name: `Move block ${brief}` })).toHaveCount(0)

  await page.setViewportSize({ width: 1280, height: 800 })
  const move = page.getByRole("button", { name: `Move block ${brief}` })
  await move.press("Space")
  await move.press("ArrowDown")
  await expect(page.getByText("09:40–09:45", { exact: true })).toBeVisible()
  await move.press("Escape")
  await expect(page.getByText("09:40–09:45", { exact: true })).toHaveCount(0)

  await signOut(page, ORGANIZER)
  await expect(page).toHaveURL(/\/$/)
  await page.setViewportSize({ width: 360, height: 800 })
  await signIn(page, "participant", PARTICIPANT)
  // My applications: the rows of the event's section.
  await page.getByRole("region", { name: camp }).getByRole("link").first().click()
  await page.getByRole("link", { name: "Program", exact: true }).click()
  await expect(day).toHaveText(sunday)
  await expect(page.getByRole("button", { name: new RegExp(brief) })).toHaveCount(0)
  await chooseDay(page, day, monday)
  await expectAgenda(page, long, brief)
  await page.getByRole("button", { name: `Show details of ${brief} · 09:10–09:15` }).click()
  await expect(detail.getByText(monday)).toBeVisible()
  await expect(detail.getByText("09:10–09:15", { exact: false })).toBeVisible()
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
    await chooseDay(page, day, date)
    await expect(block).toBeVisible()
  }
})

test("organizer copies a block to another term and day without changing the source", async ({
  page,
}) => {
  const name = `Workshop ${Date.now()}`
  const actions = page.getByRole("button", { name: `Actions for ${name}`, exact: true })
  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  await page.getByRole("link", { name: camp }).click()
  await page
    .getByRole("navigation", { name: "Event sections" })
    .getByRole("link", { name: "Program", exact: true })
    .click()
  await page.getByRole("button", { name: "Add block" }).click()
  const create = page.getByRole("dialog", { name: "Add block" })
  await create.getByLabel(/^Block name/).fill(name)
  await create.getByLabel(/^From/).fill("10:00")
  await create.getByLabel(/^To/).fill("11:00")
  await create.getByLabel("Place").fill("Hall")
  await create.getByLabel("Description").fill("Bring a notebook")
  await create.getByRole("button", { name: "Add block" }).click()
  await expect(create).toBeHidden()
  for (const [item, title] of [
    ["Edit block", "Edit block"],
    ["Copy block", "Copy block"],
    ["Delete block", "Delete block?"],
  ]) {
    await actions.press("Enter")
    await page.getByRole("menuitem", { name: item }).press("Enter")
    const dialog = page.getByRole("dialog", { name: title })
    await expect(dialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(actions).toBeFocused()
  }

  await actions.click()
  await page.getByRole("menuitem", { name: "Copy block" }).click()
  const copy = page.getByRole("dialog", { name: "Copy block" })
  await expect(copy.getByRole("alert")).toContainText(name)
  const submit = copy.getByRole("button", { name: "Copy", exact: true })
  await submit.click()
  await expect(copy).toBeHidden()
  await expect(actions).toHaveCount(2)
  const copies = page.getByRole("article").filter({ has: actions })
  const highlighted = copies.and(page.locator('[data-highlighted="true"]'))
  await expect(highlighted).toHaveCount(1)
  const originalColor = await copies
    .and(page.locator('[data-highlighted="false"]'))
    .evaluate((block) => getComputedStyle(block).backgroundColor)
  await expect(highlighted).not.toHaveCSS("background-color", originalColor)
  await actions.first().click()
  await page.getByRole("menuitem", { name: "Copy block" }).click()
  await copy.getByRole("combobox", { name: "Target term" }).click()
  await page.getByRole("option").last().click()
  await copy.getByRole("combobox", { name: "Target day" }).click()
  await page.getByRole("option").last().click()
  const targetDay = await copy.getByRole("combobox", { name: "Target day" }).innerText()
  const date = targetDay.split(", ").at(-1)!
  await submit.click()
  await expect(copy).toBeHidden()
  await expect(page.getByRole("combobox", { name: "Term", exact: true })).toBeFocused()

  await page.setViewportSize({ width: 360, height: 800 })
  await expect(page.getByRole("combobox", { name: "Day", exact: true })).toContainText(date)
  const copyRow = page.getByRole("listitem").filter({ has: actions })
  await expect(copyRow).toHaveAttribute("data-highlighted", "true")
  await actions.click()
  await page.getByRole("menuitem", { name: "Edit block" }).click()
  const edit = page.getByRole("dialog", { name: "Edit block" })
  await expect(edit).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(edit).toBeHidden()
  await expect(actions).toBeFocused()
  await page.getByRole("button", { name: `Show details of ${name} · 10:00–11:00 · Hall` }).click()
  const detail = page.getByRole("dialog", { name })
  await expect(detail.getByText("Bring a notebook")).toBeVisible()
  await detail.getByRole("button", { name: "Edit" }).click()
  await edit.getByLabel(/^Block name/).fill(`${name} updated`)
  await edit.getByRole("button", { name: "Save changes" }).click()
  await expect(edit).toBeHidden()
  await page.getByRole("combobox", { name: "Term", exact: true }).click()
  await page.getByRole("option").first().click()
  await expect(actions).toHaveCount(2)
  await expect(page.getByRole("button", { name: `Actions for ${name} updated` })).toHaveCount(0)
})
