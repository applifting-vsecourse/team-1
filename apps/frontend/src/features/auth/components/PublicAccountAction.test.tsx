import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import "@/i18n"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"
import { PublicAccountAction } from "@/features/auth/components/PublicAccountAction"

const session = vi.hoisted(() => ({
  current: { user: null as SessionUser | null, isPending: false },
}))
vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: () => session.current }))
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: { children: React.ReactNode; to: string }) => (
    <a
      href={to}
      {...props}
    >
      {children}
    </a>
  ),
}))

const user = (overrides: Partial<SessionUser>): SessionUser => ({
  id: "u1",
  email: "jana@example.com",
  name: "Jana Nováková",
  accountType: "PARTICIPANT",
  mustSetPassword: false,
  locale: null,
  ...overrides,
})

describe("PublicAccountAction", () => {
  beforeEach(() => {
    session.current = { user: null, isPending: false }
  })

  it("signed out: Sign in leads to the participant sign-in", () => {
    render(<PublicAccountAction />)

    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/participant/login",
    )
  })

  it("a signed-in organizer: My events leads to the organizer area, no Sign in", () => {
    session.current = { user: user({ accountType: "ORGANIZER" }), isPending: false }
    render(<PublicAccountAction />)

    expect(screen.getByRole("link", { name: "My events" })).toHaveAttribute("href", "/organizer")
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument()
  })

  it("a signed-in participant: My applications leads to the participant area, no Sign in", () => {
    session.current = { user: user({ accountType: "PARTICIPANT" }), isPending: false }
    render(<PublicAccountAction />)

    expect(screen.getByRole("link", { name: "My applications" })).toHaveAttribute(
      "href",
      "/participant",
    )
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument()
  })

  it("the admin has no area: no action", () => {
    session.current = { user: user({ accountType: "ADMIN" }), isPending: false }
    const { container } = render(<PublicAccountAction />)

    expect(container).toBeEmptyDOMElement()
  })

  it("while the session loads shows nothing, so Sign in doesn't flash", () => {
    session.current = { user: null, isPending: true }
    const { container } = render(<PublicAccountAction />)

    expect(container).toBeEmptyDOMElement()
  })
})
