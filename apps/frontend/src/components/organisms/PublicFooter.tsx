import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Logo } from "@/components/atoms/Logo"
import { PublicFooterPreferences } from "@/components/molecules/PublicFooterPreferences"
import { cn } from "@/lib/utils"

const LINK = "text-muted-foreground hover:text-foreground"

/**
 * The full public footer has the brand and two link groups; the minimal footer has the signature.
 */
// Figma (Design system v2): Patička (veřejná) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27427-16472 (minimal: US-02 / Přihlášení přihlašovatele / Mobil 15315-52; policy link: #1209 Landing · patička se zásadami, node-id=28377-96734, mobile 28377-96749)
export function PublicFooter({
  isMinimal = false,
  hasMobilePreferences = false,
  contentClassName = "max-w-300",
}: {
  isMinimal?: boolean
  hasMobilePreferences?: boolean
  /** Width of the content column, the same as the header's, so both line up (landing 1200, catalog 1100). */
  contentClassName?: string
}) {
  const { t } = useTranslation()

  if (isMinimal) {
    return (
      <footer className="relative">
        <p className="p-4 text-center text-sm text-muted-foreground">
          {t("publicFooter.signature")}
        </p>
      </footer>
    )
  }

  return (
    <footer className="border-t border-border bg-card px-4 py-6 md:px-8 md:py-8">
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-6 md:flex-row md:justify-between md:gap-12",
          contentClassName,
        )}
      >
        {hasMobilePreferences && <PublicFooterPreferences />}
        <div className="flex flex-col gap-2">
          <Logo isSmall />
          <p className="text-sm text-muted-foreground">{t("publicFooter.tagline")}</p>
          <Link
            to={ROUTES.privacyPolicy}
            className={cn("self-start text-sm", LINK)}
          >
            {t("publicFooter.privacyPolicy")}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm md:flex md:gap-16">
          <FooterGroup
            title={t("publicFooter.organizers")}
            links={[
              { to: ROUTES.organizer.register, label: t("publicFooter.register") },
              { to: ROUTES.organizer.login, label: t("publicFooter.login") },
              { to: ROUTES.pricing, label: t("pricing") },
            ]}
          />
          <FooterGroup
            title={t("publicFooter.participants")}
            links={[
              { to: ROUTES.catalog, label: t("publicFooter.catalog") },
              { to: ROUTES.participant.login, label: t("publicFooter.login") },
            ]}
          />
        </div>
      </div>
    </footer>
  )
}

function FooterGroup({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <nav
      aria-label={title}
      className="flex flex-col gap-3"
    >
      <p className="font-medium">{title}</p>
      <ul className="flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.to}>
            <Link
              to={link.to}
              className={LINK}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
