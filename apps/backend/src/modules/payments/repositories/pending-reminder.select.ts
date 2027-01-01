export const PENDING_REMINDER_SELECT = {
  where: { template: "PAYMENT_OVERDUE", status: { in: ["PENDING", "SENDING"] } },
  select: { id: true },
  take: 1,
} satisfies import("@/generated/prisma/client").Prisma.EmailJobFindManyArgs
