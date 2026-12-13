import {
  AssignTermTransportRequestDto,
  CreateTransportRequestDto,
  EventTransportResponseDto,
  StayChangeResponseDto,
  TermTransportAssignmentPreviewDto,
  TermTransportParticipantsResponseDto,
  TransportParticipantsResponseDto,
  UpdateTransportRequestDto,
} from "@/modules/transport/controllers/dto/transport.dto"
import { TransportService } from "@/modules/transport/services/transport.service"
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
  Post,
  Put,
  Query,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("transport")
@RequiresModule("documentsLogistics")
@Auth("ORGANIZER")
@Controller("organizer/events/:eventId/transport")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({ status: 403, description: "Wrong account type, foreign or missing record" })
export class OrganizerTransportController {
  constructor(private readonly transport: TransportService) {}

  @Get()
  @ApiOperation({ summary: "Transport of the event with the number of participants (US-65)" })
  @ApiResponse({ status: 200, type: EventTransportResponseDto })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<EventTransportResponseDto> {
    return EventTransportResponseDto.fromDomain(await this.transport.list(user, eventId))
  }

  @Get("terms/:termId/stay-changes")
  @ApiOperation({ summary: "Late arrivals and early departures for one term (#661)" })
  @ApiResponse({ status: 200, type: StayChangeResponseDto, isArray: true })
  async stayChanges(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
  ): Promise<StayChangeResponseDto[]> {
    const changes = await this.transport.stayChanges(user, eventId, termId)
    return changes.map(StayChangeResponseDto.fromDomain)
  }

  @Get("terms/:termId/participants")
  @ApiOperation({ summary: "Confirmed participants and their transport for one term (#1116)" })
  @ApiResponse({ status: 200, type: TermTransportParticipantsResponseDto })
  async termParticipants(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
  ): Promise<TermTransportParticipantsResponseDto> {
    return this.transport.termParticipants(user, eventId, termId)
  }

  @Put("terms/:termId/participants")
  @HttpCode(204)
  @ApiOperation({
    summary: "Assign the same transport to confirmed participants atomically (#1116)",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "The term is over or a selection changed meanwhile" })
  async assignTermTransport(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() { applicationIds, transportId }: AssignTermTransportRequestDto,
  ): Promise<void> {
    await this.transport.assignTermTransport(user, eventId, termId, applicationIds, transportId)
  }

  @Post("terms/:termId/participants/assignment-preview")
  @HttpCode(200)
  @ApiOperation({
    summary: "Preview replacements and advisory capacity for a transport assignment",
  })
  @ApiResponse({ status: 200, type: TermTransportAssignmentPreviewDto })
  async previewTermTransportAssignment(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() { applicationIds, transportId }: AssignTermTransportRequestDto,
  ): Promise<TermTransportAssignmentPreviewDto> {
    return this.transport.previewTermTransportAssignment(
      user,
      eventId,
      termId,
      applicationIds,
      transportId,
    )
  }

  @Post()
  @HttpCode(204)
  @ApiOperation({
    summary:
      "Add a way of transport to a term: a ride (name, place, time of departure) or own transport (at most one per term); instructions are optional",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 400,
    description: "Invalid name, place or time, or a departure after the term ends",
  })
  @ApiResponse({ status: 409, description: "The term already has own transport" })
  async create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: CreateTransportRequestDto,
  ): Promise<void> {
    await this.transport.create(user, eventId, body.termId, body.kind, body.toInput())
  }

  @Put(":id")
  @HttpCode(204)
  @ApiOperation({
    summary:
      "Edit a way of transport; the fields are replaced as a whole, so an omitted `capacity` clears it",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 400,
    description: "Invalid name, place or time, or a departure after the term ends",
  })
  async update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("id") id: string,
    @Body() body: UpdateTransportRequestDto,
  ): Promise<void> {
    await this.transport.update(user, eventId, id, body.toInput())
  }

  @Delete(":id")
  @HttpCode(204)
  @ApiOperation({
    summary:
      "Delete a way of transport; participants who chose it are left with no transport chosen",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 409,
    description:
      "TRANSPORT_HAS_PARTICIPANTS: participants chose it and `confirmed=true` is missing",
  })
  async remove(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("id") id: string,
    @Query("confirmed") confirmed?: string,
  ): Promise<void> {
    await this.transport.remove(user, eventId, id, confirmed === "true")
  }

  @Get(":id/participants")
  @ApiOperation({
    summary: "Participants of one way of transport (own transport included)",
  })
  @ApiQuery({
    name: "forPrint",
    required: false,
    type: Boolean,
    description: "Only participants eligible for the printed checklist",
  })
  @ApiResponse({ status: 200, type: TransportParticipantsResponseDto })
  async participants(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("id") id: string,
    @Query("forPrint") forPrint?: string,
  ): Promise<TransportParticipantsResponseDto> {
    return TransportParticipantsResponseDto.fromDomain(
      await this.transport.participants(user, eventId, id, forPrint === "true"),
    )
  }
}
