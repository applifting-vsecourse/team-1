import csAdminFees from "@/i18n/locales/cs/adminFees.json"
import csAdminOrganizations from "@/i18n/locales/cs/adminOrganizations.json"
import csApplicationForm from "@/i18n/locales/cs/applicationForm.json"
import csAuth from "@/i18n/locales/cs/auth.json"
import csBoard from "@/i18n/locales/cs/board.json"
import csCatalog from "@/i18n/locales/cs/catalog.json"
import csCommon from "@/i18n/locales/cs/common.json"
import csDocuments from "@/i18n/locales/cs/documents.json"
import csEconomics from "@/i18n/locales/cs/economics.json"
import csErrors from "@/i18n/locales/cs/errors.json"
import csEventOverview from "@/i18n/locales/cs/eventOverview.json"
import csEvents from "@/i18n/locales/cs/events.json"
import csHealth from "@/i18n/locales/cs/health.json"
import csLanding from "@/i18n/locales/cs/landing.json"
import csMeals from "@/i18n/locales/cs/meals.json"
import csNotifications from "@/i18n/locales/cs/notifications.json"
import csOrganizationSettings from "@/i18n/locales/cs/organizationSettings.json"
import csOrganizers from "@/i18n/locales/cs/organizers.json"
import csParticipant from "@/i18n/locales/cs/participant.json"
import csPricing from "@/i18n/locales/cs/pricing.json"
import csPrivacyPolicy from "@/i18n/locales/cs/privacyPolicy.json"
import csProgram from "@/i18n/locales/cs/program.json"
import csTeam from "@/i18n/locales/cs/team.json"
import csTransport from "@/i18n/locales/cs/transport.json"
import enAdminFees from "@/i18n/locales/en/adminFees.json"
import enAdminOrganizations from "@/i18n/locales/en/adminOrganizations.json"
import enApplicationForm from "@/i18n/locales/en/applicationForm.json"
import enAuth from "@/i18n/locales/en/auth.json"
import enBoard from "@/i18n/locales/en/board.json"
import enCatalog from "@/i18n/locales/en/catalog.json"
import enCommon from "@/i18n/locales/en/common.json"
import enDocuments from "@/i18n/locales/en/documents.json"
import enEconomics from "@/i18n/locales/en/economics.json"
import enErrors from "@/i18n/locales/en/errors.json"
import enEventOverview from "@/i18n/locales/en/eventOverview.json"
import enEvents from "@/i18n/locales/en/events.json"
import enHealth from "@/i18n/locales/en/health.json"
import enLanding from "@/i18n/locales/en/landing.json"
import enMeals from "@/i18n/locales/en/meals.json"
import enNotifications from "@/i18n/locales/en/notifications.json"
import enOrganizationSettings from "@/i18n/locales/en/organizationSettings.json"
import enOrganizers from "@/i18n/locales/en/organizers.json"
import enParticipant from "@/i18n/locales/en/participant.json"
import enPricing from "@/i18n/locales/en/pricing.json"
import enPrivacyPolicy from "@/i18n/locales/en/privacyPolicy.json"
import enProgram from "@/i18n/locales/en/program.json"
import enTeam from "@/i18n/locales/en/team.json"
import enTransport from "@/i18n/locales/en/transport.json"

// One namespace per feature folder, so parallel branches edit different files
// (docs/PROJEKT.md, section 8). English is the source of truth for the keys.
export const resources = {
  en: {
    common: enCommon,
    board: enBoard,
    catalog: enCatalog,
    errors: enErrors,
    documents: enDocuments,
    auth: enAuth,
    landing: enLanding,
    events: enEvents,
    organizationSettings: enOrganizationSettings,
    organizers: enOrganizers,
    applicationForm: enApplicationForm,
    participant: enParticipant,
    notifications: enNotifications,
    eventOverview: enEventOverview,
    meals: enMeals,
    health: enHealth,
    pricing: enPricing,
    privacyPolicy: enPrivacyPolicy,
    program: enProgram,
    team: enTeam,
    transport: enTransport,
    economics: enEconomics,
    adminFees: enAdminFees,
    adminOrganizations: enAdminOrganizations,
  },
  cs: {
    common: csCommon,
    board: csBoard,
    catalog: csCatalog,
    errors: csErrors,
    documents: csDocuments,
    auth: csAuth,
    landing: csLanding,
    events: csEvents,
    organizationSettings: csOrganizationSettings,
    organizers: csOrganizers,
    applicationForm: csApplicationForm,
    participant: csParticipant,
    notifications: csNotifications,
    eventOverview: csEventOverview,
    meals: csMeals,
    health: csHealth,
    pricing: csPricing,
    privacyPolicy: csPrivacyPolicy,
    program: csProgram,
    team: csTeam,
    transport: csTransport,
    economics: csEconomics,
    adminFees: csAdminFees,
    adminOrganizations: csAdminOrganizations,
  },
} as const

export const defaultNS = "common"
