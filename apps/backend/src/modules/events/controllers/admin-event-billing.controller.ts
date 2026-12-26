import { EventBillingDto, MarkBilledDto } from "@/modules/events/controllers/dto/event-billing.dto"
import { EventBillingService } from "@/modules/events/services/event-billing.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { Body, Controller, HttpCode, Param, Post } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("admin")
@Controller("admin/events/:eventId/billing")
@Auth("ADMIN")
@ApiResponse({ status: 401, description: "Sign-in required." })
@ApiResponse({ status: 403, description: "Not an admin account." })
@ApiResponse({ status: 404, description: "Event not found." })
export class AdminEventBillingController {
  constructor(private readonly billing: EventBillingService) {}

  @Post("billed")
  @HttpCode(200)
  @ApiOperation({
    summary:
      "Mark the fee of an ended event as billed: stores the amounts, gives the invoice number and due day, locks the modules (D-374)",
  })
  @ApiResponse({ status: 200, type: EventBillingDto })
  @ApiResponse({
    status: 409,
    description:
      "BILLING_FEE_CHANGED, BILLING_STATUS_INVALID, EVENT_NOT_ENDED or FREE_EVENT_NOT_BILLABLE.",
  })
  billed(
    @Param("eventId") eventId: string,
    @Body() input: MarkBilledDto,
  ): Promise<EventBillingDto> {
    return this.billing.markBilled(eventId, input.expectedFeeCzk)
  }

  @Post("paid")
  @HttpCode(200)
  @ApiOperation({ summary: "Mark a billed event as paid; there is no way back" })
  @ApiResponse({ status: 200, type: EventBillingDto })
  @ApiResponse({ status: 409, description: "BILLING_STATUS_INVALID." })
  paid(@Param("eventId") eventId: string): Promise<EventBillingDto> {
    return this.billing.markPaid(eventId)
  }
}
