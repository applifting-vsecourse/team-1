import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { RowList } from "@/components/molecules/RowList"

import type { ProgramBlock } from "@/features/program/api/program"
import { calendarDays, formatDay, timeRange } from "@/features/program/lib/days"

// Figma (Design system v2): #762 / Varianta A · seznam po dnech / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27775-53564
/** The program of a term at each width, with a dated group and time-ordered rows. */
export function ParticipantProgramDayList({
  term,
  onSelect,
}: {
  term: { startsOn: string; endsOn: string; blocks: ProgramBlock[] }
  onSelect: (block: ProgramBlock) => void
}) {
  const { t } = useTranslation("program")
  return (
    <section
      aria-label={t("calendarLabel")}
      className="flex min-w-0 flex-col gap-6"
    >
      {calendarDays(term).map((day) => {
        const blocks = term.blocks
          .filter((block) => block.date === day)
          .sort(
            (a, b) => a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime),
          )
        return (
          <div
            key={day}
            className="flex min-w-0 flex-col"
          >
            <div className="flex items-center gap-3 pb-3">
              <DateTile date={day} />
              <div>
                <h2 className="leading-6 font-semibold">{formatDay(day)}</h2>
                <p className="text-sm leading-5 text-muted-foreground">
                  {t("own.blocks", { count: blocks.length })}
                </p>
              </div>
            </div>
            {blocks.length > 0 ? (
              <RowList>
                <ul className="min-w-0 divide-y divide-border">
                  {blocks.map((block) => (
                    <li key={block.id}>
                      <button
                        type="button"
                        aria-label={`${t("info", { name: block.name })} · ${timeRange(block)}${block.place ? ` · ${block.place}` : ""}`}
                        className="flex min-h-16 w-full min-w-0 gap-3 px-4 py-3 text-left text-sm font-medium outline-none hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                        onClick={() => {
                          onSelect(block)
                        }}
                      >
                        <span className="flex w-14 shrink-0 flex-col tabular-nums">
                          <span className="text-foreground">{block.startTime}</span>
                          <span className="text-xs text-muted-foreground">{block.endTime}</span>
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="wrap-anywhere text-foreground">{block.name}</span>
                          {block.place && (
                            <span className="text-xs wrap-anywhere text-muted-foreground">
                              {block.place}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </RowList>
            ) : null}
          </div>
        )
      })}
    </section>
  )
}
