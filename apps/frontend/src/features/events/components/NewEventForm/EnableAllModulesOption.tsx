import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  ALL_MODULES_ON,
  ALL_MODULES_PRICE_CZK,
  EVENT_MODULE_LIST,
  NO_OPTIONAL_MODULES,
  type EventModules,
} from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

// Figma (Design system v2): #1541 / Vytvořit akci · krok 2 ze 2 · volba nezaškrtnutá · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-74874 (360 px: 28474-75122; vše zapnuté: 28474-75342 / 28474-75602; jeden vypnutý: 28474-75834 / 28474-76094)
/**
 * The parent checkbox of the paid modules. Its state is read from the modules, so it turns mixed
 * when only some of them are on.
 */
export function EnableAllModulesOption({
  modules,
  onChange,
  isDisabled,
}: {
  modules: EventModules
  onChange: (modules: EventModules) => void
  isDisabled: boolean
}) {
  const { t } = useTranslation("events")
  const onCount = EVENT_MODULE_LIST.filter((module) => modules[module]).length
  const isAllOn = onCount === EVENT_MODULE_LIST.length
  const price = t("modules.enableAll.price", { price: formatCzk(ALL_MODULES_PRICE_CZK) })
  return (
    <div className="flex flex-col gap-1 border-b border-border py-3 sm:flex-row sm:items-center sm:gap-3">
      <div className="flex flex-1 items-start gap-3">
        <Checkbox
          id="new-event-modules-all"
          checked={isAllOn || (onCount > 0 && "indeterminate")}
          disabled={isDisabled}
          onCheckedChange={(checked) =>
            onChange(checked === true ? ALL_MODULES_ON : NO_OPTIONAL_MODULES)
          }
        />
        <div className="flex flex-1 flex-col gap-1">
          <Label
            htmlFor="new-event-modules-all"
            className="min-h-6 cursor-pointer font-semibold"
          >
            {t("modules.enableAll.label")}
          </Label>
          <p className="text-sm font-medium sm:hidden">{price}</p>
        </div>
      </div>
      <p className="hidden text-sm font-medium sm:block">{price}</p>
    </div>
  )
}
