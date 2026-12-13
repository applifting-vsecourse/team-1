import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { AdminFees } from "@/features/admin-fees/api/adminFees"
import { modulesLabel } from "@/features/admin-fees/lib/modules-label"
import { FEES_BOX } from "@/features/admin-fees/lib/table-style"

/** The same on a phone: a header per organization, a card per event. */
// Figma (Design system v2): Správce platformy · Poplatky za období (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-33908
export function FeesCards({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  return (
    <div className={cn(FEES_BOX, "text-sm md:hidden")}>
      {fees.organizations.map((organization) => (
        <section
          key={organization.organizationId}
          aria-label={organization.name}
        >
          <div className="flex min-h-10 items-center gap-2 border-b border-border bg-wash px-4 py-2 font-semibold">
            <div className="flex min-w-0 flex-1 flex-col">
              <h3 className="wrap-anywhere">{organization.name}</h3>
              <p className="text-sm font-normal text-muted-foreground">
                {t("participantsOf", { count: organization.participants })}
              </p>
            </div>
            <span className="tabular-nums">{formatCzk(organization.feeCzk)}</span>
          </div>
          <ul className="divide-y divide-border border-b border-border">
            {organization.events.map((event) => (
              <li
                key={event.eventId}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-base font-semibold wrap-anywhere">{event.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(event.firstTermStartsOn)} · {modulesLabel(t, event.modules)}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    {event.participants} × {formatCzk(event.pricePerParticipantCzk)}
                    {event.isFree ? <Badge variant="neutral">{t("free")}</Badge> : null}
                  </p>
                </div>
                <p className="font-medium whitespace-nowrap tabular-nums">
                  {formatCzk(event.feeCzk)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="flex flex-col gap-1 border-t border-border-strong bg-wash px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex-1 text-base font-semibold">{t("total")}</span>
          <span className="font-medium tabular-nums">{formatCzk(fees.feeCzk)}</span>
        </div>
        <p className="text-muted-foreground">{t("participantsOf", { count: fees.participants })}</p>
      </div>
    </div>
  )
}
