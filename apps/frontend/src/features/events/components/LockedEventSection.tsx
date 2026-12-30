import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowRight, Lock, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { EventModule } from "@/lib/event-modules"
import { cn } from "@/lib/utils"

import type { OrganizerEvent } from "@/features/events/api/events"

import { ModuleOffer } from "./ModuleOffer"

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
}: {
  eventId: string
  offer?: { event: OrganizerEvent; module: EventModule }
  icon: LucideIcon
  label: string
  size: "compact" | "touch"
  onNavigate?: () => void
  "aria-describedby"?: string
  endAdornment?: ReactNode
}) {
  const { t } = useTranslation("events")
  const [isOpen, setIsOpen] = useState(false)
  const titleId = useId()
  const openedByHover = useRef(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const overviewLink = useRef<HTMLAnchorElement>(null)
  const isTouch = size === "touch"

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  function scheduleClose() {
    if (!openedByHover.current) return
    clearTimeout(closeTimer.current)
    // Give the pointer time to cross the gap from the trigger to the popover.
    closeTimer.current = setTimeout(() => setIsOpen(false), 180)
  }

  return (
    <Popover
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        clearTimeout(closeTimer.current)
        if (isNextOpen) openedByHover.current = false
        setIsOpen(isNextOpen)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-disabled={offer ? undefined : true}
          aria-describedby={describedBy}
          className={cn(
            "w-full justify-start gap-3 text-left font-normal text-muted-foreground data-[state=open]:bg-wash",
            isTouch && "h-full min-h-control gap-1",
            isTouch && !endAdornment && "has-[>svg]:pr-0.5",
          )}
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse") return
            clearTimeout(closeTimer.current)
            if (isOpen) return
            openedByHover.current = true
            setIsOpen(true)
          }}
          onPointerLeave={scheduleClose}
          onClick={(event) => {
            if (!isOpen || !openedByHover.current) return
            event.preventDefault()
            openedByHover.current = false
            clearTimeout(closeTimer.current)
            overviewLink.current?.focus()
          }}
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
        onPointerEnter={() => clearTimeout(closeTimer.current)}
        onPointerLeave={scheduleClose}
        onOpenAutoFocus={(event) => {
          if (offer && !openedByHover.current) return
          event.preventDefault()
          if (!openedByHover.current) overviewLink.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          if (openedByHover.current) event.preventDefault()
        }}
      >
        {offer ? (
          <ModuleOffer
            {...offer}
            titleId={titleId}
          />
        ) : (
          <>
            <p
              id={titleId}
              className="font-semibold"
            >
              {t("overview.setup.lockedSectionTitle")}
            </p>
            <p>{t("overview.setup.lockedSectionDescription")}</p>
            <Link
              ref={overviewLink}
              to={ROUTES.organizer.event}
              params={{ eventId }}
              className="flex min-h-control w-fit items-center gap-2 rounded-sm font-medium text-link underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => {
                setIsOpen(false)
                onNavigate?.()
              }}
            >
              {t("overview.setup.lockedSectionLink")}
              <ArrowRight
                aria-hidden
                className="size-4"
              />
            </Link>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
