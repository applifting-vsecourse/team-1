export const STEPS = ["accountStep", "organizationStep", "profileStep"] as const

export type RegistrationStep = (typeof STEPS)[number]
