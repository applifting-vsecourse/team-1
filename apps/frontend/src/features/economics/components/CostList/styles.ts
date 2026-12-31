export const box = "overflow-hidden rounded-lg border border-border-strong bg-card"
export const amountCell = "px-2 text-right tabular-nums"
// Mint while pointed at or while its menu is open, not just for being opened.
export const openingRow =
  "cursor-pointer hover:bg-accent has-aria-expanded:bg-card has-aria-expanded:hover:bg-accent has-[[aria-haspopup=menu][aria-expanded=true]]:bg-accent"
// The wash stays while the menu is open.
export const rowButton =
  "size-9 text-muted-foreground hover:bg-wash active:bg-wash data-[state=open]:bg-wash"
