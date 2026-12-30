import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

export function ExpenseReceiptImage({
  previewUrl,
  openUrl,
  fileName,
  onError,
}: {
  previewUrl: string
  openUrl: string
  fileName: string
  onError: () => void
}) {
  const { t } = useTranslation("economics")

  return (
    <Button
      asChild
      variant="ghost"
      className="h-full min-h-0 max-w-full min-w-0 p-0"
    >
      <a
        href={openUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("receiptActions.open")}
        title={t("receiptActions.open")}
      >
        <img
          className="max-h-full max-w-full object-contain"
          src={previewUrl}
          alt={fileName}
          onError={onError}
        />
      </a>
    </Button>
  )
}
