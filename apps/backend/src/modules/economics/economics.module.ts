import { PrismaModule } from "@/core/prisma/prisma.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { OrganizerCostCategoriesController } from "./controllers/organizer-cost-categories.controller"
import { OrganizerCostItemsController } from "./controllers/organizer-cost-items.controller"
import { OrganizerExpenseReceiptsController } from "./controllers/organizer-expense-receipts.controller"
import { OrganizerExpensesController } from "./controllers/organizer-expenses.controller"
import { CostCategoriesRepository } from "./repositories/cost-categories.repository"
import { CostItemsRepository } from "./repositories/cost-items.repository"
import { ExpensesRepository } from "./repositories/expenses.repository"
import { CostCategoriesService } from "./services/cost-categories.service"
import { CostItemsService } from "./services/cost-items.service"
import { ExpensesService } from "./services/expenses.service"

@Module({
  imports: [PrismaModule, AuthModule, OrganizationAccessModule],
  controllers: [
    OrganizerCostCategoriesController,
    OrganizerCostItemsController,
    OrganizerExpensesController,
    OrganizerExpenseReceiptsController,
  ],
  providers: [
    CostCategoriesRepository,
    CostCategoriesService,
    CostItemsRepository,
    CostItemsService,
    ExpensesRepository,
    ExpensesService,
  ],
})
export class EconomicsModule {}
