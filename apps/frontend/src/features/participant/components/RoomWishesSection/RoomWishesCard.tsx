import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { termLine } from "@/lib/term-label"

import type { WriterRole } from "@/features/participant/api/applications"
import { useSaveWishes } from "@/features/participant/components/RoomWishesSection/hooks/useSaveWishes"
import { WishesDeleteConfirm } from "@/features/participant/components/RoomWishesSection/WishesDeleteConfirm"
import { WishesEditForm } from "@/features/participant/components/RoomWishesSection/WishesEditForm"
import { WishesEmpty } from "@/features/participant/components/RoomWishesSection/WishesEmpty"
import { WishesSaved } from "@/features/participant/components/RoomWishesSection/WishesSaved"
import type { WishesTerm } from "@/features/participant/lib/room-wishes"

// Figma (Design system v2): #506 Přihlašovatel · Zadat přání · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-13607 (mobile 24910-13753)
// Figma (Design system v2): #506 Přihlašovatel · Upravit přání · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-13851 (mobile 24910-13997)
// Figma (Design system v2): #506 Přihlašovatel · Smazat přání · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=25131-31521 (mobile 24910-14223)
// Figma (Design system v2): #506 Přihlašovatel · Po smazání · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=25131-31665 (mobile 24910-14304)
export function RoomWishesCard({
  applicationId,
  term,
  writer,
  isEditing,
  onStartEditing,
  onStopEditing,
}: {
  applicationId: string
  term: WishesTerm
  writer: WriterRole
  isEditing: boolean
  onStartEditing: () => void
  onStopEditing: () => void
}) {
  const { t } = useTranslation("participant")
  const saved = term.roomWishes ?? []
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const mutation = useSaveWishes({
    applicationId,
    termId: term.termId,
    writer,
    onSaved: () => {
      setIsConfirmingDelete(false)
      onStopEditing()
    },
  })

  const headingId = `room-wishes-${term.termId}`

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <Card className="gap-4 p-4">
        <h2
          id={headingId}
          tabIndex={-1}
          className="text-xl font-bold tracking-tight"
        >
          {t("roomWishes.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{termLine(term)}</p>
        <Separator />
        {term.termEditable === false ? (
          <p className="text-sm text-muted-foreground">{t("termClosed")}</p>
        ) : null}
        {isEditing ? (
          <WishesEditForm
            idPrefix={headingId}
            saved={saved}
            isPending={mutation.isPending}
            onSave={(names) => mutation.mutate(names)}
            onCancel={onStopEditing}
          />
        ) : isConfirmingDelete ? (
          <WishesDeleteConfirm
            isPending={mutation.isPending}
            onConfirm={() => mutation.mutate([])}
            onCancel={() => setIsConfirmingDelete(false)}
          />
        ) : saved.length === 0 ? (
          <WishesEmpty
            applicationId={applicationId}
            term={term}
            writer={writer}
            onStartEditing={onStartEditing}
          />
        ) : (
          <WishesSaved
            names={saved}
            isClosed={term.termEditable === false}
            onStartEditing={onStartEditing}
            onDelete={() => setIsConfirmingDelete(true)}
          />
        )}
      </Card>
    </section>
  )
}
