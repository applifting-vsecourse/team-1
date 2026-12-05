import { ExternalLinkIcon } from "lucide-react"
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
    <div className="grid h-full min-h-0 w-full grid-rows-[minmax(0,1fr)_auto] justify-items-center gap-2">
      <img
        className="h-full min-h-0 w-full object-contain"
        src={previewUrl}
        alt={fileName}
        onError={onError}
      />
      <Button
        asChild
        variant="outline"
        size="lg"
      >
        <a
          href={openUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLinkIcon aria-hidden />
          {t("receiptActions.open")}
        </a>
      </Button>
    </div>
  )
}
