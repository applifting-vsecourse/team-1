import type { ComponentProps } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { authKeys } from "@/lib/auth-keys"

import { ResetPasswordPage } from "@/features/auth/components/ResetPasswordPage"

const { authReset, authSignOut, navigate, success } = vi.hoisted(() => ({
  authReset: vi.fn(),
  authSignOut: vi.fn(),
  navigate: vi.fn(),
  success: vi.fn(),
}))

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: { resetPassword: authReset, signOut: authSignOut },
}))
vi.mock("@/components/templates/AuthLayout", () => ({
  AuthLayout: ({ children }: ComponentProps<"main">) => <main>{children}</main>,
}))
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ to, children }: ComponentProps<"a"> & { to: string }) => <a href={to}>{children}</a>,
}))
vi.mock("@/lib/notify", () => ({ notify: { success } }))

function renderPage(token?: string, client = new QueryClient()) {
  return render(
    <QueryClientProvider client={client}>
      <ResetPasswordPage token={token} />
    </QueryClientProvider>,
  )
}

async function submit(password: string, confirmation = password) {
  await userEvent.type(screen.getByLabelText(/^New password/), password)
  await userEvent.type(screen.getByLabelText(/Repeat new password/), confirmation)
  await userEvent.click(screen.getByRole("button", { name: "Set password" }))
}

describe("ResetPasswordPage", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    authSignOut.mockResolvedValue({ error: null })
  })

  it("does not submit short passwords", async () => {
    renderPage("sample-token")
    await submit("short")
    expect(screen.getByText("Your new password must be at least 8 characters.")).toBeVisible()
    expect(authReset).not.toHaveBeenCalled()
  })

  it("does not submit two different passwords", async () => {
    renderPage("sample-token")
    await submit("sample-password1", "sample-password2")
    expect(screen.getByText("The passwords don't match.")).toBeVisible()
    expect(authReset).not.toHaveBeenCalled()
  })

  it("saves matching passwords and returns to organizer login with a toast", async () => {
    authReset.mockResolvedValue({ data: { status: true }, error: null })
    renderPage("sample-token")
    await submit("sample-password")

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({ to: "/organizer/login", replace: true }),
    )
    expect(authReset).toHaveBeenCalledWith({
      token: "sample-token",
      newPassword: "sample-password",
    })
    expect(success).toHaveBeenCalled()
  })

  it("clears another account before navigating to the organizer login", async () => {
    authReset.mockResolvedValue({ data: { status: true }, error: null })
    const client = new QueryClient()
    client.setQueryData(authKeys.session(), {
      user: { id: "another-user", accountType: "PARTICIPANT" },
    })
    client.setQueryData(["participant", "applications"], { private: "previous account" })
    navigate.mockImplementation(() => {
      expect(client.getQueryData(authKeys.session())).toBeNull()
      expect(client.getQueryData(["participant", "applications"])).toBeUndefined()
    })
    renderPage("sample-token", client)
    await submit("sample-password")

    await waitFor(() => expect(navigate).toHaveBeenCalledOnce())
    expect(authSignOut).toHaveBeenCalledOnce()
  })

  it("retries sign-out without attempting to use the reset link again", async () => {
    authReset.mockResolvedValue({ data: { status: true }, error: null })
    authSignOut.mockResolvedValueOnce({ error: { code: "NETWORK_ERROR" } })
    renderPage("sample-token")
    await submit("sample-password")
    expect(await screen.findByText("Could not sign out")).toBeVisible()
    expect(navigate).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }))
    await waitFor(() => expect(navigate).toHaveBeenCalledOnce())
    expect(authReset).toHaveBeenCalledOnce()
  })

  it("offers a new link when the route has no token", () => {
    renderPage()
    expect(screen.getByRole("link", { name: "Send a new link" })).toHaveAttribute(
      "href",
      "/organizer/forgot-password",
    )
  })

  it("offers a new link when BetterAuth rejects a token", async () => {
    authReset.mockResolvedValue({ error: { code: "INVALID_TOKEN" } })
    renderPage("sample-token")
    await submit("sample-password")
    expect(await screen.findByRole("link", { name: "Send a new link" })).toBeVisible()
    expect(navigate).not.toHaveBeenCalled()
  })
})
