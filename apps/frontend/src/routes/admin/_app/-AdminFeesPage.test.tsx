import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"

import { AdminFeesPage } from "./-AdminFeesPage"

const { writeXlsxFile } = vi.hoisted(() => ({
  writeXlsxFile: vi.fn<(sheets: { data: unknown[][] }[]) => { toFile: () => Promise<void> }>(),
}))
vi.mock("write-excel-file/browser", () => ({ default: writeXlsxFile }))

const line = (module: string, priceCzk: number) => ({ module, priceCzk })
const all = [
  line("base", 30),
  line("payments", 15),
  line("documentsLogistics", 15),
  line("economics", 20),
]

const fees = {
  organizationCount: 2,
  eventCount: 3,
  freeEventCount: 1,
  participants: 94,
  feeCzk: 3520,
  organizations: [
    {
      organizationId: "o1",
      name: "Alpine Collective",
      participants: 70,
      feeCzk: 2240,
      events: [
        {
          eventId: "e1",
          name: "Zimní tábor Krkonoše 2027",
          firstTermStartsOn: "2027-02-02",
          participants: 28,
          pricePerParticipantCzk: 80,
          feeCzk: 2240,
          isFree: false,
          modules: all,
        },
        {
          eventId: "e2",
          name: "Letní kemp Lipno 2027",
          firstTermStartsOn: "2027-07-12",
          participants: 42,
          pricePerParticipantCzk: 45,
          feeCzk: 0,
          isFree: true,
          modules: [line("base", 30), line("payments", 15)],
        },
      ],
    },
    {
      organizationId: "o2",
      name: "Skautský oddíl Jestřábi",
      participants: 24,
      feeCzk: 1280,
      events: [
        {
          eventId: "e3",
          name: "Jarní výprava Šumava 2027",
          firstTermStartsOn: "2027-04-10",
          participants: 24,
          pricePerParticipantCzk: 80,
          feeCzk: 1280,
          isFree: false,
          modules: all,
        },
      ],
    },
  ],
}

const empty = {
  ...fees,
  organizationCount: 0,
  eventCount: 0,
  freeEventCount: 0,
  participants: 0,
  feeCzk: 0,
  organizations: [],
}

function renderPage(body: object) {
  const requests: string[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    requests.push(input instanceof Request ? input.url : String(input))
    return Promise.resolve(
      new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }),
    )
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminFeesPage />
    </QueryClientProvider>,
  )
  return requests
}

describe("AdminFeesPage", () => {
  afterEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage("en")
  })

  it.each([
    [
      "cs",
      "Účastníci",
      "Účastníka potvrzeného aspoň v jednom termínu počítáme za akci jen jednou.",
    ],
    [
      "en",
      "Participants",
      "Each participant confirmed for at least one term counts once per event.",
    ],
  ])(
    "explains how participants count in the %s summary tooltip",
    async (locale, label, explanation) => {
      await i18n.changeLanguage(locale)
      renderPage(fees)
      const hint = await screen.findByRole("button", { name: label })
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
      await userEvent.click(hint)
      expect(await screen.findByRole("tooltip")).toHaveTextContent(explanation)
    },
  )

  it("asks for the current year and shows the summary and the organizations with their events", async () => {
    const requests = renderPage(fees)

    expect((await screen.findAllByText("Alpine Collective")).length).toBeGreaterThan(0)
    const year = new Date().getFullYear()
    expect(requests[0]).toContain(`from=${year}-01-01`)
    expect(requests[0]).toContain(`to=${year}-12-31`)
    expect(screen.getByText("Free: 1")).toBeInTheDocument()
    expect(screen.getByText("Events in the period: 3")).toBeInTheDocument()
    expect(screen.getAllByText("Skautský oddíl Jestřábi").length).toBeGreaterThan(0)
    expect(screen.getAllByText("All modules").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Base, Payments").length).toBeGreaterThan(0)
  })

  it("marks the free event with its price kept", async () => {
    renderPage(fees)

    const row = (await screen.findAllByText("Letní kemp Lipno 2027")).at(0)?.closest("tr") ?? null
    expect(row).not.toBeNull()
    expect(within(row as HTMLElement).getByText("Free")).toBeInTheDocument()
  })

  it("exports the first term start as a date cell of that day", async () => {
    writeXlsxFile.mockReturnValue({ toFile: () => Promise.resolve() })
    renderPage(fees)
    await screen.findAllByText("Alpine Collective")

    await userEvent.click(screen.getByRole("button", { name: "Export" }))

    await waitFor(() => expect(writeXlsxFile).toHaveBeenCalledOnce())
    expect(writeXlsxFile.mock.calls[0]![0][0]!.data[1]![2]).toEqual({
      value: new Date("2027-02-02T00:00:00Z"),
      format: "d mmm yyyy",
    })
  })

  it("says so when no event starts in the period and does not offer the export", async () => {
    renderPage(empty)

    expect(await screen.findByText("No event starts in the selected period.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Export" })).toBeDisabled()
  })
})
