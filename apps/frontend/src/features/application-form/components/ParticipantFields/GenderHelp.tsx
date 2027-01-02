import { useState } from "react"
import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

import { individualAnchor } from "@/features/application-form/components/ParticipantFields/lib/individual-anchor"

/**
 * The short help next to the gender question. A popover, not a tooltip: it holds a link, so it
 * opens by keyboard, touch and screen reader. The link jumps to the individual accommodation box.
 */
// Figma (Design system v2): #528 Přihláška · nápověda u pohlaví otevřená · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27257-156197 (mobile: 27257-156225)
export function GenderHelp({ index }: { index: number }) {
  const { t } = useTranslation("applicationForm")
  const [isOpen, setIsOpen] = useState(false)
  const jump = () => {
    setIsOpen(false)
    const box = document
      .getElementById(individualAnchor(index))
      ?.querySelector<HTMLElement>("[role=checkbox]")
    box?.scrollIntoView({ block: "center" })
    // After the popover has returned focus to its trigger.
    setTimeout(() => box?.focus(), 0)
  }
  return (
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-control md:-my-1 md:size-6"
          aria-label={t("form.genderHelpLabel")}
        >
          <Info
            className="size-4 text-muted-foreground"
            aria-hidden
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 text-sm"
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <p>{t("form.genderHelp")}</p>
        <Button
          type="button"
          variant="outline"
          className="h-auto justify-start py-2 text-left whitespace-normal"
          onClick={jump}
        >
          {t("form.genderHelpLink")}
        </Button>
      </PopoverContent>
    </Popover>
  )
}
