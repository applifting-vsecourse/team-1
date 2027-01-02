import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { ALL_MODULES_ON, type EventModules } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

import { EventModuleList } from "@/features/events/components/EventModuleList"

import { EnableAllModulesOption } from "./EnableAllModulesOption"

// Figma (Design system v2): #1561 / Vytvořit akci · krok 2 ze 2 Moduly · placená akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-73972 (360 px: 28474-74209; akce zdarma: 28474-74419 / 28474-74659)
/** The paid modules of the new event; the first event of an organization has them all for free. */
export function NewEventModules({
  isFree,
  modules,
  onChange,
  isDisabled,
}: {
  isFree: boolean
  modules: EventModules
  onChange: (modules: EventModules) => void
  isDisabled: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="sr-only">{t("modules.title")}</legend>
      {isFree ? (
        <Badge
          variant="neutral"
          className="self-start"
        >
          {t("fee.free")}
        </Badge>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {isFree ? t("modules.freeIntro") : t("modules.intro")}
      </p>
      <div>
        {isFree ? null : (
          <EnableAllModulesOption
            modules={modules}
            onChange={onChange}
            isDisabled={isDisabled}
          />
        )}
        <EventModuleList
          idPrefix="new-event-modules"
          value={isFree ? ALL_MODULES_ON : modules}
          onChange={onChange}
          lockedOn={isFree ? ALL_MODULES_ON : undefined}
          isFree={isFree}
          isDisabled={isDisabled}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {t("modules.vatNote")}{" "}
        {isFree ? t("modules.freeFee", { fee: formatCzk(0) }) : t("modules.creationNote")}
      </p>
    </fieldset>
  )
}
