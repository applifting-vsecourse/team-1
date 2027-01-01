import type { ReactNode } from "react"

import { Card } from "@/components/ui/card"

/** A section of the account settings: an H2 over one ink-edged card of rows. */
// Figma (Design system v2): Sekce · Profil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27652-34064
export function SettingsSection({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3"
    >
      <h2
        id={id}
        className="text-xl font-semibold"
      >
        {title}
      </h2>
      <Card className="gap-0 divide-y divide-border p-0">{children}</Card>
    </section>
  )
}
