import Edit from "@/assets/motion/review-edit.svg?react"
import { Button } from "@/components/ui/button"

export function EditAction({
  label,
  onClick,
  isDisabled,
}: {
  label: string
  onClick: () => void
  isDisabled: boolean
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="lg"
      tooltip
      tooltipClassName="max-md:hidden"
      aria-label={label}
      disabled={isDisabled}
      onClick={onClick}
      className="px-2 text-link md:size-control"
    >
      <Edit
        aria-hidden="true"
        className="hidden md:block"
      />
      <span className="md:hidden">{label}</span>
    </Button>
  )
}
