import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { InvoiceCustomer } from "@/modules/events/domain/billing-details"
import { InvoiceAmounts, VAT_RATE_PERCENT } from "@/modules/events/domain/event-billing"
import { INVOICE_SUPPLIER } from "@/modules/events/domain/invoice-supplier"
import { Injectable } from "@nestjs/common"
import PDFDocument from "pdfkit"
import QRCode from "qrcode"

export type InvoiceData = {
  invoiceNumber: string
  eventName: string
  issuedOn: Date
  dueOn: Date
  participants: number
  pricePerParticipantCzk: number
  amounts: InvoiceAmounts
  customer: InvoiceCustomer
  supplierBankAccount: string
  /** QR Platba of the total, `null` when it cannot be built. */
  spayd: string | null
  locale: "cs" | "en"
}

const TEXT = {
  cs: {
    title: "Faktura – daňový doklad",
    sample: "UKÁZKOVÁ FAKTURA – fiktivní doklad, nejde o skutečnou fakturu a neplaťte ji",
    supplier: "Dodavatel",
    customer: "Odběratel",
    ico: "IČO",
    dic: "DIČ",
    issued: "Datum vystavení",
    due: "Datum splatnosti",
    payment: "Platba převodem",
    account: "Číslo účtu",
    variableSymbol: "Variabilní symbol",
    item: "Poplatek za akci",
    participants: "účastníků",
    base: "Základ daně",
    vat: `DPH ${VAT_RATE_PERCENT} %`,
    total: "Celkem k úhradě",
    footer: "Vystavil Togena Systems s.r.o., plátce DPH.",
  },
  en: {
    title: "Invoice – tax document",
    sample: "SAMPLE INVOICE – fictitious document, not a real invoice, do not pay it",
    supplier: "Supplier",
    customer: "Customer",
    ico: "Company ID",
    dic: "VAT ID",
    issued: "Issue date",
    due: "Due date",
    payment: "Payment by bank transfer",
    account: "Account number",
    variableSymbol: "Variable symbol",
    item: "Event fee",
    participants: "participants",
    base: "Tax base",
    vat: `VAT ${VAT_RATE_PERCENT} %`,
    total: "Total due",
    footer: "Issued by Togena Systems s.r.o., VAT payer.",
  },
} as const

export const fontPath = (file: string): string =>
  join(dirname(require.resolve("dejavu-fonts-ttf/package.json")), "ttf", file)

/** The platform fee invoice as a one-page PDF. Czech diacritics need an embedded font. */
@Injectable()
export class InvoicePdfService {
  async render(data: InvoiceData): Promise<Buffer> {
    const t = TEXT[data.locale]
    const money = (value: number) =>
      `${new Intl.NumberFormat(data.locale === "cs" ? "cs-CZ" : "en-GB").format(value)} Kč`.replace(
        /\u00a0/g,
        " ",
      )
    const date = (value: Date) =>
      new Intl.DateTimeFormat(data.locale === "cs" ? "cs-CZ" : "en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "numeric",
        year: "numeric",
      }).format(value)

    const doc = new PDFDocument({
      size: "A4",
      margin: 50,
      info: { Title: `${t.title} ${data.invoiceNumber}` },
    })
    doc.registerFont("regular", readFileSync(fontPath("DejaVuSans.ttf")))
    doc.registerFont("bold", readFileSync(fontPath("DejaVuSans-Bold.ttf")))
    const chunks: Buffer[] = []
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    const done = new Promise<Buffer>((resolve) =>
      doc.on("end", () => resolve(Buffer.concat(chunks))),
    )

    doc.font("bold").fontSize(18).text(`${t.title} ${data.invoiceNumber}`)
    doc
      .moveDown(0.3)
      .font("bold")
      .fontSize(9)
      .fillColor("#b45309")
      .text(t.sample)
      .fillColor("#111827")

    const top = 140
    const party = (x: number, label: string, lines: (string | null)[]) => {
      doc.font("bold").fontSize(10).text(label, x, top)
      doc.font("regular").fontSize(10)
      lines.filter((line): line is string => line !== null).forEach((line) => doc.text(line, x))
    }
    const address = (a: { street: string; postalCode: string; city: string }) => [
      a.street,
      `${a.postalCode} ${a.city}`,
    ]
    party(50, t.supplier, [
      INVOICE_SUPPLIER.name,
      ...address(INVOICE_SUPPLIER),
      `${t.ico}: ${INVOICE_SUPPLIER.ico}`,
      `${t.dic}: ${INVOICE_SUPPLIER.dic}`,
    ])
    party(310, t.customer, [
      data.customer.name,
      ...address(data.customer),
      data.customer.ico ? `${t.ico}: ${data.customer.ico}` : null,
      data.customer.dic ? `${t.dic}: ${data.customer.dic}` : null,
    ])

    doc.font("regular").fontSize(10)
    doc.text(`${t.issued}: ${date(data.issuedOn)}`, 50, 270)
    doc.text(`${t.due}: ${date(data.dueOn)}`)

    doc.font("bold").text(t.item, 50, 320)
    doc
      .font("regular")
      .text(
        `${data.eventName}: ${data.participants} ${t.participants} × ${money(data.pricePerParticipantCzk)}`,
        50,
        338,
        { width: 495 },
      )
    const row = (label: string, value: string, y: number, bold = false) => {
      doc.font(bold ? "bold" : "regular").text(label, 300, y, { width: 130 })
      doc.text(value, 430, y, { width: 115, align: "right" })
    }
    row(t.base, money(data.amounts.baseCzk), 390)
    row(t.vat, money(data.amounts.vatCzk), 408)
    row(t.total, money(data.amounts.totalCzk), 432, true)

    doc.font("bold").text(t.payment, 50, 500)
    doc.font("regular")
    doc.text(`${t.account}: ${data.supplierBankAccount}`, 50, 518)
    doc.text(`${t.variableSymbol}: ${data.invoiceNumber}`)
    doc.text(`${t.total}: ${money(data.amounts.totalCzk)}`)
    if (data.spayd) {
      doc.image(await QRCode.toBuffer(data.spayd, { margin: 1, width: 400 }), 400, 495, {
        width: 120,
      })
    }
    doc.fontSize(8).fillColor("#6b7280").text(t.footer, 50, 760)
    doc.end()
    return done
  }
}
