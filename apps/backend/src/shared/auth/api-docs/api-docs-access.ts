import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request"
import { AppException } from "@/shared/errors/app.exception"
import { toErrorBody } from "@/shared/errors/http-error.filter"
import { HttpStatus } from "@nestjs/common"
import { NextFunction, Request, RequestHandler, Response } from "express"

/**
 * The maps of the whole API: Swagger (`main.ts`) with its JSON and YAML, and BetterAuth's own
 * reference (`openAPI` plugin). Only a signed-in user sees them (#295, PM in the issue comments),
 * so nobody gets the list of endpoints for free.
 */
export const API_DOCS_PATHS = [
  "/api/docs",
  "/api/docs-json",
  "/api/docs-yaml",
  "/api/auth/reference",
  "/api/auth/open-api",
]

/** Lets a request with a session through, answers any other with 401 in the usual error shape. */
export function requireSessionForApiDocs(betterAuth: BetterAuth): RequestHandler {
  return async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    try {
      if (await getSessionFromRequest(request, betterAuth)) return next()
      const body = toErrorBody(new AppException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED"))
      response.status(HttpStatus.UNAUTHORIZED).json(body)
    } catch (error) {
      next(error)
    }
  }
}
