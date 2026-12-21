import { APPLICATION_ORIGINS, type ApplicationReturnSearch } from "@/lib/application-detail-link"

export function applicationDetailSearch(search: Record<string, unknown>): ApplicationReturnSearch {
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
