import {
  KitchenTermSummaryDto,
  MealOptionDto,
  MealRosterQueryDto,
  MealRosterResponseDto,
  MealScheduleDto,
  OrganizerMealsResponseDto,
  OrganizerMealStateResponseDto,
  SaveMealOptionsRequestDto,
  SaveMealsRequestDto,
  SaveScheduledMealDto,
  SaveTermMealBoundsDto,
  SummaryActionRequestDto,
} from "@/modules/meals/controllers/dto/meals.dto"
import { MealsService } from "@/modules/meals/services/meals.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseBoolPipe,
  Post,
  Put,
  Query,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("meals")
@Controller("organizer/events/:eventId/meals")
@RequiresModule("documentsLogistics")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class OrganizerMealsController {
  constructor(private readonly meals: MealsService) {}

  @Get("schedule")
  @ApiOperation({ summary: "Daily meals of the event and the meal bounds of each term" })
  @ApiResponse({ status: 200, type: MealScheduleDto })
  schedule(@User() user: Identity, @Param("eventId") eventId: string): Promise<MealScheduleDto> {
    return this.meals.mealSchedule(user, eventId)
  }

  @Post("schedule")
  @HttpCode(204)
  @ApiOperation({ summary: "Add a meal to the event's daily schedule" })
  @ApiResponse({ status: 204 })
  addScheduledMeal(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: SaveScheduledMealDto,
  ): Promise<void> {
    return this.meals.changeScheduledMeal(user, eventId, { kind: "save", ...body })
  }

  @Put("schedule/:mealId")
  @HttpCode(204)
  @ApiOperation({ summary: "Rename or reschedule a daily meal" })
  @ApiResponse({ status: 204 })
  saveScheduledMeal(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("mealId") id: string,
    @Body() body: SaveScheduledMealDto,
  ): Promise<void> {
    return this.meals.changeScheduledMeal(user, eventId, { kind: "save", id, ...body })
  }

  @Delete("schedule/:mealId")
  @HttpCode(204)
  @ApiOperation({
    summary: "Delete a daily meal and clear references to it from the event's terms",
  })
  @ApiResponse({ status: 204 })
  deleteScheduledMeal(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("mealId") id: string,
  ): Promise<void> {
    return this.meals.changeScheduledMeal(user, eventId, { kind: "delete", id })
  }

  @Put("terms/:termId/schedule")
  @HttpCode(204)
  @ApiOperation({ summary: "Set the term's first and last meals; null uses the default" })
  @ApiResponse({ status: 204 })
  saveTermMealBounds(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: SaveTermMealBoundsDto,
  ): Promise<void> {
    return this.meals.saveTermMealBounds(user, eventId, termId, body)
  }

  @Get("options")
  @ApiOperation({ summary: "Meal restrictions the event offers (US-64)" })
  @ApiResponse({ status: 200, type: [MealOptionDto] })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async listOptions(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<MealOptionDto[]> {
    const options = await this.meals.listOptions(user, eventId)
    return options.map((option) => MealOptionDto.fromDomain(option))
  }

  @Put("options")
  @ApiOperation({ summary: "Replace the list of meal restrictions of the event (US-64)" })
  @ApiResponse({ status: 200, type: [MealOptionDto] })
  @ApiResponse({ status: 400, description: "Blank or repeated name, or too many options." })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async saveOptions(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() dto: SaveMealOptionsRequestDto,
  ): Promise<MealOptionDto[]> {
    const options = await this.meals.saveOptions(user, eventId, dto.options)
    return options.map((option) => MealOptionDto.fromDomain(option))
  }

  @Get("terms/:termId/participants")
  @ApiOperation({ summary: "Confirmed participants and meal preferences for the organizer" })
  @ApiResponse({ status: 200, type: MealRosterResponseDto })
  roster(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Query() query: MealRosterQueryDto,
  ): Promise<MealRosterResponseDto> {
    return this.meals.termRoster(user, eventId, termId, query.q ?? "", query.diet ?? "all")
  }

  @Get("applications/:applicationId/state")
  @ApiOperation({
    summary: "Whether the application has meal restrictions, without them; nothing is logged",
  })
  @ApiResponse({ status: 200, type: OrganizerMealStateResponseDto })
  applicationState(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("applicationId") id: string,
  ): Promise<OrganizerMealStateResponseDto> {
    return this.meals.organizerMealState(user, eventId, id)
  }

  @Get("applications/:applicationId")
  @ApiOperation({
    summary: "Meal restrictions of an application in this event; the read is logged",
  })
  @ApiResponse({ status: 200, type: OrganizerMealsResponseDto })
  application(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("applicationId") id: string,
  ): Promise<OrganizerMealsResponseDto> {
    return this.meals.organizerMeals(user, eventId, id)
  }

  @Put("applications/:applicationId")
  @ApiOperation({ summary: "Update an editable application's meal preferences" })
  @ApiResponse({ status: 200, type: OrganizerMealsResponseDto })
  saveApplication(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("applicationId") id: string,
    @Body() body: SaveMealsRequestDto,
  ): Promise<OrganizerMealsResponseDto> {
    return this.meals.saveOrganizerMeals(user, eventId, id, body)
  }

  @Get("summary")
  @ApiOperation({ summary: "Meal counts and allergies per term for the kitchen (US-64)" })
  @ApiQuery({
    name: "termId",
    required: false,
    description:
      "The term whose participants are named with their restrictions; the first one by default.",
  })
  @ApiQuery({ name: "includeRestrictions", required: false, type: Boolean })
  @ApiResponse({ status: 200, type: [KitchenTermSummaryDto] })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async summary(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Query("includeRestrictions", new DefaultValuePipe(true), ParseBoolPipe)
    includeRestrictions: boolean,
    @Query("termId") termId?: string,
  ): Promise<KitchenTermSummaryDto[]> {
    const summary = await this.meals.kitchenSummary(user, eventId, termId, includeRestrictions)
    return summary.map((term) => KitchenTermSummaryDto.fromDomain(term))
  }

  @Post("summary/access")
  @HttpCode(204)
  @ApiOperation({
    summary:
      "Record that the kitchen summary of a term was printed or exported (done by the client)",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 403, description: "Unknown event or of another organization." })
  async recordSummaryAction(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: SummaryActionRequestDto,
  ): Promise<void> {
    await this.meals.recordSummaryAction(
      user,
      eventId,
      body.termId,
      body.action,
      body.applicationIds,
      body.teamMemberIds ?? [],
      body.snapshotProof,
    )
  }
}
