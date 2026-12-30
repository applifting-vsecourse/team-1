import {
  AcknowledgeRequirementsWarningsDto,
  ConfirmLockedAssignmentDto,
  RoomAssignmentLockDto,
  RoomAssignmentRequestDto,
  RoomAssignmentsBulkRequestDto,
} from "@/modules/events/controllers/dto/room-assignments.request.dto"
import {
  RoomAssignmentsResponseDto,
  RoomGroupOptionsResponseDto,
  RoomMoveOptionDto,
  RoomProposalResponseDto,
} from "@/modules/events/controllers/dto/room-assignments.response.dto"
import { RoomGroupAssignmentDto } from "@/modules/events/controllers/dto/room-group-assignment.dto"
import { UnassignRoomQueryDto } from "@/modules/events/controllers/dto/unassign-room.query.dto"
import { RoomAssignmentsService } from "@/modules/events/services/room-assignments.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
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
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("room assignments")
@Auth("ORGANIZER")
@Controller("organizer/events/:eventId/terms/:termId/room-assignments")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({ status: 403, description: "Wrong account type, foreign or missing record" })
export class RoomAssignmentsController {
  constructor(private readonly assignments: RoomAssignmentsService) {}

  @Get()
  @ApiOperation({ summary: "Rooms of the term with who sleeps where, and who has no room yet" })
  @ApiResponse({ status: 200, type: RoomAssignmentsResponseDto })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
  ): Promise<RoomAssignmentsResponseDto> {
    return RoomAssignmentsResponseDto.fromDomain(await this.assignments.list(user, eventId, termId))
  }

  @Get(":applicationTermId/move-options")
  @ApiOperation({ summary: "Other assignable terms of this participant and their rooms" })
  @ApiResponse({ status: 200, type: [RoomMoveOptionDto] })
  moveOptions(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("applicationTermId") applicationTermId: string,
  ): Promise<RoomMoveOptionDto[]> {
    return this.assignments.moveOptions(user, eventId, termId, applicationTermId)
  }

  @Get("rooms/:roomId/group-options")
  @ApiOperation({
    summary: "Other assignable terms of the room's participants and same-named rooms",
  })
  @ApiResponse({ status: 200, type: RoomGroupOptionsResponseDto })
  groupOptions(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("roomId") roomId: string,
  ): Promise<RoomGroupOptionsResponseDto> {
    return this.assignments.groupOptions(user, eventId, termId, roomId)
  }

  @Post("rooms/:roomId/group-assignment")
  @HttpCode(204)
  @ApiOperation({ summary: "Assign selected roommates across terms in one transaction" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "Selection outdated or needs renewed confirmation" })
  async assignGroup(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("roomId") roomId: string,
    @Body() body: RoomGroupAssignmentDto,
  ): Promise<void> {
    await this.assignments.assignGroup(user, eventId, termId, roomId, body)
  }

  @Post("proposal")
  @HttpCode(200)
  @ApiOperation({
    summary:
      "Proposes rooms for confirmed participants while retaining locked assignments; saves nothing until POST bulk",
  })
  @ApiResponse({ status: 200, type: RoomProposalResponseDto })
  @ApiResponse({ status: 409, description: "Cancelled term" })
  async propose(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
  ): Promise<RoomProposalResponseDto> {
    return RoomProposalResponseDto.fromDomain(await this.assignments.propose(user, eventId, termId))
  }

  @Post("bulk")
  @HttpCode(204)
  @ApiOperation({
    summary: "Saves a confirmed room proposal: all assignments in one transaction or none",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 409,
    description:
      "Proposal out of date (somebody already has a room, wrong gender), room full, participant not assignable, room of another term, cancelled term, published distribution without confirmPublished",
  })
  async assignMany(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: RoomAssignmentsBulkRequestDto,
  ): Promise<void> {
    await this.assignments.assignMany(
      user,
      eventId,
      termId,
      body.assignments,
      body.confirmPublished ?? false,
    )
  }

  @Post("acknowledge-requirements-warnings")
  @HttpCode(204)
  @ApiOperation({ summary: "Acknowledges the displayed requirements warnings for all organizers" })
  @ApiResponse({ status: 204 })
  async acknowledgeRequirementsWarnings(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: AcknowledgeRequirementsWarningsDto,
  ): Promise<void> {
    await this.assignments.acknowledgeRequirementsWarnings(user, eventId, termId, body.warnings)
  }

  @Put(":applicationTermId")
  @HttpCode(204)
  @ApiOperation({
    summary: "Assign a participant to a room of the term, or move them to another room",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 409,
    description:
      "Room full (without confirmExtraBed), participant not assignable, room of another term, cancelled term, or no room of the same name in an other term",
  })
  async assign(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("applicationTermId") applicationTermId: string,
    @Body() body: RoomAssignmentRequestDto,
  ): Promise<void> {
    await this.assignments.assign(user, eventId, termId, applicationTermId, body)
  }

  @Put(":applicationTermId/lock")
  @HttpCode(204)
  @ApiOperation({ summary: "Locks or unlocks the existing assignment in the given room" })
  async setLocked(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("applicationTermId") applicationTermId: string,
    @Body() body: RoomAssignmentLockDto,
  ): Promise<void> {
    await this.assignments.setLocked(
      user,
      eventId,
      termId,
      applicationTermId,
      body.roomId,
      body.isLocked,
    )
  }

  @Delete(":applicationTermId")
  @HttpCode(204)
  @ApiOperation({ summary: "Take a participant out of their room" })
  @ApiBody({
    type: ConfirmLockedAssignmentDto,
    required: false,
    description: "Legacy confirmation. Send confirmation in query parameters.",
  })
  @ApiResponse({ status: 204 })
  async unassign(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("applicationTermId") applicationTermId: string,
    @Query() query: UnassignRoomQueryDto,
    @Body() legacyBody: ConfirmLockedAssignmentDto,
  ): Promise<void> {
    // Older clients send confirmation in the body. An explicit query takes precedence.
    const hasQueryConfirmation =
      query.confirmLocked !== undefined || query.confirmedRoomIds !== undefined
    await this.assignments.unassign(
      user,
      eventId,
      termId,
      applicationTermId,
      hasQueryConfirmation ? query.confirmLocked === "true" : (legacyBody?.confirmLocked ?? false),
      (hasQueryConfirmation ? query.confirmedRoomIds : legacyBody?.confirmedRoomIds) ?? [],
    )
  }
}
