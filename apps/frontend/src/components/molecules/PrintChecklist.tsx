import { useTranslation } from "react-i18next"

import { LogoSymbol } from "@/components/atoms/Logo"
import { formatDate } from "@/lib/date"

export type Checklist = {
  title: string
  headline: string
  context: string
  detailHeading: string
  footer: string
  rows: { id: string; name: string; detail: string | null }[]
}

// Figma (Design system v2): #55 Tisk A4 · seznam účastníků termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27793-125379
// Figma (Design system v2): #55 Tisk A4 · seznam pro spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27793-125495
export function PrintChecklist({ checklist }: { checklist: Checklist | null }) {
  const { t } = useTranslation("common")
  if (!checklist) return null
  return (
    <section
      className="hidden text-black print:[page:checklist]"
      data-print-area
    >
      <header className="flex break-inside-avoid items-start justify-between gap-4">
        <div className="min-w-0 wrap-anywhere">
          <h2 className="text-2xl font-bold">{checklist.title}</h2>
          <p className="text-sm">{checklist.headline}</p>
          <p className="text-sm">
            {checklist.context} · {t("checklist.participants", { count: checklist.rows.length })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1 text-base font-semibold">
          <LogoSymbol className="size-5 text-logo-symbol" />
          togena
        </div>
        <p className="fixed inset-x-0 bottom-0 max-w-3/4 truncate text-xs text-black/60">
          {t("checklist.printed", { date: formatDate(new Date()) })} · {checklist.footer}
        </p>
      </header>
      <table className="w-full table-fixed border-collapse text-left text-xs">
        <colgroup>
          <col className="w-7" />
          <col />
          <col className="w-1/4" />
        </colgroup>
        <thead>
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
              <td className="py-2 wrap-anywhere">{detail ?? "—"}</td>
            </tr>
          ))}
        </tbody>
        {/* Reserve room for the bottom line on every printed page. */}
        <tfoot
          aria-hidden
          className="break-inside-avoid"
        >
          <tr>
            <td
              colSpan={3}
              className="h-6"
            />
          </tr>
        </tfoot>
      </table>
    </section>
  )
}
