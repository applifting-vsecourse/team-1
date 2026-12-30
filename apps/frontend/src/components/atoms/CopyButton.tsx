import { useRef, useState, type ComponentProps } from "react"
import { Copy } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { notify } from "@/lib/notify"

export function CopyButton({
  value,
  label,
  successMessage,
  errorMessage,
  onCopyResult,
  showLabel: shouldShowLabel = false,
  shouldHideLabelBelowMd = false,
  showIcon: shouldShowIcon = true,
  variant = "ghost",
  size = shouldShowLabel ? "default" : "icon-lg",
}: {
  value: string
  label: string
  showLabel?: boolean
  showIcon?: boolean
  shouldHideLabelBelowMd?: boolean
  successMessage?: string
  errorMessage?: string
  onCopyResult?: (didCopy: boolean) => void
} & Pick<ComponentProps<typeof Button>, "variant" | "size">) {
  const [isFallbackOpen, setIsFallbackOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [copyCount, setCopyCount] = useState(0)
  const { t } = useTranslation()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      onCopyResult?.(true)
      setCopyCount((count) => count + 1)
      notify.success(successMessage ?? t("clipboard.copied"))
    } catch {
      onCopyResult?.(false)
      setCopyCount(0)
      if (errorMessage) notify.error(errorMessage)
      setIsFallbackOpen(true)
    }
  }

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant={variant}
        size={size}
        className="relative"
        aria-label={label}
        tooltip={!shouldShowLabel || shouldHideLabelBelowMd}
        tooltipClassName={shouldShowLabel ? "md:hidden" : undefined}
        onClick={() => void copy()}
      >
        {copyCount > 0 && (
          <span
            key={copyCount}
            aria-hidden="true"
            className="copy-confirmation"
          />
        )}
        {shouldShowIcon && (
          <Copy
            className="size-5"
            aria-hidden="true"
          />
        )}
        {shouldShowLabel ? (
          <span className={shouldHideLabelBelowMd ? "max-md:sr-only" : undefined}>{label}</span>
        ) : null}
      </Button>
      <Dialog
        open={isFallbackOpen}
        onOpenChange={setIsFallbackOpen}
      >
        <DialogContent
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            field.current?.focus()
            field.current?.select()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            trigger.current?.focus()
          }}
        >
          <DialogTitle>{t("clipboard.failedTitle")}</DialogTitle>
          <DialogDescription>{t("clipboard.failedDescription")}</DialogDescription>
          <Input
            ref={field}
            readOnly
            aria-label={label}
            value={value}
            onFocus={(event) => event.currentTarget.select()}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
