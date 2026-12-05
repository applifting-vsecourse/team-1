import { ExpensesService } from "@/modules/economics/services/expenses.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { Controller, Get, Header, Param, StreamableFile } from "@nestjs/common"
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from "@nestjs/swagger"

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
  async get(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("expenseId") expenseId: string,
  ): Promise<StreamableFile> {
    const { data, contentType } = await this.expenses.getReceipt(user, eventId, expenseId)
    return new StreamableFile(data, { type: contentType })
  }
}
