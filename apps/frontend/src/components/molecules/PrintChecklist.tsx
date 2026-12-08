import { useTranslation } from "react-i18next"

import { PrintAbsentRows } from "@/components/molecules/PrintAbsentRows"
import { PrintChecklistHeader } from "@/components/molecules/PrintChecklistHeader"
import { formatDate } from "@/lib/date"

export type Checklist = {
  title: string
  headline: string
  context: string
  detailHeading: string
  footer: string
  rows: { id: string; name: string; detail: string | null }[]
  /** Appended to the line with the number of participants. */
  summary?: string
  /** A second table below the list: the same columns plus a reason, without checkboxes. */
  absent?: {
    title: string
    reasonHeading: string
    rows: { id: string; name: string; detail: string | null; reason: string }[]
  }
  /** Repeats the heading on every page and words the page number, „Strana 1 z 2“. */
  isHeaderRepeated?: boolean
}

// Figma (Design system v2): Tisk · seznam pro spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-38263 (strana 2: 28020-38367)
// Figma (Design system v2): #55 Tisk A4 · seznam účastníků termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27793-125379
// Figma (Design system v2): #55 Tisk A4 · seznam pro spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27793-125495
export function PrintChecklist({ checklist }: { checklist: Checklist | null }) {
  const { t } = useTranslation("common")
  if (!checklist) return null
  const { absent, isHeaderRepeated } = checklist
  const header = <PrintChecklistHeader checklist={checklist} />
  // A fourth column for the reason; the participants' last cell spans it.
  const hasAbsent = Boolean(absent?.rows.length)
  const detailSpan = hasAbsent ? 2 : 1
  const columns = hasAbsent ? 4 : 3
  return (
    <>
      {/* Page margin boxes can't read the app's translations from the stylesheet. */}
      {isHeaderRepeated ? (
        <style>{`@page checklist { @bottom-right { content: ${JSON.stringify(`${t("checklist.page")} `)} counter(page) ${JSON.stringify(` ${t("checklist.pageOf")} `)} counter(pages); } }`}</style>
      ) : null}
      <section
        className="hidden text-black print:[page:checklist]"
        data-print-area
      >
        {isHeaderRepeated ? null : header}
        <table className="w-full table-fixed border-collapse text-left text-xs">
          <colgroup>
            <col className="w-7" />
            <col />
            {hasAbsent ? (
              <>
                <col className="w-[23%]" />
                <col className="w-[34%]" />
              </>
            ) : (
              <col className="w-1/4" />
            )}
          </colgroup>
          <thead>
            {isHeaderRepeated ? (
              <tr>
                <th
                  colSpan={columns}
                  className="pb-5"
                >
                  {header}
                </th>
              </tr>
            ) : null}
            <tr className="border-b border-black">
              <td />
              <th
                scope="col"
                className="py-2"
              >
                {t("checklist.name")}
              </th>
              <th
                scope="col"
                colSpan={detailSpan}
                className="py-2"
              >
                {checklist.detailHeading}
              </th>
            </tr>
          </thead>
          <tbody>
            {checklist.rows.map(({ id, name, detail }) => (
              <tr
                key={id}
                className="break-inside-avoid border-b border-black/25"
              >
                <td className="py-2">
                  <span
                    aria-hidden
                    className="block size-4 rounded-sm border border-black"
                  />
                </td>
                <td className="py-2 pr-2 wrap-anywhere">{name}</td>
                <td
                  colSpan={detailSpan}
                  className="py-2 wrap-anywhere"
                >
                  {detail ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
          {absent && hasAbsent ? (
            <PrintAbsentRows
              absent={absent}
              detailHeading={checklist.detailHeading}
            />
          ) : null}
          {/* Reserve room for the bottom line on every printed page. */}
          <tfoot
            aria-hidden
            className="break-inside-avoid"
          >
            <tr>
              <td
                colSpan={columns}
                className="h-6"
              />
            </tr>
          </tfoot>
        </table>
        <p className="fixed inset-x-0 bottom-0 max-w-3/4 truncate text-xs text-black/60">
          {t("checklist.printed", { date: formatDate(new Date()) })} · {checklist.footer}
        </p>
      </section>
    </>
  )
}
