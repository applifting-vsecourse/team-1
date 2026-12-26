import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { Organization } from "@/features/admin-organizations/api/adminOrganizations"

/** Under the name of an organization whose invoice cannot be issued yet (D-374). */
export function MissingBillingBadge({ organization }: { organization: Organization }) {
  const { t } = useTranslation("adminOrganizations")
  if (organization.missingBilling.length === 0) return null
  return (
    <Badge
      variant="warning"
      className="mt-1 block w-fit"
    >
      {t("billingDetails.missing")}
    </Badge>
  )
}
