import { useTranslation } from "react-i18next"

import close from "@/assets/toasts/close.svg"
import { LabelTooltip } from "@/components/ui/label-tooltip"

export function ToastDismissButton({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation("common")
  return (
    <LabelTooltip
      label={t("close")}
      className="z-[1000000000]"
    >
      <button
        type="button"
        aria-label={t("close")}
        className="order-last flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
        onClick={onDismiss}
      >
        <span
          aria-hidden
          className="block size-6 bg-current mask-contain mask-center mask-no-repeat"
          style={{ maskImage: `url("${close}")` }}
        />
      </button>
    </LabelTooltip>
  )
}
