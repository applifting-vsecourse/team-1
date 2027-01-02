import {
  decideMatch,
  InvalidStatementError,
  manualMatchReason,
  MatchableApplication,
  parseAmountCents,
  parseBankStatement,
  parseMappedStatement,
  parseStatementDate,
  readStatement,
  StatementColumns,
  StatementRow,
  termOverpaymentCzk,
  validateColumns,
} from "./bank-statement"

const FIO = [
  '﻿"Výpis č. 5/2026 z účtu ""7594315496/2010"""',
  "Období: 01.05.2026 - 31.05.2026",
  "",
  "ID operace;Datum;Objem;Měna;Protiúčet;Název protiúčtu;Kód banky;Název banky;KS;VS;SS;Poznámka;Zpráva pro příjemce;Typ",
  "27618911774;05.05.2026;6900;CZK;1291314181;Hana Novotná;800;Česká spořitelna, a.s.;0;12001;;;Záloha kemp;Okamžitá příchozí platba",
  "27619778153;06.05.2026;-1034;CZK;;Fio MC Debit;;;;7324;;Nákup: zooplus;;Karetní transakce",
  "27619778154;07.05.2026;1443,50;CZK;1;Jan Novák;800;ČS;;;;;;Příchozí platba",
].join("\r\n")

describe("parseBankStatement", () => {
  it("recognizes the short automatic format without a Fio label", () => {
    expect(readStatement(FIO)).toMatchObject({ kind: "automatic", fio: true })
    expect(readStatement("ID operace;Datum;Objem;VS\nA;2026-03-20;32;12001")).toMatchObject({
      kind: "automatic",
      fio: false,
    })
  })

  it("reads a generic currency code without labelling the statement as Fio", () => {
    const csv = "ID operace;Datum;Objem;VS;Kód měny\nA;2026-03-20;32;12001;EUR"
    expect(readStatement(csv)).toMatchObject({ kind: "automatic", fio: false })
    expect(parseBankStatement(csv).incoming[0].currency).toBe("EUR")
  })

  it("reads the Fio export: skips the preamble, keeps incoming, ignores outgoing", () => {
    const { incoming, ignoredCount } = parseBankStatement(FIO)
    expect(ignoredCount).toBe(1)
    expect(incoming).toEqual([
      {
        externalId: "27618911774",
        bookedOn: "2026-05-05",
        amountCents: 690000,
        currency: "CZK",
        variableSymbol: "12001",
        counterpartyName: "Hana Novotná",
        message: "Záloha kemp",
      },
      {
        externalId: "27619778154",
        bookedOn: "2026-05-07",
        amountCents: 144350,
        currency: "CZK",
        variableSymbol: null,
        counterpartyName: "Jan Novák",
        message: null,
      },
    ])
  })

  it("rejects a file without the columns or with a broken row", () => {
    expect(() => parseBankStatement("a;b\n1;2")).toThrow(InvalidStatementError)
    const header = "ID operace;Datum;Objem;Měna;VS"
    expect(() => parseBankStatement(`${header}\n1;05.05.2026;5;C!;1`)).toThrow(
      InvalidStatementError,
    )
    expect(() => parseBankStatement(`${header}\n1;nonsense;5;CZK;1`)).toThrow(InvalidStatementError)
    expect(() => parseBankStatement(`${header}\n;05.05.2026;5;CZK;1`)).toThrow(
      InvalidStatementError,
    )
    expect(() => parseBankStatement("Datum;Objem;Měna;VS\n05.05.2026;5;CZK;1")).toThrow(
      InvalidStatementError,
    )
  })
})

describe("parsing values", () => {
  it("parses amounts and dates", () => {
    expect(parseAmountCents("1 443,50")).toBe(144350)
    expect(parseAmountCents("-1034")).toBe(-103400)
    expect(parseAmountCents("1,234.56")).toBe(123456)
    expect(parseAmountCents("1.234,56")).toBe(123456)
    expect(parseAmountCents("1500 CZK")).toBe(150000)
    expect(parseAmountCents("1500 EUR")).toBeNull()
    expect(parseStatementDate("15/05/2026 12:34:56")).toBe("2026-05-15")
    expect(parseStatementDate("2026-05-15T12:34")).toBe("2026-05-15")
    expect(parseAmountCents("abc")).toBeNull()
    expect(parseStatementDate("05.05.2026")).toBe("2026-05-05")
    expect(parseStatementDate("30.02.2026")).toBeNull()
    expect(parseStatementDate("2026-05-05")).toBe("2026-05-05")
    expect(parseStatementDate("2026-02-30")).toBeNull()
  })
})

describe("manualMatchReason", () => {
  const term = [{ isSummary: false, termNumber: 1 }]
  const summary = [{ isSummary: true, termNumber: 1 }]

  it("tells a match the import could not have made from one it could", () => {
    expect(manualMatchReason(null, 12, term)).toBe("NO_VARIABLE_SYMBOL")
    expect(manualMatchReason("xyz", 12, term)).toBe("UNKNOWN_VARIABLE_SYMBOL")
    expect(manualMatchReason("13001", 12, term)).toBe("UNKNOWN_VARIABLE_SYMBOL")
    expect(manualMatchReason("12001", 12, term)).toBeNull()
    expect(manualMatchReason("0012000", 12, summary)).toBeNull()
  })

  it("compares what the receipt paid with what the symbol names", () => {
    expect(manualMatchReason("12002", 12, term)).toBe("UNKNOWN_VARIABLE_SYMBOL")
    expect(manualMatchReason("12000", 12, term)).toBe("UNKNOWN_VARIABLE_SYMBOL")
  })
})

describe("decideMatch", () => {
  const application: MatchableApplication = {
    id: "a1",
    terms: [
      { termId: "t1", termNumber: 1, status: "CONFIRMED", owedCzk: 6900 },
      { termId: "t2", termNumber: 2, status: "WAITLISTED", owedCzk: 0 },
    ],
  }
  const row = (
    variableSymbol: string | null,
    amountCents: number,
    currency: string | null = "CZK",
  ) => ({
    variableSymbol,
    amountCents,
    currency,
  })

  it("matches a term symbol and reports an overpayment", () => {
    expect(decideMatch(row("12001", 690000), application)).toEqual({
      kind: "matched",
      applicationId: "a1",
      termId: "t1",
      amountCzk: 6900,
      overpaidCzk: 0,
    })
    expect(decideMatch(row("12001", 700000), application)).toMatchObject({ overpaidCzk: 100 })
  })

  it("records money for a term without a debt as an overpayment (D-088)", () => {
    expect(decideMatch(row("12002", 100000), application)).toEqual({
      kind: "matched",
      applicationId: "a1",
      termId: "t2",
      amountCzk: 1000,
      overpaidCzk: 1000,
    })
  })

  it("matches the summary symbol over the confirmed terms", () => {
    expect(decideMatch(row("12000", 100000), application)).toMatchObject({
      kind: "matched",
      overpaidCzk: 0,
    })
  })

  describe("summary symbol (US-148, D-087, D-088)", () => {
    const owing = {
      id: "a2",
      terms: [
        { termId: "t1", termNumber: 1, status: "CONFIRMED" as const, owedCzk: 6900 },
        { termId: "t2", termNumber: 2, status: "CONFIRMED" as const, owedCzk: 9900 },
        { termId: "t3", termNumber: 3, status: "WAITLISTED" as const, owedCzk: 0 },
      ],
    }

    it("settles the debt of all confirmed terms without an overpayment", () => {
      expect(decideMatch(row("22000", 1680000), owing)).toEqual({
        kind: "matched",
        applicationId: "a2",
        amountCzk: 16800,
        overpaidCzk: 0,
      })
    })

    it("reports a shortfall as no overpayment and the rest above the debt as one", () => {
      expect(decideMatch(row("22000", 500000), owing)).toMatchObject({ overpaidCzk: 0 })
      expect(decideMatch(row("22000", 1700000), owing)).toMatchObject({
        amountCzk: 17000,
        overpaidCzk: 200,
      })
    })

    it("does not count the debt of a term the split skips (archived, not confirmed)", () => {
      const application = {
        id: "a3",
        terms: [
          { termId: "t1", termNumber: 1, status: "ARCHIVED" as const, owedCzk: 500 },
          { termId: "t2", termNumber: 2, status: "CONFIRMED" as const, owedCzk: 1000 },
        ],
      }
      expect(decideMatch(row("32000", 150000), application)).toMatchObject({ overpaidCzk: 500 })
    })

    it("takes everything as an overpayment when no term is confirmed (D-088)", () => {
      const application = {
        id: "a4",
        terms: [{ termId: "t1", termNumber: 1, status: "WAITLISTED" as const, owedCzk: 0 }],
      }
      expect(decideMatch(row("42000", 100000), application)).toMatchObject({
        kind: "matched",
        amountCzk: 1000,
        overpaidCzk: 1000,
      })
    })

    it("leaves it unmatched when every term is archived, so there is nothing to split over", () => {
      const application = {
        id: "a5",
        terms: [{ termId: "t1", termNumber: 1, status: "ARCHIVED" as const, owedCzk: 0 }],
      }
      expect(decideMatch(row("52000", 100000), application)).toEqual({
        kind: "unmatched",
        reason: "UNKNOWN_VARIABLE_SYMBOL",
        applicationId: "a5",
      })
    })
  })

  it("leaves what it cannot place unmatched, with the reason", () => {
    expect(decideMatch(row(null, 100000), application)).toMatchObject({
      reason: "NO_VARIABLE_SYMBOL",
    })
    expect(decideMatch(row("99001", 100000), null)).toMatchObject({
      reason: "UNKNOWN_VARIABLE_SYMBOL",
    })
    expect(decideMatch(row("12005", 100000), application)).toMatchObject({
      reason: "UNKNOWN_VARIABLE_SYMBOL",
      applicationId: "a1",
    })
    expect(decideMatch(row("12001", 10000, "EUR"), application)).toMatchObject({
      reason: "UNSUPPORTED_CURRENCY",
    })
    expect(decideMatch(row("12001", 100050), application)).toMatchObject({
      reason: "AMOUNT_NOT_WHOLE",
    })
  })
})

describe("validateColumns", () => {
  const minimum = { date: 0, amount: 1, variableSymbol: 2 }

  it("allows column zero and any combination of optional fields", () => {
    const all = { ...minimum, payer: 3, message: 4, paymentId: 5 }
    expect(validateColumns(minimum, 3)).toEqual(minimum)
    expect(validateColumns(all, 6)).toEqual(all)
    expect(validateColumns({ ...minimum, paymentId: 3 }, 4)).toMatchObject({ paymentId: 3 })
  })

  it.each([
    null,
    [],
    "0,1,2",
    { date: 0, amount: 1 },
    { date: 0, variableSymbol: 2 },
    { amount: 1, variableSymbol: 2 },
    { ...minimum, payer: 0 },
    { ...minimum, amount: -1 },
    { ...minimum, message: 4 },
    { ...minimum, amount: 1.5 },
    { ...minimum, date: "0" },
    { ...minimum, extra: 3 },
  ])("rejects invalid mapping %j", (value) => {
    expect(() => validateColumns(value, 4)).toThrow(InvalidStatementError)
  })
})

describe("mapped statements", () => {
  const mapping = { date: 0, amount: 1, variableSymbol: 2, payer: 3, message: 4 }
  const parse = (rows: string[], columns: StatementColumns = mapping): string[] => {
    const csv = readStatement(["Date;Amount;Reference;Sender;Memo;Identifier", ...rows].join("\n"))
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    return parseMappedStatement(csv, columns).incoming.map((row) => row.externalId)
  }
  it("uses the mapped ID even if the remaining cells change", () => {
    const first = "2026-03-20;32;12001;A;Deposit;ABC"
    const changed = "2026-04-20;30;12002;B;Balance;ABC"
    const columns = { ...mapping, paymentId: 5 }
    const [original, edit, another] = parse([first, changed, first], columns)
    expect(original).toBe("ABC")
    expect(original).toBe(edit)
    expect(another).toBe(original)
    expect(parse([first], columns)).toEqual(parse([changed], columns))
    expect(parse([first], columns)).not.toEqual(parse([first + "2"], columns))
    expect(parse([first.slice(0, -3)], columns)).toEqual(parse([first]))
  })
  it("normalizes amounts, dates and symbols and preserves identical rows across reordered files", () => {
    const row = "2026-03-20;32;12001;A;Deposit"
    const equivalent = "20.03.2026;32,00;00012001;A;Deposit"
    const different = [
      row + " B",
      row.replace(";A;", ";B;"),
      row.replace("12001", "12002"),
      row.replace("32", "33"),
      row.replace("20;", "21;"),
    ]
    const ids = parse([row, equivalent, ...different])
    expect(new Set(ids).size).toBe(7)
    expect(parse([...different, equivalent, row])).toEqual([...ids.slice(2), ids[0], ids[1]])
  })
  it.each(["", "31.02.2026"])("keeps a first transaction with invalid date %s", (date) => {
    const csv = readStatement(`Datum;Částka;VS;ID\n${date};9000;12001;P\n15.05.2026;1000;12001;A1`)
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    expect(csv.index).toBe(0)
    expect(() => parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })).toThrow(
      InvalidStatementError,
    )
  })

  it.each([
    "Kód měny",
    "Měna platby",
    "Měna částky",
    "Měna účtu",
    "Payment currency",
    "Amount currency",
  ])("recognizes %s in both statement formats", (label) => {
    const csv = readStatement(`Datum;Částka;VS;${label}\n15.05.2026;100;42;EUR`)
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    const mapped = parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })
    const automatic = parseBankStatement(
      `ID operace;Datum;Objem;VS;${label}\nA;15.05.2026;100;42;EUR`,
    )
    expect(mapped.incoming[0].currency).toBe("EUR")
    expect(automatic.incoming[0].currency).toBe("EUR")
  })

  it("does not read the mapped amount as a currency code", () => {
    const csv = readStatement("Datum;Částka (měna účtu);VS\n15.05.2026;100;42")
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    const result = parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })
    expect(result.incoming[0]).toMatchObject({ amountCents: 10000, currency: null })
  })

  it.each(["", "25,10"])("uses the currency code instead of the exchange rate %s", (rate) => {
    const headers = "VS;Kurz měny;Měna platby"
    const row = `15.05.2026;100;42;${rate};eur`
    const csv = readStatement(`Datum;Částka;${headers}\n${row}`)
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    const mapped = parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })
    const automatic = parseBankStatement(`ID operace;Datum;Objem;${headers}\nA;${row}`)
    expect(mapped.incoming[0].currency).toBe("EUR")
    expect(automatic.incoming[0].currency).toBe("EUR")
  })

  it("uses the populated currency column on each row, including rows beyond the preview", () => {
    const csv = readStatement(
      [
        "Datum;Částka;VS;Měna;Měna platby",
        ...Array<string>(3).fill("15.05.2026;100;42;CZK;"),
        "16.05.2026;200;42;;EUR",
      ].join("\n"),
    )
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    const result = parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })
    expect(result.incoming[0].currency).toBe("CZK")
    expect(result.incoming[3].currency).toBe("EUR")
  })

  it("treats a blank currency like CZK for matching and identifying a payment", () => {
    const statement = (currency: string): StatementRow => {
      const csv = readStatement(`Datum;Částka;VS;Měna\n15.05.2026;100;12001;${currency}`)
      if (csv.kind !== "generic") throw new Error("Expected generic statement")
      return parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 }).incoming[0]
    }
    const blank = statement("  ")
    expect(blank.currency).toBeNull()
    expect(blank.externalId).toBe(statement("CZK").externalId)
    expect(blank.externalId).not.toBe(statement("EUR").externalId)
    expect(() => statement("??")).toThrow(InvalidStatementError)
  })

  it.each([
    ["Částka v měně platby", "Částka v měně účtu", "Měna účtu", "Měna platby"],
    [
      "Amount in transaction currency",
      "Amount in account currency",
      "Account currency",
      "Transaction currency",
    ],
  ])(
    "pairs %s with its own currency regardless of column order",
    (payment, account, accountCode, paymentCode) => {
      const csv = readStatement(
        `Datum;${payment};VS;${accountCode};${paymentCode};${account}\n15.05.2026;100;12001;CZK;EUR;2500`,
      )
      if (csv.kind !== "generic") throw new Error("Expected generic statement")
      const parse = (amount: number): StatementRow =>
        parseMappedStatement(csv, { date: 0, amount, variableSymbol: 2 }).incoming[0]
      expect(parse(1)).toMatchObject({ amountCents: 10000, currency: "EUR" })
      expect(parse(5)).toMatchObject({ amountCents: 250000, currency: "CZK" })
    },
  )

  it("rejects conflicting currency codes for an unqualified amount", () => {
    const csv = readStatement("Datum;Částka;VS;Měna platby;Měna účtu\n15.05.2026;100;12001;EUR;CZK")
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    expect(() => parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })).toThrow(
      InvalidStatementError,
    )
  })

  it("allows an unqualified amount when both currency codes agree", () => {
    const csv = readStatement("Datum;Částka;VS;Měna účtu;Měna platby\n15.05.2026;100;12001;CZK;czk")
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    const result = parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })
    expect(result.incoming[0].currency).toBe("CZK")
  })

  it.each([
    "Datum;Částka v měně platby;VS;Měna účtu;Měna platby\n15.05.2026;100;12001;CZK;",
    "Datum;Částka v měně platby;VS;Měna účtu\n15.05.2026;100;12001;CZK",
  ])(
    "does not substitute the account currency when the payment currency is missing in %s",
    (text) => {
      const csv = readStatement(text)
      if (csv.kind !== "generic") throw new Error("Expected generic statement")
      expect(() => parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })).toThrow(
        InvalidStatementError,
      )
    },
  )

  it.each(["Účet", "Číslo účtu", "Account", "Account number"])(
    "keeps %s in the transaction header below a reporting period",
    (account) => {
      const statement = `Datum;Částka;VS;${account}\n15.05.2026;100;42;123/0100`
      const csv = readStatement(`Od;01.05.2026;31.05.2026;\n${statement}`)
      if (csv.kind !== "generic") throw new Error("Expected generic statement")
      expect(csv.headers).toEqual(["Datum", "Částka", "VS", account])
      expect(readStatement(statement)).toMatchObject({ headerHash: csv.headerHash })
    },
  )

  it.each([
    "Účet;Od;Do\n123/0100;01.05.2026;31.05.2026",
    "Účet;Měna;Zůstatek\n123/0100;CZK;500",
    "Účet;123456;;",
  ])("skips account metadata %s", (metadata) => {
    const csv = readStatement(`${metadata}\nDatum;Částka;VS;ID\n15.05.2026;100;42;A`)
    expect(csv).toMatchObject({ headers: ["Datum", "Částka", "VS", "ID"] })
  })

  it.each([
    ["Datum;Částka;VS;Účet", "neplatné;chyba;?;A", "15.05.2026;100;42;B"],
    ["Booking;Credit;Reference", "invalid;invalid;invalid", "2026-05-15;100;12001"],
    ["Booking;Credit;Reference;Account", "invalid;invalid;?;A", "2026-05-15;100;42;B"],
    ["Booking;Credit;Reference", "invalid;invalid", "2026-05-15;100;12001"],
  ])("keeps a malformed first transaction under %s", (header, invalid, valid) => {
    const csv = readStatement([header, invalid, valid].join("\n"))
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    expect(csv.index).toBe(0)
    expect(csv.samples[0]).toEqual(invalid.split(";"))
    expect(() => parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })).toThrow(
      InvalidStatementError,
    )
  })

  it.each([
    ["", ";"],
    ["", ";;"],
    [";", ""],
  ])("ignores padding in the header %j and rows %j when choosing the delimiter", (header, row) => {
    const csv = readStatement(
      [
        "Datum;Částka;VS;Zůstatek" + header,
        "15.05.2026;100,50;12001;2000,00" + row,
        "16.05.2026;200,00;12002;2200,00" + row,
      ].join("\n"),
    )
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    expect(csv).toMatchObject({ delimiter: ";", index: 0 })
    const result = parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 })
    expect(result.incoming.map((payment) => payment.amountCents)).toEqual([10050, 20000])
  })

  it.each([",", "\t", "|"])(
    "keeps semicolons in messages when the delimiter is %j",
    (delimiter) => {
      const headers = ["Booking", "Credit", "Reference", "Message"]
      const csv = readStatement(
        [headers, ["2026-05-14", "100", "12001", "a;b;c"], ["2026-05-15", "200", "12001", "d;e;f"]]
          .map((row) => row.join(delimiter))
          .join("\n"),
      )
      if (csv.kind !== "generic") throw new Error("Expected generic statement")
      expect(csv).toMatchObject({ delimiter, headers, index: 0 })
      const result = parseMappedStatement(csv, {
        date: 0,
        amount: 1,
        variableSymbol: 2,
        message: 3,
      })
      expect(result.incoming.map((row) => row.message)).toEqual(["a;b;c", "d;e;f"])
    },
  )

  it("skips metadata and recognizes the account currency", () => {
    const csv = readStatement(
      "Výpis\nÚčet;Období;Banka\nDatum;Částka;Reference;Měna účtu\n15/05/2026;100;42;EUR",
    )
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    expect(csv.headers).toEqual(["Datum", "Částka", "Reference", "Měna účtu"])
    expect(
      parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 }).incoming[0].currency,
    ).toBe("EUR")
  })

  it("keeps currencies separate and rejects truncated records", () => {
    const csv = readStatement(
      "When,Sum,Ref,Currency\n2026-03-20,32,12001,EUR\n2026-03-20,32,12001,CZK",
    )
    if (csv.kind !== "generic") throw new Error("Expected generic statement")
    const [eur, czk] = parseMappedStatement(csv, { date: 0, amount: 1, variableSymbol: 2 }).incoming
    expect(eur.currency).toBe("EUR")
    expect(eur.externalId).not.toBe(czk.externalId)
    expect(() => parse(["2026-03-20;32"])).toThrow(InvalidStatementError)
  })
})

describe("termOverpaymentCzk", () => {
  it.each([
    [500, 700, 0],
    [500, 300, 200],
    [500, -100, 500],
  ])("counts only the new excess for %i CZK against %i CZK owed", (amount, owed, excess) => {
    expect(termOverpaymentCzk(amount, owed)).toBe(excess)
  })
})
