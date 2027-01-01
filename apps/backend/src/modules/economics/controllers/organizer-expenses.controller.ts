import {
  CreatedExpenseResponseDto,
  ExpenseDraftResponseDto,
  ExpenseIdResponseDto,
  ExpenseRequestDto,
} from "@/modules/economics/controllers/dto/expense.dto"
import { ExpenseUploadInterceptor } from "@/modules/economics/controllers/expense-upload.interceptor"
import { ReceiptUploads } from "@/modules/economics/domain/expense-receipt"
import { ExpensesService } from "@/modules/economics/services/expenses.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

const INVALID_EXPENSE =
  "COST_EXPENSE_AMOUNT_INVALID, COST_EXPENSE_AMOUNT_TOO_HIGH, COST_EXPENSE_DATE_INVALID, COST_EXPENSE_RESERVE_MISSING or VALIDATION_FAILED"

@ApiTags("economics")
@Controller("organizer/events/:eventId")
@RequiresModule("economics")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({ status: 403, description: "Unknown or foreign event, item or expense." })
@ApiResponse({
  status: 409,
  description:
    "COST_ITEM_CLOSED, COST_RESERVE_CLOSED, COST_RESERVE_CHANGED, COST_EXPENSE_SOURCE_CHANGED, COST_EXPENSE_AMOUNT_CHANGED, COST_EXPENSE_CHANGED, COST_EXPENSE_DELETED or COST_EXPENSE_ALREADY_RECORDED",
})
export class OrganizerExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get("expense-drafts/:draftKey")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Identify a draft in the costs overview after a lost response" })
  @ApiResponse({ status: 200, type: ExpenseDraftResponseDto })
  findDraft(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("draftKey", new ParseUUIDPipe({ version: "4" })) draftKey: string,
  ): Promise<ExpenseDraftResponseDto> {
    return this.expenses.findDraft(user, eventId, draftKey)
  }

  @Post("cost-items/:itemId/expenses")
  @UseInterceptors(ExpenseUploadInterceptor)
  @ApiOperation({ summary: "Record an expense of a cost item (US-818)" })
  @ApiResponse({ status: 201, type: CreatedExpenseResponseDto })
  @ApiResponse({ status: 400, description: INVALID_EXPENSE })
  create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
    @Body() body: ExpenseRequestDto,
    @UploadedFiles() files?: ReceiptUploads,
  ): Promise<CreatedExpenseResponseDto> {
    return this.expenses.create(user, eventId, itemId, body, files)
  }

  @Put("cost-items/:itemId/expenses/:expenseId")
  @UseInterceptors(ExpenseUploadInterceptor)
  @ApiOperation({ summary: "Change a recorded expense (US-819)" })
  @ApiResponse({ status: 200, type: ExpenseIdResponseDto })
  @ApiResponse({ status: 400, description: INVALID_EXPENSE })
  update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
    @Param("expenseId") expenseId: string,
    @Body() body: ExpenseRequestDto,
    @UploadedFiles() files?: ReceiptUploads,
  ): Promise<ExpenseIdResponseDto> {
    return this.expenses.update(user, eventId, itemId, expenseId, body, files)
  }

  @Delete("cost-items/:itemId/expenses/:expenseId")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete a recorded expense for good (US-819)" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "VALIDATION_FAILED" })
  delete(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
    @Param("expenseId") expenseId: string,
    @Query("version") version: string,
  ): Promise<void> {
    return this.expenses.delete(user, eventId, itemId, expenseId, version)
  }

  @Post("expenses")
  @UseInterceptors(ExpenseUploadInterceptor)
  @ApiOperation({ summary: "Record an expense without a cost item (US-820)" })
  @ApiResponse({ status: 201, type: CreatedExpenseResponseDto })
  @ApiResponse({ status: 400, description: INVALID_EXPENSE })
  createUnassigned(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: ExpenseRequestDto,
    @UploadedFiles() files?: ReceiptUploads,
  ): Promise<CreatedExpenseResponseDto> {
    return this.expenses.create(user, eventId, null, body, files)
  }

  @Put("expenses/:expenseId")
  @UseInterceptors(ExpenseUploadInterceptor)
  @ApiOperation({ summary: "Change an expense without a cost item (US-820)" })
  @ApiResponse({ status: 200, type: ExpenseIdResponseDto })
  @ApiResponse({ status: 400, description: INVALID_EXPENSE })
  updateUnassigned(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("expenseId") expenseId: string,
    @Body() body: ExpenseRequestDto,
    @UploadedFiles() files?: ReceiptUploads,
  ): Promise<ExpenseIdResponseDto> {
    return this.expenses.update(user, eventId, null, expenseId, body, files)
  }

  @Delete("expenses/:expenseId")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete an expense without a cost item for good (US-820)" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "VALIDATION_FAILED" })
  deleteUnassigned(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("expenseId") expenseId: string,
    @Query("version") version: string,
  ): Promise<void> {
    return this.expenses.delete(user, eventId, null, expenseId, version)
  }
}
