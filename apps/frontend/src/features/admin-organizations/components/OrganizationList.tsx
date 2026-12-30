import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { Organization } from "@/features/admin-organizations/api/adminOrganizations"
import { MissingBillingBadge } from "@/features/admin-organizations/components/MissingBillingBadge"

// Figma (Design system v2): Organizace · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-70081 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-70391)
export function OrganizationList({ organizations }: { organizations: Organization[] }) {
  const { t } = useTranslation(["adminOrganizations", "adminFees"])
  const heading = t("organizationCount", { count: organizations.length })
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg/6 font-semibold md:hidden">{heading}</h2>
      <Card className="hidden gap-0 overflow-hidden py-0 md:flex">
        <h2 className="px-6 py-5 text-lg/6 font-semibold">{heading}</h2>
        <Table>
          <TableHeader>
            <TableRow className="*:px-3 *:first:pl-6 hover:bg-transparent">
              <TableHead className="w-[30%]">{t("organization")}</TableHead>
              <TableHead>{t("created")}</TableHead>
              <TableHead className="text-right">{t("organizers")}</TableHead>
              <TableHead className="text-right">{t("events")}</TableHead>
              <TableHead className="text-right">{t("participants", { ns: "adminFees" })}</TableHead>
              <TableHead className="text-right">{t("fee", { ns: "adminFees" })}</TableHead>
              <TableHead
                aria-hidden
                className="w-14"
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {organizations.map((organization) => (
              <TableRow
                key={organization.organizationId}
                className="relative text-base *:px-3 *:py-4 *:tabular-nums *:first:pl-6 focus-within:bg-muted"
              >
                <TableCell className="font-semibold whitespace-normal">
                  <Link
                    to={ROUTES.admin.organization}
                    params={{ organizationId: organization.organizationId }}
                    className="wrap-anywhere after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                  >
                    {organization.name}
                  </Link>
                  <MissingBillingBadge organization={organization} />
                </TableCell>
                <TableCell>{formatDate(organization.createdAt)}</TableCell>
                <TableCell className="text-right">{organization.organizerCount}</TableCell>
                <TableCell className="text-right">{organization.eventCount}</TableCell>
                <TableCell className="text-right">{organization.participants}</TableCell>
                <TableCell className="text-right">{formatCzk(organization.feeCzk)}</TableCell>
                <TableCell aria-hidden>
                  <ChevronRight className="mx-auto size-4 text-muted-foreground" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card className="gap-0 overflow-hidden py-0 md:hidden">
        <ul className="divide-y divide-border">
          {organizations.map((organization) => (
            <li key={organization.organizationId}>
              <Link
                to={ROUTES.admin.organization}
                params={{ organizationId: organization.organizationId }}
                className="flex min-w-0 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-semibold wrap-anywhere">{organization.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("createdOn", { date: formatDate(organization.createdAt) })}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t("organizerCount", { count: organization.organizerCount })} ·{" "}
                    {t("eventCount", { count: organization.eventCount })} ·{" "}
                    {t("participantsOf", { ns: "adminFees", count: organization.participants })}
                  </p>
                  <MissingBillingBadge organization={organization} />
                </div>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {formatCzk(organization.feeCzk)}
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
