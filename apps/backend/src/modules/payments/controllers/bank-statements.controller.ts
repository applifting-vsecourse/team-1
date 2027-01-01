import { isUtf8 } from "node:buffer"
import { Locale } from "@/core/email/locale"
import {
  StatementImportResponseDto,
  StatementPreviewResponseDto,
  UnmatchedTransactionsResponseDto,
} from "@/modules/payments/controllers/dto/bank-statement.response.dto"
import {
  ApplicationCandidatesQueryDto,
  ApplicationCandidatesResponseDto,
  MatchBankTransactionRequestDto,
} from "@/modules/payments/controllers/dto/bank-transaction-match.dto"
import { BankStatementsService } from "@/modules/payments/services/bank-statements.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import { RequestLocale } from "@/shared/i18n/request-locale"
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  ValidationPipe,
} from "@nestjs/common"
import {
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from "@nestjs/swagger"

@ApiTags("payments")
@RequiresModule("payments")
@Auth("ORGANIZER")
@Controller("organizer/events/:eventId")
export class BankStatementsController {
  constructor(private readonly statements: BankStatementsService) {}

  @Post("bank-statements")
  @HttpCode(200)
  @ApiOperation({
    summary: "Preview unknown CSV headers or import a recognized or mapped bank statement",
  })
  @ApiQuery({
    name: "columns",
    required: false,
    type: String,
    description:
      "JSON object of zero-based column indices: date, amount, variableSymbol, optional payer, message and paymentId",
  })
  @ApiExtraModels(StatementImportResponseDto, StatementPreviewResponseDto)
  @ApiConsumes("text/csv")
  @ApiBody({ schema: { type: "string" } })
  @ApiResponse({
    status: 200,
    schema: {
      oneOf: [
        { $ref: getSchemaPath(StatementImportResponseDto) },
        { $ref: getSchemaPath(StatementPreviewResponseDto) },
      ],
    },
  })
  @ApiResponse({ status: 400, description: "BANK_STATEMENT_INVALID" })
  async upload(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: unknown,
    @RequestLocale() locale: Locale,
    @Query("columns") columns?: string,
  ): Promise<StatementImportResponseDto | StatementPreviewResponseDto> {
    if (
      !Buffer.isBuffer(body) ||
      body.length === 0 ||
      (columns !== undefined && typeof columns !== "string")
    )
      throw new AppException(HttpStatus.BAD_REQUEST, "BANK_STATEMENT_INVALID")
    const result = await this.statements.import(
      user,
      eventId,
      new TextDecoder(isUtf8(body) ? "utf-8" : "windows-1250").decode(body),
      locale,
      columns,
    )
    return "needsMapping" in result ? result : StatementImportResponseDto.fromDomain(result)
  }

  @Get("bank-transactions/unmatched")
  @ApiOperation({ summary: "Imported transactions that were not matched, with the reason" })
  @ApiResponse({ status: 200, type: UnmatchedTransactionsResponseDto })
  async unmatched(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<UnmatchedTransactionsResponseDto> {
    return UnmatchedTransactionsResponseDto.fromDomain(
      await this.statements.listUnmatched(user, eventId),
    )
  }

  @Get("bank-transactions/application-candidates")
  @ApiOperation({
    summary:
      "Applications of the event for the manual match of a transaction (US-562): by a part of the name, a variable symbol or an application number; at most ten, each with what its terms owe",
  })
  @ApiResponse({ status: 200, type: ApplicationCandidatesResponseDto })
  @ApiResponse({ status: 400, description: "VALIDATION_FAILED" })
  async candidates(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Query(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
    query: ApplicationCandidatesQueryDto,
  ): Promise<ApplicationCandidatesResponseDto> {
    return ApplicationCandidatesResponseDto.fromDomain(
      await this.statements.searchCandidates(user, eventId, query.q ?? "", query.transactionId),
    )
  }

  @Post("bank-transactions/:id/match")
  @HttpCode(200)
  @ApiOperation({
    summary:
      "Assigns an unmatched transaction to one term of an application as a payment of source BANK_IMPORT (US-562)",
  })
  @ApiResponse({
    status: 200,
    schema: {
      type: "object",
      required: ["overpaidCzk"],
      properties: { overpaidCzk: { type: "integer" } },
    },
  })
  @ApiResponse({ status: 400, description: "PAYMENT_TERM_NOT_IN_APPLICATION" })
  @ApiResponse({
    status: 409,
    description:
      "BANK_TRANSACTION_ALREADY_MATCHED, BANK_TRANSACTION_NOT_ASSIGNABLE, BANK_TRANSACTION_CHANGED",
  })
  async match(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("id") id: string,
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
    body: MatchBankTransactionRequestDto,
  ): Promise<{ overpaidCzk: number }> {
    return this.statements.match(user, eventId, id, body)
  }
}
