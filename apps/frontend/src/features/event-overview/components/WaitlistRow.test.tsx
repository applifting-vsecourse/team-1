import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

import { renderTestRoute } from "@/test/render-test-route"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { WaitlistOffer } from "@/features/event-overview/components/WaitlistRows/hooks/useWaitlistOffers"
import { WaitlistRow } from "@/features/event-overview/components/WaitlistRows/WaitlistRow"

const LONG_NAME = "Sports and canoeing day camp for advanced campers with a final overnight trip"

const term = (id: string, name: string, day: number, position: number) => ({
  id,
  name,
  startsOn: `2027-07-${day}`,
  endsOn: `2027-07-${day + 6}`,
  status: "WAITLISTED" as const,
  priceCzk: 4900,
  waitlistPosition: position,
})
const first = term("t1", "Summer week", 10, 1)
const second = term("t2", "Second week", 17, 4)
const long = term("t3", LONG_NAME, 24, 3)

const application = (terms: ListedApplication["terms"]) =>
  ({
    id: "a1",
    firstName: "Jana",
    lastName: "Test",
    birthDate: "2013-04-12",
    gender: "FEMALE",
    email: "jana@example.com",
    submittedAt: "2027-03-01T09:00:00Z",
    terms,
  }) as ListedApplication

const offer = ({ id, name, startsOn, endsOn }: typeof first) =>
  ({
    term: { id, name, startsOn, endsOn },
    list: { roomMode: "GENDERED", freeBeds: { FEMALE: 1, MALE: 0 } },
    substitute: { applicationId: "a1", gender: "FEMALE" },
  }) as WaitlistOffer

const onConfirm = vi.fn()
const setup = (terms: (typeof first)[], offers: WaitlistOffer[], termId?: string) =>
  renderTestRoute(
    <WaitlistRow
      row={application(terms)}
      termId={termId}
      offers={offers}
      link={{ to: "/" }}
      onConfirm={onConfirm}
    />,
  )
const confirmButtons = (container: HTMLElement) =>
  within(container).queryAllByRole("button", { name: /^Confirm substitute/ })

it("puts every button on the row of its own term (#1520)", async () => {
  const longOffer = offer(long)
  setup([first, second, long], [offer(first), longOffer])

  const rows = within(await screen.findByRole("list")).getAllByRole("listitem")
  expect(rows).toHaveLength(3)
  expect(within(rows[0]!).getByText(/^Summer week · .* · Waitlisted · 1$/)).toBeVisible()
  expect(confirmButtons(rows[0]!)).toHaveLength(1)
  expect(within(rows[1]!).getByText(/^Second week · /)).toBeVisible()
  expect(confirmButtons(rows[1]!)).toHaveLength(0)
  expect(within(rows[2]!).getByText(new RegExp(`^${LONG_NAME} · `))).toBeVisible()

  await userEvent.click(confirmButtons(rows[2]!)[0]!)
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(longOffer)
})

it.each([
  ["waits in one term", [first], undefined],
  ["is filtered to one term", [first, second], "t1"],
])("keeps the plain row when the substitute %s", async (_case, terms, termId) => {
  setup(terms, [offer(first)], termId)

  expect(await screen.findByText(/^Summer week · /)).toBeVisible()
  expect(screen.queryByRole("list")).toBeNull()
  expect(confirmButtons(document.body)).toHaveLength(1)
})
