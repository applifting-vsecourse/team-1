import { HttpException } from "@nestjs/common"

/**
 * Whether an error goes to Sentry: anything unexpected and any 5xx. A 4xx (`AppException`,
 * validation, 401/403/404) is the API answering as designed, not a fault.
 */
export function isReportable(exception: unknown): boolean {
  return !(exception instanceof HttpException) || exception.getStatus() >= 500
}
