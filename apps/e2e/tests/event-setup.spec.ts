import { devices, expect, test } from "@playwright/test"
import {
  addRoom,
  chooseEvaluationMode,
  createEventWithTerm,
  TERM_YEAR,
  launchRegistration,
} from "./support/event-setup"
import {
  assertSwipeAndCancelDoNotAssign,
  dragToRoom,
  FIRST_ROOM,
  FULL_ROOM,
  LAST_FREE_ROOM,
  openAssignments,
  openRoomAction,
  roomCard,
  roomChoice,
  test as assignmentTest,
  unassignedDragHandle,
} from "./support/room-assignment"

// A complete setup allows sharing a scheduled link before submissions open.
// May of this year has six weeks in the grid, which the double-click check below needs.
const SIX_ROW_YEAR = 2032

test.describe("Event setup", () => {
  test("organizer creates an event, adds a term with a price and sees that a room is missing", async ({
    page,
  }) => {
    await createEventWithTerm(page, `E2E akce ${Date.now()}`)

    await page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Overview" })
      .click()
    await expect(page.getByRole("heading", { name: "Application setup" })).toBeVisible()
    await expect(page.getByText("Done: 1 / 4")).toBeVisible()
    await expect(page.getByText("The event is not ready yet.")).toBeVisible()
    const sections = page.getByRole("navigation", { name: "Event sections" })
    const applications = sections.getByRole("button", { name: "Applications" })
    await expect(applications).toHaveAttribute("aria-disabled", "true")
    await applications.hover()
    const explanation = page.getByRole("dialog", { name: "The event is not ready yet." })
    await expect(explanation.getByText("Complete the steps in Overview.")).toBeVisible()
    const overview = page.url()
    await explanation.getByRole("link", { name: "Go to Overview" }).click()
    await expect(page).toHaveURL(overview)
    await page.goto(`${overview.replace(/\/$/, "")}/applications`)
    await expect(page).toHaveURL(overview)
    await expect(page.getByRole("link", { name: "Set capacity" })).toBeVisible()
    await expect(page.getByRole("button", { name: /Copy/ })).toHaveCount(0)
  })

  test("organizer adds a room, launches registration and copies the application link", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await createEventWithTerm(page, `E2E akce ${Date.now()}`)

    await page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Overview" })
      .click()
    await page.getByRole("link", { name: "Set capacity" }).click()
    await page.getByRole("button", { name: "Add room" }).first().click()
    const dialog = page.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Pokoj E2E")
    await dialog.getByLabel("Capacity").fill("5")
    await dialog.getByRole("button", { name: "Add room" }).click()
    await expect(page.getByRole("cell", { name: "Pokoj E2E", exact: true })).toBeVisible()

    // A room alone does not open the link: the evaluation mode has to be chosen too (US-560).
    const sections = page.getByRole("navigation", { name: "Event sections" })
    await sections.getByRole("link", { name: "Overview" }).click()
    await expect(page.getByText("Done: 2 / 4")).toBeVisible()
    await expect(page.getByRole("heading", { name: "Occupancy by term" })).toBeVisible()
    await expect(page.getByRole("link", { name: "View applications" })).toHaveCount(0)
    await expect(sections.getByRole("button", { name: "Accommodation" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    await page.goBack()
    await expect(page.getByRole("cell", { name: "Pokoj E2E", exact: true })).toBeVisible()

    await chooseEvaluationMode(page, "Automatic")
    await page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Overview" })
      .click()
    await expect(page.getByRole("link", { name: "Edit terms and prices" })).toHaveAttribute(
      "href",
      /\/terms$/,
    )
    await expect(page.getByRole("link", { name: "Set capacity" })).toHaveAttribute(
      "href",
      /\/rooms$/,
    )
    await launchRegistration(page)
    const link = await page.getByRole("link", { name: "Open page" }).getAttribute("href")
    await expect(page.getByRole("button", { name: /Copy/ })).toHaveCount(1)
    await page.getByRole("button", { name: "Copy link", exact: true }).click()
    await expect(page.getByText("Link copied to the clipboard")).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link)

    await sections.getByRole("link", { name: "Terms" }).click()
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.clock.setFixedTime(new Date(`${SIX_ROW_YEAR}-05-01T10:00:00Z`))
    await page.getByRole("button", { name: "Add term" }).first().click()
    const term = page.getByRole("dialog", { name: "Add term" })
    await term.getByLabel("Term name").fill("Druhý termín E2E")
    // In a six-row month, a new hint below the grid would move next week under the pointer.
    await expect(term.getByRole("grid").locator("tbody tr")).toHaveCount(6)
    const day = term.getByRole("grid").getByText("10", { exact: true })
    await day.click({ position: { x: 24, y: 25 } })
    await expect(term.getByText("10 May · now select the end.")).toBeVisible()
    await page.mouse.down()
    await page.mouse.up()
    await expect(term.getByLabel("Start date")).toHaveValue(`10/05/${SIX_ROW_YEAR}`)
    await expect(term.getByLabel("End date")).toHaveValue(`10/05/${SIX_ROW_YEAR}`)
    await term.getByLabel("Term price").fill("4500")
    await term.getByRole("button", { name: "Add term" }).click()
    await expect(page.getByText("The term Druhý termín E2E was added.")).toBeVisible()
    await sections.getByRole("link", { name: "Overview" }).click()
    await expect(page.getByRole("heading", { name: "Application setup" })).toBeVisible()
    await expect(page.getByText("The event is not ready yet.")).toHaveCount(0)
    await sections.getByRole("link", { name: "Applications" }).click()
    await expect(page).toHaveURL(/\/applications$/)
  })

  test("the scheduled link survives a time change, cancellation and launch", async ({
    page,
    context,
    browser,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await createEventWithTerm(page, `E2E plán ${Date.now()}`)
    const overview = page
      .getByRole("navigation", { name: "Event sections" })
      .getByRole("link", { name: "Overview" })
    await overview.click()
    await page.getByRole("link", { name: "Schedule", exact: true }).click()
    const launchForm = page.locator("form").filter({ has: page.getByLabel("Launch time") })
    await launchForm.getByLabel("Launch date").fill(`01/06/${TERM_YEAR}`)
    await launchForm.getByLabel("Launch time").fill("09:00")
    await launchForm.getByRole("button", { name: "Schedule launch" }).click()
    await expect(
      page.getByText(`1 Jun ${TERM_YEAR} at 09:00 (Prague)`, { exact: true }),
    ).toBeVisible()

    await overview.click()
    await expect(page.getByRole("link", { name: "Set capacity" })).toBeVisible()
    const openPage = page.getByRole("link", { name: "Open page" })
    await expect(openPage).toHaveCount(0)
    await addRoom(page)
    await chooseEvaluationMode(page, "Automatic")
    await overview.click()
    await page.getByRole("button", { name: "Copy link", exact: true }).click()
    await expect(page.getByText("Link copied to the clipboard")).toBeVisible()
    const link = await page.evaluate(() => navigator.clipboard.readText())
    await expect(openPage).toHaveAttribute("href", link)

    const guest = await browser.newContext({ locale: "en-GB" })
    try {
      const visitor = await guest.newPage()
      const firstName = visitor.getByLabel("First name")
      await visitor.goto(link)
      await expect(
        visitor.getByRole("heading", {
          name: new RegExp(`Registration opens on 1 Jun ${TERM_YEAR} at 09:00`),
        }),
      ).toBeVisible()
      await expect(firstName).toHaveCount(0)

      await page.getByRole("link", { name: "Change time" }).click()
      await launchForm.getByLabel("Launch time").fill("10:30")
      await launchForm.getByRole("button", { name: "Save changes" }).click()
      await expect(
        page.getByText(`1 Jun ${TERM_YEAR} at 10:30 (Prague)`, { exact: true }),
      ).toBeVisible()
      await visitor.reload()
      await expect(
        visitor.getByRole("heading", {
          name: new RegExp(`Registration has moved to 1 Jun ${TERM_YEAR} at 10:30`),
        }),
      ).toBeVisible()
      await expect(firstName).toHaveCount(0)

      await page.getByRole("button", { name: "Cancel schedule" }).click()
      await expect(page.getByRole("button", { name: "Schedule launch" })).toBeVisible()
      await visitor.reload()
      await expect(
        visitor.getByRole("heading", { name: "The registration schedule has changed" }),
      ).toBeVisible()
      await expect(firstName).toHaveCount(0)

      await overview.click()
      await expect(openPage).toHaveAttribute("href", link)
      await launchRegistration(page)
      await expect(page.getByRole("dialog")).toHaveCount(0)
      await expect(openPage).toHaveAttribute("href", link)
      await visitor.reload()
      await expect(firstName).toBeVisible()
    } finally {
      await guest.close()
    }
  })
})

assignmentTest.describe("Room assignments on a touch phone", () => {
  const { deviceScaleFactor, hasTouch, isMobile, userAgent } = devices["Pixel 7"]
  assignmentTest.use({
    deviceScaleFactor,
    hasTouch,
    isMobile,
    userAgent,
    viewport: { width: 360, height: 800 },
  })

  assignmentTest(
    "organizer assigns, locks, moves and removes a participant at 360 px",
    async ({ page, assignment }) => {
      const { person } = assignment
      await openAssignments(page, assignment)
      const views = page.getByRole("radiogroup", { name: "Accommodation view" })
      for (const view of await views.getByRole("radio").all()) {
        await expect(view).toBeInViewport({ ratio: 1 })
      }
      await assertSwipeAndCancelDoNotAssign(page, person)

      const assign = page.getByRole("button", { name: "Assign " + person + " to a room" })
      const actions = page.getByRole("button", { name: "Actions for " + person, exact: true })
      const dialog = page.getByRole("dialog")
      const checkDialogGender = async () => {
        await expect(page.getByRole("tooltip")).toBeHidden()
        await dialog.getByRole("button", { name: "Woman", exact: true }).tap()
        await expect(page.getByRole("tooltip")).toHaveText("Woman")
      }
      expect(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth])).toEqual(
        [360, 360],
      )
      const unassigned = page.getByRole("listitem").filter({ has: assign })
      await unassigned.getByRole("button", { name: "Woman", exact: true }).tap()
      await expect(page.getByRole("tooltip")).toHaveText("Woman")
      await expect(dialog).toBeHidden()
      await assign.tap()
      expect(await dialog.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(328)
      await checkDialogGender()
      await roomChoice(page, LAST_FREE_ROOM).tap()
      await expect(dialog.getByRole("button", { name: "Assign", exact: true })).toBeInViewport()
      await dialog.getByRole("button", { name: "Assign", exact: true }).tap()
      const originalRoom = roomCard(page, LAST_FREE_ROOM)
      await originalRoom.getByRole("button", { name: /^Participants · / }).tap()
      const moreActions = page.getByRole("button", { name: "More actions" })
      await expect(page.getByRole("button", { name: "Collapse all" })).toBeHidden()
      await expect(page.getByRole("link", { name: "Show term capacities" })).toBeHidden()
      await moreActions.tap()
      await expect(page.getByRole("menuitem", { name: "Show term capacities" })).toBeVisible()
      await page.getByRole("menuitem", { name: "Collapse all" }).tap()
      await expect(originalRoom.getByRole("button", { name: /^Participants · / })).toHaveAttribute(
        "aria-expanded",
        "false",
      )
      await expect(page.getByRole("menu", { includeHidden: true })).toHaveCount(0)
      await moreActions.tap()
      await page.getByRole("menuitem", { name: "Expand all" }).tap()
      await expect(
        originalRoom.getByRole("button", { name: "Actions for " + person, exact: true }),
      ).toBeVisible()

      await openRoomAction(page, actions, "Move to another room…")
      await expect(roomChoice(page, LAST_FREE_ROOM)).toBeDisabled()
      await roomChoice(page, FULL_ROOM).tap()
      await dialog.getByRole("button", { name: "Continue", exact: true }).tap()
      await checkDialogGender()
      await dialog.getByRole("button", { name: "Move", exact: true }).tap()
      const fullDialog = page.getByRole("dialog", { name: FULL_ROOM + " is full" })
      await expect(fullDialog.getByRole("button", { name: "Assign as an extra bed" })).toBeVisible()
      await fullDialog.getByRole("button", { name: "Cancel" }).tap()
      await expect(
        originalRoom.getByRole("button", { name: "Actions for " + person, exact: true }),
      ).toBeVisible()

      await openRoomAction(page, actions, "Lock in room")
      await expect(
        originalRoom.getByRole("button", { name: "Locked in room · " + person }),
      ).toBeVisible()
      await expect(originalRoom.getByRole("img", { name: "Woman", exact: true })).toBeVisible()
      await expect(
        originalRoom.getByRole("button", { name: "Individual · " + person }),
      ).toBeVisible()
      const nameLink = originalRoom.getByRole("link", { name: person, exact: true })
      const lines = await nameLink.evaluate((link) => {
        const range = document.createRange()
        range.selectNodeContents(link)
        return range.getClientRects().length
      })
      expect(lines).toBeLessThanOrEqual(2)
      await openRoomAction(page, actions, "Move to another room…")
      await page
        .getByRole("dialog", { name: "Move locked assignment?" })
        .getByRole("button", { name: "Continue to move" })
        .tap()
      await roomChoice(page, FIRST_ROOM).tap()
      await dialog.getByRole("button", { name: "Continue", exact: true }).tap()
      await checkDialogGender()
      await dialog.getByRole("button", { name: "Move", exact: true }).tap()
      const destinationRoom = roomCard(page, FIRST_ROOM)
      await destinationRoom.getByRole("button", { name: /^Participants · / }).tap()
      await expect(
        destinationRoom.getByRole("button", { name: "Actions for " + person, exact: true }),
      ).toBeVisible()
      await expect(
        destinationRoom.getByRole("button", { name: "Locked in room · " + person }),
      ).toBeVisible()
      await openRoomAction(page, actions, "Remove from room")
      await page
        .getByRole("dialog", { name: "Remove locked assignment?" })
        .getByRole("button", { name: "Remove from room" })
        .tap()
      await expect(assign).toBeVisible()
      await expect(actions).toHaveCount(0)
    },
  )
})

assignmentTest(
  "organizer drags with a mouse and gets the same extra-bed confirmation",
  async ({ page, assignment }) => {
    const { person } = assignment
    await page.setViewportSize({ width: 1280, height: 900 })
    await openAssignments(page, assignment)
    const views = page.getByRole("radiogroup", { name: "Accommodation view" })
    const moreActions = page.getByRole("button", { name: "More actions" })
    expect(
      await views.evaluate((group) => group.scrollWidth - group.parentElement!.clientWidth),
    ).toBeLessThanOrEqual(0)
    const viewsBox = await views.boundingBox()
    const printBox = await page.getByRole("button", { name: "Print", exact: true }).boundingBox()
    expect(Math.abs(viewsBox!.y - printBox!.y)).toBeLessThan(3)
    await moreActions.press("Enter")
    const menu = page.getByRole("menu")
    await expect(menu.getByRole("menuitem", { name: "Copy rooms from term…" })).toBeVisible()
    await expect(menu.getByRole("menuitem", { name: /Room mode/ })).toBeVisible()
    await expect(menu.getByRole("menuitem", { name: "Show term capacities" })).toBeVisible()
    await page.keyboard.press("Escape")
    await dragToRoom(page, unassignedDragHandle(page, person), LAST_FREE_ROOM)
    const originalRoom = page.getByRole("row").filter({
      has: page.getByRole("cell", { name: LAST_FREE_ROOM, exact: true }),
    })
    await expect(originalRoom.getByRole("button", { name: /^Participants · / })).toBeVisible()
    await page.getByRole("button", { name: "Expand all" }).press("Enter")
    const actions = originalRoom.getByRole("button", { name: "Actions for " + person, exact: true })
    await expect(actions).toBeVisible()
    const draggable = originalRoom.getByRole("button", { name: "Drag " + person, exact: true })
    await dragToRoom(page, draggable, FULL_ROOM, "E2E Room 1")
    const fullDialog = page.getByRole("dialog", { name: FULL_ROOM + " is full" })
    await expect(fullDialog.getByRole("button", { name: "Assign as an extra bed" })).toBeVisible()
    await fullDialog.getByRole("button", { name: "Cancel" }).click()
    await expect(actions).toBeVisible()
  },
)
