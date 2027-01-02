---
paths:
  - "apps/frontend/**"
  - "DESIGN.md"
---

## Frontend structure

- Shared components follow atomic design: `components/{atoms,molecules,organisms,templates,pages}`, plus vendored shadcn in `components/ui`. A layer imports only from lower layers; `components/` never imports from `features/`. ESLint enforces both. Details: [`apps/frontend/src/components/README.md`](../../apps/frontend/src/components/README.md).
- Domain code lives in `features/<feature>/{api,hooks,components,lib}`. Features don't import from each other.
- Route files in `src/routes/` own the page: load data and compose the blocks the feature exports (see „Component size and structure“). All paths are in `src/app/routes.ts` (`ROUTES`).
- Imports use the `@/` alias; relative imports only for siblings.
- Every server payload is parsed with a zod schema in `features/<feature>/api/`.
- The session user carries `accountType` and `mustSetPassword`. Area layouts guard with `requireAccount` in `beforeLoad`; a wrong account type throws `ForbiddenError` and renders the 403 page.

## Component size and structure

The rules below apply to new code and to a component when a story next changes it; nobody splits untouched files just to follow them. ESLint raises the length as a warning (`max-lines-per-function`) and the review asks the question; a second component in a file is an error (`react/no-multi-comp`).

- **A component or hook body rarely goes over 100 lines.** Past ~100 lines ask what it is responsible for and split it, in this order ([playbook: General Principles](https://applifting.github.io/frontend-playbook/getting-started/general-principles/), [Pure Functions](https://applifting.github.io/frontend-playbook/coding-patterns/pure-functions/)):
  1. derived values and helpers → pure functions outside the component (in `lib/`, with a unit test),
  2. mutations and state → a hook in `hooks/` (like [`useAddQuack`](https://github.com/Applifting/edu-template/blob/main/apps/frontend/src/features/quack/hooks/useAddQuack.ts) in the template),
  3. each visual part, and every piece of markup kept in a variable → its own component.
- **The route owns the page.** A route in `src/routes/` renders the page and composes the blocks its feature exports (`ApplicationsTable`, `ApplicationCards`, `BulkSelectionBar`); a feature doesn't hold a whole `*Page.tsx` screen that one route only renders. A screen that serves several routes can stay in the feature. Existing screens move when a story next changes them ([playbook: Pages & Routes](https://applifting.github.io/frontend-playbook/project-structure/pages-routes/)).
- **One component per file, named after it.** A helper component used by one other stays in that component's folder, in its own file.
- **A feature with more than ten components gets folders.** Each component that has its own sub-components, hooks, helpers or constants gets a folder named after it that mirrors a feature (`ApplicationList/ApplicationList.tsx`, `hooks/`, `lib/`, `constants.ts`); a component without its own helpers stays flat. Code used by one component stays in its folder and moves up when a second one needs it. At most about two levels deep; import files directly, no `index.ts` barrels ([Colocation](https://kentcdodds.com/blog/colocation)).

## UI controls come from the kit

Need a control that isn't in `src/components/ui/`? Add it with `pnpm dlx shadcn@latest add <name>` — don't hand-roll one in a feature folder, even where a native input would do the job. One accessibility implementation to reason about beats a per-control judgement call.

The CLI puts soft shadows (`shadow-xs`/`shadow-sm`/`shadow-md`) and grey borders on its components. [`DESIGN.md`](../../DESIGN.md) has no soft shadows: give the new control the ink edge (`border-border-strong`), `lift` if it is pressed, and the hard shadow only where DESIGN.md („Surfaces“) lists it.

The CLI also has two habits to undo after every `add`: it imports `cn` from the npm package `cn` (rewrite to `import { cn } from "@/lib/utils"`) and adds `cn` to `apps/frontend/package.json` (remove it and restore `pnpm-lock.yaml` from `main`).

## UI follows Figma — don't invent

Screens are designed before they are built, and the frames are linked in the story's issue ("HF wireframy" first, "LF wireframy" only when there is no hi-fi). Build what is drawn:

- **Open the frames before writing UI.** Use the Figma MCP — load the `figma:figma-design-to-code` skill, then `get_design_context` for each linked node (mobile 360 px _and_ desktop). Take structure, order of sections, control types, sizes, copy and every drawn state (default, error, sending, empty, invalid link…) from the frames. The returned code is a reference to adapt to our components and tokens, never to paste.
- **Don't invent.** No extra elements, copy, states or layout that the design doesn't show, and don't swap a drawn control for one you prefer (a select stays a select). If something is missing from the design — a state, an error text, where a field goes — stop and ask the designer / tech lead; leave it out meanwhile and say so in the PR.
- **Copy:** the Czech text from Figma goes in verbatim; the English text is a translation of it. Texts the design doesn't contain are not made up — see above.
- **Reuse before restyle:** colours, radii and fonts are already tokens in `global.css`; controls come from `components/ui`, shared pieces from `components/atoms|molecules`. Don't re-draw what the kit has, and don't hardcode what a token has.
- **Figma vs. [`DESIGN.md`](../../DESIGN.md) / the kit:** when they disagree (a card that isn't a list item, a size or width off the scale) build the frame, and list every such case in the PR — the tech lead decides whether the rule or the design changes ([PROJEKT.md, section 8](../../docs/PROJEKT.md)). Never silently pick the rule.
- **Mark the source.** The main component of each screen or block carries a comment with the frame name and node URL, so reviewers and the design agent find the spec in the code:
  ```tsx
  // Figma (Design system): V07a Dva účastníci · https://www.figma.com/design/<file>/<name>?node-id=12666-2708
  ```
- **Check before the PR.** Run `@design-reviewer US-<n>` (Claude Code, needs the Figma MCP) on the branch, fix every `MISMATCH`, `EXTRA` and `MISSING`, and paste what remains — plus every `CONFLICT` — into the PR under "Odchylky od Figmy". No Figma access? Say so in the PR instead of guessing the design.

The AI review (`@reviewer`) can't open Figma; it only checks that new UI carries the `Figma:` comment and reminds you to run `@design-reviewer`.

## Query keys

- Every feature builds its TanStack Query keys with a key factory in its `api/` folder (`<name>Keys`, e.g. `overviewKeys` in `features/event-overview/api/queryKeys.ts`): functions returning `as const` arrays, each level spreading its parent. `queryOptions`, `invalidateQueries`, `setQueryData` and `removeQueries` take keys only from a factory — never a hand-written array like `["eventOverview"]` (a test may spell a key out to check what the code invalidates).
- Keys that more than one feature reads or invalidates live in [`apps/frontend/src/lib/queryKeys.ts`](../../apps/frontend/src/lib/queryKeys.ts) (features may not import each other): `eventKeys`, `participantKeys`, `organizerKeys`, `applicationKeys`, `eventOverviewKeys`, `notificationKeys`; the session key is in `lib/auth-keys.ts`. A feature's factory extends these roots.
- Everything loaded for one organizer event sits under `eventKeys.detail(eventId)`, so one invalidation refreshes the event, its rooms, occupancy, program, transport, costs and meals. Don't start a second root for event data.
