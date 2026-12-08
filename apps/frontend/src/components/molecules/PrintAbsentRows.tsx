import { useTranslation } from "react-i18next"

import type { Checklist } from "@/components/molecules/PrintChecklist"

// Figma (Design system v2): Tisk · seznam pro spoj, strana 2 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-38367
export function PrintAbsentRows({
  absent,
  detailHeading,
}: {
  absent: NonNullable<Checklist["absent"]>
  detailHeading: string
}) {
  const { t } = useTranslation("common")
  return (
    <tbody>
      <tr className="break-after-avoid">
        <th
          colSpan={4}
          className="pt-6 text-base font-bold"
        >
          {absent.title}
        </th>
      </tr>
      <tr className="break-after-avoid border-b border-black">
        <td />
        {[t("checklist.name"), detailHeading, absent.reasonHeading].map((heading) => (
          <th
            key={heading}
            scope="col"
            className="py-2"
          >
            {heading}
          </th>
        ))}
      </tr>
      {absent.rows.map(({ id, name, detail, reason }) => (
        <tr
          key={id}
          className="break-inside-avoid border-b border-black/25"
        >
          <td />
          <td className="py-2 pr-2 wrap-anywhere">{name}</td>
          <td className="py-2 pr-2 wrap-anywhere">{detail ?? "—"}</td>
          <td className="py-2 wrap-anywhere">{reason}</td>
        </tr>
      ))}
    </tbody>
  )
}
