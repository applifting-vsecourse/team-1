import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

import type { Room, TermRooms } from "@/features/events/api/rooms"
import { RoomBedCountField } from "@/features/events/components/RoomBedCountField"
import { useSingleRoomForm } from "@/features/events/hooks/useSingleRoomForm"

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
                {room && !form.formState.errors.capacity ? (
                  <FormDescription className="text-xs">{t("rooms.capacityHint")}</FormDescription>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
          {term.roomMode === "GENDERED" ? (
            <FormField
              control={form.control}
              name="isIndividual"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center gap-2">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) => {
                          field.onChange(checked === true)
                        }}
                      />
                    </FormControl>
                    <FormLabel className="leading-snug">{t("rooms.individualLabel")}</FormLabel>
                    {room ? null : (
                      <TouchHelpTooltip
                        icon={<Info aria-hidden />}
                        label={t("rooms.individualHelpLabel")}
                        text={t("rooms.individualHint")}
                        className="-my-2 size-control sm:-my-1 sm:size-8"
                      />
                    )}
                  </div>
                  {room ? (
                    <FormDescription className="text-xs">
                      {t("rooms.individualHint")}
                    </FormDescription>
                  ) : null}
                </FormItem>
              )}
            />
          ) : null}
          {term.roomMode === "GENDERED" && !isIndividual ? (
            <FormField
              control={form.control}
              name="gender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("rooms.genderLabel")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isPending}
                  >
                    <FormControl>
                      <SelectTrigger
                        className="w-full"
                        ref={field.ref}
                        onBlur={field.onBlur}
                      >
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="FEMALE">{t("rooms.female")}</SelectItem>
                      <SelectItem value="MALE">{t("rooms.male")}</SelectItem>
                    </SelectContent>
                  </Select>
                  {room ? (
                    <FormDescription className="text-xs">{t("rooms.genderHint")}</FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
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
