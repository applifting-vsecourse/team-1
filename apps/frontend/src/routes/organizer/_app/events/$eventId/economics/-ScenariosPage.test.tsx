import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { currentLanguage, i18n } from "@/i18n"
import { formatCzk } from "@/lib/money"

import { costOverviewQueryOptions, type CostOverview } from "@/features/economics/api/costs"
import { reserveOf } from "@/features/economics/lib/reserve.fixture"
import { summerCamp } from "@/features/economics/lib/scenario.fixture"

import { ScenariosPage } from "./-ScenariosPage"

// jsdom has no ResizeObserver; the slider measures its thumb with it.
beforeAll(() => {
  const ignore = () => undefined
  vi.stubGlobal(
    "ResizeObserver",
    vi.fn(function () {
      return { observe: ignore, unobserve: ignore, disconnect: ignore }
    }),
  )
})

function renderPage(data: CostOverview) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(costOverviewQueryOptions("e1", currentLanguage()).queryKey, data)
  const onShowCosts = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <ScenariosPage
        onShowIncome={vi.fn()}
        eventId="e1"
        onShowResult={vi.fn()}
        onShowCosts={onShowCosts}
      />
    </QueryClientProvider>,
  )
  return { onShowCosts, client }
}

const amount = (value: number) => formatCzk(value).replace(/^-/, "−").replaceAll("\u00a0", " ")
const count = () => screen.getByRole("textbox", { name: "Participants" })
const price = () => screen.getByRole("textbox", { name: "Price per participant" })

describe("ScenariosPage", () => {
  it.each([
    ["cs", "Účastníků: 84"],
    ["en", "Participants: 84"],
  ])("labels the break-even participant count in %s", async (language, label) => {
    await i18n.changeLanguage(language)
    try {
      renderPage(summerCamp)
      expect(screen.getByText(label)).toBeInTheDocument()
    } finally {
      await i18n.changeLanguage("en")
    }
  })

  it("recounts from the typed number and returns to the expectation", async () => {
    const user = userEvent.setup()
    const { client } = renderPage(summerCamp)
    expect(count()).toHaveValue("96")
    expect(screen.getByText(`+${amount(39_600)}`)).toBeInTheDocument()
    expect(screen.getByText("Above break-even: 12")).toBeInTheDocument()
    expect(screen.getByText("Capacity: 120")).toBeInTheDocument()

    await user.clear(count())
    await user.type(count(), "76")
    expect(screen.getByText(amount(-22_400))).toBeInTheDocument()
    expect(screen.getByText(amount(-62_000))).toBeInTheDocument()
    expect(screen.getByText("Short by: 8")).toBeInTheDocument()

    await user.clear(price())
    await user.type(price(), "1500")
    expect(screen.getByText("Never pays")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Reset to expectation" }))
    expect(count()).toHaveValue("96")
    expect(screen.getByText(`+${amount(39_600)}`)).toBeInTheDocument()
    // Nothing is saved: the data of the event stays as it was.
    expect(client.getQueryData(costOverviewQueryOptions("e1", currentLanguage()).queryKey)).toBe(
      summerCamp,
    )
    expect(client.getMutationCache().getAll()).toHaveLength(0)
  })

  it("moves both values with the sliders", () => {
    renderPage(summerCamp)
    const [countSlider, priceSlider] = screen.getAllByRole("slider")
    fireEvent.keyDown(countSlider!, { key: "ArrowLeft" })
    expect(count()).toHaveValue("95")
    fireEvent.keyDown(priceSlider!, { key: "ArrowRight" })
    expect(price().getAttribute("value")?.replace(/\D/g, "")).toBe("5300")
  })

  it("draws the chart and moves it with the values", () => {
    renderPage(summerCamp)
    const marker = (name: string) => document.querySelector(`[data-marker="${name}"]`)
    const line = (name: string) =>
      document.querySelector(`[data-line="${name}"]`)?.getAttribute("points")
    const sentence = (participants: number, revenue: number, costs: number) =>
      `Participants: ${String(participants)} · Revenue: ${amount(revenue)} · Costs: ${amount(costs)}`
    expect(screen.getByText("When the event pays off")).toBeInTheDocument()
    expect(marker("count")).toHaveTextContent("96")
    expect(marker("break-even")).toHaveTextContent("84")
    expect(screen.getByText(sentence(96, 499_200, 459_600))).toBeInTheDocument()
    const revenue = line("revenue")
    const costs = line("costs")
    expect(costs).toBeTruthy()

    fireEvent.change(count(), { target: { value: "76" } })
    expect(marker("count")).toHaveTextContent("76")
    expect(screen.getByText(sentence(76, 395_200, 417_600))).toBeInTheDocument()

    fireEvent.change(price(), { target: { value: "5000" } })
    expect(line("revenue")).not.toBe(revenue)
    // The costs and the axis stay, only the price changed.
    expect(line("costs")).toBe(costs)
    expect(marker("break-even")).not.toHaveTextContent("84")

    fireEvent.change(price(), { target: { value: "1500" } })
    expect(marker("break-even")).not.toBeInTheDocument()
  })

  it("plots the exact intersection and labels it with the first whole count that pays off", () => {
    renderPage({
      ...summerCamp,
      categories: [],
      participantCount: 11,
      total: { plan: 36_000, paid: 0, forecast: 36_000 },
      estimate: { ...summerCamp.estimate, averagePrice: 4_800, capacity: 13 },
    })

    const marker = document.querySelector<HTMLElement>('[data-marker="break-even"]')
    expect(marker).toHaveTextContent("8")
    expect(Number.parseFloat(marker?.style.left ?? "")).toBeCloseTo((7.5 / 13) * 100)
    expect(Number.parseFloat(marker?.style.top ?? "")).toBeCloseTo(
      (1 - 36_000 / (13 * 4_800)) * 100,
    )
  })

  it("takes a value edited together with the currency", () => {
    renderPage(summerCamp)
    fireEvent.change(price(), { target: { value: "CZK 1,500" } })
    expect(screen.getByText("Never pays")).toBeInTheDocument()
    fireEvent.blur(price())
    expect(price().getAttribute("value")?.replace(/\D/g, "")).toBe("1500")
  })

  it("starts from the capacity before applications", () => {
    renderPage({ ...summerCamp, participantCount: 0 })
    expect(count()).toHaveValue("120")
  })

  it.each([
    [80, true],
    [0, false],
  ])("warns about a break-even point above the capacity of %i", (capacity, isShown) => {
    renderPage({ ...summerCamp, estimate: { ...summerCamp.estimate, capacity } })
    expect(screen.queryByText(`Above capacity: ${String(capacity)}`) !== null).toBe(isShown)
    // Over the capacity it replaces the margin.
    expect(screen.queryByText("Above break-even: 12") === null).toBe(isShown)
  })

  it("keeps a reserve as a fixed cost even when there are no other costs", () => {
    renderPage({
      ...summerCamp,
      itemCount: 0,
      categories: [],
      reserve: reserveOf(20_000),
      total: { plan: 20_000, paid: 0, forecast: 20_000 },
    })
    expect(screen.getByText("Participants: 4")).toBeVisible()
    fireEvent.change(count(), { target: { value: "5" } })
    expect(screen.getByText(`+${amount(6000)}`)).toBeVisible()
  })

  it("shows the empty state without any cost", async () => {
    const { onShowCosts } = renderPage({ ...summerCamp, itemCount: 0, categories: [] })
    expect(screen.queryByRole("slider")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Go to Costs" }))
    expect(onShowCosts).toHaveBeenCalledOnce()
  })
})
