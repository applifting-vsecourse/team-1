import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request"
import { AppException } from "@/shared/errors/app.exception"
import { toErrorBody } from "@/shared/errors/http-error.filter"
import { HttpStatus } from "@nestjs/common"
import { NextFunction, Request, RequestHandler, Response } from "express"
import { handlerUrl, isApiDocsPath } from "./api-docs-paths"

/** Lets an admin's request through; 401 without a session, 403 for any other account. */
export function requireAdminForApiDocs(betterAuth: BetterAuth): RequestHandler {
  return async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    const url = request.originalUrl
    if (!isApiDocsPath(url, handlerUrl(url, request.headers))) {
      return next()
    }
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
