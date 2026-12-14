/** Thrown by a renderer that found, while building the message, that it no longer holds. */
export class EmailOutdatedError extends Error {
  constructor() {
    super("The message no longer holds")
  }
}
