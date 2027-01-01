/** The message under a field; `manualFieldA11y` points the field at its id. */
export function ManualFieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p
      id={id}
      role="alert"
      className="text-sm text-field-error"
    >
      {message}
    </p>
  ) : null
}
