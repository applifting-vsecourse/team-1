import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Blocks } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Button } from "@/components/ui/button"
import { ALL_MODULES_ON, EVENT_MODULE_LIST, modulesEqual } from "@/lib/event-modules"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { eventFeeQueryOptions } from "@/features/events/api/event-fee"
import { setEventModules, type OrganizerEvent } from "@/features/events/api/events"
import { EventModuleList } from "@/features/events/components/EventModuleList"
import { EventModulesConfirmation } from "@/features/events/components/EventModulesConfirmation"

/**
 * The first card of the event settings: which paid modules the event has. Any module can be
 * switched on; once the event has an application the ones that are on stay on.
 */
// Figma (Design system v2): Moduly akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-105002 (360 px: 28384-105340)
export function EventModulesCard({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation(["events", "common"])
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(event.modules)
  const [isConfirming, setIsConfirming] = useState(false)
  const saveButton = useRef<HTMLButtonElement>(null)
  const feeQuery = useQuery({ ...eventFeeQueryOptions(event.id), enabled: event.modulesLocked })
  const newModules = EVENT_MODULE_LIST.filter((module) => draft[module] && !event.modules[module])
  // Everything is on and locked: nothing left to change, so no buttons.
  const isFrozen = event.modulesLocked && modulesEqual(event.modules, ALL_MODULES_ON)
  const isFreeLocked = isFrozen && feeQuery.data?.isFree === true
  const isChanged = !modulesEqual(draft, event.modules)
  const mutation = useMutation({
    mutationFn: () => setEventModules(event.id, draft),
    onSuccess: async (updated) => {
      setIsConfirming(false)
      setDraft(updated.modules)
      notify.success(t("modules.saved"))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
    },
  })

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
          if (!isChanged || isConfirming || mutation.isPending) return
          if (event.modulesLocked && newModules.length > 0) {
            mutation.reset()
            setIsConfirming(true)
          } else {
            mutation.mutate()
          }
        }}
      >
        <EventModuleList
          idPrefix={`settings-modules-${event.id}`}
          value={draft}
          onChange={setDraft}
          lockedOn={event.modulesLocked ? event.modules : undefined}
          isDisabled={mutation.isPending}
          isFree={isFreeLocked}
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
        {mutation.isError && !isConfirming ? (
          <ErrorState
            title={t("modules.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        {isFrozen ? null : (
          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            <PendingButton
              ref={saveButton}
              isPending={mutation.isPending}
              type="submit"
              size="lg"
              className="sm:flex-1"
              disabled={!isChanged}
            >
              {t("modules.save")}
            </PendingButton>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="sm:flex-1"
              disabled={mutation.isPending || !isChanged}
              onClick={() => {
                setDraft(event.modules)
                mutation.reset()
              }}
            >
              {t("modules.discard")}
            </Button>
          </div>
        )}
      </form>
      {isConfirming && newModules.length > 0 ? (
        <EventModulesConfirmation
          modules={newModules}
          fee={feeQuery.data}
          feeError={feeQuery.error}
          saveError={mutation.error}
          isPending={mutation.isPending}
          onRetryFee={() => void feeQuery.refetch()}
          onConfirm={() => mutation.mutate()}
          onClose={() => {
            mutation.reset()
            setIsConfirming(false)
          }}
          onRestoreFocus={() => saveButton.current?.focus()}
        />
      ) : null}
    </SettingsCard>
  )
}
