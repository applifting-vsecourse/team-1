import { useTranslation } from "react-i18next"

import close from "@/assets/toasts/close.svg"
import { Button } from "@/components/ui/button"

export function ToastDismissButton({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation("common")
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={t("close")}
      className="order-last text-muted-foreground"
      tooltipClassName="z-[1000000000]"
      onClick={onDismiss}
    >
      <span
        aria-hidden
        className="block size-6 bg-current mask-contain mask-center mask-no-repeat"
        style={{ maskImage: `url("${close}")` }}
      />
    </Button>
  )
}
