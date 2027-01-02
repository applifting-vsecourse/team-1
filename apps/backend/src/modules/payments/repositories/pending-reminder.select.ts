export const PENDING_REMINDER_SELECT = {
  where: { template: "PAYMENT_OVERDUE", status: { in: ["PENDING", "SENDING"] } },
  // The worker only claims due jobs and keeps their nextAttemptAt while sending.
  orderBy: { nextAttemptAt: "asc" },
  select: { nextAttemptAt: true },
  take: 1,
} satisfies import("@/generated/prisma/client").Prisma.EmailJobFindManyArgs
