import {
  AdminOrganizationDetailDto,
  AdminOrganizationDto,
} from "@/modules/events/controllers/dto/admin-organization.response.dto"
import { AdminOrganizationsService } from "@/modules/events/services/admin-organizations.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { Controller, Get, Param } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("admin")
@Controller("admin/organizations")
@Auth("ADMIN")
@ApiResponse({ status: 401, description: "Sign-in required." })
@ApiResponse({ status: 403, description: "Not an admin account." })
export class AdminOrganizationsController {
  constructor(private readonly organizations: AdminOrganizationsService) {}

  @Get()
  @ApiOperation({ summary: "List every organization with aggregate event fees and counts" })
  @ApiResponse({ status: 200, type: [AdminOrganizationDto] })
  list(): Promise<AdminOrganizationDto[]> {
    return this.organizations.list()
  }

  @Get(":organizationId")
  @ApiOperation({ summary: "Read one organization and the aggregate fees of its events" })
  @ApiResponse({ status: 200, type: AdminOrganizationDetailDto })
  @ApiResponse({ status: 404, description: "Organization not found." })
  detail(@Param("organizationId") organizationId: string): Promise<AdminOrganizationDetailDto> {
    return this.organizations.detail(organizationId)
  }
}
