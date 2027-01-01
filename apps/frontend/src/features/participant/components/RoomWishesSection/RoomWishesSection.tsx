import type { WriterRole } from "@/features/participant/api/applications"
import { RoomWishesCard } from "@/features/participant/components/RoomWishesSection/RoomWishesCard"
import type { WishesTerm } from "@/features/participant/lib/room-wishes"

/** The roommate wishes of every confirmed term — the only terms the API sends them for. */
export function RoomWishesSection({
  applicationId,
  terms,
  writer = "participant",
  editingTermId,
  onStartEditing,
  onStopEditing,
}: {
  applicationId: string
  terms: WishesTerm[]
  writer?: WriterRole
  editingTermId: string | null
  onStartEditing: (termId: string) => void
  onStopEditing: (termId: string) => void
}) {
  const withWishes = terms.filter((term) => term.roomWishes !== undefined)
  if (withWishes.length === 0) return null
  return (
    <>
      {withWishes.map((term) => (
        <RoomWishesCard
          key={JSON.stringify([term.termId, term.roomWishes, editingTermId === term.termId])}
          applicationId={applicationId}
          term={term}
          writer={writer}
          isEditing={editingTermId === term.termId}
          onStartEditing={() => onStartEditing(term.termId)}
          onStopEditing={() => onStopEditing(term.termId)}
        />
      ))}
    </>
  )
}
