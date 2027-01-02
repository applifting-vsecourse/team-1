import type { Gender } from "@/features/events/lib/room-assignment-labels"

export function GenderIcon({ gender, label }: { gender: Gender; label: string }) {
  return (
    <img
      className="size-5 shrink-0 dark:invert dark:print:invert-0"
      alt={label}
      title={label}
      src={gender === "FEMALE" ? "/room-female.svg" : "/room-male.svg"}
    />
  )
}
