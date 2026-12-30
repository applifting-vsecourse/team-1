import {
  HealthAccessEntryDto,
  HealthAccessPageDto,
} from "@/modules/health-access/controllers/dto/health-access.dto"
import { HealthAccessService } from "@/modules/health-access/services/health-access.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import { Controller, Get, Param, Query } from "@nestjs/common"
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("health-access")
@Controller("organizer/applications/:applicationId/health-access-log")
@RequiresModule("documentsLogistics")
@Auth("ORGANIZER")
export class OrganizerHealthAccessController {
  constructor(private readonly access: HealthAccessService) {}

  @Get()
  @ApiOperation({
    summary: "Who viewed, printed, exported, entered or changed the health and meal restrictions",
  })
  @ApiQuery({ name: "cursor", required: false })
  @ApiResponse({ status: 200, type: HealthAccessPageDto })
  @ApiResponse({ status: 403, description: "Application of another organization" })
  async list(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Query("cursor") cursor?: string,
  ): Promise<HealthAccessPageDto> {
    const page = await this.access.list(user, applicationId, cursor)
    return {
      total: page.total,
      items: page.items.map((row) => HealthAccessEntryDto.fromDomain(row)),
      nextCursor: page.nextCursor,
    }
  }
}
