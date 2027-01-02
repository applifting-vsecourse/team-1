import { useId, useRef, type ReactNode } from "react"
import { Lock, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { EventModule } from "@/lib/event-modules"
import { cn } from "@/lib/utils"

import type { OrganizerEvent } from "@/features/events/api/events"
import { useLockedSectionPopover } from "@/features/events/hooks/useLockedSectionPopover"

import { LockedSectionHint } from "./LockedSectionHint"
import { ModuleOffer } from "./ModuleOffer"

type Props = {
  eventId: string
  offer?: { event: OrganizerEvent; module: EventModule }
  icon: LucideIcon
  label: string
  size: "compact" | "touch"
  onNavigate?: () => void
  "aria-describedby"?: string
  endAdornment?: ReactNode
}

// Figma (Design system v2): Zamčené záložky · Přihlášky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-155496 (360 px: 28384-156326)
// Figma (Design system v2): Zamčené záložky · Termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-156739 (360 px: 28384-157580)
export function LockedEventSection({
  eventId,
  offer,
  icon: Icon,
  label,
  size,
  onNavigate,
  "aria-describedby": describedBy,
  endAdornment,
}: Props) {
  const { t } = useTranslation("events")
  const titleId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const isTouch = size === "touch"
  const { isOpen, onOpenChange, triggerProps, contentProps, holdOpen, overviewLink } =
    useLockedSectionPopover(Boolean(offer))

  return (
    <Popover
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <PopoverTrigger asChild>
        <Button
          ref={trigger}
          type="button"
          variant="ghost"
          aria-disabled={offer ? undefined : true}
          aria-describedby={offer ? undefined : describedBy}
          aria-description={offer ? t("modules.offer.disabled") : undefined}
          className={cn(
            "w-full justify-start gap-3 text-left font-normal text-muted-foreground data-[state=open]:bg-wash",
            isTouch && "h-full min-h-control gap-1",
            isTouch && !endAdornment && "has-[>svg]:pr-0.5",
          )}
          {...triggerProps}
        >
          <Icon
            aria-hidden
            className={isTouch ? "size-4" : "size-5"}
          />
          <span
            className={cn(
              isTouch && "truncate",
              offer && "min-w-0 flex-1 text-left",
              endAdornment && "flex-1",
            )}
          >
            {label}
          </span>
          {offer ? (
            <Lock
              aria-hidden
              className="ml-auto size-4 shrink-0"
            />
          ) : (
            endAdornment
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-labelledby={titleId}
        align={isTouch ? "end" : "start"}
        side={isTouch ? (offer ? "top" : "bottom") : "right"}
        sideOffset={isTouch ? 4 : 12}
        collisionPadding={16}
        className={cn(
          "flex flex-col gap-2 text-sm",
          offer && "w-72 max-w-[calc(100vw-2rem)] shadow-hard",
        )}
        {...contentProps}
      >
        {offer ? (
          <ModuleOffer
            {...offer}
            titleId={titleId}
            holdOpen={holdOpen}
            trigger={trigger}
          />
        ) : (
          <LockedSectionHint
            titleId={titleId}
            eventId={eventId}
            overviewLink={overviewLink}
            onNavigate={() => {
              onOpenChange(false)
              onNavigate?.()
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}
