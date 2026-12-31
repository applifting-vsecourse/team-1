import { useLayoutEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import type { EventModule } from "@/lib/event-modules"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventModulesConfirmation } from "@/features/events/components/EventModulesConfirmation"
import { useEventModulesForm } from "@/features/events/hooks/useEventModulesForm"

// Figma (Design system v2): Menu akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28426-60449 (360 px: 28426-60787)
export function ModuleOffer({
  event,
  module,
  titleId,
  holdOpen,
}: {
  event: OrganizerEvent
  module: EventModule
  titleId: string
  holdOpen: () => () => void
}) {
  const { t } = useTranslation("events")
  const form = useEventModulesForm(event, module)
  const button = useRef<HTMLButtonElement>(null)
  const isBusy = form.isConfirming || form.save.isPending

  // The dialog is portalled, but dismissing its parent still unmounts it and the save error.
  useLayoutEffect(() => {
    if (isBusy) return holdOpen()
  }, [holdOpen, isBusy])

  return (
    <>
      <p
        id={titleId}
        className="font-semibold"
      >
        {t(`modules.${module}.name`)}
      </p>
      <p>
        {module === "documentsLogistics"
          ? t("modules.offer.logistics")
          : t(`modules.${module}.description`)}
      </p>
      <p className="font-semibold">
        {t("modules.offer.price", { price: t(`modules.${module}.price`) })}
      </p>
      <p>{t(event.modulesLocked ? "modules.offer.locked" : "modules.offer.unlocked")}</p>
      {form.save.isError && !form.isConfirming && (
        <ErrorState
          title={t("modules.saveFailed")}
          error={form.save.error}
        />
      )}
      <PendingButton
        ref={button}
        className="mt-2 w-full"
        size="lg"
        type="button"
        isPending={form.save.isPending}
        onClick={form.submit}
      >
        {t("modules.confirm.enableSingle")}
      </PendingButton>
      {form.isConfirming && (
        <EventModulesConfirmation
          modules={form.newModules}
          preview={form.preview.data}
          previewError={form.preview.error}
          saveError={form.save.error}
          isPending={form.save.isPending}
          onRetryPreview={() => void form.preview.refetch()}
          onConfirm={() => form.save.mutate()}
          onClose={form.cancelConfirmation}
          onRestoreFocus={() => button.current?.focus()}
        />
      )}
    </>
  )
}
