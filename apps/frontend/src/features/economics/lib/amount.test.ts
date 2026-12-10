import { afterEach, describe, expect, it, vi } from "vitest"

import {
  groupAmount,
  groupBeforeInput,
  groupTypedAmount,
  parseAmount,
} from "@/features/economics/lib/amount"

describe("parseAmount", () => {
  it.each([
    ["0", 0],
    ["45000", 45_000],
    ["180 000", 180_000],
    ["180\u00a0000", 180_000],
  ])("reads %j", (text, amount) => {
    expect(parseAmount(text, "cs")).toBe(amount)
  })

  it("takes the English thousands separator only in English", () => {
    expect(parseAmount("180,000", "en")).toBe(180_000)
    expect(parseAmount("1,500", "cs")).toBeNull()
    expect(parseAmount("10,5", "en")).toBeNull()
  })

  it.each(["", "  ", "-1", "10.5", "1e3", "abc"])("refuses %j", (text) => {
    expect(parseAmount(text, "cs")).toBeNull()
  })

  it("separates thousands of a valid amount and leaves the rest as typed", () => {
    expect(groupAmount("180000", "cs")).toBe("180\u00a0000")
    expect(groupAmount("180000", "en")).toBe("180,000")
    expect(groupAmount("-5", "cs")).toBe("-5")
    expect(groupAmount("100000001", "en")).toBe("100,000,001")
    expect(groupAmount("99999999999999999999", "en")).toBe("99999999999999999999")
  })
})

describe("groupTypedAmount", () => {
  /** The field after typing the keys one by one. */
  const type = (keys: string, language: "cs" | "en") => {
    let value = ""
    for (const key of keys) {
      value = groupTypedAmount(value + key, value.length + 1, value, language).text
    }
    return value
  }
  /** One change of the field; `|` marks the caret. */
  const edit = (
    text: string,
    previous: string,
    language: "cs" | "en" = "cs",
    change?: { inputType?: string; data?: string | null },
  ) => {
    const [before = "", after = ""] = text.split("|")
    const next = groupTypedAmount(before + after, before.length, previous, language, change)
    return `${next.text.slice(0, next.caret)}|${next.text.slice(next.caret)}`
  }

  it("separates thousands while typing", () => {
    expect(type("45000", "cs")).toBe("45\u00a0000")
    expect(type("45000", "en")).toBe("45,000")
    expect(type("1500000", "en")).toBe("1,500,000")
  })

  it("keeps the caret behind the same digit", () => {
    expect(edit("49|5\u00a0000", "45\u00a0000")).toBe("49|5\u00a0000")
    expect(edit("19|\u00a0500", "1\u00a0500")).toBe("19|\u00a0500")
    expect(edit("9|1\u00a0500", "1\u00a0500")).toBe("9|1\u00a0500")
    // Backspace over the separator leaves the caret before it, so the next one takes a digit.
    expect(edit("45|000", "45\u00a0000")).toBe("45|\u00a0000")
    expect(edit("45,00|", "45,000", "en")).toBe("4,500|")
  })

  it.each(["10,5", "-5", "10.5", "abc"])("leaves %j as typed in English", (text) => {
    expect(type(text, "en")).toBe(text)
  })

  it.each([
    ["10,5", "45,000"],
    ["1,5", "1,500"],
  ])("leaves a pasted %j as it is instead of dropping its comma", (text, previous) => {
    const next = groupTypedAmount(text, text.length, previous, "en", {
      inputType: "insertFromPaste",
    })
    expect(next.text).toBe(text)
  })

  it("leaves a comma typed over part of the amount", () => {
    // `,00` of `45,000` selected, a comma typed: 450 must not come out of it.
    expect(edit("45,|0", "45,000", "en", { inputType: "insertText", data: "," })).toBe("45,|0")
  })

  it("lets Delete take the digit behind a thousands separator", () => {
    const delete_ = { inputType: "deleteContentForward" }
    // Delete in front of the separator takes the separator; the caret steps over it when it returns.
    expect(edit("45|000", "45\u00a0000", "cs", delete_)).toBe("45\u00a0|000")
    expect(edit("45|000", "45,000", "en", delete_)).toBe("45,|000")
    // The next Delete takes a digit.
    expect(edit("45\u00a0|00", "45\u00a0000", "cs", delete_)).toBe("4\u00a05|00")
  })

  it("groups a pasted amount that can be read", () => {
    expect(groupTypedAmount("45000", 5, "", "en", { inputType: "insertFromPaste" }).text).toBe(
      "45,000",
    )
    expect(
      groupTypedAmount("10,500", 6, "45,000", "en", { inputType: "insertFromPaste" }).text,
    ).toBe("10,500")
  })

  it("does not drop the zeros left after the first digit is deleted", () => {
    expect(edit("|0\u00a0000", "10\u00a0000")).toBe("|0\u00a0000")
    expect(edit("2|0\u00a0000", "0\u00a0000")).toBe("2|0\u00a0000")
  })
})

describe("groupBeforeInput", () => {
  afterEach(() => {
    Reflect.deleteProperty(document, "execCommand")
  })

  /** An amount field with the caret (or the selection) as it stands before the edit. */
  const field = (value: string, start: number, end = start) => {
    const input = document.createElement("input")
    document.body.append(input)
    input.value = value
    input.setSelectionRange(start, end)
    return input
  }
  const edit = (input: HTMLInputElement, inputType: string, data: string | null = null) => {
    const event = new InputEvent("beforeinput", { inputType, data, cancelable: true })
    Object.defineProperty(event, "target", { value: input })
    groupBeforeInput(event, "en")
    return event
  }
  /** The browser's `execCommand`: it writes the text over the selection as one edit. */
  const stubExec = (input: HTMLInputElement) => {
    const exec = vi.fn((_command: string, hasUi: boolean, text: string) => {
      input.value = text
      return true
    })
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true })
    return exec
  }

  it("writes the grouped text as one edit, so that the browser can undo it", () => {
    const input = field("45,000", 6)
    const exec = stubExec(input)

    const event = edit(input, "insertText", "7")

    expect(event.defaultPrevented).toBe(true)
    expect(exec).toHaveBeenCalledExactlyOnceWith("insertText", false, "450,007")
    expect(input.selectionStart).toBe(7)
  })

  it("leaves an edit that needs no regrouping to the browser", () => {
    const input = field("4", 1)
    const exec = stubExec(input)

    expect(edit(input, "insertText", "5").defaultPrevented).toBe(false)
    expect(exec).not.toHaveBeenCalled()
  })

  it("leaves a comma typed over part of the amount to the browser", () => {
    const input = field("45,000", 2, 5)
    stubExec(input)

    expect(edit(input, "insertText", ",").defaultPrevented).toBe(false)
  })

  it("takes Backspace and Delete from the character beside the caret", () => {
    const back = field("4,500", 5)
    const execBack = stubExec(back)
    edit(back, "deleteContentBackward")
    expect(execBack).toHaveBeenCalledExactlyOnceWith("insertText", false, "450")

    const forward = field("4,500", 1)
    const execForward = stubExec(forward)
    edit(forward, "deleteContentForward")
    expect(execForward).toHaveBeenCalledExactlyOnceWith("insertText", false, "4,500")
    expect(forward.selectionStart).toBe(2)
  })

  it("does nothing without execCommand or for a paste", () => {
    const input = field("45,000", 6)
    expect(edit(input, "insertText", "7").defaultPrevented).toBe(false)
    stubExec(input)
    expect(edit(input, "insertFromPaste", "7").defaultPrevented).toBe(false)
  })
})
