import { useTranslation } from "react-i18next"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import type { SubstituteList } from "@/features/event-overview/api/substitutes"

/** Nobody waits for a bed here: how full the term is, with the way to its waitlist below. */
export function SubstitutesEmpty({ term, list }: { term: TermOccupancy; list: SubstituteList }) {
  const { t } = useTranslation("eventOverview")
  const free = list.freeBeds
  const hasFreeBeds = free.MALE > 0 || free.FEMALE > 0
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border-strong bg-card p-4 md:p-6 nested:border-border">
      <h2 className="text-lg font-semibold">
        {t(hasFreeBeds ? "substitutes.emptyTitle" : "substitutes.fullTitle")}
      </h2>
      {list.roomMode === "SHARED" ? (
        <p>
          {t("substitutes.occupied", {
            confirmed: term.confirmed + (term.team ?? 0),
            capacity: term.capacity,
          })}
        </p>
      ) : term.byGender ? (
        <div className="text-sm">
          {(["MALE", "FEMALE"] as const).map((gender) => {
            const group = term.byGender![gender]
            const occupied = group.confirmed + (group.team ?? 0)
            if (hasFreeBeds ? free[gender] <= 0 : group.capacity === 0 && occupied === 0) {
              return null
            }
            return (
              <p key={gender}>
                {t(gender === "MALE" ? "substitutes.groupMale" : "substitutes.groupFemale")} ·{" "}
                {t("substitutes.occupied", {
                  confirmed: occupied,
                  capacity: group.capacity,
                })}
              </p>
            )
          })}
        </div>
      ) : null}
      {hasFreeBeds && (
        <div className="text-sm">
          {list.roomMode === "SHARED" ? (
            <p>{t("substitutes.freeShared", { count: free.MALE })}</p>
          ) : (
            <>
              {free.MALE > 0 && <p>{t("substitutes.freeMale", { count: free.MALE })}</p>}
              {free.FEMALE > 0 && <p>{t("substitutes.freeFemale", { count: free.FEMALE })}</p>}
            </>
          )}
        </div>
      )}
      <a
        href="#term-waitlist"
        className="self-start text-sm text-link underline"
      >
        {t("substitutes.openWaitlist")}
      </a>
    </section>
  )
}
