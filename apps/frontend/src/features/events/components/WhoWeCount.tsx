import { useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

// A short rule list does not fit a tooltip, and a tooltip does not work on touch screens.
// Figma (Design system v2): Nastavení akce · Poplatek za akci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28315-4952 (360 px: node-id=28319-26774)
export function WhoWeCount({ isOpenAtStart }: { isOpenAtStart: boolean }) {
  const { t } = useTranslation("events")
  const [isOpen, setIsOpen] = useState(isOpenAtStart)
  const Chevron = isOpen ? ChevronDown : ChevronRight
  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="flex flex-col gap-2 border-t border-border pt-1"
    >
      <CollapsibleTrigger className="flex min-h-control w-fit items-center gap-3 rounded-sm text-sm font-medium text-link focus-visible:outline-2 focus-visible:outline-ring">
        <Chevron
          aria-hidden
          className="size-5"
        />
        {t("fee.rules.title")}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-1.5 pb-1 pl-8 text-sm">
        <h4 className="font-semibold">{t("fee.rules.includedTitle")}</h4>
        <p>{t("fee.rules.confirmed")}</p>
        <h4 className="mt-2 font-semibold">{t("fee.rules.excludedTitle")}</h4>
        <p>{t("fee.rules.excluded")}</p>
      </CollapsibleContent>
    </Collapsible>
  )
}
