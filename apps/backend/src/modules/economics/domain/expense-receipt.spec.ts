import {
  identifyUploads,
  isReceiptContentType,
  MAX_RECEIPT_BYTES,
  pendingReceiptChanges,
  receiptChange,
  receiptChanges,
  receiptDownloadName,
} from "./expense-receipt"

describe("receiptChange", () => {
  const png = {
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    mimetype: "image/png",
    originalname: "receipt.png",
  }

  it("skips only additions already stored under this expense and denies unknown removals", () => {
    const changes = identifyUploads(
      receiptChanges({ receipts: [png, png] }, ["old"], undefined),
      ["first", "second"],
      "own",
    )
    const [first, second] = changes.additions
    expect(pendingReceiptChanges(changes, ["old", first.id!])?.additions).toEqual([second])
    expect(
      pendingReceiptChanges(changes, ["old", first.id!], ["first", "missing"])?.removeIds,
    ).toEqual(["old", first.id])
    expect(pendingReceiptChanges(changes, ["foreign"])).toBeNull()
  })

  it("binds a retry to the expense, selection and file bytes", () => {
    const ids = (scope: string, file = png): (string | undefined)[] =>
      identifyUploads(
        receiptChanges({ receipts: [file, file] }, [], undefined),
        ["a", "b"],
        scope,
      ).additions.map(({ id }) => id)
    const [first, second] = ids("own")
    expect(first).toBeDefined()
    expect(first).not.toBe(second)
    expect(ids("own")).toEqual([first, second])
    expect(ids("other")[0]).not.toBe(first)
    expect(
      ids("own", { ...png, buffer: Buffer.concat([png.buffer, Buffer.from("other")]) })[0],
    ).not.toBe(first)
    expect(() => identifyUploads(receiptChanges(undefined, [], undefined), ["a"], "own")).toThrow(
      "VALIDATION_FAILED",
    )
  })

  it("keeps order and duplicate file names but removes each stored ID only once", () => {
    const changes = receiptChanges(
      { receipts: [png, { ...png, originalname: "second.png" }, png] },
      ["old", "other", "old"],
      undefined,
    )
    expect(changes.additions.map(({ fileName }) => fileName)).toEqual([
      "receipt.png",
      "second.png",
      "receipt.png",
    ])
    expect(changes.removeIds).toEqual(["old", "other"])
    expect(changes.legacy).toBeUndefined()
  })

  it("rejects mixing legacy and multiple-receipt actions", () => {
    expect(() => receiptChanges({ receipt: [png], receipts: [png] }, [], false)).toThrow(
      "VALIDATION_FAILED",
    )
    expect(() => receiptChanges(undefined, ["other"], true)).toThrow("VALIDATION_FAILED")
  })

  it("keeps the existing receipt when there is no change and removes it on request", () => {
    expect(receiptChange(undefined, undefined)).toBeUndefined()
    expect(receiptChange(undefined, true)).toBeNull()
  })

  it("uses the detected JPG type and decodes the uploaded filename", () => {
    const buffer = Buffer.from([0xff, 0xd8, 0xff])
    expect(
      receiptChange(
        {
          buffer,
          mimetype: "image/jpeg",
          originalname: Buffer.from("../účtenka.jpg").toString("latin1"),
        },
        undefined,
      ),
    ).toEqual({
      data: Uint8Array.from(buffer),
      contentType: "image/jpeg",
      fileName: "účtenka.jpg",
    })
  })

  it("accepts a PDF with the matching MIME type", () => {
    const buffer = Buffer.from("%PDF-1.4\n")
    expect(
      receiptChange(
        { buffer, mimetype: "application/pdf", originalname: "invoice.pdf" },
        undefined,
      ),
    ).toEqual({
      data: Uint8Array.from(buffer),
      contentType: "application/pdf",
      fileName: "invoice.pdf",
    })
  })

  it("rejects PDF bytes declared as an image", () => {
    const file = {
      buffer: Buffer.from("%PDF-1.4\n"),
      mimetype: "image/png",
      originalname: "invoice.png",
    }
    expect(() => receiptChange(file, undefined)).toThrow("COST_RECEIPT_INVALID_TYPE")
  })

  it("rejects a simultaneous upload and removal", () => {
    expect(() => receiptChange(png, true)).toThrow("VALIDATION_FAILED")
  })

  it("rejects a claimed MIME type that does not match the data", () => {
    expect(() => receiptChange({ ...png, mimetype: "image/jpeg" }, undefined)).toThrow(
      "COST_RECEIPT_INVALID_TYPE",
    )
  })

  it("rejects a file that exceeds 5 MiB", () => {
    const buffer = Buffer.alloc(MAX_RECEIPT_BYTES + 1)
    png.buffer.copy(buffer)
    expect(() => receiptChange({ ...png, buffer }, undefined)).toThrow("COST_RECEIPT_TOO_LARGE")
  })
})

describe("receiptDownloadName", () => {
  it.each([
    ["scan.txt", "image/png", "scan.png"],
    ["photo.jpeg", "image/jpeg", "photo.jpg"],
    ["účtenka.pdf", "application/pdf", "účtenka.pdf"],
    ["", "application/pdf", "receipt.pdf"],
  ] as const)("uses the extension matching %s with type %s", (source, type, expected) => {
    expect(receiptDownloadName(source, type)).toBe(expected)
  })

  it("reserves room for the extension without splitting Unicode characters", () => {
    expect(receiptDownloadName(`${"𠮷".repeat(110)}.png`, "image/png")).toBe(
      `${"𠮷".repeat(96)}.png`,
    )
  })
})

describe("isReceiptContentType", () => {
  it.each(["image/jpeg", "image/png", "application/pdf"])("accepts %s", (type) => {
    expect(isReceiptContentType(type)).toBe(true)
  })

  it.each(["text/plain", "image/svg+xml", "constructor"])("does not accept %s", (type) => {
    expect(isReceiptContentType(type)).toBe(false)
  })
})
