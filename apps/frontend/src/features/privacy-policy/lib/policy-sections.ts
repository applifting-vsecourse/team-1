export const POLICY_SECTIONS = [
  {
    title: "sections.roles.title",
    bullets: [
      "sections.roles.bullets.organization",
      "sections.roles.bullets.processor",
      "sections.roles.bullets.controller",
    ],
  },
  {
    title: "sections.purpose.title",
    bullets: ["sections.purpose.bullets.applicants", "sections.purpose.bullets.organizers"],
  },
  { title: "sections.access.title", paragraph: "sections.access.paragraph" },
  { title: "sections.rights.title", paragraph: "sections.rights.paragraph" },
  { title: "sections.contact.title", paragraph: "sections.contact.paragraph" },
  { title: "sections.changes.title", paragraph: "sections.changes.paragraph" },
] as const
