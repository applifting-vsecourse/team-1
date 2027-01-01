import { catalogEventPhotoUrl, type CatalogEventDetail } from "@/features/catalog/api/catalog"

export function CatalogEventDescription({ event }: { event: CatalogEventDetail }) {
  const paragraphs = event.description?.split(/\n{2,}/).filter(Boolean) ?? []

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {event.hasPhoto ? (
        <img
          src={catalogEventPhotoUrl(event.publicToken)}
          alt=""
          className="h-50 w-full rounded-2xl border border-border-strong object-cover md:h-70"
        />
      ) : null}
      {paragraphs.map((paragraph) => (
        <p
          key={paragraph}
          className="whitespace-pre-line"
        >
          {paragraph}
        </p>
      ))}
    </div>
  )
}
