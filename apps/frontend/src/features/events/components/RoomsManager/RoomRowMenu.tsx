import { useRef, useSyncExternalStore, type ComponentProps } from "react"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"

const compactMenu = () => window.matchMedia?.("(width < 48rem)")

function subscribe(onChange: () => void) {
  const media = compactMenu()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}

const isCompactMenu = () => compactMenu()?.matches ?? false

type RoomAction = "toggleLock" | "edit" | "extraBeds" | "assignGroup" | "delete"

// Figma (Design system v2): Nabídka pokoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28126-24796 (mobile 28126-25377)
// Figma: Přiřadit i v dalších termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-66238 (360 px: 28404-66350)
// Figma (Design system v2): Rozřazování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-103726 (360 px: 28384-103838)
export function RoomRowMenu({
  name,
  roomType,
  gender,
  isLocked,
  isLockPending,
  canAssignGroup = false,
  onAction,
}: {
  name: string
  roomType: string
  gender: "FEMALE" | "MALE" | null
  isLocked?: boolean
  isLockPending: boolean
  canAssignGroup?: boolean
  onAction: (action: RoomAction, trigger: HTMLButtonElement) => void
}) {
  const { t } = useTranslation("events")
  const isCompact = useSyncExternalStore(subscribe, isCompactMenu)
  const trigger = useRef<HTMLButtonElement>(null)
  const isOpeningDialog = useRef(false)
  const items = [
    { action: "toggleLock", label: t(isLocked ? "roomLock.unlock" : "roomLock.lock") },
    { action: "edit", label: t("rooms.edit") },
    { action: "extraBeds", label: t("rooms.extraBedsEdit") },
    { action: "assignGroup", label: t("roomGroup.action") },
    { action: "delete", label: t("rooms.delete") },
  ] as const
  const visibleItems = items.filter(({ action }) => action !== "assignGroup" || canAssignGroup)
  const select = (action: RoomAction) => {
    if (!trigger.current) return
    isOpeningDialog.current = action !== "toggleLock"
    onAction(action, trigger.current)
  }
  const onClose = (event: Event) => {
    if (isOpeningDialog.current) event.preventDefault()
    isOpeningDialog.current = false
  }
  const triggerProps: ComponentProps<typeof Button> = {
    type: "button",
    variant: "ghost",
    size: "icon-sm",
    "aria-label": t("rooms.rowMenu", { name }),
    children: <Ellipsis aria-hidden />,
    className: "text-muted-foreground data-[state=open]:bg-secondary print:hidden",
  }
  if (isCompact) {
    return (
      <Sheet>
        <SheetTrigger asChild>
          <Button
            {...triggerProps}
            ref={trigger}
          />
        </SheetTrigger>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="gap-0 rounded-t-xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          onCloseAutoFocus={onClose}
        >
          <SheetTitle className="text-sm font-medium">{name}</SheetTitle>
          <SheetDescription className="mt-1 mb-2 flex items-center gap-2">
            {gender ? <NightlyRoomIcon gender={gender} /> : roomType}
          </SheetDescription>
          <div className="divide-y divide-border border-t border-border">
            {visibleItems.map(({ action, label }) => (
              <SheetClose
                asChild
                key={action}
              >
                <Button
                  variant="ghost"
                  className="min-h-14 w-full justify-start rounded-none px-0 text-base font-normal"
                  disabled={action === "toggleLock" && isLockPending}
                  onClick={() => select(action)}
                >
                  {label}
                </Button>
              </SheetClose>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          {...triggerProps}
          ref={trigger}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-max min-w-38"
        onCloseAutoFocus={onClose}
      >
        <DropdownMenuLabel className="px-3 text-xs font-normal text-muted-foreground">
          {name}
        </DropdownMenuLabel>
        {visibleItems.map(({ action, label }) => (
          <DropdownMenuItem
            key={action}
            className="min-h-9 px-3"
            disabled={action === "toggleLock" && isLockPending}
            onSelect={() => select(action)}
          >
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
