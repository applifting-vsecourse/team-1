import { createFileRoute, Outlet } from "@tanstack/react-router"
import { Building2, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { SidebarLink } from "@/components/atoms/SidebarLink"
import { AreaLayout } from "@/components/templates/AreaLayout"

import { AccountMenu, type AccountMenuItem } from "@/features/auth/components/AccountMenu"
import { OrganizerAreaError } from "@/features/auth/components/OrganizerAreaError"
import { SidebarAccount } from "@/features/auth/components/SidebarAccount"
import { requireAccount } from "@/features/auth/lib/require-account"

// Every /admin/* page. The admin signs in on the organizer login, like any non-participant account.
export const Route = createFileRoute("/admin/_app")({
  beforeLoad: async ({ context, location }) => {
    await requireAccount({
      queryClient: context.queryClient,
      location,
      loginRoute: ROUTES.organizer.login,
      accountType: "ADMIN",
    })
  },
  errorComponent: OrganizerAreaError,
  component: AdminLayout,
})

// Figma (Design system v2): Správce platformy · Poplatky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-29357 (360 px: node-id=28319-33908)
function AdminLayout() {
  const { t } = useTranslation()
  const nav: AccountMenuItem[] = [
    { to: ROUTES.admin.organizations, icon: Building2, label: t("nav.organizations") },
    { to: ROUTES.admin.fees, icon: Wallet, label: t("nav.fees") },
  ]

  return (
    <>
      <Seo title={t("area.admin")} />
      <AreaLayout
        width="wide"
        logoTo={ROUTES.admin.fees}
        nav={nav.map(({ label, ...link }) => (
          <SidebarLink
            key={label}
            {...link}
          >
            {label}
          </SidebarLink>
        ))}
        account={
          <SidebarAccount
            subtitle={t("accountRole.ADMIN")}
            hasPreferences={false}
          />
        }
        mobileMenu={<AccountMenu items={nav} />}
      >
        <Outlet />
      </AreaLayout>
    </>
  )
}
