import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { notify } from "@/lib/notify"

import { setRoomsPublished, type TermRooms } from "@/features/events/api/rooms"

/** One switch per term: confirmed participants see their room and roommates only after it is on. */
export function RoomsPublicationCard({
  term,
  onChanged,
}: {
  term: TermRooms
  onChanged: () => Promise<void>
}) {
  const { t } = useTranslation("events")
  const mutation = useMutation({
    mutationFn: (isPublished: boolean) => setRoomsPublished(term.eventId, term.termId, isPublished),
    onSuccess: onChanged,
    onError: () => notify.error(t("roomsPublication.failed")),
  })
  return (
    <div className="flex min-h-control items-center gap-3 @2xl:w-73">
      <Switch
        id="rooms-published"
        checked={term.roomsPublished}
        disabled={mutation.isPending}
        onCheckedChange={(isChecked) => mutation.mutate(isChecked)}
      />
      <Label
        htmlFor="rooms-published"
        className="text-base font-normal"
      >
        {t("roomsPublication.switch")}
      </Label>
    </div>
  )
}
