import type { IncomingMessage, ServerResponse } from "node:http"
import { redactUrl } from "@/shared/monitoring/redact"
import type { Params } from "nestjs-pino"
import { resolveRequestId } from "./request-id"

type Env = Record<string, string | undefined>

/**
 * Logs of the backend (docs/MONITORING.md): JSON in production for the course's log
 * store, readable lines elsewhere. Every line of a request carries its `reqId`. A request is
 * logged as method, URL and status only: no headers (cookies, authorization), no body,
 * no query (magic-link tokens), and the tokens of public links in the path replaced (`redact.ts`). The uptime monitor's /api/health*
 * calls are not logged.
 */
export function loggerOptions(env: Env): Params {
  const production = env.NODE_ENV === "production"
  return {
    pinoHttp: {
      level: env.LOG_LEVEL || "info",
      genReqId: (request) => (request as { id?: string }).id ?? resolveRequestId(undefined),
      quietReqLogger: true,
      autoLogging: { ignore: (request) => isHealthCheck(request.url) },
      serializers: { req: serializeRequest, res: serializeResponse },
      transport: production
        ? undefined
        : { target: "pino-pretty", options: { singleLine: true, ignore: "pid,hostname" } },
    },
  }
}

export function serializeRequest(request: IncomingMessage & { id?: unknown }): object {
  return { id: request.id, method: request.method, url: redactUrl(request.url ?? "") }
}

export function serializeResponse(response: ServerResponse): object {
  return { statusCode: response.statusCode }
}

export function isHealthCheck(url: string | undefined): boolean {
  return /^\/api\/health(\/|\?|$)/.test(url ?? "")
}
