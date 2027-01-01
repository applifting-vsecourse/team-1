import { ConfigModule } from "@applifting-io/nestjs-decorated-config"
import { Module } from "@nestjs/common"
import { SentryModule } from "@sentry/nestjs/setup"
import { LoggerModule } from "nestjs-pino"
import { BackupModule } from "./core/backup/backup.module"
import { AccountModule } from "./modules/account/account.module"
import { ApplicationsModule } from "./modules/applications/applications.module"
import { BoardModule } from "./modules/board/board.module"
import { DocumentsModule } from "./modules/documents/documents.module"
import { EconomicsModule } from "./modules/economics/economics.module"
import { EventsModule } from "./modules/events/events.module"
import { HealthAccessModule } from "./modules/health-access/health-access.module"
import { HealthModule } from "./modules/health/health.module"
import { MealsModule } from "./modules/meals/meals.module"
import { MonitoringModule } from "./modules/monitoring/monitoring.module"
import { NotificationsModule } from "./modules/notifications/notifications.module"
import { OrganizersModule } from "./modules/organizers/organizers.module"
import { OverviewModule } from "./modules/overview/overview.module"
import { ParticipantsModule } from "./modules/participants/participants.module"
import { PaymentsModule } from "./modules/payments/payments.module"
import { ProgramModule } from "./modules/program/program.module"
import { TeamModule } from "./modules/team/team.module"
import { TransportModule } from "./modules/transport/transport.module"
import { WelcomeModule } from "./modules/welcome/welcome.module"
import { AuthModule } from "./shared/auth/auth.module"
import { Config } from "./shared/config/config.service"
import { loggerOptions } from "./shared/logging/logger-options"

const imports = [
  // Names Sentry transactions after the route.
  SentryModule.forRoot(),
  // JSON logs with the request ID on every line.
  LoggerModule.forRoot(loggerOptions(process.env)),
  ConfigModule.forRootAsync(Config, { validate: true }),
  AuthModule,
  WelcomeModule,
  MonitoringModule,
  BackupModule,
  AccountModule,
  OrganizersModule,
  EventsModule,
  ApplicationsModule,
  ParticipantsModule,
  PaymentsModule,
  MealsModule,
  TeamModule,
  HealthModule,
  HealthAccessModule,
  NotificationsModule,
  OverviewModule,
  BoardModule,
  ProgramModule,
  TransportModule,
  DocumentsModule,
  EconomicsModule,
]

@Module({
  imports,
})
export class AppModule {}
