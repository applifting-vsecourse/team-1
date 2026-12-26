import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  BillingDetails,
  EMPTY_BILLING_DETAILS,
  InvoiceCustomer,
} from "@/modules/events/domain/billing-details"
import { EventBillingStatus, InvoiceAmounts } from "@/modules/events/domain/event-billing"
import { Injectable } from "@nestjs/common"

/** What is stored of the settlement of an event's fee. */
export type StoredBilling = {
  status: EventBillingStatus
  billedAt: Date | null
  paidAt: Date | null
  dueOn: Date | null
  invoiceNumber: string | null
  participants: number | null
  pricePerParticipantCzk: number | null
  amounts: InvoiceAmounts | null
  customer: InvoiceCustomer | null
}

export type BillingEventState = {
  id: string
  name: string
  organizationId: string
  billing: StoredBilling
  /** Last day of the last term still offered, else of the last cancelled one. */
  lastTermEndsOn: Date | null
  organizationDetails: BillingDetails
}

const billingSelect = {
  billingStatus: true,
  billedAt: true,
  paidAt: true,
  dueOn: true,
  invoiceNumber: true,
  feeParticipants: true,
  feePricePerParticipantCzk: true,
  feeBaseCzk: true,
  feeVatCzk: true,
  feeTotalCzk: true,
  invoiceCustomer: true,
} as const

type BillingRow = Prisma.EventGetPayload<{ select: typeof billingSelect }>

const organizationBillingSelect = {
  billingName: true,
  billingIco: true,
  billingDic: true,
  billingStreet: true,
  billingPostalCode: true,
  billingCity: true,
} as const

type OrganizationBillingRow = Prisma.OrganizationGetPayload<{
  select: typeof organizationBillingSelect
}>

function toDetails(row: OrganizationBillingRow): BillingDetails {
  return {
    name: row.billingName,
    ico: row.billingIco,
    dic: row.billingDic,
    street: row.billingStreet,
    postalCode: row.billingPostalCode,
    city: row.billingCity,
  }
}

function toStoredBilling(row: BillingRow): StoredBilling {
  const { feeBaseCzk, feeVatCzk, feeTotalCzk } = row
  return {
    status: row.billingStatus,
    billedAt: row.billedAt,
    paidAt: row.paidAt,
    dueOn: row.dueOn,
    invoiceNumber: row.invoiceNumber,
    participants: row.feeParticipants,
    pricePerParticipantCzk: row.feePricePerParticipantCzk,
    amounts:
      feeBaseCzk !== null && feeVatCzk !== null && feeTotalCzk !== null
        ? { baseCzk: feeBaseCzk, vatCzk: feeVatCzk, totalCzk: feeTotalCzk }
        : null,
    customer: row.invoiceCustomer as InvoiceCustomer | null,
  }
}

export type BilledEventUpdate = {
  billedAt: Date
  dueOn: Date
  invoiceNumber: string
  participants: number
  pricePerParticipantCzk: number
  amounts: InvoiceAmounts
  customer: InvoiceCustomer | null
}

@Injectable()
export class EventBillingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(eventId: string): Promise<StoredBilling | null> {
    const row = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: billingSelect,
    })
    return row && toStoredBilling(row)
  }

  /** The settlement of every event of one organization (all organizations when none is given). */
  async findForOrganization(
    organizationId?: string,
  ): Promise<Map<string, StoredBilling & { lastTermEndsOn: Date | null }>> {
    const rows = await this.prisma.event.findMany({
      where: organizationId === undefined ? undefined : { organizationId },
      select: {
        id: true,
        ...billingSelect,
        terms: { select: { endsOn: true, cancelledAt: true } },
      },
    })
    return new Map(
      rows.map(({ id, terms, ...row }) => [
        id,
        { ...toStoredBilling(row), lastTermEndsOn: lastTermEnd(terms) },
      ]),
    )
  }

  async findState(tx: Transaction, eventId: string): Promise<BillingEventState | null> {
    return this.readState(prismaTransaction(tx), eventId)
  }

  /** The same without a transaction, for reads. */
  async findStateOf(eventId: string): Promise<BillingEventState | null> {
    return this.readState(this.prisma, eventId)
  }

  private async readState(
    client: Prisma.TransactionClient | PrismaService,
    eventId: string,
  ): Promise<BillingEventState | null> {
    const row = await client.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        name: true,
        organizationId: true,
        ...billingSelect,
        terms: { select: { endsOn: true, cancelledAt: true } },
        organization: { select: organizationBillingSelect },
      },
    })
    if (!row) return null
    return {
      id: row.id,
      name: row.name,
      organizationId: row.organizationId,
      billing: toStoredBilling(row),
      lastTermEndsOn: lastTermEnd(row.terms),
      organizationDetails: toDetails(row.organization),
    }
  }

  /**
   * The next number of the platform's one series for `year`. The upsert takes the row lock until
   * the transaction ends, so numbers are given in order and a rolled-back one is not lost.
   */
  async nextInvoiceSequence(tx: Transaction, year: number): Promise<number> {
    const rows = await prismaTransaction(tx).$queryRaw<{ lastNumber: number }[]>`
      INSERT INTO invoice_counter (year, "lastNumber") VALUES (${year}, 1)
      ON CONFLICT (year) DO UPDATE SET "lastNumber" = invoice_counter."lastNumber" + 1
      RETURNING "lastNumber"`
    return rows[0]!.lastNumber
  }

  /** Moves UNBILLED → BILLED; `false` when someone else already did. */
  async markBilled(tx: Transaction, eventId: string, update: BilledEventUpdate): Promise<boolean> {
    const { count } = await prismaTransaction(tx).event.updateMany({
      where: { id: eventId, billingStatus: "UNBILLED" },
      data: {
        billingStatus: "BILLED",
        billedAt: update.billedAt,
        dueOn: update.dueOn,
        invoiceNumber: update.invoiceNumber,
        feeParticipants: update.participants,
        feePricePerParticipantCzk: update.pricePerParticipantCzk,
        feeBaseCzk: update.amounts.baseCzk,
        feeVatCzk: update.amounts.vatCzk,
        feeTotalCzk: update.amounts.totalCzk,
        invoiceCustomer: update.customer ?? Prisma.DbNull,
      },
    })
    return count === 1
  }

  /** Moves BILLED → PAID; `false` when it was not billed. */
  async markPaid(tx: Transaction, eventId: string, paidAt: Date): Promise<boolean> {
    const { count } = await prismaTransaction(tx).event.updateMany({
      where: { id: eventId, billingStatus: "BILLED" },
      data: { billingStatus: "PAID", paidAt },
    })
    return count === 1
  }

  async findOrganizationDetails(organizationId: string): Promise<BillingDetails> {
    const row = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: organizationBillingSelect,
    })
    return row ? toDetails(row) : EMPTY_BILLING_DETAILS
  }

  async saveOrganizationDetails(
    tx: Transaction,
    organizationId: string,
    details: BillingDetails,
  ): Promise<void> {
    await prismaTransaction(tx).organization.update({
      where: { id: organizationId },
      data: {
        billingName: details.name,
        billingIco: details.ico,
        billingDic: details.dic,
        billingStreet: details.street,
        billingPostalCode: details.postalCode,
        billingCity: details.city,
      },
    })
  }

  /**
   * Billed events that had no complete details yet get them now; one that already has a snapshot
   * keeps it, so a later change only applies to later invoices (D-374).
   */
  async fillMissingCustomers(
    tx: Transaction,
    organizationId: string,
    customer: InvoiceCustomer,
  ): Promise<void> {
    await prismaTransaction(tx).event.updateMany({
      where: {
        organizationId,
        billingStatus: { not: "UNBILLED" },
        invoiceCustomer: { equals: Prisma.DbNull },
      },
      data: { invoiceCustomer: customer },
    })
  }
}

function lastTermEnd(terms: { endsOn: Date; cancelledAt: Date | null }[]): Date | null {
  const offered = terms.filter((term) => term.cancelledAt === null)
  const pool = offered.length > 0 ? offered : terms
  return pool.reduce<Date | null>(
    (latest, term) => (latest === null || term.endsOn > latest ? term.endsOn : latest),
    null,
  )
}
