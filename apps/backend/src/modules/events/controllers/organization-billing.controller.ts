import { SaveBillingDetailsDto } from "@/modules/events/controllers/dto/billing-details.request.dto"
import { OrganizationBillingDetailsDto } from "@/modules/events/controllers/dto/event-billing.dto"
import { OrganizationBillingService } from "@/modules/events/services/organization-billing.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { Body, Controller, Get, Param, Put, UsePipes, ValidationPipe } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("organization")
@Controller("organizer/organizations/:organizationId/billing-details")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 403, description: "Another organization." })
export class OrganizationBillingController {
  constructor(private readonly billing: OrganizationBillingService) {}

  @Get()
  @ApiOperation({ summary: "Billing details of the organization (D-368)" })
  @ApiResponse({ status: 200, type: OrganizationBillingDetailsDto })
  get(
    @User() user: Identity,
    @Param("organizationId") organizationId: string,
  ): Promise<OrganizationBillingDetailsDto> {
    return this.billing.get(user, organizationId)
  }

  @Put()
  @ApiOperation({
    summary: "Save the billing details; name and address required, ICO and DIC optional",
  })
  @ApiResponse({ status: 200, type: OrganizationBillingDetailsDto })
  @ApiResponse({
    status: 400,
    description:
      "BILLING_DETAILS_INCOMPLETE, BILLING_ICO_INVALID, BILLING_DIC_INVALID or " +
      "BILLING_POSTAL_CODE_INVALID.",
  })
  save(
    @User() user: Identity,
    @Param("organizationId") organizationId: string,
    @Body() body: SaveBillingDetailsDto,
  ): Promise<OrganizationBillingDetailsDto> {
    return this.billing.save(user, organizationId, body)
  }
}
