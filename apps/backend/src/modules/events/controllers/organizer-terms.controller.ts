import {
  BulkTermPriceDto,
  CancelTermDto,
  DuplicateTermDto,
  TermSeriesDto,
  TermWithLaunchDto,
} from "@/modules/events/controllers/dto/term.dto"
import {
  CancelTermResponseDto,
  TermResponseDto,
} from "@/modules/events/controllers/dto/term.response.dto"
import { TermsService } from "@/modules/events/services/terms.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("events")
@Controller("organizer/events/:eventId/terms")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class OrganizerTermsController {
  constructor(private readonly terms: TermsService) {}

  @Get()
  @ApiOperation({
    summary: "Terms of an event, active ones sorted by date, then cancelled (US-13)",
  })
  @ApiResponse({ status: 200, type: [TermResponseDto] })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<TermResponseDto[]> {
    const terms = await this.terms.list(user, eventId)
    return terms.map((term) => TermResponseDto.fromDomain(term))
  }

  @Post()
  @ApiOperation({ summary: "Add a term to the event" })
  @ApiResponse({ status: 201, type: TermResponseDto })
  @ApiResponse({
    status: 400,
    description: "TERM_END_BEFORE_START, TERM_TOO_LONG (longer than one year) or invalid input.",
  })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: TermWithLaunchDto,
  ): Promise<TermResponseDto> {
    return TermResponseDto.fromDomain(await this.terms.create(user, eventId, dto))
  }

  @Post("series")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Add up to 100 terms to the event atomically" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Invalid term input." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  @ApiResponse({ status: 409, description: "TERM_LIMIT_REACHED or REGISTRATION_SCHEDULE_CHANGED." })
  createSeries(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: TermSeriesDto,
  ): Promise<void> {
    const { terms, ...launch } = dto
    return this.terms.createSeries(user, eventId, terms, launch)
  }

  @Post(":termId/duplicate")
  @ApiOperation({ summary: "Duplicate a term with its accommodation" })
  @ApiResponse({ status: 201, type: TermResponseDto })
  @ApiResponse({ status: 400, description: "Invalid term input." })
  @ApiResponse({ status: 403, description: "Unknown term or of another organization." })
  @ApiResponse({
    status: 409,
    description: "TERM_CANCELLED, TERM_LIMIT_REACHED or REGISTRATION_SCHEDULE_CHANGED.",
  })
  async duplicate(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() { includeExtraBeds, ...input }: DuplicateTermDto,
  ): Promise<TermResponseDto> {
    return TermResponseDto.fromDomain(
      await this.terms.duplicate(user, eventId, termId, input, includeExtraBeds ?? false),
    )
  }

  @Patch("bulk-price")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Set the price of selected active terms of the event (D-244)" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Invalid price or selection." })
  @ApiResponse({ status: 403, description: "Unknown term or of another organization." })
  @ApiResponse({ status: 409, description: "TERM_CANCELLED." })
  updatePrices(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: BulkTermPriceDto,
  ): Promise<void> {
    return this.terms.updatePrices(user, eventId, dto.termIds, dto.priceCzk)
  }

  @Patch(":termId")
  @ApiOperation({
    summary: "Edit a term and supply paymentDueOn if the new start invalidates the fixed due date",
  })
  @ApiResponse({ status: 200, type: TermResponseDto })
  @ApiResponse({
    status: 400,
    description: "TERM_END_BEFORE_START, TERM_TOO_LONG (longer than one year) or invalid input.",
  })
  @ApiResponse({ status: 403, description: "Unknown term or of another organization." })
  @ApiResponse({ status: 409, description: "TERM_CANCELLED or TERM_MEAL_ORDER_INVALID." })
  async update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() dto: TermWithLaunchDto,
  ): Promise<TermResponseDto> {
    return TermResponseDto.fromDomain(await this.terms.update(user, eventId, termId, dto))
  }

  @Post(":termId/cancel")
  @ApiOperation({
    summary:
      "Cancel a term and the applications in it in every status but archived; one e-mail each (US-131)",
  })
  @ApiResponse({ status: 201, type: CancelTermResponseDto })
  @ApiResponse({ status: 403, description: "Unknown term or of another organization." })
  @ApiResponse({ status: 409, description: "TERM_CANCELLED." })
  async cancel(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() dto: CancelTermDto,
  ): Promise<CancelTermResponseDto> {
    const { term, cancelledApplications } = await this.terms.cancel(
      user,
      eventId,
      termId,
      dto.reason,
    )
    return CancelTermResponseDto.fromCancellation(term, cancelledApplications)
  }
}
