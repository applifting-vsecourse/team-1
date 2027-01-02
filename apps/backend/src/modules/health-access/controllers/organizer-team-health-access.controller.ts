import { HealthAccessPageDto } from "@/modules/health-access/controllers/dto/health-access.dto"
import { parsePaging } from "@/modules/health-access/controllers/paging"
import { HealthAccessService } from "@/modules/health-access/services/health-access.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { Controller, Get, Param, ParseIntPipe, Query } from "@nestjs/common"
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("health-access")
@Controller("organizer/team-members/:teamMemberId/health-access-log")
@Auth("ORGANIZER")
export class OrganizerTeamHealthAccessController {
  constructor(private readonly access: HealthAccessService) {}

  @Get()
  @ApiOperation({
    summary:
      "Who viewed, printed, exported, entered or changed the meal restrictions of a member of the organizing team",
  })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Starts at 1." })
  @ApiQuery({
    name: "upTo",
    required: false,
    type: String,
    description: "Id of the newest record of the first page; later records are left out.",
  })
  @ApiResponse({ status: 200, type: HealthAccessPageDto })
  @ApiResponse({ status: 403, description: "Member of another organization" })
  async list(
    @User() user: Identity,
    @Param("teamMemberId") teamMemberId: string,
    @Query("page", new ParseIntPipe({ optional: true })) page?: number,
    @Query("upTo") upTo?: string,
  ): Promise<HealthAccessPageDto> {
    const paging = parsePaging(page, upTo)
    const log = await this.access.listForTeamMember(user, teamMemberId, paging.page, paging.upTo)
    return HealthAccessPageDto.fromDomain(log)
  }
}
