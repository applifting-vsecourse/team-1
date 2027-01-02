export function DocumentFieldError({ id, message }: { id?: string; message: string | null }) {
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
