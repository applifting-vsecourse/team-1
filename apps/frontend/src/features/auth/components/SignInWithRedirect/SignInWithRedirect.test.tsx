import type { ComponentProps } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SignInWithRedirect } from "@/features/auth/components/SignInWithRedirect/SignInWithRedirect"

const { signInEmail, getSession, signOut, navigate } = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: { signIn: { email: signInEmail }, getSession, signOut },
}))

const sessionOf = (accountType: string) => ({
  data: {
    user: {
      id: "u1",
      email: "a@example.com",
      name: "A",
      accountType,
      mustSetPassword: false,
    },
  },
  error: null,
})
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ to, children }: ComponentProps<"a"> & { to: string }) => <a href={to}>{children}</a>,
}))

const renderForm = (
  props: {
    from?: string
    accountType?: "ORGANIZER" | "PARTICIPANT" | ("ORGANIZER" | "ADMIN")[]
  } = {},
) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SignInWithRedirect
        accountType="ORGANIZER"
        fallback="/organizer"
        {...props}
      />
    </QueryClientProvider>,
  )

const submit = async (email: string, password: string) => {
  await userEvent.type(screen.getByLabelText("E-mail"), email)
  if (password) await userEvent.type(screen.getByLabelText("Password"), password)
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
}

describe("SignInWithRedirect", () => {
  beforeEach(() => {
    signInEmail.mockReset()
    getSession.mockReset()
    signOut.mockReset()
    navigate.mockReset()
    getSession.mockResolvedValue(sessionOf("ORGANIZER"))
    signOut.mockResolvedValue({ error: null })
  })

  it("offers password recovery to organizers", () => {
    renderForm()

    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/organizer/forgot-password",
    )
  })

  it("keeps the existing sign-in options for applicants", () => {
    renderForm({ accountType: "PARTICIPANT" })

    expect(screen.queryByRole("link", { name: "Forgot password?" })).not.toBeInTheDocument()
  })

  it("signs in with e-mail and password and opens the area home", async () => {
    signInEmail.mockResolvedValue({ error: null })
    renderForm()

    await submit("organizator@example.com", "password1")

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/organizer" }))
    expect(signInEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: "organizator@example.com", password: "password1" }),
    )
  })

  it("returns to the page the visitor came from", async () => {
    signInEmail.mockResolvedValue({ error: null })
    renderForm({ from: encodeURIComponent("/organizer/events") })

    await submit("organizator@example.com", "password1")

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/organizer/events" }))
  })

  it("opens the administrator's own home, not the organizer's", async () => {
    signInEmail.mockResolvedValue({ error: null })
    getSession.mockResolvedValue(sessionOf("ADMIN"))
    renderForm({ accountType: ["ORGANIZER", "ADMIN"] })

    await submit("admin@example.com", "adminpassword")

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/admin/fees" }))
  })

  it("sends an administrator back only to pages of the admin area", async () => {
    signInEmail.mockResolvedValue({ error: null })
    getSession.mockResolvedValue(sessionOf("ADMIN"))
    const { unmount } = renderForm({
      accountType: ["ORGANIZER", "ADMIN"],
      from: encodeURIComponent("/organizer/events"),
    })
    await submit("admin@example.com", "adminpassword")
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/admin/fees" }))
    unmount()

    navigate.mockReset()
    renderForm({ accountType: ["ORGANIZER", "ADMIN"], from: encodeURIComponent("/admin/fees") })
    await submit("admin@example.com", "adminpassword")
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/admin/fees" }))
  })

  it("shows the same generic message for any failure, never which part was wrong", async () => {
    signInEmail.mockResolvedValueOnce({ error: { message: "Invalid password" } })
    const { unmount } = renderForm()
    await submit("organizator@example.com", "wrong")
    const wrongPassword = (await screen.findByRole("alert")).textContent
    unmount()

    signInEmail.mockResolvedValueOnce({ error: { message: "User not found" } })
    renderForm()
    await submit("nobody@example.com", "whatever")
    const unknownEmail = (await screen.findByRole("alert")).textContent

    expect(wrongPassword).toContain("The e-mail or password is incorrect.")
    expect(unknownEmail).toBe(wrongPassword)
    expect(navigate).not.toHaveBeenCalled()
  })

  it("asks to wait when the server refuses more attempts (429)", async () => {
    signInEmail.mockResolvedValueOnce({
      error: { status: 429, message: "Too many requests. Please try again later." },
    })
    renderForm()

    await submit("organizator@example.com", "password1")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many attempts in a short time. Wait a moment and try again.",
    )
    expect(navigate).not.toHaveBeenCalled()
  })

  it("refuses a participant on the organizer sign-in and ends the session again", async () => {
    signInEmail.mockResolvedValue({ error: null })
    getSession.mockResolvedValue(sessionOf("PARTICIPANT"))
    renderForm()

    await submit("ucastnik@example.com", "password4")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The e-mail or password is incorrect.",
    )
    expect(signOut).toHaveBeenCalledOnce()
    expect(navigate).not.toHaveBeenCalled()
  })

  it("asks for the missing fields instead of calling the server", async () => {
    renderForm()

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }))

    expect(await screen.findByText("Enter your e-mail")).toBeInTheDocument()
    expect(screen.getByText("Enter your password")).toBeInTheDocument()
    expect(signInEmail).not.toHaveBeenCalled()
  })
})
