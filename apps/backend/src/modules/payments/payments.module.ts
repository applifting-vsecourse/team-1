import { EmailQueueModule } from "@/core/email/queue/email-queue.module"
import { PrismaModule } from "@/core/prisma/prisma.module"
import { EconomicsModule } from "@/modules/economics/economics.module"
import { NotificationsModule } from "@/modules/notifications/notifications.module"
import { ParticipantsModule } from "@/modules/participants/participants.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { EventModulesModule } from "@/shared/event-modules/event-modules.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { BankStatementsController } from "./controllers/bank-statements.controller"
import { ParticipantPaymentsController } from "./controllers/participant-payments.controller"
import { PaymentRemindersController } from "./controllers/payment-reminders.controller"
import { PaymentsController } from "./controllers/payments.controller"
import { BankTransactionsRepository } from "./repositories/bank-transactions.repository"
import { PaymentRemindersRepository } from "./repositories/payment-reminders.repository"
import { PaymentsRepository } from "./repositories/payments.repository"
import { BankStatementsService } from "./services/bank-statements.service"
import { PaymentReminderScheduler } from "./services/payment-reminder.scheduler"
import { PaymentRemindersService } from "./services/payment-reminders.service"
import { PaymentsService } from "./services/payments.service"

@Module({
  imports: [
    EventModulesModule,
    PrismaModule,
    EmailQueueModule,
    NotificationsModule,
    AuthModule,
    OrganizationAccessModule,
    ParticipantsModule,
    EconomicsModule,
  ],
  controllers: [
    PaymentsController,
    PaymentRemindersController,
    ParticipantPaymentsController,
    BankStatementsController,
  ],
  providers: [
    PaymentsRepository,
    PaymentsService,
    PaymentRemindersRepository,
    PaymentRemindersService,
    PaymentReminderScheduler,
    BankTransactionsRepository,
    BankStatementsService,
  ],
})
export class PaymentsModule {}
