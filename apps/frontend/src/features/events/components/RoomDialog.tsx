import { useId, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { apiErrorCode } from "@/lib/api-client"
import { formatDateRange } from "@/lib/date"
import { cn } from "@/lib/utils"

import { saveRoom, type Room, type TermRooms } from "@/features/events/api/rooms"
import { BulkRoomsForm } from "@/features/events/components/BulkRoomsForm"
import { RoomBedCountField } from "@/features/events/components/RoomBedCountField"

// Room of one term; the form is the one of the earlier iteration, only the term is new.
// Figma (Design system v2): US-145 / Přidat individuální pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-3908 (mobile 24910-4362), Změnit příznak po vyhodnocení · 24910-4737
// Figma (Design system v2): Přidat pokoj · Jeden pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-27894 (360 px: 28222-28179)
// Figma (Design system v2): Přidat pokoj · Více pokojů najednou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-28378 (360 px: 28222-28671)
export function RoomDialog({
  term,
  room,
  onClose,
  onCloseAutoFocus,
  onSaved,
  onDelete,
}: {
  term: TermRooms
  room?: Room
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
  onSaved: (addedName?: string) => Promise<void>
  onDelete: (room: Room) => void
}) {
  const { t } = useTranslation(["events", "common"])
  const methodId = useId()
  const [method, setMethod] = useState("single")
  const [isBulkPending, setIsBulkPending] = useState(false)
  const isBulk = !room && method === "bulk"
  const schema = z.object({
    name: z.string().trim().min(1, t("rooms.nameRequired")).max(100, t("rooms.nameTooLong")),
    capacity: z
      .string()
      .refine((value) => /^\d+$/.test(value) && Number(value) >= 1, t("rooms.capacityError")),
    gender: z.enum(["FEMALE", "MALE"]),
    isIndividual: z.boolean(),
  })
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: room?.name ?? "",
      capacity: room ? String(room.capacity) : "",
      gender: room?.gender ?? "FEMALE",
      isIndividual: room?.individual ?? false,
    },
  })
  const mutation = useMutation({
    mutationFn: async (values: z.infer<typeof schema>) => {
      await saveRoom(
        term.eventId,
        term.termId,
        {
          name: values.name,
          capacity: Number(values.capacity),
          // An individual room has no gender.
          gender: term.roomMode === "GENDERED" && !values.isIndividual ? values.gender : null,
          individual: term.roomMode === "GENDERED" && values.isIndividual,
        },
        room?.id,
      )
    },
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
    } catch (error) {
      if (apiErrorCode(error) === "ROOM_NAME_TAKEN") {
        form.setError("name", { message: t("rooms.nameTaken") }, { shouldFocus: true })
      }
      return
    }
    await onSaved(room ? undefined : values.name)
    onClose()
  })
  const isPending = mutation.isPending || form.formState.isSubmitting || isBulkPending
  const isIndividual = useWatch({ control: form.control, name: "isIndividual" })
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="max-h-[90dvh] overflow-y-auto bg-card sm:max-w-160"
        closeButtonDisabled={isPending}
      >
        <p className="text-xs font-medium text-muted-foreground uppercase">
          {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
        </p>
        <div className="flex items-center justify-between gap-4 pr-8">
          <DialogTitle>{t(room ? "rooms.edit" : "rooms.add")}</DialogTitle>
        </div>
        <DialogDescription className="text-base">
          {t(
            term.roomMode === "GENDERED" ? "rooms.genderedDescription" : "rooms.sharedDescription",
          )}
        </DialogDescription>
        {room ? null : (
          <fieldset
            className="flex flex-col gap-3"
            disabled={isPending}
          >
            <legend className="mb-3 text-sm font-medium">{t("rooms.addMethod.label")}</legend>
            <RadioGroup
              value={method}
              onValueChange={setMethod}
              disabled={isPending}
            >
              {(["single", "bulk"] as const).map((value) => (
                <div
                  key={value}
                  className="flex items-center gap-3"
                >
                  <RadioGroupItem
                    id={`${methodId}-${value}`}
                    value={value}
                  />
                  <Label
                    className="text-base font-normal"
                    htmlFor={`${methodId}-${value}`}
                  >
                    {t(`rooms.addMethod.${value}`)}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </fieldset>
        )}
        {isBulk ? (
          <BulkRoomsForm
            term={term}
            onClose={onClose}
            onSaved={onSaved}
            onPendingChange={setIsBulkPending}
          />
        ) : (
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
                      <FormDescription className="text-xs">{t("rooms.nameHint")}</FormDescription>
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
                      {form.formState.errors.capacity ? (
                        <FormMessage />
                      ) : (
                        <FormDescription className="text-xs">
                          {t("rooms.capacityHint")}
                        </FormDescription>
                      )}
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
                          <FormLabel className="leading-snug">
                            {t("rooms.individualLabel")}
                          </FormLabel>
                        </div>
                        <FormDescription className="text-xs">
                          {t("rooms.individualHint")}
                        </FormDescription>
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
                        <FormDescription className="text-xs">
                          {t("rooms.genderHint")}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
              </fieldset>
              <p className="text-xs text-muted-foreground">{t("rooms.required")}</p>
              {mutation.isError && apiErrorCode(mutation.error) !== "ROOM_NAME_TAKEN" ? (
                <ErrorState
                  title={t("rooms.saveFailed")}
                  error={mutation.error}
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
                  {isPending
                    ? t("state.saving", { ns: "common" })
                    : t(room ? "rooms.save" : "rooms.add")}
                </PendingButton>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  )
}
