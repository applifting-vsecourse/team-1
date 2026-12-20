import { APPLICATION_ORIGINS, type ApplicationOrigin } from "@/lib/application-detail-link"

export function applicationDetailSearch(search: Record<string, unknown>): {
  from?: ApplicationOrigin
} {
  const from = APPLICATION_ORIGINS.find((origin) => origin === search.from)
  return from ? { from } : {}
}
