import type { Locale } from "@/core/email/locale"
import { OrganizerEventFeeResponseDto } from "@/modules/events/controllers/dto/event-billing.dto"
import { EventFeePreviewResponseDto } from "@/modules/events/controllers/dto/event-fee.response.dto"
import { EventModulesDto } from "@/modules/events/controllers/dto/event-modules.dto"
import { EventBillingService } from "@/modules/events/services/event-billing.service"
import { EventFeesService } from "@/modules/events/services/event-fees.service"
import { EventInvoiceService } from "@/modules/events/services/event-invoice.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequestLocale } from "@/shared/i18n/request-locale"
import { Body, Controller, Get, HttpCode, Param, Post, StreamableFile } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("events")
@Controller("organizer/events/:eventId/fee")
@Auth("ORGANIZER")
export class EventFeeController {
  constructor(
    private readonly fees: EventFeesService,
    private readonly billing: EventBillingService,
    private readonly invoices: EventInvoiceService,
  ) {}

  @Get()
  @ApiOperation({ summary: "Fee for the participants of the event (D-321, D-322, D-323)" })
  @ApiResponse({ status: 200, type: OrganizerEventFeeResponseDto })
  @ApiResponse({ status: 403, description: "The event belongs to another organization." })
  async get(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<OrganizerEventFeeResponseDto> {
    const live = await this.fees.forEvent(user, eventId)
    return OrganizerEventFeeResponseDto.fromOrganizerFee(
      await this.billing.withBilling(eventId, live),
    )
  }

  @Get("invoice")
  @ApiOperation({ summary: "The invoice of the billed fee as a PDF (D-373, D-374)" })
  @ApiResponse({ status: 200, description: "application/pdf" })
  @ApiResponse({ status: 403, description: "The event belongs to another organization." })
  @ApiResponse({ status: 409, description: "EVENT_NOT_BILLED or INVOICE_DETAILS_MISSING." })
  async invoice(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @RequestLocale() locale: Locale,
  ): Promise<StreamableFile> {
    const { fileName, content } = await this.invoices.download(user, eventId, locale)
    return new StreamableFile(content, {
      type: "application/pdf",
      disposition: `attachment; filename="${fileName}"`,
    })
  }

  @Post("preview")
  @HttpCode(200)
  @ApiOperation({ summary: "Preview the fee for proposed event modules without saving them." })
  @ApiResponse({ status: 200, type: EventFeePreviewResponseDto })
  @ApiResponse({ status: 400, description: "Missing or unknown module." })
  @ApiResponse({ status: 403, description: "The event belongs to another organization." })
  async preview(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() modules: EventModulesDto,
  ): Promise<EventFeePreviewResponseDto> {
    return this.fees.forEventPreview(user, eventId, modules)
  }
}
