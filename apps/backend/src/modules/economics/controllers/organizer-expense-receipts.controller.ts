import { ExpensesService } from "@/modules/economics/services/expenses.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { Controller, Get, Header, Param, Query, Res, StreamableFile } from "@nestjs/common"
import { ApiOperation, ApiProduces, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"
import type { Response } from "express"

@ApiTags("economics")
@Controller("organizer/events/:eventId/expenses/:expenseId/receipt")
@Auth("ORGANIZER")
export class OrganizerExpenseReceiptsController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "View the private receipt of an expense (US-824)" })
  @ApiProduces("image/jpeg", "image/png", "application/pdf")
  @ApiResponse({ status: 401, description: "Not signed in." })
  @ApiResponse({ status: 403, description: "Unknown or foreign event or expense." })
  @ApiResponse({ status: 404, description: "This expense has no receipt." })
  @ApiQuery({ name: "download", required: false, enum: ["1"] })
  async get(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("expenseId") expenseId: string,
    @Query("download") download: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { data, contentType, fileName } = await this.expenses.getReceipt(user, eventId, expenseId)
    if (download === "1") response.attachment(fileName).type(contentType)
    return new StreamableFile(data, { type: contentType })
  }
}
