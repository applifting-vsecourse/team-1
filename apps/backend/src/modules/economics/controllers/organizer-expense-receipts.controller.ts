import {
  isReceiptContentType,
  receiptDownloadName,
} from "@/modules/economics/domain/expense-receipt"
import { ExpensesService } from "@/modules/economics/services/expenses.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Controller,
  Get,
  Header,
  HttpStatus,
  Param,
  Query,
  Res,
  StreamableFile,
} from "@nestjs/common"
import { ApiOperation, ApiProduces, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"
import type { Response } from "express"

@ApiTags("economics")
@Controller("organizer/events/:eventId/expenses/:expenseId")
@RequiresModule("economics")
@Auth("ORGANIZER")
export class OrganizerExpenseReceiptsController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get(["receipts/:receiptId", "receipt"])
  @Header("Cache-Control", "private, no-store")
  @Header("Access-Control-Expose-Headers", "Content-Disposition")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiOperation({ summary: "View a private receipt of an expense" })
  @ApiProduces("image/jpeg", "image/png", "application/pdf")
  @ApiResponse({ status: 401, description: "Not signed in." })
  @ApiResponse({ status: 403, description: "Unknown or foreign event, expense or receipt ID." })
  @ApiResponse({ status: 404, description: "The expense has no legacy receipt." })
  @ApiQuery({ name: "download", required: false, enum: ["1"] })
  async get(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("expenseId") expenseId: string,
    @Param("receiptId") receiptId: string | undefined,
    @Query("download") download: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { data, contentType, fileName } = await this.expenses.getReceipt(
      user,
      eventId,
      expenseId,
      receiptId,
    )
    if (!isReceiptContentType(contentType)) {
      throw new AppException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "COST_RECEIPT_INVALID_TYPE")
    }
    const name = receiptDownloadName(fileName, contentType)
    if (download === "1") response.attachment(name).type(contentType)
    else
      response.setHeader(
        "Content-Disposition",
        `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
      )
    return new StreamableFile(data, { type: contentType })
  }
}
