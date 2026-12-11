import type { ReactNode } from "react"

import { Header } from "@/components/organisms/Header"
import { PublicFooter } from "@/components/organisms/PublicFooter"

type PublicLayoutProps = {
  children: ReactNode
  /** The header's action in place of „Přihlásit se“, e.g. one aware of the session (a slot: `components/` never imports from `features/`). */
  headerAction?: ReactNode
  /** „Pro organizátory“ in the header nav; off for a signed-in organizer. */
  hasOrganizersLink?: boolean
  /** Width of the content column the header and the full footer line up with (Figma: their padding follows the page). */
  headerContentClassName?: string
  /** The footer with the brand and the link groups (landing, catalog, event page); otherwise the minimal one. */
  hasFullFooter?: boolean
  hasMobileFooterPreferences?: boolean
  /** The page has a fixed bar at the bottom on mobile; keeps the footer clear of it. */
  hasBottomBar?: boolean
  /** Full-width sections that manage their own width (landing). */
  isFullWidth?: boolean
}

/** Every public page — no login, mobile first (360 px): the public header, content and the public footer. */
export function PublicLayout({
  children,
  headerAction,
  hasOrganizersLink = true,
  headerContentClassName,
  hasFullFooter = false,
  hasMobileFooterPreferences = false,
  hasBottomBar = false,
  isFullWidth = false,
}: PublicLayoutProps) {
  return (
    <div className="flex min-h-svh flex-col">
      <Header
        action={headerAction}
        hasMobileLanguageSwitcher={!hasMobileFooterPreferences || !hasFullFooter}
        hasOrganizersLink={hasOrganizersLink}
        contentClassName={headerContentClassName}
      />
      <main className="flex-1">
        {isFullWidth ? (
          children
        ) : (
          <div className="mx-auto w-full max-w-reading px-4 py-8">{children}</div>
        )}
      </main>
      <PublicFooter
        isMinimal={!hasFullFooter}
        hasMobilePreferences={hasMobileFooterPreferences}
        contentClassName={headerContentClassName}
      />
      {hasBottomBar ? (
        <div
          aria-hidden
          className="h-20 md:hidden"
        />
      ) : null}
    </div>
  )
}
