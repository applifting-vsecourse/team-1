import { MAX_DOCUMENT_BYTES } from "@/modules/documents/domain/document"
import { AppException } from "@/shared/errors/app.exception"
import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  mixin,
  NestInterceptor,
  PayloadTooLargeException,
  Type,
} from "@nestjs/common"
import { FileInterceptor } from "@nestjs/platform-express"
import type { Request } from "express"
import type { Observable } from "rxjs"

/**
 * One file in the multipart field `fieldName`, at most 10 MB. With `withPayload` the other data
 * travel as a JSON string in the field `payload` and become the request body, as in the expenses.
 * A file over the limit is refused with the code the screen translates instead of a bare 413.
 */
export function DocumentUploadInterceptor(
  fieldName: string,
  withPayload: boolean,
): Type<NestInterceptor> {
  const Base = FileInterceptor(fieldName, {
    limits: { fileSize: MAX_DOCUMENT_BYTES + 1, files: 1, fields: 1 },
  })
  @Injectable()
  class Interceptor extends Base {
    async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
      const request = context.switchToHttp().getRequest<Request>()
      if (!request.is("multipart/form-data")) {
        // Without a file there is no multipart; a payload-less update sends plain JSON.
        return withPayload ? next.handle() : this.refuse()
      }
      try {
        return await super.intercept(context, {
          handle: () => {
            if (withPayload) {
              try {
                const payload: unknown = JSON.parse(request.body.payload)
                if (!payload || typeof payload !== "object" || Array.isArray(payload))
                  throw new Error("Expected an object")
                request.body = payload
              } catch {
                throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
              }
            }
            return next.handle()
          },
        })
      } catch (error) {
        if (error instanceof PayloadTooLargeException)
          throw new AppException(HttpStatus.BAD_REQUEST, "DOCUMENT_FILE_TOO_LARGE")
        throw error
      }
    }

    private refuse(): never {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
  }
  return mixin(Interceptor)
}
