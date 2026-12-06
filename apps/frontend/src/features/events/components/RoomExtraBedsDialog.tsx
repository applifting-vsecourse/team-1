import { useId, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { notify } from "@/lib/notify"

import { setExtraBeds, type Room, type TermRooms } from "@/features/events/api/rooms"
import { RoomBedCountField } from "@/features/events/components/RoomBedCountField"

const MAX_EXTRA_BEDS = 2147483647
// Characters a number input accepts besides digits that never make a valid count here.
const BLOCKED_KEYS = ["-", "+", "e", "E"]

// Figma (Design system v2): #632 · Přistýlky v pokoji · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-149614 (mobile 27782-149969)
export function RoomExtraBedsDialog({
  term,
  room,
  onClose,
  onCloseAutoFocus,
  onSaved,
}: {
  term: TermRooms
  room: Room
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
  onSaved: () => Promise<void>
}) {
  const { t } = useTranslation("events")
  const fieldId = useId()
  const hintId = `${fieldId}-hint`
  const errorId = `${fieldId}-error`
  const [value, setValue] = useState(String(room.extraBeds || 1))
  const [error, setError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (extraBeds: number) => setExtraBeds(term.eventId, term.termId, room.id, extraBeds),
    onSuccess: onSaved,
  })
  const save = async (extraBeds: number) => {
    try {
      await mutation.mutateAsync(extraBeds)
    } catch {
      return
    }
    notify.success(t("rooms.extraBedsSaved"))
    onClose()
  }
  const submit = () => {
    if (!/^\d+$/.test(value.trim()) || Number(value) < 1 || Number(value) > MAX_EXTRA_BEDS) {
      setError(t("rooms.extraBedsError"))
      return
    }
    setError(null)
    void save(Number(value))
  }
  const isPending = mutation.isPending
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        aria-describedby={hintId}
        closeButtonDisabled={isPending}
        onCloseAutoFocus={onCloseAutoFocus}
        onOpenAutoFocus={(event) => {
          if (
            window.matchMedia?.("(width < 40rem)").matches &&
            event.target instanceof HTMLElement
          ) {
            // Let the organizer choose a field before opening the phone keyboard.
            event.preventDefault()
            event.target.focus({ preventScroll: true })
          }
        }}
        className="max-sm:top-[calc(var(--dialog-viewport-top,0px)+var(--dialog-viewport-height,100dvh))] max-sm:max-w-full max-sm:-translate-y-full max-sm:rounded-b-none max-sm:px-6 max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-sm:shadow-none"
      >
        <DialogHeader>
          <DialogTitle className="max-sm:text-xl">
            {t("rooms.extraBedsTitle", { room: room.name })}
          </DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            if (!isPending) submit()
          }}
        >
          <fieldset
            disabled={isPending}
            className="flex flex-col gap-2"
          >
            <Label htmlFor={fieldId}>{t("rooms.extraBedsLabel")}</Label>
            <RoomBedCountField
              id={fieldId}
              max={MAX_EXTRA_BEDS}
              value={value}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${hintId} ${errorId}` : hintId}
              onKeyDown={(event) => {
                if (BLOCKED_KEYS.includes(event.key)) event.preventDefault()
              }}
              onPaste={(event) => {
                if (!/^\d+$/.test(event.clipboardData.getData("text").trim())) {
                  event.preventDefault()
                }
              }}
              onValueChange={(next) => {
                setValue(next)
                setError(null)
              }}
            />
            <DialogDescription
              id={hintId}
              className="text-sm text-muted-foreground"
            >
              {t("rooms.extraBedsHint")}
            </DialogDescription>
            {error ? (
              <p
                id={errorId}
                role="alert"
                className="text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}
          </fieldset>
          {mutation.isError ? (
            <ErrorState
              title={t("rooms.saveFailed")}
              error={mutation.error}
            />
          ) : null}
          <DialogFooter className="sm:*:flex-none">
            {room.extraBeds ? (
              <Button
                type="button"
                variant="ghost"
                size="lg"
                className="text-destructive sm:mr-auto"
                disabled={isPending}
                onClick={() => {
                  void save(0)
                }}
              >
                {t("rooms.extraBedsRemove")}
              </Button>
            ) : null}
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isPending}
              >
                {t("rooms.extraBedsCancel")}
              </Button>
            </DialogClose>
            <PendingButton
              isPending={isPending}
              type="submit"
              size="lg"
            >
              {t("rooms.extraBedsSave")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
