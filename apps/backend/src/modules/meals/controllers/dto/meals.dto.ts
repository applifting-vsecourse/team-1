import { MEAL_NAME_MAX_LENGTH, MEAL_TIME_PATTERN } from "@/modules/meals/domain/meal-schedule"
import {
  ALLERGIES_MAX_LENGTH,
  KitchenTermSummary,
  MEAL_OPTION_NAME_MAX_LENGTH,
  MEAL_OPTIONS_MAX,
  MEAL_ROSTER_FILTERS,
  MealOption,
  MealRoster,
  MealRosterFilter,
  MealRosterRow,
  MealState,
  OwnMeals,
  SPECIAL_REQUEST_MAX_LENGTH,
} from "@/modules/meals/domain/meals"
import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from "class-validator"

export class MealRosterQueryDto {
  @IsOptional()
  @IsString()
  q?: string

  @IsOptional()
  @IsIn(MEAL_ROSTER_FILTERS)
  diet?: MealRosterFilter
}

class MealRosterRowDto implements MealRosterRow {
  @ApiProperty() applicationId!: string
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty({ enum: ["missing", "none", "restricted"] }) state!: MealState
  @ApiProperty({ type: [String] }) restrictions!: string[]
}

class MealRosterCountsDto implements Record<MealRosterFilter, number> {
  @ApiProperty() all!: number
  @ApiProperty() missing!: number
  @ApiProperty() none!: number
  @ApiProperty() restricted!: number
}

export class MealRosterResponseDto implements MealRoster {
  @ApiProperty({ type: [MealRosterRowDto] }) rows!: MealRosterRowDto[]
  @ApiProperty({ type: MealRosterCountsDto }) counts!: MealRosterCountsDto
}

export class SummaryActionRequestDto {
  @ApiProperty({ enum: ["PRINT", "EXPORT"] })
  @IsIn(["PRINT", "EXPORT"])
  action!: "PRINT" | "EXPORT"

  @ApiProperty({ description: "The term whose summary is printed or exported." })
  @IsString()
  termId!: string

  @ApiProperty({
    type: [String],
    description:
      "The applications whose restrictions the printed or exported summary names: the version the client holds.",
  })
  @IsArray()
  @ArrayMaxSize(5000)
  @IsString({ each: true })
  applicationIds!: string[]

  @ApiProperty({
    type: [String],
    required: false,
    description: "The members of the organizing team the printed or exported summary names.",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5000)
  @IsString({ each: true })
  teamMemberIds?: string[]

  @ApiProperty({ description: "Proof issued with the kitchen summary for this term." })
  @Matches(/^[0-9a-f]{64}$/)
  snapshotProof!: string
}

export class MealOptionInputDto {
  @ApiProperty({ required: false, description: "Id of an existing option; omitted for a new one." })
  @IsOptional()
  @IsString()
  id?: string

  @ApiProperty({ maxLength: MEAL_OPTION_NAME_MAX_LENGTH })
  @IsString()
  @MaxLength(MEAL_OPTION_NAME_MAX_LENGTH)
  name!: string
}

export class SaveMealOptionsRequestDto {
  @ApiProperty({ type: [MealOptionInputDto], maxItems: MEAL_OPTIONS_MAX })
  @IsArray()
  @ArrayMaxSize(MEAL_OPTIONS_MAX)
  @ValidateNested({ each: true })
  @Type(() => MealOptionInputDto)
  options!: MealOptionInputDto[]
}

export class MealOptionDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string

  static fromDomain(option: MealOption): MealOptionDto {
    return { id: option.id, name: option.name }
  }
}

export class SaveMealsRequestDto {
  @ApiProperty({ type: [String], description: "Ids of the ticked options of the event." })
  @IsArray()
  @IsString({ each: true })
  optionIds!: string[]

  @ApiProperty({ maxLength: ALLERGIES_MAX_LENGTH, description: "Empty clears the allergies." })
  @IsString()
  @MaxLength(ALLERGIES_MAX_LENGTH)
  allergies!: string

  @ApiProperty({
    maxLength: SPECIAL_REQUEST_MAX_LENGTH,
    description: "Free text for the kitchen. Empty clears it.",
  })
  @IsString()
  @MaxLength(SPECIAL_REQUEST_MAX_LENGTH)
  specialRequest!: string

  @ApiProperty({
    required: false,
    description: "Confirms having no meal restriction (US-150); refused with anything entered.",
  })
  @IsOptional()
  @IsBoolean()
  noRestrictions?: boolean
}

export class OwnMealsResponseDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() eventName!: string
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty({ type: [MealOptionDto] }) options!: MealOptionDto[]
  @ApiProperty({ type: [String] }) selectedOptionIds!: string[]
  @ApiProperty({ type: String, nullable: true }) allergies!: string | null
  @ApiProperty({ type: String, nullable: true }) specialRequest!: string | null
  @ApiProperty({ description: "The participant confirmed having no meal restriction." })
  noRestrictions!: boolean
  @ApiProperty({ description: "Until the last term that is not cancelled is over (D-192)." })
  editable!: boolean

  static fromDomain(meals: OwnMeals): OwnMealsResponseDto {
    return { ...meals, options: meals.options.map((option) => MealOptionDto.fromDomain(option)) }
  }
}

export class OrganizerMealsResponseDto extends OwnMealsResponseDto {}

/** What the application's meals are in, without the restrictions themselves: reading those is logged. */
export class OrganizerMealStateResponseDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty({ enum: ["none", "restricted", "missing"] }) state!:
    "none" | "restricted" | "missing"
  @ApiProperty() editable!: boolean
}

class KitchenOptionCountDto extends MealOptionDto {
  @ApiProperty() count!: number
}

class KitchenContactDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty() email!: string
  @ApiProperty({ nullable: true, type: String }) phone!: string | null
}

class KitchenAllergyDto extends KitchenContactDto {
  @ApiProperty() allergies!: string
}

class KitchenSpecialRequestDto extends KitchenContactDto {
  @ApiProperty() specialRequest!: string
}

class KitchenTeamDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
  @ApiProperty({ type: [String] }) optionIds!: string[]
  @ApiProperty({ type: String, nullable: true }) allergies!: string | null
}

class KitchenStayDto extends KitchenContactDto {
  @ApiProperty({ type: String, nullable: true, example: "2027-07-13T10:30" })
  lateArrival!: string | null
  @ApiProperty({ type: String, nullable: true, example: "2027-07-18T16:00" })
  earlyDeparture!: string | null
}

class KitchenMealCombinationDto {
  @ApiProperty({
    type: [String],
    description:
      "Options ticked together, in the order of the event's options; empty = regular meal.",
  })
  optionIds!: string[]
  @ApiProperty({ type: "object", additionalProperties: { type: "integer" } })
  counts!: Record<string, number>
}

class KitchenDailyMealsDto {
  @ApiProperty({ example: "2027-07-13" }) date!: string
  @ApiProperty({ type: "object", additionalProperties: { type: "integer" } })
  counts!: Record<string, number>
  @ApiProperty({
    type: [KitchenMealCombinationDto],
    description:
      "Counts per combination of ticked options among those present at the meal; combinations with 0 at every meal of the day are left out.",
  })
  combinations!: KitchenMealCombinationDto[]
}

export class ScheduledMealDto {
  @ApiProperty() id!: string
  @ApiProperty({ type: String, nullable: true, description: "Null uses the built-in label." })
  name!: string | null
  @ApiProperty({ example: "12:00" }) time!: string
}

export class SaveScheduledMealDto {
  @ApiProperty({ type: String, nullable: true, maxLength: MEAL_NAME_MAX_LENGTH })
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(MEAL_NAME_MAX_LENGTH)
  name!: string | null

  @ApiProperty({ example: "12:00" })
  @Length(5, 5)
  @Matches(MEAL_TIME_PATTERN)
  time!: string
}

export class SaveTermMealBoundsDto {
  @ApiProperty({ type: String, nullable: true })
  @ValidateIf((_, value) => value !== null)
  @IsString()
  firstMealId!: string | null

  @ApiProperty({ type: String, nullable: true })
  @ValidateIf((_, value) => value !== null)
  @IsString()
  lastMealId!: string | null
}

class MealScheduleTermDto extends SaveTermMealBoundsDto {
  @ApiProperty() termId!: string
  @ApiProperty({ type: String, nullable: true }) name!: string | null
  @ApiProperty({ format: "date" }) startsOn!: string
  @ApiProperty({ format: "date" }) endsOn!: string
}

export class MealScheduleDto {
  @ApiProperty({ type: [ScheduledMealDto] }) meals!: ScheduledMealDto[]
  @ApiProperty({ type: String, nullable: true }) defaultMealId!: string | null
  @ApiProperty({ type: [MealScheduleTermDto] }) terms!: MealScheduleTermDto[]
}

export class KitchenTermSummaryDto {
  @ApiProperty() termId!: string
  @ApiProperty({ type: String, nullable: true }) name!: string | null
  @ApiProperty() startsOn!: string
  @ApiProperty() endsOn!: string
  @ApiProperty({ type: [ScheduledMealDto] }) meals!: ScheduledMealDto[]
  @ApiProperty({ type: [KitchenDailyMealsDto] }) dailyMeals!: KitchenDailyMealsDto[]
  @ApiProperty() total!: number
  @ApiProperty() confirmedParticipants!: number
  @ApiProperty({ description: "Diners without any ticked restriction." })
  regular!: number
  @ApiProperty({ type: [KitchenOptionCountDto], description: "Counts may overlap." })
  options!: KitchenOptionCountDto[]
  @ApiProperty({ type: [KitchenAllergyDto] }) allergies!: KitchenAllergyDto[]
  @ApiProperty({ type: [KitchenSpecialRequestDto] }) specialRequests!: KitchenSpecialRequestDto[]
  @ApiProperty({
    type: [KitchenTeamDto],
    description: "Members of the organizing team with a meal restriction.",
  })
  team!: KitchenTeamDto[]
  @ApiProperty({
    type: [KitchenStayDto],
    description:
      "Confirmed participants with a later arrival or earlier departure, Prague wall time (US-143).",
  })
  stays!: KitchenStayDto[]

  @ApiProperty({ type: String, nullable: true, description: "Present for the detailed term." })
  snapshotProof!: string | null

  static fromDomain(
    summary: KitchenTermSummary & { snapshotProof: string | null },
  ): KitchenTermSummaryDto {
    return {
      ...summary,
      startsOn: summary.startsOn.toISOString().slice(0, 10),
      endsOn: summary.endsOn.toISOString().slice(0, 10),
    }
  }
}
