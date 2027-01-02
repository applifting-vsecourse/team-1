import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"

import type { Gender } from "@/features/events/lib/room-assignment-labels"

export function GenderIcon({
  gender,
  label,
  isPrintOnly = false,
  tooltipClassName,
}: {
  gender: Gender
  label: string
  isPrintOnly?: boolean
  tooltipClassName?: string
}) {
  const icon = (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={5 / 3}
      strokeLinejoin="round"
      className="size-5 shrink-0"
    >
      <circle
        cx="10"
        cy={10 / 3}
        r={25 / 12}
      />
      <path
        d={
          gender === "FEMALE"
            ? "M8.75 7.91667H11.25L15.4167 15.4167H12.5V18.75H7.5V15.4167H4.58333L8.75 7.91667Z"
            : "M6.25 7.91667H13.75V13.3333H12.0833V18.75H7.91667V13.3333H6.25V7.91667Z"
        }
      />
    </svg>
  )
  if (isPrintOnly) return icon
  return (
    <>
      <TouchHelpTooltip
        icon={icon}
        label={label}
        text={label}
        className="size-5 p-0 print:hidden"
        contentClassName={tooltipClassName}
      />
      <span
        aria-hidden
        className="hidden print:contents"
      >
        {icon}
      </span>
    </>
  )
}
