// Every page of the app in one place. URLs are English and the same for every
// UI language (docs/PROJEKT.md, section 8); pass params separately:
// <Link to={ROUTES.organizer.event} params={{ eventId }} />.
export const ROUTES = {
  home: "/",

  catalog: "/catalog",
  pricing: "/pricing",
  privacyPolicy: "/privacy-policy",
  // The permanent page of an event at its public token; the catalog links to it.
  event: "/events/$publicToken",

  // Where the verification link of an e-mail change ends; the backend adds `?error=` when it fails.
  emailChange: "/email-change",
  resetPassword: "/reset-password",

  applicationForm: "/apply/$token",
  applicationConfirmation: "/apply/confirmation/$accessToken",

  organizer: {
    // Redirects to the overview of the last opened event, or to the events list.
    home: "/organizer",
    login: "/organizer/login",
    // Public: accepting an invitation with `?token=` from the link.
    invitation: "/organizer/invitation",
    forgotPassword: "/organizer/forgot-password",
    register: "/organizer/register",
    verifyEmail: "/organizer/verify-email",
    onboarding: "/organizer/onboarding",
    // An invited organizer who was removed from the organization.
    noOrganization: "/organizer/no-organization",
    events: "/organizer/events",
    newEvent: "/organizer/events/new",
    event: "/organizer/events/$eventId",
    eventEmailDeliveryIssues: "/organizer/events/$eventId/email-delivery-issues",
    eventTerms: "/organizer/events/$eventId/terms",
    eventRooms: "/organizer/events/$eventId/rooms",
    eventSettings: "/organizer/events/$eventId/settings",
    eventCapacity: "/organizer/events/$eventId/capacity",
    eventApplications: "/organizer/events/$eventId/applications",
    eventTeam: "/organizer/events/$eventId/team",
    newApplication: "/organizer/events/$eventId/applications/new",
    eventPayments: "/organizer/events/$eventId/payments",
    eventEconomics: "/organizer/events/$eventId/economics",
    eventCosts: "/organizer/events/$eventId/economics/costs",
    eventIncomes: "/organizer/events/$eventId/economics/incomes",
    eventScenarios: "/organizer/events/$eventId/economics/scenarios",
    eventMeals: "/organizer/events/$eventId/meals",
    eventMealOptions: "/organizer/events/$eventId/meals/options",
    eventOverpayments: "/organizer/events/$eventId/payments/overpayments",
    eventPaymentsImport: "/organizer/events/$eventId/payments/import",
    eventCancellationTerms: "/organizer/events/$eventId/payments/cancellation",
    eventProgram: "/organizer/events/$eventId/program",
    eventBoard: "/organizer/events/$eventId/board",
    eventTransport: "/organizer/events/$eventId/transport",
    application: "/organizer/events/$eventId/applications/$applicationId",
    applicationHealth: "/organizer/events/$eventId/applications/$applicationId/health",
    applicationHealthAccess: "/organizer/events/$eventId/applications/$applicationId/health-access",
    applicationHistory: "/organizer/events/$eventId/applications/$applicationId/history",
    applicationPaymentHistory:
      "/organizer/events/$eventId/applications/$applicationId/payment-history",
    applicationTransport: "/organizer/events/$eventId/applications/$applicationId/transport",
    applicationArrangements: "/organizer/events/$eventId/applications/$applicationId/arrangements",
    organizers: "/organizer/organizers",
    organization: "/organizer/organization",
    account: "/organizer/account",
  },

  admin: {
    fees: "/admin/fees",
    organizations: "/admin/organizations",
    organization: "/admin/organizations/$organizationId",
  },

  participant: {
    login: "/participant/login",
    magicLink: "/participant/magic-link",
    setPassword: "/participant/set-password",
    applications: "/participant",
    application: "/participant/applications/$applicationId",
    editApplication: "/participant/applications/$applicationId/edit",
    applicationMeals: "/participant/applications/$applicationId/meals",
    applicationHealth: "/participant/applications/$applicationId/health",
    applicationProgram: "/participant/applications/$applicationId/program",
    applicationTransport: "/participant/applications/$applicationId/transport",
    board: "/participant/board",
    boardPost: "/participant/board/$postId",
    account: "/participant/account",
  },
} as const
