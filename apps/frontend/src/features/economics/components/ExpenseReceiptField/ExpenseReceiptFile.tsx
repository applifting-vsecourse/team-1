import { FileTextIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import receiptImage from "@/assets/economics/receipt-image.svg"
import { Button } from "@/components/ui/button"

export function ExpenseReceiptFile({
  fileName,
  contentType,
  onRemove,
  isDisabled,
}: {
  fileName: string
  contentType: string
  onRemove: () => void
  isDisabled: boolean
}) {
  const { t } = useTranslation("economics")

  return (
    <li className="flex items-center gap-3 rounded-control bg-wash p-3">
      <span className="grid size-14 shrink-0 place-items-center rounded-md bg-card">
        {contentType === "application/pdf" ? (
          <FileTextIcon
            className="size-7 text-muted-foreground"
            aria-hidden
          />
        ) : (
          <img
            src={receiptImage}
            alt=""
            width={28}
            height={28}
          />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p
          className="w-full truncate text-sm"
          title={fileName}
        >
          {fileName}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 font-semibold disabled:text-foreground"
          aria-label={t("receipt.removeFile", { fileName })}
          onClick={onRemove}
          disabled={isDisabled}
        >
          {t("receipt.remove")}
        </Button>
      </div>
    </li>
  )
}
