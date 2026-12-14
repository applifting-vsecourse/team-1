export function SummaryCell({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border-b border-border p-5 even:border-l nth-last-[-n+2]:border-b-0 md:border-b-0 md:not-first:border-l">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  )
}
