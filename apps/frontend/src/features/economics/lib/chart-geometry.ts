const percent = (share: number) => `${String(share * 100)}%`

export const xPosition = (value: number, xMax: number) => percent(value / xMax)

export const yPosition = (value: number, yMax: number) => percent(1 - value / yMax)

// Lines are drawn in a 1000 × 1000 box that stretches; text stays outside it, at its own size.
export const polylinePoints = (
  line: readonly (readonly [number, number])[],
  xMax: number,
  yMax: number,
) =>
  line
    .map(([at, value]) => `${String((at / xMax) * 1000)},${String(1000 - (value / yMax) * 1000)}`)
    .join(" ")
