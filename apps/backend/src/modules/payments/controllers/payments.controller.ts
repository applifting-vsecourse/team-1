import { CorrectPaymentRequestDto } from "@/modules/payments/controllers/dto/correct-payment.request.dto"
import { PaymentApplicationResponseDto } from "@/modules/payments/controllers/dto/payment-application.response.dto"
import {
  PaymentCorrectionPreviewRequestDto,
  PaymentCorrectionPreviewResponseDto,
} from "@/modules/payments/controllers/dto/payment-correction-preview.dto"
import { PaymentPreviewResponseDto } from "@/modules/payments/controllers/dto/payment-preview.response.dto"
import {
  PaymentReconciliationQueryDto,
  PaymentReconciliationResponseDto,
} from "@/modules/payments/controllers/dto/payment-reconciliation.dto"
import { RecordPaymentRequestDto } from "@/modules/payments/controllers/dto/record-payment.request.dto"
import { RecordRefundRequestDto } from "@/modules/payments/controllers/dto/record-refund.request.dto"
import { RefundPreviewResponseDto } from "@/modules/payments/controllers/dto/refund-preview.response.dto"
import { PaymentsService } from "@/modules/payments/services/payments.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("payments")
// The detail of the application (the GET) is the base: it feeds the application page of an event
// without Platby. Everything that records or changes a payment needs the module.
@Controller("organizer/applications/:applicationId/payments")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @RequiresModule("payments")
  @Post(":receiptId/preview")
  @HttpCode(200)
  @ApiOperation({ summary: "Preview a receipt correction using the application pricing domain" })
  @ApiResponse({ status: 200, type: PaymentCorrectionPreviewResponseDto })
  async previewCorrection(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Param("receiptId") receiptId: string,
    @Body() body: PaymentCorrectionPreviewRequestDto,
  ): Promise<PaymentCorrectionPreviewResponseDto> {
    return this.payments.previewCorrection(user, id, receiptId, body.amountCzk, body.termId)
  }

  @Get()
  @ApiOperation({ summary: "Payment detail of an application (US-44)" })
  @ApiResponse({ status: 200, type: PaymentApplicationResponseDto })
  async get(
    @User() user: Identity,
    @Param("applicationId") id: string,
  ): Promise<PaymentApplicationResponseDto> {
    return PaymentApplicationResponseDto.fromDomain(await this.payments.get(user, id))
  }

  @RequiresModule("payments")
  @Get("preview")
  @ApiOperation({ summary: "What recording a payment of this amount would do, without saving it" })
  @ApiResponse({ status: 200, type: PaymentPreviewResponseDto })
  async previewPayment(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Query() query: PaymentReconciliationQueryDto,
  ): Promise<PaymentPreviewResponseDto> {
    return this.payments.previewPayment(user, id, query.amountCzk, query.termId)
  }

  @RequiresModule("payments")
  @Get("refund-preview")
  @ApiOperation({
    summary: "What a refund of a term with a kept amount would take from where, without saving it",
  })
  @ApiResponse({ status: 200, type: RefundPreviewResponseDto })
  @ApiResponse({ status: 409, description: "CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE" })
  async previewRefund(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Query() query: PaymentReconciliationQueryDto,
  ): Promise<RefundPreviewResponseDto> {
    return this.payments.previewRefund(user, id, query.amountCzk, query.termId)
  }

  @RequiresModule("payments")
  @Get("bank-candidates")
  @ApiOperation({ summary: "Find unmatched statement payments for a manual receipt" })
  @ApiResponse({ status: 200, type: PaymentReconciliationResponseDto })
  async bankCandidates(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Query() query: PaymentReconciliationQueryDto,
  ): Promise<PaymentReconciliationResponseDto> {
    return {
      transactions: await this.payments.bankCandidates(user, id, query.amountCzk, query.termId),
    }
  }

  @RequiresModule("payments")
  @Post()
  @HttpCode(204)
  @ApiOperation({
    summary:
      "Add a receipt. Without termId it settles the summary (split over the confirmed terms), with it one term; omitted amount settles the remaining debt",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "Submission already recorded with a different amount" })
  async create(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Body() body: RecordPaymentRequestDto,
  ): Promise<void> {
    await this.payments.record(
      user,
      id,
      body.requestId,
      body.amountCzk,
      body.termId ?? undefined,
      body.bankTransactionId,
    )
  }

  @RequiresModule("payments")
  @Post("refunds")
  @HttpCode(204)
  @ApiOperation({
    summary:
      "Record money already returned for one term (termId), up to its overpayment; with fromRetained also the amount kept of it",
  })
  @ApiResponse({ status: 204 })
  async refund(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Body() body: RecordRefundRequestDto,
  ): Promise<void> {
    await this.payments.refund(
      user,
      id,
      body.requestId,
      body.amountCzk,
      body.termId ?? undefined,
      body.fromRetained,
      { overpaymentCzk: body.expectedOverpaymentCzk, retainedCzk: body.expectedRetainedCzk },
    )
  }

  @RequiresModule("payments")
  @Delete(":receiptId")
  @HttpCode(204)
  @ApiOperation({ summary: "Cancel a mistakenly recorded receipt, all its rows" })
  @ApiResponse({ status: 204 })
  async remove(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Param("receiptId") receiptId: string,
  ): Promise<void> {
    await this.payments.remove(user, id, receiptId)
  }

  @RequiresModule("payments")
  @Patch(":receiptId")
  @HttpCode(204)
  @ApiOperation({ summary: "Atomically cancel and replace a payment or refund receipt" })
  @ApiResponse({ status: 204 })
  async correct(
    @User() user: Identity,
    @Param("applicationId") id: string,
    @Param("receiptId") receiptId: string,
    @Body() body: CorrectPaymentRequestDto,
  ): Promise<void> {
    await this.payments.correct(
      user,
      id,
      receiptId,
      body.requestId,
      body.amountCzk,
      body.termId,
      body.expectedDueDates,
    )
  }
}
