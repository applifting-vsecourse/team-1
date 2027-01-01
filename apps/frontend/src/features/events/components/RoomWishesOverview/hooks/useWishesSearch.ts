import { useNavigate, useSearch } from "@tanstack/react-router"

import type { WishFilter } from "@/features/events/lib/room-wishes"

/** The filter and the open state live in the URL, so a reload or a link keeps them. */
export function useWishesSearch() {
  const { wishesFilter: filter = "all", wishesOpen: isOpen = false } = useSearch({ strict: false })
  const navigate = useNavigate()
  const setFilter = (value: WishFilter) => {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({ ...previous, wishesFilter: value === "all" ? undefined : value }),
      replace: true,
    })
  }
  const setIsOpen = (isOpen: boolean) => {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({ ...previous, wishesOpen: isOpen || undefined }),
      replace: true,
    })
  }
  return { filter, setFilter, isOpen, setIsOpen }
}
