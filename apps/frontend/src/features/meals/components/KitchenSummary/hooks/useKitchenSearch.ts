import { useNavigate, useSearch } from "@tanstack/react-router"

/** What the kitchen page shows, kept in the address. */
export function useKitchenSearch() {
  const {
    termId,
    mealView: view = "summary",
    grouping = "participant",
  } = useSearch({ strict: false })
  const navigate = useNavigate()

  const setView = (next: string) => {
    // Pressing the active view again must not leave the group empty.
    if (next === "summary" || next === "schedule" || next === "edit") {
      void navigate({
        to: ".",
        resetScroll: false,
        search: (previous) => ({
          ...previous,
          mealView: next === "summary" ? undefined : next,
        }),
        replace: true,
      })
    }
  }

  const setTerm = (next: string) => {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({
        ...previous,
        termId: next,
        q: undefined,
        diet: undefined,
      }),
      replace: true,
    })
  }

  const setGrouping = (next: string) => {
    if (next === "participant" || next === "category") {
      void navigate({
        to: ".",
        resetScroll: false,
        search: (previous) => ({
          ...previous,
          grouping: next === "participant" ? undefined : next,
        }),
        replace: true,
      })
    }
  }

  return { termId, view, grouping, setView, setTerm, setGrouping }
}
