import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import type { Room, TermRooms } from "@/features/events/api/rooms"
import { useSingleRoomForm } from "@/features/events/hooks/useSingleRoomForm"

import { RoomBedCountField } from "./RoomBedCountField"
import { RoomKindFields } from "./RoomKindFields"

export function SingleRoomForm({
  term,
  room,
  onClose,
  onSaved,
  onDelete,
  onPendingChange,
}: {
  term: TermRooms
  room?: Room
  onClose: () => void
  onSaved: (addedName?: string) => Promise<void>
  onDelete: (room: Room) => void
  onPendingChange: (isPending: boolean) => void
}) {
  const { t } = useTranslation(["events", "common"])
  const { form, submit, isPending, isIndividual, error } = useSingleRoomForm({
    term,
    room,
    onClose,
    onSaved,
    onPendingChange,
  })
  return (
    <Form {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          void submit(e)
        }}
      >
        <fieldset
          disabled={isPending}
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("rooms.nameLabel")}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    maxLength={100}
                  />
                </FormControl>
                {room ? (
                  <FormDescription className="text-xs">{t("rooms.nameHint")}</FormDescription>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="capacity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("rooms.capacityLabel")}</FormLabel>
                <FormControl>
                  <RoomBedCountField
                    {...field}
                    onValueChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {term.roomMode === "GENDERED" ? (
            <RoomKindFields
              form={form}
              hasInlineHint={room !== undefined}
              isIndividual={isIndividual}
              isPending={isPending}
            />
          ) : null}
        </fieldset>
        <p className="text-xs text-muted-foreground">{t("rooms.required")}</p>
        {error ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter className="gap-4">
          {room ? (
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className="sm:mr-auto"
              disabled={isPending}
              onClick={() => onDelete(room)}
            >
              {t("rooms.delete")}
            </Button>
          ) : null}
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className={cn(room && "sm:w-38")}
              disabled={isPending}
            >
              {t("rooms.close")}
            </Button>
          </DialogClose>
          <PendingButton
            type="submit"
            size="lg"
            className={cn(room && "sm:w-38")}
            isPending={isPending}
          >
            {isPending ? t("state.saving", { ns: "common" }) : t(room ? "rooms.save" : "rooms.add")}
          </PendingButton>
        </DialogFooter>
      </form>
    </Form>
  )
}
