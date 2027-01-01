import type { useEditApplicationForm } from "@/features/participant/components/EditApplicationForm/hooks/useEditApplicationForm"

/** The fields the form shows: all of them, or only the refused ones after a failed save. */
export function useEditFields({
  form,
  mutation,
  visibleFields,
  hasAccommodation,
}: Pick<
  ReturnType<typeof useEditApplicationForm>,
  "form" | "mutation" | "visibleFields" | "hasAccommodation"
>) {
  const isShown = {
    firstName: !mutation.isError || visibleFields.firstName,
    lastName: !mutation.isError || visibleFields.lastName,
    birthDate: !mutation.isError || visibleFields.birthDate,
    pronouns: !mutation.isError || visibleFields.pronouns,
    phone: !mutation.isError || visibleFields.phone,
    accommodation: !mutation.isError || visibleFields.accommodationRequest,
  }
  // Registered here, in this order: after a refused save the focus goes to the first invalid field
  // in the order of registration. The phone is registered even while its card is hidden.
  const phone = form.register("phone")
  const registrations = {
    firstName: isShown.firstName ? form.register("firstName") : undefined,
    lastName: isShown.lastName ? form.register("lastName") : undefined,
    pronouns: isShown.pronouns ? form.register("pronouns") : undefined,
  }
  const note =
    isShown.accommodation && hasAccommodation
      ? form.register("accommodationRequest", {
          // The limit shows while typing, not only after a save.
          onChange: () => void form.trigger("accommodationRequest"),
        })
      : undefined
  return { isShown, phone, registrations, note }
}
