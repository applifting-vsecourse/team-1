import type { Server } from "node:http"
import { INestApplication } from "@nestjs/common"
import { toNodeHandler } from "better-auth/node"
import cookieParser from "cookie-parser"
import * as express from "express"
import helmet from "helmet"
import { Logger } from "nestjs-pino"
import { requireAdminForApiDocs } from "./shared/auth/api-docs/api-docs-access"
import { BetterAuth } from "./shared/auth/providers/better-auth.provider"
import { Config } from "./shared/config/config.service"
import { HttpErrorFilter } from "./shared/errors/http-error.filter"
import { requestIdMiddleware } from "./shared/logging/request-id"
import { TRUSTED_PROXIES } from "./shared/rate-limit/trusted-proxies"

/**
 * Everything the HTTP app needs besides its modules. Shared by `main.ts` and
 * the integration tests, so tests exercise exactly what production serves.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(Config)
  // Match the upload window for ten 5 MiB receipts. Keep Node's shorter header deadline.
  const server: Server = app.getHttpServer()
  server.requestTimeout = (2 + 10 * 5) * 60_000

  // Nest's own logs (and every `new Logger(...)`) go through pino.
  app.useLogger(app.get(Logger))
  // First of all, so every request gets an ID, BetterAuth's included.
  app.use(requestIdMiddleware)

  // Security headers (HSTS, nosniff, frame-ancestors, CSP for Swagger…) and no
  // `X-Powered-By`. `same-site` instead of `same-origin`: locally the frontend
  // (another port) shows the event photo straight from the API in an <img>.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }))

  // Configure CORS - Allows cross-origin requests from specific origins
  app.enableCors({
    origin: [config.backendUrl, config.frontendUrl],
    credentials: true,
  })

  // Setup cookie parser middleware
  app.use(cookieParser())

  const appInstance = app.getHttpAdapter().getInstance()
  // `req.ip` is the client behind our proxy (Traefik on staging), not the proxy:
  // rate limits count it (#294).
  appInstance.set("trust proxy", [...TRUSTED_PROXIES])
  const betterAuth = app.get<BetterAuth>("BetterAuth")
  // Before the auth handler: its own API reference is behind the same check as Swagger (#295).
  // Mounted on every path: the guard matches the normalized path itself, not Express's raw one.
  appInstance.use(requireAdminForApiDocs(betterAuth))
  // Express 5 (via NestJS 11) requires named wildcards — a bare `*` throws.
  appInstance.all("/api/auth/*splat", toNodeHandler(betterAuth))
  // Resend signs the exact bytes, including whitespace. Only its endpoint bypasses JSON parsing.
  appInstance.use("/api/webhooks/resend", express.raw({ type: "application/json" }))
  appInstance.use(express.json())
  // The photo of an event's public page is sent as the raw image (US-122). The limit is a bit above
  // the 2 MB the domain allows, so a slightly larger file gets the translated PHOTO_TOO_LARGE.
  appInstance.use(
    "/api/organizer/events/:eventId/photo",
    express.raw({ type: ["image/jpeg", "image/png"], limit: "4mb" }),
  )

  // A bank statement (US-42) is sent as the raw CSV text; a month of transactions is far below 2 MB.
  appInstance.use(
    "/api/organizer/events/:eventId/bank-statements",
    express.raw({ type: ["text/csv", "text/plain"], limit: "2mb" }),
  )

  // Configure API prefix for all routes
  app.setGlobalPrefix("api")

  // Every error response is { statusCode, code, message } (shared/errors).
  app.useGlobalFilters(new HttpErrorFilter())
}
