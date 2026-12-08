import type { Checklist } from "@/components/molecules/PrintChecklist"

// Figma (Design system v2): Tisk · seznam pro spoj, strana 2 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-38367
export function PrintAbsentRows({ absent }: { absent: NonNullable<Checklist["absent"]> }) {
  return (
    <tbody>
      <tr className="break-after-avoid border-b border-black">
        <td />
        <th
          scope="col"
          className="pt-5 pb-2"
        >
          {absent.title}
        </th>
        <th
          scope="col"
          colSpan={2}
          className="pt-5 pb-2"
        >
          {absent.detailHeading}
        </th>
      </tr>
      {absent.rows.map(({ id, name, detail }) => (
        <tr
          key={id}
          className="break-inside-avoid border-b border-black/25"
        >
          <td />
          <td className="py-2 pr-2 wrap-anywhere">{name}</td>
          <td
            colSpan={2}
            className="py-2 wrap-anywhere"
          >
            {detail}
          </td>
        </tr>
      ))}
    </tbody>
  )
}
