import { HttpException } from "@nestjs/common"

/**
 * Whether an error goes to Sentry: anything unexpected and any 5xx. A 4xx (`AppException`,
 * validation, 401/403/404, or Express' own like a too large body) is the API answering as
 * designed, not a fault.
 */
export function isReportable(exception: unknown): boolean {
  const status = exception instanceof HttpException ? exception.getStatus() : statusOf(exception)
  return status === undefined || status >= 500
}

function statusOf(exception: unknown): number | undefined {
  if (typeof exception !== "object" || exception === null) return undefined
  const { status, statusCode } = exception as { status?: unknown; statusCode?: unknown }
  const value = status ?? statusCode
  return typeof value === "number" ? value : undefined
}
