import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { ALL_MODULES_ON, type EventModules } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

import { EventModuleList } from "@/features/events/components/EventModuleList"

// Figma (Design system v2): #1144 / Vytvořit akci · první akce organizace zdarma · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-272999 (360 px: node-id=28351-273107)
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
    <fieldset className="flex flex-col gap-2 border-t border-border pt-4">
      <legend className="float-left mb-2 flex w-full items-center gap-2 text-lg font-semibold">
        {t("modules.title")}
        {isFree ? <Badge variant="neutral">{t("fee.free")}</Badge> : null}
      </legend>
      <p className="text-sm text-muted-foreground">
        {isFree ? t("modules.freeIntro") : t("modules.intro")}
      </p>
      <EventModuleList
        idPrefix="new-event-modules"
        value={isFree ? ALL_MODULES_ON : modules}
        onChange={onChange}
        lockedOn={isFree ? ALL_MODULES_ON : undefined}
        isFree={isFree}
        isDisabled={isDisabled}
      />
      <p className="text-sm text-muted-foreground">
        {t("modules.vatNote")}{" "}
        {isFree ? t("modules.freeFee", { fee: formatCzk(0) }) : t("modules.creationNote")}
      </p>
    </fieldset>
  )
}
