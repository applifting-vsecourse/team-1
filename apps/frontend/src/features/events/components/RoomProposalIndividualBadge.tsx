import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Figma (Design system v2): Individuální požadavek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28227-48339 (mobile 28227-48752)
export function RoomProposalIndividualBadge({
  name,
  note,
  isCompact,
}: {
  name: string
  note: string | null
  isCompact: boolean
}) {
  const { t } = useTranslation("events")
  const { t: tCommon } = useTranslation("common")
  const titleRef = useRef<HTMLHeadingElement>(null)
  const label = t("roomAssignments.individualShort")
  const request = note?.trim()
  if (!request) {
    return (
      <Badge
        variant="accent"
        size="sm"
      >
        {label}
      </Badge>
    )
  }

  const trigger = (
    <Badge
      asChild
      variant="accent"
      size="sm"
      className="hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <button
        type="button"
        aria-label={t("roomProposal.individualRequestTrigger", { name })}
      >
        {label}
      </button>
    </Badge>
  )

  if (isCompact) {
    return (
      <Sheet>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            if (titleRef.current) {
              event.preventDefault()
              titleRef.current.focus()
            }
          }}
          className="max-h-[80dvh] gap-3 overflow-y-auto rounded-t-2xl bg-card px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetTitle
            ref={titleRef}
            tabIndex={-1}
            className="text-lg leading-5 wrap-anywhere outline-none"
          >
            {t("roomProposal.individualRequestFor", { name })}
          </SheetTitle>
          <SheetDescription className="text-base leading-5 wrap-anywhere whitespace-pre-wrap text-foreground">
            {request}
          </SheetDescription>
          <SheetClose asChild>
            <Button
              type="button"
              variant="outline"
              size="lg"
            >
              {tCommon("close")}
            </Button>
          </SheetClose>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{trigger}</TooltipTrigger>
        <HelpTooltipContent
          isLong
          align="start"
          side="bottom"
          className="flex flex-col gap-2 rounded-lg border border-border-strong bg-card text-left text-foreground shadow-hard [&_svg]:hidden"
        >
          <p className="font-semibold">{t("roomAssignments.individual")}</p>
          <p className="max-h-[min(60dvh,var(--radix-tooltip-content-available-height))] overflow-auto wrap-anywhere whitespace-pre-wrap">
            {request}
          </p>
        </HelpTooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
