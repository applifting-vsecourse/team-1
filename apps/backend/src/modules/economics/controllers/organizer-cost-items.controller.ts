import { Locale } from "@/core/email/locale"
import {
  CostOverviewResponseDto,
  CreateCostItemRequestDto,
  CreatedCostItemResponseDto,
} from "@/modules/economics/controllers/dto/cost-item.dto"
import { CostItemsService } from "@/modules/economics/services/cost-items.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequestLocale } from "@/shared/i18n/request-locale"
import { Body, Controller, Get, Param, Post, UsePipes, ValidationPipe } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("economics")
@Controller("organizer/events/:eventId/cost-items")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({ status: 403, description: "Unknown or foreign event or category." })
export class OrganizerCostItemsController {
  constructor(private readonly items: CostItemsService) {}

  @Get()
  @ApiOperation({
    summary: "Planned cost items of the event by category, with the totals (US-814)",
  })
  @ApiResponse({ status: 200, type: CostOverviewResponseDto })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @RequestLocale() locale: Locale,
  ): Promise<CostOverviewResponseDto> {
    return CostOverviewResponseDto.fromDomain(await this.items.overview(user, eventId), locale)
  }

  @Post()
  @ApiOperation({ summary: "Add a planned cost item with a fixed amount (US-814)" })
  @ApiResponse({ status: 201, type: CreatedCostItemResponseDto })
  @ApiResponse({
    status: 400,
    description: "COST_ITEM_NAME_REQUIRED, COST_ITEM_CATEGORY_REQUIRED or COST_ITEM_AMOUNT_INVALID",
  })
  create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: CreateCostItemRequestDto,
  ): Promise<CreatedCostItemResponseDto> {
    return this.items.create(user, eventId, body)
  }
}
