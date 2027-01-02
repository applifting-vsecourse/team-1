import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { authKeys } from "@/lib/auth-keys"

import { AcceptInvitation } from "@/features/auth/components/AcceptInvitation/AcceptInvitation"

const { lookup, post, signIn, navigate } = vi.hoisted(() => ({
  lookup: vi.fn(),
  post: vi.fn<(path: string, options: unknown) => Promise<void>>(),
  signIn: vi.fn(),
  navigate: vi.fn(),
}))

const getSession = vi.hoisted(() => vi.fn())
vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: { getSession, signIn: { email: signIn } },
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

const renderPage = (token = "secret", client = new QueryClient()) =>
  render(
    <QueryClientProvider client={client}>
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
    getSession.mockResolvedValue({ data: null, error: null })
    lookup.mockResolvedValue({
      existingAccount: false,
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

  it.each([true, false])(
    "joins an existing account with a matching session: %s",
    async (isSignedIn) => {
      const email = "petr@example.com"
      lookup.mockResolvedValueOnce({
        existingAccount: true,
        email,
        organizationName: "Alpine Collective",
        inviterName: "Eva Malá",
      })
      const client = new QueryClient()
      client.setQueryData(authKeys.session(), isSignedIn ? { user: { email } } : null)
      renderPage("secret", client)
      expect(await screen.findByDisplayValue(email)).toBeDisabled()
      expect(screen.queryByLabelText("Full name *")).toBeNull()
      if (!isSignedIn) await userEvent.type(screen.getByLabelText("Password *"), "current-pass")
      else expect(screen.queryByLabelText("Password *")).toBeNull()
      await userEvent.click(
        screen.getByRole("button", {
          name: isSignedIn ? "Accept invitation" : "Sign in and accept",
        }),
      )
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith("public/invitations/join", { json: { token: "secret" } }),
      )
      expect(signIn).toHaveBeenCalledTimes(isSignedIn ? 0 : 1)
      expect(navigate).toHaveBeenCalledWith({ to: "/organizer/events" })
    },
  )
  it("refreshes the session and drops the previous account data even when joining fails", async () => {
    const email = "petr@example.com"
    const client = new QueryClient()
    const previous = { email: "other@example.com" }
    client.setQueryData(authKeys.session(), { user: previous })
    client.setQueryData(["private", "other"], ["private event"])
    const user = {
      id: "returning",
      name: "Petr Novák",
      accountType: "ORGANIZER",
      email,
      mustSetPassword: false,
      locale: null,
    }
    getSession.mockResolvedValueOnce({ data: { user }, error: null })
    lookup.mockResolvedValueOnce({
      existingAccount: true,
      email,
      organizationName: "Alpine Collective",
      inviterName: "Eva Malá",
    })
    post.mockRejectedValueOnce(invalid)
    lookup.mockRejectedValueOnce(invalid)
    renderPage("secret", client)
    await userEvent.type(await screen.findByLabelText("Password *"), "current-pass")
    await userEvent.click(screen.getByRole("button", { name: "Sign in and accept" }))
    await screen.findByRole("heading", { name: "This invitation is no longer valid" })
    expect(client.getQueryData(["private", "other"])).toBeUndefined()
    expect(client.getQueryData(authKeys.session())).toEqual({ user })
    expect(navigate).not.toHaveBeenCalled()
  })

  it.each([
    [401, "The e-mail or password is incorrect."],
    [429, "Too many attempts in a short time. Wait a moment and try again."],
    [500, "The invitation couldn't be accepted. Try again."],
  ])("keeps the invitation pending when sign-in fails with %i", async (status, message) => {
    const client = new QueryClient()
    client.setQueryData(authKeys.session(), { user: { email: "someone@example.com" } })
    lookup.mockResolvedValueOnce({
      existingAccount: true,
      email: "petr@example.com",
      organizationName: "Alpine Collective",
      inviterName: "Eva Malá",
    })
    signIn.mockResolvedValueOnce({ error: { status } })
    renderPage("secret", client)
    await userEvent.type(await screen.findByLabelText("Password *"), "wrong-password")
    await userEvent.click(screen.getByRole("button", { name: "Sign in and accept" }))
    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(post).not.toHaveBeenCalled()
  })

  it("offers recovery for an unverified e-mail and accepts only after a successful retry", async () => {
    lookup.mockResolvedValueOnce({
      existingAccount: true,
      email: "petr@example.com",
      organizationName: "Alpine Collective",
      inviterName: "Eva Malá",
    })
    signIn.mockResolvedValueOnce({ error: { status: 403, code: "EMAIL_NOT_VERIFIED" } })
    renderPage()
    await userEvent.type(await screen.findByLabelText("Password *"), "current-pass")
    const accept = screen.getByRole("button", { name: "Sign in and accept" })
    await userEvent.click(accept)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Verify your e-mail using the registration link or reset your password.",
    )
    expect(screen.getByRole("link", { name: "Reset password" })).toHaveAttribute(
      "href",
      "/organizer/forgot-password",
    )
    expect(post).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()

    await userEvent.click(accept)
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/organizer/events" }))
    expect(post).toHaveBeenCalledWith("public/invitations/join", { json: { token: "secret" } })
    expect(screen.queryByRole("alert")).toBeNull()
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
