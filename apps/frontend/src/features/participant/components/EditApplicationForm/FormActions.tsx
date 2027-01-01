import { Link, type LinkProps } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"

export function FormActions({
  cancel,
  isPending,
  isFailed,
  isChanged,
}: {
  cancel: LinkProps
  isPending: boolean
  isFailed: boolean
  isChanged: boolean
}) {
  const { t } = useTranslation("participant")
  return (
    <div className="flex flex-col gap-3 sm:flex-row-reverse">
      <PendingButton
        isPending={isPending}
        type="submit"
        size="lg"
        className="w-full sm:w-55"
        disabled={isPending || !isChanged}
      >
        {t(isFailed ? "edit.retry" : "edit.save")}
      </PendingButton>
      {!isFailed ? (
        <Button
          asChild
          variant="outline"
          size="lg"
          className="w-full sm:w-55"
        >
          <Link {...cancel}>{t("edit.cancel")}</Link>
        </Button>
      ) : null}
    </div>
  )
}
