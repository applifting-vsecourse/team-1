import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DOCUMENT_ACCEPT, MAX_DOCUMENT_BYTES } from "@/lib/documents"

/** „Nahradit“: picks a file for a document that still waits for the organizer. */
export function DocumentReplaceButton({
  label,
  isPending,
  onSelect,
  onError,
}: {
  label: string
  isPending: boolean
  onSelect: (file: File) => void
  onError: (message: string) => void
}) {
  const { t } = useTranslation("documents")
  const picker = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={picker}
        type="file"
        accept={DOCUMENT_ACCEPT}
        className="hidden"
        tabIndex={-1}
        data-testid="document-replace-input"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (!file) return
          if (file.size > MAX_DOCUMENT_BYTES) onError(t("participant.tooLarge"))
          else onSelect(file)
        }}
      />
      <PendingButton
        type="button"
        size="sm"
        variant="secondary"
        isPending={isPending}
        aria-label={label}
        onClick={() => picker.current?.click()}
      >
        {t("participant.replace")}
      </PendingButton>
    </>
  )
}
