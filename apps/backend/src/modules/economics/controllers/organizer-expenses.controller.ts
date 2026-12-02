import {
  CreatedExpenseResponseDto,
  ExpenseIdResponseDto,
  ExpenseRequestDto,
} from "@/modules/economics/controllers/dto/expense.dto"
import { ExpenseUploadInterceptor } from "@/modules/economics/controllers/expense-upload.interceptor"
import { UploadedReceipt } from "@/modules/economics/domain/expense-receipt"
import { ExpensesService } from "@/modules/economics/services/expenses.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

const INVALID_EXPENSE =
  "COST_EXPENSE_AMOUNT_INVALID, COST_EXPENSE_AMOUNT_TOO_HIGH, COST_EXPENSE_DATE_INVALID or VALIDATION_FAILED"

@ApiTags("economics")
@Controller("organizer/events/:eventId/cost-items/:itemId/expenses")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({ status: 403, description: "Unknown or foreign event, item or expense." })
export class OrganizerExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Post()
  @UseInterceptors(ExpenseUploadInterceptor)
  @ApiOperation({ summary: "Record an expense of a cost item (US-818)" })
  @ApiResponse({ status: 201, type: CreatedExpenseResponseDto })
  @ApiResponse({ status: 400, description: INVALID_EXPENSE })
  create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
    @Body() body: ExpenseRequestDto,
    @UploadedFile() file?: UploadedReceipt,
  ): Promise<CreatedExpenseResponseDto> {
    return this.expenses.create(user, eventId, itemId, body, file)
  }

  @Put(":expenseId")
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
    @UploadedFile() file?: UploadedReceipt,
  ): Promise<ExpenseIdResponseDto> {
    return this.expenses.update(user, eventId, itemId, expenseId, body, file)
  }

  @Delete(":expenseId")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete a recorded expense for good (US-819)" })
  @ApiResponse({ status: 204 })
  delete(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("itemId") itemId: string,
    @Param("expenseId") expenseId: string,
  ): Promise<void> {
    return this.expenses.delete(user, eventId, itemId, expenseId)
  }
}
