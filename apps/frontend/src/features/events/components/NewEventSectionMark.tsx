// Figma (Design system v2): Položka menu · stavy značky Nové / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-160087
// Figma (Design system v2): Přepínač sekcí · stavy značky Nové / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-160123
export function NewEventSectionMark({ id, label }: { id: string; label: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full border border-border-strong bg-brand-warm"
      />
      <span
        id={id}
        hidden
      >
        {label}
      </span>
    </>
  )
}
