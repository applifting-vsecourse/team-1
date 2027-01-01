import { Module } from "@nestjs/common"
import { DatabaseBackupScheduler } from "./database-backup.scheduler"

@Module({ providers: [DatabaseBackupScheduler] })
export class BackupModule {}
