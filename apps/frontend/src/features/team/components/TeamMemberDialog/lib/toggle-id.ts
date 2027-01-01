/** The ids of a checkbox group after one of them was ticked or unticked. */
export function toggleId(ids: string[], id: string, isChecked: boolean): string[] {
  return isChecked ? [...ids, id] : ids.filter((item) => item !== id)
}
