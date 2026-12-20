import type { ReactNode } from "react"

import { BrandDivider } from "@/components/atoms/BrandDivider"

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
