import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { NoOrganization } from "@/features/auth/components/NoOrganization"

const { signOut, navigate } = vi.hoisted(() => ({ signOut: vi.fn(), navigate: vi.fn() }))

vi.mock("@/features/auth/lib/auth-client", () => ({ authClient: { signOut } }))
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => navigate,
  useRouter: () => ({ history: { location: {}, _getBlockers: () => [] } }),
}))

describe("an organizer without an organization", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    signOut.mockResolvedValue({ error: null })
  })

  it("explains that the account has no organization and offers signing out", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoOrganization />
      </QueryClientProvider>,
    )

    expect(
      screen.getByRole("heading", { name: "Your account doesn't belong to any organization" }),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }))

    await waitFor(() => expect(signOut).toHaveBeenCalledOnce())
  })
})
