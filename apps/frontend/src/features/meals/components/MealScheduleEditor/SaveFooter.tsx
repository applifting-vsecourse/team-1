import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"

export function SaveFooter({ isPending, error }: { isPending: boolean; error: Error | null }) {
  const { t } = useTranslation("meals")
  return (
    <>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      <DialogFooter className="sm:gap-2 sm:*:flex-none">
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isPending}
          >
            {t("edit.cancel")}
          </Button>
        </DialogClose>
        <PendingButton
          type="submit"
          size="lg"
          isPending={isPending}
        >
          {t("schedule.save")}
        </PendingButton>
      </DialogFooter>
    </>
  )
}
