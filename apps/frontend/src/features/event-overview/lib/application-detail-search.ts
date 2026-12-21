import { APPLICATION_ORIGINS, type ApplicationOrigin } from "@/lib/application-detail-link"

export function applicationDetailSearch(search: Record<string, unknown>): {
  from?: ApplicationOrigin
  listSearch?: string
  transportId?: string
} {
  const from = APPLICATION_ORIGINS.find((origin) => origin === search.from)
  if (!from) return {}
  return {
    from,
    listSearch:
      typeof search.listSearch === "string" && search.listSearch.startsWith("?")
        ? search.listSearch
        : undefined,
    transportId:
      from === "transport" && typeof search.transportId === "string"
        ? search.transportId
        : undefined,
  }
}
