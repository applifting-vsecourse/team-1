import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { termTitle } from "@/lib/term-label"

import type { MyApplicationTerm } from "@/features/participant/api/applications"
import { DeclineWishes } from "@/features/participant/components/RoomWishes"
import { RoomWishesDialog } from "@/features/participant/components/RoomWishesDialog"
import { TodoRow } from "@/features/participant/components/TodoRow"

/** Roommate wishes of one term: enter them in the dialog, or answer „No wishes“ while the rooms are not out. */
export function WishesTodoRow({
  applicationId,
  term,
  variant,
}: {
  applicationId: string
  term: MyApplicationTerm
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("participant")
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <TodoRow
        title={t("termDetail.roomWishes")}
        description={termTitle(term)}
        action={
          <span className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              size="lg"
              variant={variant}
              onClick={() => setIsOpen(true)}
            >
              {t("detail.tasks.enterWishes")}
            </Button>
            {term.room === undefined ? (
              <DeclineWishes
                applicationId={applicationId}
                termId={term.termId}
                writer="participant"
              />
            ) : null}
          </span>
        }
      />
      {isOpen ? (
        <RoomWishesDialog
          applicationId={applicationId}
          term={term}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </>
  )
}
