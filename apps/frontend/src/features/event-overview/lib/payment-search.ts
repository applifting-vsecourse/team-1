type PaymentSearchEntry = {
  firstName: string
  lastName: string
  variableSymbol: string
  summaryVariableSymbol: string
}

function searchText(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

function hasSymbol(entry: PaymentSearchEntry, word: string) {
  return entry.variableSymbol === word || entry.summaryVariableSymbol === word
}

export function paymentSearch(search: string, entries: PaymentSearchEntry[]) {
  const words = searchText(search).split(/\s+/).filter(Boolean)
  const exactSymbols = new Set(
    words.filter((word) => /^\d+$/.test(word) && entries.some((entry) => hasSymbol(entry, word))),
  )

  return {
    hasSearch: words.length > 0,
    matches: (entry: PaymentSearchEntry) => {
      if (words.length === 0) return true
      const text = searchText(
        [entry.firstName, entry.lastName, entry.variableSymbol, entry.summaryVariableSymbol].join(
          " ",
        ),
      )
      return words.every((word) =>
        exactSymbols.has(word) ? hasSymbol(entry, word) : text.includes(word),
      )
    },
  }
}
