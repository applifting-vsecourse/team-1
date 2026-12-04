import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// The size tokens from @theme in global.css. Without them twMerge doesn't know that `size-control`
// replaces `h-9 w-auto` from a kit component, keeps both, and the one later in the CSS wins.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: [
        "control",
        "band",
        "band-mobile",
        "band-clearance",
        "band-clearance-mobile",
        "dialog-close",
      ],
      container: ["form", "reading", "pagination"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
