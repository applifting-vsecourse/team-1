import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { PublicLayout } from "@/components/templates/PublicLayout"

import { usePublicHeader } from "@/features/auth/hooks/usePublicHeader"
import { PricingContent } from "@/features/pricing/components/PricingContent"

export const Route = createFileRoute("/pricing")({ component: PricingPage })

// Figma (Design system v2): Ceník · veřejná stránka / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-7783
// Figma (Design system v2): Ceník · veřejná stránka / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-8202
function PricingPage() {
  const { t } = useTranslation()
  const publicHeader = usePublicHeader()

  return (
    <>
      <Seo title={t("pricing")} />
      <PublicLayout
        {...publicHeader}
        isFullWidth
        hasFullFooter
        hasMobileFooterPreferences
      >
        <PricingContent />
      </PublicLayout>
    </>
  )
}
