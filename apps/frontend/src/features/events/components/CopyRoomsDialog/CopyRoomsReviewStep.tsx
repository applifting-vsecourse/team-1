import { useTranslation } from "react-i18next"

import { CopyStrategy } from "@/components/molecules/CopyStrategy"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { termDates } from "@/lib/term-label"

import type { CopyRoomsState, CopyTerm } from "./hooks/useCopyRoomsDialog"

// Figma: Zkopírovat pokoje do termínu · Kontrola · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28356-5211
export function CopyRoomsReviewStep({
  state,
  sourceTerm,
}: {
  state: CopyRoomsState
  sourceTerm: CopyTerm
}) {
  const { t } = useTranslation("events")
  const {
    sourceCount,
    sourceExtraBeds,
    sourceBeds,
    target,
    targetBeds,
    targetExtraBeds,
    summary,
    withExtras,
    resultSummary,
    hasTargetRooms,
    isReplacing,
    strategy,
    selectStrategy,
    isPending,
    collidingNames,
    shouldIncludeExtraBeds,
  } = state
  return (
    <>
      <dl className="flex flex-col gap-2 text-sm">
        <div>
          <dt>
            {t("rooms.copy.reviewTerm", {
              label: t("rooms.copy.source"),
              date: termDates(sourceTerm),
            })}
          </dt>
          <dd className="text-muted-foreground">
            {withExtras(summary(sourceCount, sourceBeds), sourceExtraBeds)}
          </dd>
        </div>
        <div>
          <dt>
            {t("rooms.copy.reviewTerm", {
              label: t("rooms.copy.target"),
              date: termDates(target),
            })}
          </dt>
          <dd className="text-muted-foreground">
            {hasTargetRooms
              ? withExtras(summary(target.rooms.length, targetBeds), targetExtraBeds)
              : t("rooms.copy.targetEmpty")}
          </dd>
        </div>
      </dl>
      {hasTargetRooms ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t("rooms.copy.strategy")}</p>
          <CopyStrategy
            label={t("rooms.copy.strategy")}
            add={t("rooms.copy.strategyAdd")}
            replace={t("rooms.copy.strategyReplace")}
            value={strategy}
            onChange={selectStrategy}
            disabled={isPending}
          />
        </div>
      ) : null}
      {hasTargetRooms ? (
        <Alert
          role="status"
          variant={isReplacing ? "destructive" : "default"}
        >
          <AlertTitle className={isReplacing ? "font-semibold text-field-error" : "font-semibold"}>
            {t(isReplacing ? "rooms.copy.replaceHeading" : "rooms.copy.addHeading")}
          </AlertTitle>
          <AlertDescription className="text-base text-foreground">
            <div>
              {isReplacing
                ? t("rooms.copy.replaceBody", { summary: resultSummary })
                : t("rooms.copy.addBody", { summary: resultSummary })}
            </div>
            {/* PM decision: a replace takes back the publication of the room assignment. */}
            {isReplacing && target.roomsPublished ? (
              <div>{t("rooms.copy.replaceUnpublishWarning")}</div>
            ) : null}
            {collidingNames.length > 0 ? (
              <div className="text-field-error">
                {t("rooms.copy.collisionBody", { names: collidingNames.join(", ") })}
              </div>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : (
        <dl className="flex min-w-0 flex-col gap-1 rounded-lg bg-wash p-4">
          <dt className="text-sm text-muted-foreground">{t("rooms.copy.copiedHeading")}</dt>
          <dd>
            {target.roomMode === "SHARED"
              ? t(
                  shouldIncludeExtraBeds
                    ? "rooms.copy.copiedBodySharedWithExtraBeds"
                    : "rooms.copy.copiedBodyShared",
                )
              : t(
                  shouldIncludeExtraBeds
                    ? "rooms.copy.copiedBodyWithExtraBeds"
                    : "rooms.copy.copiedBody",
                )}
          </dd>
        </dl>
      )}
    </>
  )
}
