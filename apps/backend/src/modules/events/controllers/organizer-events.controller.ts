import { CancellationStartRequestDto } from "@/modules/events/controllers/dto/cancellation-start.request.dto"
import { CancellationTermsRequestDto } from "@/modules/events/controllers/dto/cancellation-terms.request.dto"
import { CreateEventDto } from "@/modules/events/controllers/dto/create-event.dto"
import { EvaluationModeRequestDto } from "@/modules/events/controllers/dto/evaluation-mode.request.dto"
import { EventModulesDto } from "@/modules/events/controllers/dto/event-modules.dto"
import { OrganizerEventResponseDto } from "@/modules/events/controllers/dto/organizer-event.response.dto"
import { PaymentPeriodRequestDto } from "@/modules/events/controllers/dto/payment-period.request.dto"
import {
  PublicPagePatchDto,
  PublicPageRequestDto,
} from "@/modules/events/controllers/dto/public-page.request.dto"
import { RegistrationPauseDto } from "@/modules/events/controllers/dto/registration-pause.dto"
import { RegistrationScheduleDto } from "@/modules/events/controllers/dto/registration-schedule.dto"
import { EventsService } from "@/modules/events/services/events.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Res,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { Response } from "express"

const decodeFileName = (value: string | undefined): string | undefined => {
  try {
    return value === undefined ? undefined : decodeURIComponent(value)
  } catch {
    return undefined
  }
}

@ApiTags("events")
@Controller("organizer/events")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class OrganizerEventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  @ApiOperation({ summary: "Create an event (US-12)" })
  @ApiResponse({ status: 201, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "Missing name or ambiguous organization." })
  @ApiResponse({ status: 403, description: "Not a member of the organization." })
  async create(
    @User() user: Identity,
    @Body() dto: CreateEventDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(await this.events.create(user, dto))
  }

  @Get()
  @ApiOperation({ summary: "Events of the organizer's organizations, newest first" })
  @ApiResponse({ status: 200, type: [OrganizerEventResponseDto] })
  async list(@User() user: Identity): Promise<OrganizerEventResponseDto[]> {
    const events = await this.events.list(user)
    return events.map((event) => OrganizerEventResponseDto.fromDomain(event))
  }

  @Get(":eventId")
  @ApiOperation({ summary: "One event with what is missing before its application link works" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async get(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(await this.events.get(user, eventId))
  }

  @Post(":eventId/registration-launch")
  @HttpCode(200)
  @ApiOperation({ summary: "Launch registration now when the event meets all requirements" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  @ApiResponse({
    status: 409,
    description: "Registration already launched or the event is not ready.",
  })
  async launchRegistration(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.changeRegistration(user, eventId, { launchNow: true }),
    )
  }

  @Put(":eventId/registration-schedule")
  @ApiOperation({ summary: "Set a launch time in Europe/Prague, or cancel the schedule with null" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "Invalid or past time." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  @ApiResponse({ status: 409, description: "Registration already launched." })
  async setRegistrationSchedule(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() { scheduledFor }: RegistrationScheduleDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.changeRegistration(user, eventId, { scheduledFor }),
    )
  }

  @Put(":eventId/registration-pause")
  @HttpCode(204)
  @ApiOperation({ summary: "Pause or resume registration for a launched event" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Invalid pause state or note." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  @ApiResponse({ status: 409, description: "Registration has not launched." })
  async setRegistrationPause(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() { isPaused, note }: RegistrationPauseDto,
  ): Promise<void> {
    await this.events.setRegistrationPause(user, eventId, isPaused, note)
  }

  @Post(":eventId/sections/:section/read")
  @HttpCode(204)
  @ApiOperation({ summary: "Mark an enabled event section as visited by this organizer" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Unknown or disabled section." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async readSection(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("section") section: string,
  ): Promise<void> {
    await this.events.readSection(user, eventId, section)
  }

  @Put(":eventId/public-page")
  @ApiOperation({ summary: "Content of the event's public page and catalog listing (US-122)" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "PUBLIC_PAGE_INCOMPLETE or invalid input." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async updatePublicPage(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: PublicPageRequestDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.updatePublicPage(user, eventId, {
        ...dto,
        description: dto.description ?? null,
        location: dto.location ?? null,
        contactEmail: dto.contactEmail ?? null,
        contactPhone: dto.contactPhone ?? null,
      }),
    )
  }

  @Patch(":eventId/public-page")
  @ApiOperation({ summary: "Update selected public page fields and retain omitted values" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "PUBLIC_PAGE_INCOMPLETE or invalid input." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async patchPublicPage(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: PublicPagePatchDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.updatePublicPage(user, eventId, dto),
    )
  }

  @Put(":eventId/photo")
  @ApiOperation({
    summary: "Photo of the public page: the image bytes as the body, JPEG or PNG up to 2 MB",
  })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 413, description: "PHOTO_TOO_LARGE." })
  @ApiResponse({ status: 415, description: "PHOTO_INVALID_TYPE." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async savePhoto(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: unknown,
    @Headers("x-file-name") encodedFileName?: string,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.savePhoto(user, eventId, body, decodeFileName(encodedFileName)),
    )
  }

  @Delete(":eventId/photo")
  @ApiOperation({ summary: "Remove the photo of the public page" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async deletePhoto(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(await this.events.deletePhoto(user, eventId))
  }

  @Get(":eventId/photo")
  @ApiOperation({
    summary: "The photo of the public page, for the preview in the organizer's form",
  })
  @ApiResponse({ status: 200, description: "The image." })
  @ApiResponse({ status: 404, description: "No photo yet." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async getPhoto(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Res() res: Response,
  ): Promise<void> {
    const photo = await this.events.getPhoto(user, eventId)
    res.type(photo.contentType).send(Buffer.from(photo.data))
  }

  @Patch(":eventId/evaluation-mode")
  @ApiOperation({
    summary:
      "Choose automatic or manual evaluation; only before the first application (US-101, D-083)",
  })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "Invalid evaluation mode." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  @ApiResponse({
    status: 409,
    description: "The event already has an application (EVALUATION_MODE_LOCKED).",
  })
  async setEvaluationMode(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: EvaluationModeRequestDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.setEvaluationMode(user, eventId, body.evaluationMode),
    )
  }

  @Put(":eventId/modules")
  @ApiOperation({
    summary:
      "Switch the paid modules of an event on or off; off only while it has no application (D-320)",
  })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "Missing or unknown module." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  @ApiResponse({
    status: 409,
    description:
      "A module cannot be switched off: the event has an application (EVENT_MODULE_LOCKED) or is the free one (FREE_EVENT_MODULE_LOCKED).",
  })
  async setModules(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: EventModulesDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.setModules(user, eventId, {
        payments: dto.payments,
        documentsLogistics: dto.documentsLogistics,
        economics: dto.economics,
      }),
    )
  }

  @Put(":eventId/cancellation-start")
  @ApiOperation({
    summary: "Set or clear the first day participant requests need approval (US-113)",
  })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "Invalid calendar day." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async setCancellationStart(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: CancellationStartRequestDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.setCancellationStart(user, eventId, dto.cancellationStartsOn),
    )
  }

  @Put(":eventId/payment-period")
  @ApiOperation({ summary: "Set a payment period in days or fixed term payment dates" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({
    status: 400,
    description: "Invalid payment period, incomplete term dates or a changed date in the past.",
  })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async setPaymentPeriod(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: PaymentPeriodRequestDto,
  ): Promise<OrganizerEventResponseDto> {
    if (dto.paymentDates !== undefined && dto.paymentPeriodDays !== undefined) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    const input =
      dto.paymentDates === undefined
        ? { paymentPeriodDays: dto.paymentPeriodDays! }
        : { paymentDates: dto.paymentDates }
    return OrganizerEventResponseDto.fromDomain(
      await this.events.setPaymentPeriod(user, eventId, input),
    )
  }

  @Put(":eventId/cancellation-terms")
  @ApiOperation({ summary: "Write the cancellation terms shown to applicants (US-47)" })
  @ApiResponse({ status: 200, type: OrganizerEventResponseDto })
  @ApiResponse({ status: 400, description: "Empty or too long text." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async setCancellationTerms(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: CancellationTermsRequestDto,
  ): Promise<OrganizerEventResponseDto> {
    return OrganizerEventResponseDto.fromDomain(
      await this.events.setCancellationTerms(user, eventId, dto.cancellationTerms),
    )
  }

  @Delete(":eventId")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete an event nobody has applied to, with its terms and rooms" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  @ApiResponse({ status: 409, description: "The event has applications (EVENT_HAS_APPLICATIONS)." })
  async remove(@User() user: Identity, @Param("eventId") eventId: string): Promise<void> {
    await this.events.delete(user, eventId)
  }
}
