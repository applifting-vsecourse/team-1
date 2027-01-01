import { Prisma } from "@/generated/prisma/client"
import { Injectable } from "@nestjs/common"
import { PrismaService } from "./prisma.service"

declare const transactionBrand: unique symbol

/**
 * An open transaction as a service sees it: an opaque handle it can only pass on to repositories.
 * A service cannot query through it, so it stays free of Prisma; a repository unwraps it with
 * `prismaTransaction`.
 */
export type Transaction = { readonly [transactionBrand]: true }

/** For repositories only: the Prisma client of the transaction the service opened. */
export function prismaTransaction(tx: Transaction): Prisma.TransactionClient {
  return tx as unknown as Prisma.TransactionClient
}

/**
 * The transaction boundary of a decision that must not race another one (#935, BE-4).
 *
 * A service runs load → decide → save inside `forEvent`: repositories read and write through the
 * handle, the decision is a pure function in `domain/`, and an exception thrown anywhere in `work`
 * rolls the whole transaction back.
 */
@Injectable()
export class UnitOfWork {
  constructor(private readonly prisma: PrismaService) {}

  /** Runs work whose repositories take their own row locks in a prescribed order. */
  run<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work(tx as unknown as Transaction))
  }

  /** Related reads must agree even if a writer commits between them. */
  readSnapshot<T>(read: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => read(tx as unknown as Transaction), {
      isolationLevel: "RepeatableRead",
    })
  }

  /**
   * Runs `work` in one transaction that first takes the event lock — the same
   * `SELECT … FOR UPDATE` on the event row as the submission and every capacity change
   * (docs/PROJEKT.md, „Souběh“) — so whatever `work` reads stays true until it commits.
   */
  forEvent<T>(eventId: string, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} FOR UPDATE`
      return work(tx as unknown as Transaction)
    })
  }

  /**
   * The same for a decision about the organization as a whole, such as which event is its first.
   * `NO KEY`, so inserting rows that only reference the organization is not held up.
   */
  forOrganization<T>(organizationId: string, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organization WHERE id = ${organizationId} FOR NO KEY UPDATE`
      return work(tx as unknown as Transaction)
    })
  }
}
