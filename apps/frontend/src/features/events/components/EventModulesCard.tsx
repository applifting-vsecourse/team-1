import { useRef } from "react"
import { Blocks } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventModuleList } from "@/features/events/components/EventModuleList"
import { EventModulesConfirmation } from "@/features/events/components/EventModulesConfirmation"
import { useEventModulesForm } from "@/features/events/hooks/useEventModulesForm"

/**
 * The first card of the event settings: which paid modules the event has. Any module can be
 * switched on; once the event has an application the ones that are on stay on.
 */
// Figma (Design system v2): Moduly akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-105002 (360 px: 28384-105340)
export function EventModulesCard({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation(["events", "common"])
  const saveButton = useRef<HTMLButtonElement>(null)
  const form = useEventModulesForm(event)

  return (
    <SettingsCard
      icon={Blocks}
      title={t("modules.title")}
      description={t("modules.description")}
    >
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          form.submit()
        }}
      >
        <EventModuleList
          idPrefix={`settings-modules-${event.id}`}
          value={form.draft}
          onChange={form.setDraft}
          lockedOn={event.modulesLocked ? event.modules : undefined}
          isDisabled={form.save.isPending}
          isFree={form.isFreeLocked}
        />
        <p className="mt-auto text-sm text-muted-foreground">
          {t("modules.vatNote")}{" "}
          {event.modulesLocked ? t("modules.lockedNote") : t("modules.creationNote")}{" "}
          <a
            className="font-medium text-link underline"
            href={ROUTES.pricing}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("pricing", { ns: "common" })}
          </a>
        </p>
        {form.save.isError && !form.isConfirming ? (
          <ErrorState
            title={t("modules.saveFailed")}
            error={form.save.error}
          />
        ) : null}
        {form.isFrozen ? null : (
          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            <PendingButton
              ref={saveButton}
              isPending={form.save.isPending}
              type="submit"
              size="lg"
              className="sm:flex-1"
              disabled={!form.isChanged}
            >
              {t("modules.save")}
            </PendingButton>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="sm:flex-1"
              disabled={form.save.isPending || !form.isChanged}
              onClick={form.discard}
            >
              {t("modules.discard")}
            </Button>
          </div>
        )}
      </form>
      {form.isConfirming && form.newModules.length > 0 ? (
        <EventModulesConfirmation
          modules={form.newModules}
          preview={form.preview.data}
          previewError={form.preview.error}
          saveError={form.save.error}
          isPending={form.save.isPending}
          onRetryPreview={() => void form.preview.refetch()}
          onConfirm={() => form.save.mutate()}
          onClose={form.cancelConfirmation}
          onRestoreFocus={() => saveButton.current?.focus()}
        />
      ) : null}
    </SettingsCard>
  )
}
