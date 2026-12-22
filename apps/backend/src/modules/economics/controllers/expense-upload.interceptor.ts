import { MAX_RECEIPT_BYTES, MAX_RECEIPT_UPLOADS } from "@/modules/economics/domain/expense-receipt"
import { AppException } from "@/shared/errors/app.exception"
import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  PayloadTooLargeException,
} from "@nestjs/common"
import { FileFieldsInterceptor } from "@nestjs/platform-express"
import type { Request } from "express"
import type { Observable } from "rxjs"

@Injectable()
export class ExpenseUploadInterceptor extends FileFieldsInterceptor(
  [
    { name: "receipts", maxCount: MAX_RECEIPT_UPLOADS },
    { name: "receipt", maxCount: 1 },
  ],
  { limits: { fileSize: MAX_RECEIPT_BYTES + 1, files: MAX_RECEIPT_UPLOADS, fields: 1 } },
) {
  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<Request>()
    if (!request.is("multipart/form-data")) return next.handle()
    try {
      return await super.intercept(context, {
        handle: () => {
          try {
            const payload: unknown = JSON.parse(request.body.payload)
            if (!payload || typeof payload !== "object" || Array.isArray(payload))
              throw new Error("Expected an object")
            request.body = payload
          } catch {
            throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
          }
          return next.handle()
        },
      })
    } catch (error) {
      if (error instanceof PayloadTooLargeException)
        throw new AppException(HttpStatus.BAD_REQUEST, "COST_RECEIPT_TOO_LARGE")
      throw error
    }
  }
}
