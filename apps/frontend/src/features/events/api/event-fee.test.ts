import { expect, it } from "vitest"

import { ALL_MODULES_ON, NO_OPTIONAL_MODULES } from "@/lib/event-modules"
import { eventKeys } from "@/lib/queryKeys"

import { eventFeePreviewQueryOptions, eventFeeQueryOptions } from "./event-fee"

it("refreshes both fees with the event and keeps different module previews separate", () => {
  const saved = eventFeeQueryOptions("e1").queryKey
  const preview = eventFeePreviewQueryOptions("e1", ALL_MODULES_ON).queryKey
  const event = eventKeys.detail("e1")
  expect(saved.slice(0, event.length)).toEqual(event)
  expect(preview.slice(0, event.length)).toEqual(event)
  expect(preview).not.toEqual(saved)
  expect(preview).not.toEqual(eventFeePreviewQueryOptions("e1", NO_OPTIONAL_MODULES).queryKey)
})
