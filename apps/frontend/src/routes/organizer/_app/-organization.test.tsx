import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"

import { myOnboardingOrganizationsQueryOptions } from "@/features/auth/api/organizationOnboarding"
import { billingDetailsKeys } from "@/features/organization-settings/api/billingDetails"

import { Route } from "./organization"

afterEach(() => vi.restoreAllMocks())

it("opens the organization from the invoice and discards edits when switching organizations", async () => {
  const user = userEvent.setup()
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  const memberships = [
    { id: "org-1", name: "First club" },
    { id: "org-2", name: "Second club" },
  ]
  client.setQueryData(myOnboardingOrganizationsQueryOptions().queryKey, memberships)
  for (const item of memberships) {
    client.setQueryData(billingDetailsKeys.detail(item.id), {
      name: item.name,
      ico: null,
      dic: null,
      street: null,
      postalCode: null,
      city: null,
      missing: ["street", "postalCode", "city"],
    })
  }
  const search = vi.spyOn(Route, "useSearch").mockReturnValue({ organizationId: "org-2" })
  vi.spyOn(Route, "useNavigate").mockReturnValue(vi.fn())
  const Page = Route.options.component!
  const page = () => (
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>
  )
  const view = render(page())
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("Second club")
  await user.click(screen.getByRole("button", { name: "Edit" }))
  const name = screen.getByLabelText("Name *")
  expect(name).toHaveValue("Second club")
  await user.type(name, " draft")
  search.mockReturnValue({ organizationId: "org-1" })
  view.rerender(page())
  expect(screen.queryByLabelText("Name *")).toBeNull()
  await user.click(screen.getByRole("button", { name: "Edit" }))
  expect(screen.getByLabelText("Name *")).toHaveValue("First club")
})
