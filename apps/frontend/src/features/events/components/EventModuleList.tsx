import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type { EventModules } from "@/lib/event-modules"
import { EVENT_MODULE_LIST } from "@/lib/event-modules"

/**
 * The modules of an event as rows: the base always on, then the paid ones with a checkbox, a
 * description and the price. A module that is on and `locked` (the event has an application) can't
 * be switched off, with the reason under it. Shared by the create dialog and the settings card.
 */
// Figma (Design system v2): Vytvořit akci, blok „Moduly akce“ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15398-322 (mobile 15398-382)
export function EventModuleList({
  idPrefix,
  value,
  onChange,
  lockedOn,
  isDisabled = false,
}: {
  idPrefix: string
  value: EventModules
  onChange: (next: EventModules) => void
  /** Modules that were saved as on while the event has an application; they can't be switched off. */
  lockedOn?: EventModules
  isDisabled?: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <ul className="flex flex-col divide-y divide-border rounded-md border border-input bg-card">
      <li className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-3">
        <div className="flex flex-1 items-start gap-3">
          <Checkbox
            id={`${idPrefix}-base`}
            checked
            disabled
            className="mt-0.5"
          />
          <div className="flex flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor={`${idPrefix}-base`}>{t("modules.base.name")}</Label>
              <Badge variant="secondary">{t("modules.base.always")}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{t("modules.base.description")}</p>
            <p className="text-sm font-medium sm:hidden">{t("modules.base.price")}</p>
          </div>
        </div>
        <p className="hidden text-sm font-medium sm:block">{t("modules.base.price")}</p>
      </li>
      {EVENT_MODULE_LIST.map((module) => {
        const id = `${idPrefix}-${module}`
        const isLockedOn = lockedOn?.[module] === true
        return (
          <li
            key={module}
            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-3"
          >
            <div className="flex flex-1 items-start gap-3">
              <Checkbox
                id={id}
                checked={value[module]}
                disabled={isDisabled || isLockedOn}
                onCheckedChange={(checked) => onChange({ ...value, [module]: checked === true })}
                className="mt-0.5"
              />
              <div className="flex flex-1 flex-col gap-1">
                <Label
                  htmlFor={id}
                  className="cursor-pointer"
                >
                  {t(`modules.${module}.name`)}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t(`modules.${module}.description`)}
                </p>
                <p className="text-sm font-medium sm:hidden">{t(`modules.${module}.price`)}</p>
                {isLockedOn ? (
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Lock
                      aria-hidden
                      className="size-4"
                    />
                    {t("modules.lockedRow")}
                  </p>
                ) : null}
              </div>
            </div>
            <p className="hidden text-sm font-medium sm:block">{t(`modules.${module}.price`)}</p>
          </li>
        )
      })}
    </ul>
  )
}
