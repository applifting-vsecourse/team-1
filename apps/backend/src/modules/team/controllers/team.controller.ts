import {
  TeamBedRequestDto,
  TeamMemberRequestDto,
  TeamRoomLockConfirmationDto,
  UpdateTeamMemberRequestDto,
} from "@/modules/team/controllers/dto/team.request.dto"
import {
  TeamMemberMealsResponseDto,
  TeamMemberResponseDto,
  TeamResponseDto,
} from "@/modules/team/controllers/dto/team.response.dto"
import { TeamService } from "@/modules/team/services/team.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("team")
@Auth("ORGANIZER")
@Controller("organizer/events/:eventId/team")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({ status: 403, description: "Wrong account type, foreign or missing record" })
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Get()
  @ApiOperation({ summary: "Members of the organizing team and the terms they can join" })
  @ApiResponse({ status: 200, type: TeamResponseDto })
  async list(@User() user: Identity, @Param("eventId") eventId: string): Promise<TeamResponseDto> {
    return TeamResponseDto.fromDomain(await this.team.list(user, eventId))
  }

  @Post()
  @ApiOperation({ summary: "Add a member to the organizing team" })
  @ApiResponse({ status: 201, type: TeamMemberResponseDto })
  async create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: TeamMemberRequestDto,
  ): Promise<TeamMemberResponseDto> {
    return TeamMemberResponseDto.fromDomain(await this.team.create(user, eventId, body))
  }

  @Get(":memberId/meals")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    summary: "Meal restrictions of a member for the edit dialog; the viewing is recorded",
  })
  @ApiResponse({ status: 200, type: TeamMemberMealsResponseDto })
  async meals(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("memberId") memberId: string,
  ): Promise<TeamMemberMealsResponseDto> {
    return this.team.meals(user, eventId, memberId)
  }

  @Patch(":memberId")
  @ApiOperation({ summary: "Edit a member; a term left takes the member's bed in it away" })
  @ApiResponse({
    status: 409,
    description: "TEAM_MEMBER_CHANGED if restrictions were not read or the member changed",
  })
  @ApiResponse({ status: 200, type: TeamMemberResponseDto })
  async update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("memberId") memberId: string,
    @Body() body: UpdateTeamMemberRequestDto,
  ): Promise<TeamMemberResponseDto> {
    return TeamMemberResponseDto.fromDomain(
      await this.team.update(user, eventId, memberId, body, body.confirmedRoomIds),
    )
  }

  @Delete(":memberId")
  @HttpCode(204)
  @ApiOperation({ summary: "Remove a member and free their beds" })
  async remove(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("memberId") memberId: string,
    @Body() body: TeamRoomLockConfirmationDto,
  ): Promise<void> {
    await this.team.remove(user, eventId, memberId, body?.confirmedRoomIds)
  }

  @Put("terms/:termId/stays/:teamMemberTermId/bed")
  @HttpCode(204)
  @ApiOperation({
    summary: "Give a member's stay in a term a bed, or take it away with a null room",
  })
  @ApiResponse({ status: 409, description: "TEAM_BED_OVER_CAPACITY until confirmed" })
  async setBed(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Param("teamMemberTermId") teamMemberTermId: string,
    @Body() body: TeamBedRequestDto,
  ): Promise<void> {
    await this.team.setBed(user, eventId, termId, teamMemberTermId, body)
  }
}
