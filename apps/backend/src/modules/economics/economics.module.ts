import { PrismaModule } from "@/core/prisma/prisma.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { EventModulesModule } from "@/shared/event-modules/event-modules.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { IncomeAccessGuard } from "./controllers/income-access.guard"
import { OrganizerCancellationFeeController } from "./controllers/organizer-cancellation-fee.controller"
import { OrganizerCostCategoriesController } from "./controllers/organizer-cost-categories.controller"
import { OrganizerCostItemsController } from "./controllers/organizer-cost-items.controller"
import { OrganizerExpenseReceiptsController } from "./controllers/organizer-expense-receipts.controller"
import { OrganizerExpensesController } from "./controllers/organizer-expenses.controller"
import { OrganizerIncomesController } from "./controllers/organizer-incomes.controller"
import { OrganizerReserveController } from "./controllers/organizer-reserve.controller"
import { CancellationFeesRepository } from "./repositories/cancellation-fees.repository"
import { CostCategoriesRepository } from "./repositories/cost-categories.repository"
import { CostItemsRepository } from "./repositories/cost-items.repository"
import { ExpensesRepository } from "./repositories/expenses.repository"
import { IncomeItemsRepository } from "./repositories/income-items.repository"
import { ReserveRepository } from "./repositories/reserve.repository"
import { CancellationFeeService } from "./services/cancellation-fee.service"
import { CostCategoriesService } from "./services/cost-categories.service"
import { CostItemsService } from "./services/cost-items.service"
import { CostTotalsService } from "./services/cost-totals.service"
import { ExpensesService } from "./services/expenses.service"
import { IncomeItemsService } from "./services/income-items.service"
import { ReserveService } from "./services/reserve.service"

@Module({
  imports: [EventModulesModule, PrismaModule, AuthModule, OrganizationAccessModule],
  controllers: [
    OrganizerCostCategoriesController,
    OrganizerCostItemsController,
    OrganizerExpensesController,
    OrganizerExpenseReceiptsController,
    OrganizerIncomesController,
    OrganizerCancellationFeeController,
    OrganizerReserveController,
  ],
  providers: [
    IncomeAccessGuard,
    CancellationFeesRepository,
    CancellationFeeService,
    CostCategoriesRepository,
    CostCategoriesService,
    CostItemsRepository,
    CostItemsService,
    CostTotalsService,
    ExpensesRepository,
    ExpensesService,
    IncomeItemsRepository,
    IncomeItemsService,
    ReserveRepository,
    ReserveService,
  ],
  exports: [CancellationFeeService],
})
export class EconomicsModule {}
