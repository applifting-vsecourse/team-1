import { Locale } from "@/core/email/locale"
import {
  CostClosingResponseDto,
  CostItemIdResponseDto,
  CostItemRequestDto,
  CostOverviewResponseDto,
  DeleteCostItemQueryDto,
} from "@/modules/economics/controllers/dto/cost-item.dto"
import { CostItemsService } from "@/modules/economics/services/cost-items.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import { RequestLocale } from "@/shared/i18n/request-locale"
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
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

const INVALID_ITEM =
  "COST_ITEM_NAME_REQUIRED, COST_ITEM_CATEGORY_REQUIRED, COST_ITEM_AMOUNT_INVALID, " +
  "COST_ITEM_AMOUNT_TOO_HIGH, COST_ITEM_QUANTITY_INVALID, " +
  "COST_ITEM_QUANTITY_TOO_HIGH or VALIDATION_FAILED"

@ApiTags("economics")
@Controller("organizer/events/:eventId/cost-items")
@RequiresModule("economics")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({ status: 403, description: "Unknown or foreign event, category or item." })
export class OrganizerCostItemsController {
  constructor(private readonly items: CostItemsService) {}

  @Get()
  @ApiOperation({
    summary: "Cost items by category, with totals and the event result (US-814, US-827)",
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
  @ApiOperation({ summary: "Add a planned cost item (US-814, US-816, US-817)" })
  @ApiResponse({ status: 201, type: CostItemIdResponseDto })
  @ApiResponse({ status: 400, description: INVALID_ITEM })
  create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: CostItemRequestDto,
  ): Promise<CostItemIdResponseDto> {
    return this.items.create(user, eventId, body)
  }

  @Put(":itemId")
  @ApiOperation({ summary: "Change a planned cost item (US-815)" })
  @ApiResponse({ status: 200, type: CostItemIdResponseDto })
  @ApiResponse({ status: 400, description: INVALID_ITEM })
  @ApiResponse({ status: 409, description: "COST_ITEM_CLOSED: reopen the item first (US-821)" })
  update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
    @Body() body: CostItemRequestDto,
  ): Promise<CostItemIdResponseDto> {
    return this.items.update(user, eventId, itemId, body)
  }

  @Delete(":itemId")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete a planned cost item for good (US-815)" })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 409,
    description:
      "COST_ITEM_CLOSED, COST_RESERVE_CLOSED, or COST_ITEM_EXPENSES_CHANGED with the current count and total in params (D-285)",
  })
  delete(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
    @Query() confirmed: DeleteCostItemQueryDto,
  ): Promise<void> {
    return this.items.delete(user, eventId, itemId, confirmed)
  }

  @Post(":itemId/close")
  @HttpCode(200)
  @ApiOperation({
    summary:
      "Close a cost item: it counts only what was paid; closing a closed one changes nothing (US-821)",
  })
  @ApiResponse({ status: 200, type: CostClosingResponseDto })
  close(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
  ): Promise<CostClosingResponseDto> {
    return this.items.setClosed(user, eventId, itemId, true)
  }

  @Post(":itemId/reopen")
  @HttpCode(200)
  @ApiResponse({ status: 400, description: "VALIDATION_FAILED" })
  @ApiOperation({
    summary: "Reopen a closed cost item; reopening an open one changes nothing (US-821)",
  })
  @ApiResponse({ status: 200, type: CostClosingResponseDto })
  reopen(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
  ): Promise<CostClosingResponseDto> {
    return this.items.setClosed(user, eventId, itemId, false)
  }
}
