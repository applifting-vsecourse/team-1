import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request"
import { AppException } from "@/shared/errors/app.exception"
import { toErrorBody } from "@/shared/errors/http-error.filter"
import { HttpStatus } from "@nestjs/common"
import { NextFunction, Request, RequestHandler, Response } from "express"

/**
 * The maps of the whole API: Swagger (`main.ts`) with its JSON and YAML, and BetterAuth's own
 * reference (`openAPI` plugin). Only an admin account sees them (PM in #1000): nobody else gets
 * the list of endpoints, not even a signed-in organizer or participant.
 */
export const API_DOCS_PATHS = [
  "/api/docs",
  "/api/docs-json",
  "/api/docs-yaml",
  "/api/auth/reference",
  "/api/auth/open-api",
]

/** Lets an admin's request through; 401 without a session, 403 for any other account. */
export function requireAdminForApiDocs(betterAuth: BetterAuth): RequestHandler {
  return async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      const session = await getSessionFromRequest(request, betterAuth)
      if (session?.user?.accountType === "ADMIN") return next()
      const status = session ? HttpStatus.FORBIDDEN : HttpStatus.UNAUTHORIZED
      const body = toErrorBody(new AppException(status, session ? "FORBIDDEN" : "UNAUTHORIZED"))
      response.status(status).json(body)
    } catch (error) {
      next(error)
    }
  }
}
