import type { ReactNode } from "react"

import { BrandDivider } from "@/components/atoms/BrandDivider"

// Figma (Design system v2): Organizace · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-70081 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-70391)
// Figma (Design system v2): Detail organizace · akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-71981 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-72291)
export function OrganizationsHeader({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-3 max-md:-mt-2">
      {children}
      <div>
        <h1 className="text-3xl/10 font-bold wrap-anywhere">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <BrandDivider />
    </header>
  )
}
