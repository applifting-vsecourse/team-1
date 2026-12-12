import type { ComponentProps, ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Logo } from "@/components/atoms/Logo"
import { LanguageSwitcher } from "@/components/molecules/LanguageSwitcher"
import { ThemeSwitcher } from "@/components/molecules/ThemeSwitcher"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type HeaderProps = {
  /** „Přihlásit se“ on the right. Off on the sign-in and system pages. */
  hasSignIn?: boolean
  /** „Pro organizátory“ in the nav; off for a signed-in organizer, who already is one. */
  hasOrganizersLink?: boolean
  /** Another action in its place, e.g. „Odhlásit se“ in the registration wizard (a slot: `components/` never imports from `features/`). */
  action?: ReactNode
  hasMobileLanguageSwitcher?: boolean
  /** Width of the page's content column the header lines up with; 1200 px by default. */
  contentClassName?: string
  onLogoClick?: ComponentProps<typeof Logo>["onClick"]
}

/**
 * The public header (Luma): logo and navigation on the left, preferences and account action on the right.
 */
// Figma (Design system v2): Togena / Navigation / Public header · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27609-4438 (desktop 27609-4370, mobile 27609-4424)
export function Header({
  hasSignIn = true,
  hasOrganizersLink = true,
  action,
  hasMobileLanguageSwitcher = true,
  contentClassName = "max-w-300",
  onLogoClick,
}: HeaderProps) {
  const { t } = useTranslation()

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card px-4 md:px-8">
      <div
        className={cn(
          "mx-auto flex h-14 w-full items-center gap-4 md:max-lg:h-auto md:max-lg:flex-wrap md:max-lg:gap-y-0 md:max-lg:py-2 lg:h-18 lg:gap-10",
          contentClassName,
        )}
      >
        <Logo onClick={onLogoClick} />
        <nav
          aria-label={t("nav.main")}
          className="hidden items-center gap-1 md:flex md:max-lg:order-last md:max-lg:w-full lg:gap-2"
        >
          <Button
            asChild
            variant="ghost"
            className="max-lg:px-2"
          >
            <Link to={ROUTES.catalog}>{t("publicHeader.catalog")}</Link>
          </Button>
          {hasOrganizersLink ? (
            <Button
              asChild
              variant="ghost"
              className="max-lg:px-2"
            >
              <Link
                to={ROUTES.home}
                hash="organizers"
              >
                {t("publicHeader.organizers")}
              </Link>
            </Button>
          ) : null}
          <Button
            asChild
            variant="ghost"
            className="max-lg:px-2"
          >
            <Link to={ROUTES.pricing}>{t("pricing")}</Link>
          </Button>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:gap-4">
          <div className={cn(!hasMobileLanguageSwitcher && "hidden md:block")}>
            <LanguageSwitcher isCompactOnMobile />
          </div>
          <div className="hidden md:block">
            <ThemeSwitcher />
          </div>
          {action ??
            (hasSignIn ? (
              <Button
                asChild
                variant="outline"
              >
                <Link to={ROUTES.participant.login}>{t("publicHeader.signIn")}</Link>
              </Button>
            ) : null)}
        </div>
      </div>
    </header>
  )
}
