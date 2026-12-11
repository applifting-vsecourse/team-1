export type PasswordResetCompletion = {
  userId: string
  organizerEmailToVerify?: string
}

export function decidePasswordResetCompletion(user: {
  id: string
  email: string
  emailVerified: boolean
}): PasswordResetCompletion {
  return {
    userId: user.id,
    organizerEmailToVerify: user.emailVerified ? undefined : user.email,
  }
}
