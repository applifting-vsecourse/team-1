import { NightlyOccupancyResponseDto } from "@/modules/events/controllers/dto/nightly-occupancy.response.dto"
import {
  ConfirmRoomDeletionDto,
  RemoveRoomsRequestDto,
  RemoveRoomsResponseDto,
  RoomCopyRequestDto,
  RoomExtraBedsRequestDto,
  RoomLockRequestDto,
  RoomModeRequestDto,
  RoomRequestDto,
  RoomsBulkRequestDto,
  RoomsBulkResponseDto,
  RoomsPublishedRequestDto,
} from "@/modules/events/controllers/dto/room.request.dto"
import { RoomsResponseDto } from "@/modules/events/controllers/dto/rooms.response.dto"
import { RoomsService } from "@/modules/events/services/rooms.service"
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
  Patch,
  Post,
  Put,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("rooms")
@Auth("ORGANIZER")
@Controller("organizer/events/:eventId/terms/:termId")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({ status: 403, description: "Wrong account type, foreign or missing record" })
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get("rooms")
  @ApiOperation({ summary: "Rooms, room mode and capacity of one term" })
  @ApiResponse({ status: 200, type: RoomsResponseDto })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
  ): Promise<RoomsResponseDto> {
    return RoomsResponseDto.fromDomain(await this.rooms.list(user, eventId, termId))
  }

  @Get("rooms/nightly-occupancy")
  @ApiOperation({ summary: "Planned occupied beds for each night of a term" })
  @ApiResponse({ status: 200, type: NightlyOccupancyResponseDto })
  @ApiResponse({ status: 409, description: "Term has ended (NIGHTLY_OCCUPANCY_TERM_ENDED)" })
  async nightlyOccupancy(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
  ): Promise<NightlyOccupancyResponseDto> {
    return this.rooms.nightlyOccupancy(user, eventId, termId)
  }

  @Patch("room-mode")
  @HttpCode(204)
  @ApiOperation({ summary: "Choose shared or gendered rooms for the term" })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 400,
    description: "Invalid room mode, or a room without a gender for gendered rooms",
  })
  async mode(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: RoomModeRequestDto,
  ): Promise<void> {
    await this.rooms.setMode(user, eventId, termId, body.roomMode, body.rooms ?? [])
  }

  @Patch("rooms-published")
  @HttpCode(204)
  @ApiOperation({
    summary: "Publish the room assignment of the term to participants, or take it back",
  })
  @ApiResponse({ status: 204 })
  async publish(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: RoomsPublishedRequestDto,
  ): Promise<void> {
    await this.rooms.setPublished(user, eventId, termId, body.published)
  }

  @Post("rooms")
  @HttpCode(204)
  @ApiOperation({ summary: "Add a room to the term" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Invalid name, capacity or gender for room mode" })
  @ApiResponse({ status: 409, description: "Room name already used in this term" })
  async create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: RoomRequestDto,
  ): Promise<void> {
    await this.rooms.save(user, eventId, termId, { ...body, gender: body.gender ?? null })
  }

  @Post("rooms/bulk")
  @ApiOperation({
    summary: "Create several identical rooms at once with consecutive numbers",
    description:
      "Shared term: `count` rooms. Gendered term: `countFemale` women's and `countMale` men's rooms. Every room has `capacity` beds and is named by its number, counted from firstNumber (women's rooms first). Rooms whose name the term already has are skipped, the others are created; the response lists both. At most 200 rooms per request (in a gendered term the sum of both counts). The rooms are ordinary rooms, edited one by one as in US-14.",
  })
  @ApiResponse({ status: 201, type: RoomsBulkResponseDto })
  @ApiResponse({
    status: 400,
    description:
      "Invalid capacity or first number, or counts not matching the room mode or not 1 to 200 in total",
  })
  async bulk(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: RoomsBulkRequestDto,
  ): Promise<RoomsBulkResponseDto> {
    return this.rooms.createBulk(user, eventId, termId, body)
  }

  @Post("rooms/copy")
  @HttpCode(204)
  @ApiOperation({ summary: "Copy the rooms of another term of the event into this term" })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 400,
    description: "Same term, a term without rooms, or a different room mode",
  })
  @ApiResponse({
    status: 409,
    description: "Copied room names already used in this term, listed in params.names",
  })
  async copy(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: RoomCopyRequestDto,
  ): Promise<void> {
    await this.rooms.copy(
      user,
      eventId,
      termId,
      body.sourceTermId,
      body.strategy,
      body.includeExtraBeds,
    )
  }

  @Put("rooms/:id")
  @HttpCode(204)
  @ApiOperation({ summary: "Edit a room of the term" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Invalid name, capacity or gender for room mode" })
  @ApiResponse({ status: 409, description: "Room name already used in this term" })
  async update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("id") id: string,
    @Body() body: RoomRequestDto,
  ): Promise<void> {
    await this.rooms.save(user, eventId, termId, { ...body, gender: body.gender ?? null }, id)
  }

  @Patch("rooms/:id/extra-beds")
  @HttpCode(204)
  @ApiOperation({
    summary: "Set the extra beds (přistýlky) of a room in this term; each adds one bed",
    description:
      "Only this term changes. Lowering below the confirmed applications is allowed: free beds then turn negative.",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Not a whole number of at least 0" })
  async extraBeds(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("id") id: string,
    @Body() body: RoomExtraBedsRequestDto,
  ): Promise<void> {
    await this.rooms.setExtraBeds(user, eventId, termId, id, body.extraBeds)
  }

  @Put("rooms/:id/lock")
  @HttpCode(204)
  @ApiOperation({ summary: "Lock or unlock the room for automated assignments" })
  @ApiResponse({ status: 204 })
  async setLocked(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("id") id: string,
    @Body() body: RoomLockRequestDto,
  ): Promise<void> {
    await this.rooms.setLocked(user, eventId, termId, id, body.isLocked)
  }

  @Post("rooms/bulk-delete")
  @HttpCode(200)
  @ApiOperation({ summary: "Remove selected unoccupied rooms from the term" })
  @ApiResponse({ status: 200, type: RemoveRoomsResponseDto })
  async removeBulk(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: RemoveRoomsRequestDto,
  ): Promise<RemoveRoomsResponseDto> {
    return this.rooms.removeBulk(user, eventId, termId, body.roomIds, body.confirmedLockedRoomIds)
  }

  @Delete("rooms/:id")
  @HttpCode(204)
  @ApiOperation({ summary: "Remove a room without changing existing confirmations" })
  @ApiResponse({ status: 204 })
  async remove(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("id") id: string,
    @Body() body: ConfirmRoomDeletionDto,
  ): Promise<void> {
    await this.rooms.remove(user, eventId, termId, id, body?.confirmLocked ?? false)
  }
}
