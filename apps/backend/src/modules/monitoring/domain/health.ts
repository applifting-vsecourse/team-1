/** The process runs; `version` is the deployed commit (or "local" outside CI builds). */
export type Health = {
  status: "ok"
  version: string
  uptimeSeconds: number
}

/** The process can serve requests: its dependencies (the database) answer. */
export type Readiness = {
  status: "ok" | "error"
  database: "up" | "down"
}

export function toReadiness(databaseUp: boolean): Readiness {
  return databaseUp ? { status: "ok", database: "up" } : { status: "error", database: "down" }
}
