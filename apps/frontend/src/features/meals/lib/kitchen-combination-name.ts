import type { MealOption } from "@/features/meals/api/meals"

export function getKitchenCombinationName(options: MealOption[], regularName: string) {
  const names = new Map(options.map((option) => [option.id, option.name]))
  return (optionIds: string[]) =>
    optionIds.length === 0
      ? regularName
      : optionIds
          .map((id, index) => {
            const name = names.get(id) ?? ""
            // Keep abbreviations ("BLP") intact: only a capitalised word loses its capital.
            const isWord = name.length > 1 && name.charAt(1) === name.charAt(1).toLocaleLowerCase()
            return index === 0 || !isWord
              ? name
              : name.charAt(0).toLocaleLowerCase() + name.slice(1)
          })
          .join(" + ")
}
