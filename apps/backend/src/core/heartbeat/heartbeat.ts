import { Logger } from "@nestjs/common"

const TIMEOUT_MS = 5_000
const logger = new Logger("Heartbeat")

/**
 * Tells an external monitor (Better Stack, healthchecks.io) that a scheduled job ran:
 * GET `url` after a success, `url/fail` after a failure. The monitor alerts when the pings
 * stop or report a failure. Without a URL (dev, tests) it does nothing, and it never throws:
 * an unreachable monitor must not break the job.
 */
export async function sendHeartbeat(url: string | undefined, ok: boolean): Promise<void> {
  if (!url) return
  const target = ok ? url : `${url.replace(/\/+$/, "")}/fail`
  try {
    const response = await fetch(target, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response.ok) logger.warn(`Heartbeat answered ${response.status}`)
  } catch (error) {
    // Only the name (`TimeoutError`, `TypeError`): a fetch error's message can include the
    // heartbeat URL, which contains the monitor token.
    logger.warn(`Heartbeat failed: ${error instanceof Error ? error.name : "unknown error"}`)
  }
}
