/** Search ignores case and diacritics. */
export const normalizeSearch = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()
