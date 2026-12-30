import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { expect, it, vi } from "vitest"

import { saveTransport, type TransportSummary } from "@/features/transport/api/transport"
import { useTransportDialog } from "@/features/transport/components/TransportDialog/useTransportDialog"

vi.mock("@/features/transport/api/transport", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  saveTransport: vi.fn(),
}))

const term = { termId: "t1", endsOn: "2027-07-20" } as never
const ride = {
  id: "r1",
  name: "Bus",
  departurePlace: "Prague",
  instructions: "",
} as TransportSummary

function setup(canAddOwn: boolean, copyable: TransportSummary[]) {
  const client = new QueryClient()
  return renderHook(
    (props: { canAddOwn: boolean; copyable: TransportSummary[] }) =>
      useTransportDialog({
        eventId: "e1",
        term,
        initialKind: "SCHEDULED",
        onClose: vi.fn(),
        ...props,
      }),
    {
      initialProps: { canAddOwn, copyable },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  )
}

it("drops the empty type step when a refresh removes the last choice on that step", () => {
  const { result, rerender } = setup(false, [ride])
  expect(result.current).toMatchObject({ isTypeStep: true, total: 3 })
  act(() => result.current.form.setValue("name", "Typed"))
  rerender({ canAddOwn: false, copyable: [] })
  expect(result.current).toMatchObject({ isTypeStep: false, isDepartureStep: true, total: 2 })
  expect(result.current.form.getValues("name")).toBe("Typed")
})

it("does not move a user who is already on a later step when the choice disappears", () => {
  const { result, rerender } = setup(false, [ride])
  act(() => result.current.setStep(2))
  rerender({ canAddOwn: false, copyable: [] })
  expect(result.current).toMatchObject({ step: 2, isDepartureStep: true, total: 3 })
})

it.each([2, 1])("switches to a ride when own transport stops being available (step %i)", (step) => {
  const { result, rerender } = setup(true, [])
  act(() => result.current.setKind("OWN"))
  act(() => result.current.setStep(step))
  rerender({ canAddOwn: false, copyable: [] })
  expect(result.current).toMatchObject({ kind: "SCHEDULED", isDepartureStep: true })
})

it("keeps own transport while its own save takes the offer away", async () => {
  vi.mocked(saveTransport).mockReturnValue(new Promise(() => undefined))
  const { result, rerender } = setup(true, [])
  act(() => result.current.setKind("OWN"))
  act(() => result.current.setStep(2))
  act(() => result.current.submit({ preventDefault: vi.fn() } as never))
  await waitFor(() => expect(saveTransport).toHaveBeenCalled())
  await waitFor(() => expect(result.current.isPending).toBe(true))
  rerender({ canAddOwn: false, copyable: [] })
  expect(result.current.kind).toBe("OWN")
})
