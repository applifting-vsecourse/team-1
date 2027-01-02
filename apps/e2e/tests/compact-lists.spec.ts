import { expect, test, type Locator, type Page } from "@playwright/test"
import { ORGANIZER, PARTICIPANT } from "./support/accounts"
import { openEventList, signIn } from "./support/auth"
import { expectCompactHeading, expectFitsViewport } from "./support/layout"

const event = "Letní kemp 2027"
const participant = "Jana Nováková"
const firstTermDates = /4.*10 Jul 2027/
const backend = `http://localhost:${process.env.E2E_BACKEND_PORT ?? 4190}/api`

async function openEvent(page: Page) {
  await signIn(page, "organizer", ORGANIZER)
  await openEventList(page)
  const eventLink = page.getByRole("link", { name: /Letní kemp 2027(?! – demo)/ })
  await expectFitsViewport(page, eventLink)
  const eventHeight = (await eventLink.boundingBox())!.height
  const href = await eventLink.getAttribute("href")
  expect(href).toMatch(/^\/organizer\/events\/[^/]+$/)
  await eventLink.click()
  await expect(page.getByRole("heading", { name: event, level: 1 })).toBeVisible()
  return { eventPath: href!, eventId: href!.split("/").at(-1)!, eventHeight }
}

async function disclose(button: Locator, touch: boolean) {
  await expect(button).toHaveAttribute("aria-expanded", "false")
  const bounds = await button.boundingBox()
  expect(bounds?.height).toBeGreaterThanOrEqual(44)
  if (touch) await button.tap()
  else await button.press("Enter")
  await expect(button).toHaveAttribute("aria-expanded", "true")
}

async function checkParticipantPreview(page: Page, row: Locator, trigger: Locator, touch: boolean) {
  const gender = row.getByRole("button", { name: "Woman", exact: true })
  await expect(gender.getByRole("img", { name: "Woman", exact: true })).toBeVisible()
  await expect(trigger).toHaveAccessibleDescription("Woman")
  if (touch) await gender.tap()
  else {
    await trigger.focus()
    await page.keyboard.press("Shift+Tab")
    await expect(gender).toBeFocused()
  }
  await expect(page.getByRole("tooltip")).toHaveText("Woman")
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("tooltip")).toBeHidden()
}

async function clickCoveredPlace(page: Page, place: Locator, touch: boolean) {
  await place.scrollIntoViewIfNeeded()
  // Use physical coordinates because the disclosure covers the departure place.
  const bounds = (await place.boundingBox())!
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  if (touch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}

type RoomParticipant = { applicationTermId: string; firstName: string; lastName: string }
type Room = {
  id: string
  name: string
  capacity: number
  extraBeds: number
  beds: number
  participants: RoomParticipant[]
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 360, height: 800 },
]) {
  const touch = viewport.width === 360
  test.describe(`Compact lists at ${viewport.width} px`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch })

    test("shows the event and application status before opening details", async ({ page }) => {
      const { eventPath, eventHeight } = await openEvent(page)
      const eventTitle = page.getByRole("heading", { name: event, level: 1 })
      const occupancy = page.getByRole("heading", { name: "Occupancy by term" })
      const term = page.getByRole("heading", { name: firstTermDates })
      await expectFitsViewport(page, eventTitle, occupancy, term)
      await expectCompactHeading(eventTitle)
      await expect(
        page.getByRole("main").getByText("Applications open", { exact: true }),
      ).toBeVisible()
      await expect(page.getByRole("progressbar", { name: "Occupied" }).first()).toBeVisible()

      await page.goto(`${eventPath}/applications?q=${encodeURIComponent(participant)}`)
      const row = page.getByRole("listitem").filter({
        has: page.getByRole("link", { name: participant, exact: true }),
      })
      const trigger = row.getByRole("button", { name: /(?:Show|Hide) details/ })
      await expectFitsViewport(page, row, trigger)
      await expect(row.getByText("Confirmed", { exact: true }).first()).toBeVisible()
      await expect(row.getByText(/1\. týden/)).toBeVisible()
      await expect(row.getByText(PARTICIPANT.email)).toBeHidden()
      const action = row.getByRole("link", { name: participant, exact: true })
      const received = row.getByText(/received \d/)
      await expect(received).toBeVisible()
      await expectFitsViewport(page, action)
      if (touch) await disclose(trigger, true)
      else {
        await trigger.press("Enter")
        await expect(trigger).toHaveAttribute("aria-expanded", "true")
      }
      const email = row.getByText(PARTICIPANT.email)
      await expectFitsViewport(page, received, email, action)
      await email.click()
      await expect(trigger).toHaveAttribute("aria-expanded", "true")
      await action.click()

      const title = page.getByRole("heading", { name: participant })
      const statuses = page.getByRole("region", { name: "Terms", exact: true })
      await expectFitsViewport(
        page,
        title,
        statuses.getByRole("heading", { name: "Terms", exact: true }),
      )
      await expectCompactHeading(title)
      const firstTerm = statuses.getByRole("listitem").filter({
        has: page.getByRole("heading", { name: /^1\. týden ·/ }),
      })
      await expect(firstTerm.getByRole("heading", { name: firstTermDates })).toBeVisible()
      await expect(firstTerm.getByText("Confirmed", { exact: true })).toBeVisible()
      // On a phone the occupancy count sits above its fixed-width bar (user decision 2026-11-28), one
      // 10 px line more than the count and bar side by side.
      expect(eventHeight).toBeLessThanOrEqual(touch ? 190 : 100)
    })

    test("keeps occupancy and room actions available when participants are collapsed", async ({
      page,
    }) => {
      const { eventId, eventPath } = await openEvent(page)
      const response = await page.request.get(`${backend}/organizer/events/${eventId}/occupancy`)
      await expect(response).toBeOK()
      const { terms } = (await response.json()) as { terms: { id: string }[] }
      const assignments = `${backend}/organizer/events/${eventId}/terms/${terms[0]!.id}/room-assignments`
      const assignmentResponse = await page.request.get(assignments)
      await expect(assignmentResponse).toBeOK()
      const { rooms, unassigned } = (await assignmentResponse.json()) as {
        rooms: Room[]
        unassigned: RoomParticipant[]
      }
      const isJana = ({ firstName, lastName }: RoomParticipant) =>
        `${firstName} ${lastName}` === participant
      const assigned = rooms.find((room) => room.participants.some(isJana))
      const room = assigned ?? rooms.find((room) => room.name === "1")!
      const count = room.participants.length + (assigned ? 0 : 1)
      if (!assigned) {
        const jana = unassigned.find(isJana)!
        await expect(
          await page.request.put(`${assignments}/${jana.applicationTermId}`, {
            data: { roomId: room.id, alsoTermIds: [] },
          }),
        ).toBeOK()
      }

      await page.goto(`${eventPath}/rooms`)
      const menu = page.getByRole("button", { name: `Room actions – ${room.name}`, exact: true })
      const row = page.getByRole(touch ? "listitem" : "row").filter({ has: menu })
      const trigger = row.getByRole("button", { name: /^Participants · / })
      const actions = row.getByRole("button", { name: `Actions for ${participant}`, exact: true })
      await expectFitsViewport(page, row, menu, trigger)
      await checkParticipantPreview(page, row, trigger, touch)
      if (touch) {
        const term = page.getByRole("combobox", { name: "Term" })
        const add = page.getByRole("button", { name: "Add room", exact: true })
        const termBounds = (await term.boundingBox())!
        const addBounds = (await add.boundingBox())!
        expect(termBounds.y).toBeLessThan(addBounds.y)
        expect(addBounds.y).toBeLessThan((await menu.boundingBox())!.y)
      }
      if (count > 1) await expect(trigger).toContainText(`+${count - 1}`)
      await expect(row.getByText(`${count} / ${room.beds}`, { exact: true })).toBeVisible()
      await expect(actions).toBeHidden()
      if (touch) await menu.tap()
      else await menu.press("Enter")
      const roomActionRole = touch ? "button" : "menuitem"
      await expect(page.getByRole(roomActionRole, { name: "Edit room" })).toBeVisible()
      await expect(page.getByRole(roomActionRole, { name: "Delete room" })).toBeVisible()
      await page.getByRole(roomActionRole, { name: "Edit extra beds" }).click()
      const assignmentDialog = page.getByRole("dialog", { name: `Extra beds in room ${room.name}` })
      await expectFitsViewport(page, assignmentDialog)
      await assignmentDialog.getByRole("button", { name: "Cancel" }).click()
      await expect(menu).toBeFocused()
      await disclose(trigger, touch)
      await expectFitsViewport(page, actions, menu)
      await actions.click()
      const roomActions = touch ? page.getByRole("dialog", { name: participant }) : page
      const actionRole = touch ? "button" : "menuitem"
      await expect(
        roomActions.getByRole(actionRole, { name: "Move to another room…" }),
      ).toBeVisible()
      await expect(roomActions.getByRole(actionRole, { name: "Remove from room" })).toBeVisible()

      await page.goto(`${eventPath}/rooms?view=overview`)
      const card = page.getByRole("listitem").filter({
        has: page.getByRole("heading", { name: room.name, exact: true, level: 3 }),
      })
      const beds = card.getByRole("button", { name: `Beds · ${room.name} ·` })
      const person = card.locator("ul").getByRole("link", { name: participant, exact: true })
      await expectFitsViewport(page, beds)
      await checkParticipantPreview(page, card, beds, touch)
      if (count > 1) await expect(beds).toContainText(`+${count - 1}`)
      else await expect(beds).toHaveText(participant)
      await expect(person).toBeHidden()
      await expect(card.getByText(`${count} / ${room.beds}`, { exact: true })).toBeVisible()
      await disclose(beds, touch)
      if (count < room.beds)
        await expect(card.locator("ul").getByText("Free bed").first()).toBeVisible()
      await expectFitsViewport(
        page,
        person,
        card.getByRole("button", { name: `Actions for ${participant}`, exact: true }),
      )
      await beds.click()
      await expect(person).toBeHidden()
      const roomMenu = card.getByRole("button", { name: `Room actions – ${room.name}` })
      if (touch) await roomMenu.tap()
      else await roomMenu.press("Enter")
      await page.getByRole(roomActionRole, { name: "Edit extra beds" }).click()
      const dialog = page.getByRole("dialog", { name: `Extra beds in room ${room.name}` })
      const extraCount = room.extraBeds + 2
      await dialog
        .getByRole("spinbutton", { name: "Number of extra beds" })
        .fill(String(extraCount))
      await dialog.getByRole("button", { name: "Save", exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(roomMenu).toBeFocused()
      await expect(
        card.getByText(`${room.capacity} beds + ${extraCount} extra beds`, { exact: true }),
      ).toBeVisible()
      await expect(
        card.getByText(`${count} / ${room.capacity + extraCount}`, { exact: true }),
      ).toBeVisible()
      await page.emulateMedia({ media: "print" })
      await expect(roomMenu).toBeHidden()
      await expect(person).toBeVisible()
      await expect(beds).toBeHidden()
      await expect(
        await page.request.patch(
          `${backend}/organizer/events/${eventId}/terms/${terms[0]!.id}/rooms/${room.id}/extra-beds`,
          { data: { extraBeds: room.extraBeds } },
        ),
      ).toBeOK()
    })

    test("keeps the term menu items easy to tap", async ({ page }) => {
      test.skip(!touch, "The 44 px target is for phones")
      const { eventPath } = await openEvent(page)
      await page.goto(`${eventPath}/terms`)
      await page
        .getByRole("button", { name: /^Actions for / })
        .first()
        .tap()
      const items = page.getByRole("menuitem")
      await expect(items).toHaveCount(3)
      for (const item of await items.all())
        // Polled: the menu scales in, so the first box is smaller than the item.
        await expect
          .poll(async () => Math.round((await item.boundingBox())!.height))
          .toBeGreaterThanOrEqual(44)
    })

    test("shows the participant phone on the expanded ride", async ({ page, browser }) => {
      const { eventId, eventPath } = await openEvent(page)
      const endpoint = `${backend}/organizer/events/${eventId}/transport`
      const transportList = await page.request.get(endpoint)
      await expect(transportList).toBeOK()
      const { terms } = (await transportList.json()) as { terms: { termId: string }[] }
      const termId = terms[0]!.termId
      const name = `Bus E2E ${Date.now()}`
      const departurePlace = "Praha, Černý Most"
      await expect(
        await page.request.post(endpoint, {
          data: {
            termId,
            kind: "SCHEDULED",
            name,
            departureAt: "2027-07-04T06:00:00.000Z",
            departurePlace,
          },
        }),
      ).toBeOK()

      const updatedList = await page.request.get(endpoint)
      await expect(updatedList).toBeOK()
      const updated = (await updatedList.json()) as {
        terms: { transports: { id: string; name: string }[] }[]
      }
      const transportId = updated.terms[0]!.transports.find((item) => item.name === name)!.id
      await page.goto(`${eventPath}/transport`)
      const row = page.getByRole("listitem").filter({
        has: page.getByRole("heading", { name, exact: true }),
      })
      const trigger = row.getByRole("button", { name: `Participants: 0 · ${name}` })
      const actions = row.getByRole("button", { name: `Actions for transport ${name}` })
      await expectFitsViewport(page, row, trigger, actions, row.getByText(departurePlace))
      await expect(row.locator("time")).toContainText(/08:00/)
      const place = row.getByText(departurePlace)
      await clickCoveredPlace(page, place, touch)
      await expect(trigger).toHaveAttribute("aria-expanded", "true")
      await expect(row.getByText("Nobody has chosen this transport yet.")).toBeVisible()
      await clickCoveredPlace(page, place, touch)
      await expect(trigger).toHaveAttribute("aria-expanded", "false")
      await trigger.press("Enter")
      await expect(trigger).toHaveAttribute("aria-expanded", "true")
      await trigger.press("Space")
      await expect(trigger).toHaveAttribute("aria-expanded", "false")
      if (touch) await actions.tap()
      else await actions.click()
      await expectFitsViewport(
        page,
        page.getByRole("menuitem", { name: "Edit", exact: true }),
        page.getByRole("menuitem", { name: "Print", exact: true }),
      )
      if (touch) {
        for (const action of ["Edit", "Print", "Delete"]) {
          const item = page.getByRole("menuitem", { name: action, exact: true })
          // Polled: the menu scales in, so the first box is smaller than the item.
          await expect
            .poll(async () => Math.round((await item.boundingBox())!.height))
            .toBeGreaterThanOrEqual(44)
        }
      }
      await page.getByRole("menuitem", { name: "Edit", exact: true }).click()
      await expect(page.getByRole("menu")).toBeHidden()

      const dialog = page.getByRole("dialog", { name: "Edit transport" })
      const calendarButton = dialog.getByRole("button", { name: "Choose a date in the calendar" })
      await calendarButton.click()
      const picker = page.locator('[data-slot="popover-content"]').filter({
        has: page.getByRole("grid"),
      })
      const grid = picker.getByRole("grid")
      const done = picker.getByRole("button", { name: "Done" })
      await expectFitsViewport(page, picker, grid, done)
      const pickerWidth = (await picker.boundingBox())!.width
      const gridWidth = (await grid.boundingBox())!.width
      expect(pickerWidth - gridWidth).toBeLessThanOrEqual(24)
      const time = picker.getByRole("textbox", { name: "Time" })
      await time.fill("14:35")
      await done.click()
      await expect(dialog.getByRole("textbox", { name: /Departure date and time/ })).toHaveValue(
        /14:35$/,
      )
      await dialog.getByRole("button", { name: "Discard changes" }).click()

      const baseURL = new URL(page.url()).origin
      const guest = await browser.newContext({ baseURL, locale: "en-GB" })
      try {
        const guestPage = await guest.newPage()
        await signIn(guestPage, "participant", PARTICIPANT)
        await expect(guestPage).toHaveURL(/\/participant$/)
        const applicationLink = guestPage
          .getByRole("region", { name: /Letní kemp 2027(?! – demo)/ })
          .getByRole("link")
          .first()
        const applicationPath = await applicationLink.getAttribute("href")
        const applicationId = applicationPath!.split("/").at(-1)!
        await expect(
          await guestPage.request.put(
            `${backend}/participant/applications/${applicationId}/transport`,
            {
              data: { termId, transportId },
            },
          ),
        ).toBeOK()
      } finally {
        await guest.close()
      }

      await page.reload()
      const participantCount = row.getByRole("button", { name: `Participants: 1 · ${name}` })
      const participantLink = row.getByRole("link", { name: participant, exact: true })
      await expect(participantLink).toBeHidden()
      await disclose(participantCount, touch)
      const contacts = await page.request.get(endpoint + "/" + transportId + "/participants")
      const { participants } = (await contacts.json()) as {
        participants: { phone: string | null }[]
      }
      const phone = row.getByText(participants[0]!.phone ?? "—", { exact: true }).first()
      await expectFitsViewport(page, participantLink, phone)
      await participantLink.click()
      await expect(page.getByRole("heading", { name: participant, exact: true })).toBeVisible()
      await page.getByRole("link", { name: "Back to transport" }).click()
      await expect(participantCount).toBeVisible()
    })
  })
}
