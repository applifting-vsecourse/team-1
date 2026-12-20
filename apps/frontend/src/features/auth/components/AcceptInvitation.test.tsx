import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { AcceptInvitation } from "@/features/auth/components/AcceptInvitation"

const { lookup, post, signIn, navigate } = vi.hoisted(() => ({
  lookup: vi.fn(),
  post: vi.fn<(path: string, options: unknown) => Promise<void>>(),
  signIn: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: { signIn: { email: signIn } },
}))
vi.mock("@/lib/api-client", () => ({
  api: {
    post: (path: string, options: unknown) =>
      path.endsWith("lookup") ? { json: lookup } : post(path, options),
  },
  apiErrorCode: (error: { code?: string } | null) => error?.code,
  translatedErrorMessage: () => undefined,
}))
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => navigate,
}))
vi.mock("@/components/templates/AuthLayout", () => ({
  AuthLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

const invalid = Object.assign(new Error("gone"), { code: "INVITATION_INVALID" })

const renderPage = (token = "secret") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AcceptInvitation token={token} />
    </QueryClientProvider>,
  )

const submit = async () => {
  await userEvent.type(await screen.findByLabelText("Full name *"), "Petr Novák")
  await userEvent.type(screen.getByLabelText("Password *"), "password1")
  await userEvent.click(screen.getByRole("button", { name: "Accept invitation" }))
}

describe("accepting an invitation", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lookup.mockResolvedValue({
      email: "petr@example.com",
      organizationName: "Alpine Collective",
      inviterName: "Eva Malá",
    })
    post.mockResolvedValue(undefined)
    signIn.mockResolvedValue({ error: null })
  })

  it("creates the account, signs in and opens the events", async () => {
    renderPage()
    expect(await screen.findByText(/Eva Malá invites you/)).toBeInTheDocument()
    expect(screen.getByLabelText("E-mail")).toBeDisabled()
    await submit()

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/organizer/events" }))
    expect(post).toHaveBeenCalledWith("public/invitations/accept", {
      json: { token: "secret", name: "Petr Novák", password: "password1" },
    })
    expect(signIn).toHaveBeenCalledWith({
      email: "petr@example.com",
      password: "password1",
      rememberMe: true,
    })
  })

  it("keeps an empty name and a short password on the form", async () => {
    renderPage()
    await userEvent.type(await screen.findByLabelText("Password *"), "short")
    await userEvent.click(screen.getByRole("button", { name: "Accept invitation" }))

    expect(screen.getByLabelText("Full name *")).toHaveAttribute("aria-invalid", "true")
    expect(post).not.toHaveBeenCalled()
  })

  it.each([
    ["a link that no longer works", "secret"],
    ["a link without a token", ""],
  ])("says the invitation is no longer valid for %s", async (_, token) => {
    lookup.mockRejectedValue(invalid)
    renderPage(token)

    expect(
      await screen.findByRole("heading", { name: "This invitation is no longer valid" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/")
  })

  it("switches to the invalid screen when it was cancelled while the form was open", async () => {
    post.mockRejectedValue(invalid)
    renderPage()
    await screen.findByLabelText("Full name *")
    lookup.mockRejectedValue(invalid)
    await submit()

    expect(
      await screen.findByRole("heading", { name: "This invitation is no longer valid" }),
    ).toBeInTheDocument()
  })
})
