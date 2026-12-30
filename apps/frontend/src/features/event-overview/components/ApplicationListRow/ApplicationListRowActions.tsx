import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermStatus } from "@/features/event-overview/api/termStatus"
import { ApplicationPaymentStatus } from "@/features/event-overview/components/ApplicationPaymentStatus"
import {
  APPLICATION_STATUS_BADGE,
  APPLICATION_STATUS_LABEL,
} from "@/features/event-overview/lib/application-status-labels"

export function ApplicationListRowActions({
  application,
  name,
  statuses,
  hasPayments,
  canEvaluate,
  canConfirm,
  onDecide,
}: {
  application: ListedApplication
  name: string
  statuses: ListedApplication["terms"][number]["status"][]
  hasPayments: boolean
  canEvaluate: boolean
  canConfirm: boolean
  onDecide: (status: TermStatus) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="col-span-2 col-start-1 row-start-2 flex flex-wrap items-center gap-2 md:col-span-1 md:col-start-2 md:row-start-1">
      <div className="flex flex-wrap gap-2">
        {statuses.map((status) => (
          <Badge
            key={status}
            variant={APPLICATION_STATUS_BADGE[status].variant}
          >
            {t(`applications.${APPLICATION_STATUS_LABEL[status]}`)}
          </Badge>
        ))}
        {hasPayments && statuses.includes("CONFIRMED") && (
          <ApplicationPaymentStatus application={application} />
        )}
      </div>
      {(canConfirm || canEvaluate) && (
        <div className={cn("flex flex-wrap items-center gap-2", canEvaluate && "max-md:w-full")}>
          {canConfirm && (
            <Button
              variant="outline"
              onClick={() => onDecide("CONFIRMED")}
            >
              {t("applicationDecision.confirm")}
            </Button>
          )}
          {canEvaluate && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="bg-muted"
                  aria-label={t("applicationDecision.actions", { name })}
                >
                  <Ellipsis aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                onClick={(event) => event.stopPropagation()}
              >
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                  {name}
                </DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => onDecide("WAITLISTED")}>
                  {t("applicationDecision.waitlist")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onDecide("CANCELLED")}>
                  {t("applicationDecision.reject")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
    </div>
  )
}
