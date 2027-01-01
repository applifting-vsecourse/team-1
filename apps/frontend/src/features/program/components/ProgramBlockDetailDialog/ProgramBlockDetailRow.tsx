import type { ComponentType, ReactNode } from "react"

export function ProgramBlockDetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: ComponentType<{ "aria-hidden"?: boolean; className?: string }>
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-4 border-t px-6 py-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
        <Icon
          aria-hidden
          className="size-5"
        />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
          {label}
        </dt>
        <dd className="text-sm font-medium break-words">{children}</dd>
      </div>
    </div>
  )
}
