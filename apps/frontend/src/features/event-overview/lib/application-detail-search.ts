export function applicationDetailSearch(search: Record<string, unknown>): { from?: "payments" } {
  return search.from === "payments" ? { from: "payments" } : {}
}
