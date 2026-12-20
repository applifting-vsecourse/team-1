import { useEffect } from "react"

/**
 * While mounted, a file dropped beside a drop field (also on a dialog's backdrop) is ignored: the
 * browser would open it in place of the page and its unsaved form.
 */
export function useBlockStrayFileDrop() {
  useEffect(() => {
    const preventDragOver = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "none"
    }
    const preventDrop = (event: DragEvent) => {
      if (event.dataTransfer?.files.length) event.preventDefault()
    }
    document.addEventListener("dragover", preventDragOver)
    document.addEventListener("drop", preventDrop)
    return () => {
      document.removeEventListener("dragover", preventDragOver)
      document.removeEventListener("drop", preventDrop)
    }
  }, [])
}
