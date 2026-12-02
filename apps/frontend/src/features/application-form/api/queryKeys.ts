/** Keys of the public application form. */
export const applicationFormKeys = {
  publicEvent: (token: string) => ["public-event", token] as const,
  submissionStatus: (accessToken: string) =>
    ["application-form", "submission-status", accessToken] as const,
}
