import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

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
      className="cursor-pointer hover:bg-accent"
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
          <SheetClose className="sr-only focus:not-sr-only focus-visible:rounded-sm focus-visible:outline-ring">
            {tCommon("close")}
          </SheetClose>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        aria-label={t("roomAssignments.individual")}
        className="flex max-h-(--radix-popover-content-available-height) w-75 max-w-(--radix-popover-content-available-width) flex-col gap-2 overflow-auto rounded-xl p-3 text-sm"
      >
        <PopoverTitle className="font-semibold">{t("roomAssignments.individual")}</PopoverTitle>
        <p className="wrap-anywhere whitespace-pre-wrap">{request}</p>
      </PopoverContent>
    </Popover>
  )
}
