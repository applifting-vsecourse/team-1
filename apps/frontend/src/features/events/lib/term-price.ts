/** The server refuses more (`@Max` in `term.dto.ts`). */
export const MAX_TERM_PRICE_CZK = 1_000_000

/** What is wrong with a typed term price, as the key of the message to show. */
export function termPriceError(
  price: string,
): "terms.form.priceRequired" | "terms.batch.priceTooHigh" | null {
  if (!/^\d+$/.test(price)) return "terms.form.priceRequired"
  return Number(price) > MAX_TERM_PRICE_CZK ? "terms.batch.priceTooHigh" : null
}
