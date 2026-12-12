import { Locale } from "@/core/email/locale"
import {
  CostCategoryIdResponseDto,
  CostCategoryOrderRequestDto,
  CostCategoryRequestDto,
} from "@/modules/economics/controllers/dto/cost-category.request.dto"
import { CostCategoryResponseDto } from "@/modules/economics/controllers/dto/cost-category.response.dto"
import { CostCategoriesService } from "@/modules/economics/services/cost-categories.service"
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
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("economics")
@Controller("organizer/events/:eventId/cost-categories")
@RequiresModule("economics")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({ status: 403, description: "Unknown or foreign event or category." })
export class OrganizerCostCategoriesController {
  constructor(private readonly categories: CostCategoriesService) {}

  @Get()
  @ApiOperation({ summary: "Cost categories of the event, in order (US-813)" })
  @ApiResponse({ status: 200, type: [CostCategoryResponseDto] })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @RequestLocale() locale: Locale,
  ): Promise<CostCategoryResponseDto[]> {
    const categories = await this.categories.listForEvent(user, eventId)
    return categories.map((category) => CostCategoryResponseDto.fromDomain(category, locale))
  }

  @Post()
  @ApiOperation({ summary: "Add a cost category to the event (US-823)" })
  @ApiResponse({ status: 201, type: CostCategoryIdResponseDto })
  @ApiResponse({ status: 400, description: "COST_CATEGORY_NAME_REQUIRED or VALIDATION_FAILED" })
  @ApiResponse({ status: 409, description: "COST_CATEGORY_NAME_TAKEN" })
  create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: CostCategoryRequestDto,
  ): Promise<CostCategoryIdResponseDto> {
    return this.categories.create(user, eventId, body.name)
  }

  @Put("order")
  @HttpCode(204)
  @ApiOperation({ summary: "Reorder the cost categories of the event (US-957)" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "VALIDATION_FAILED" })
  @ApiResponse({ status: 409, description: "COST_CATEGORY_ORDER_CHANGED" })
  reorder(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: CostCategoryOrderRequestDto,
  ): Promise<void> {
    return this.categories.reorder(user, eventId, body)
  }

  @Put(":categoryId")
  @ApiOperation({ summary: "Rename a cost category of the event (US-823)" })
  @ApiResponse({ status: 200, type: CostCategoryIdResponseDto })
  @ApiResponse({ status: 400, description: "COST_CATEGORY_NAME_REQUIRED or VALIDATION_FAILED" })
  @ApiResponse({ status: 409, description: "COST_CATEGORY_NAME_TAKEN or COST_CATEGORY_FIXED" })
  rename(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("categoryId") categoryId: string,
    @Body() body: CostCategoryRequestDto,
    @RequestLocale() locale: Locale,
  ): Promise<CostCategoryIdResponseDto> {
    return this.categories.rename(user, eventId, categoryId, body.name, locale)
  }

  @Delete(":categoryId")
  @HttpCode(204)
  @ApiOperation({ summary: "Remove an unused cost category of the event (US-823)" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "COST_CATEGORY_IN_USE or COST_CATEGORY_FIXED" })
  delete(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("categoryId") categoryId: string,
    @RequestLocale() locale: Locale,
  ): Promise<void> {
    return this.categories.delete(user, eventId, categoryId, locale)
  }
}
