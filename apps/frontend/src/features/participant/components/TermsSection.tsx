import { useState } from "react"
import { useTranslation } from "react-i18next"

import { ExpandableRow } from "@/components/molecules/ExpandableRow"
import { PageSection } from "@/components/molecules/PageSection"
import { RowList } from "@/components/molecules/RowList"
import { termDates, termName, termTitle } from "@/lib/term-label"

import type { MyApplication } from "@/features/participant/api/applications"
import { ChangeRequestNotice } from "@/features/participant/components/ChangeRequestNotice/ChangeRequestNotice"
import { ParticipantTermActions } from "@/features/participant/components/ParticipantTermActions"
import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"
import { ParticipantTermChange } from "@/features/participant/components/ParticipantTermChange/ParticipantTermChange"
import { TermDetails } from "@/features/participant/components/TermDetails"
import { TermStatusBadge } from "@/features/participant/components/TermStatusBadge"

/**
 * „Termíny“: one row per term whatever their number — name and dates, the status and a chevron
 * that opens the room, transport, wishes and stay of that term. Changing and cancelling stay at
 * the heading.
 */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271, rozbalené: 28130-15493 / 28130-16023)
export function TermsSection({ application }: { application: MyApplication }) {
  const { t } = useTranslation("participant")
  const [changeMode, setChangeMode] = useState<ChangeMode | null>(null)

  return (
    <PageSection
      id="terms"
      title={t("detail.sections.terms")}
      actions={
        <ParticipantTermActions
          application={application}
          onStart={setChangeMode}
        />
      }
    >
      <ChangeRequestNotice
        applicationId={application.id}
        terms={application.terms}
      />
      <RowList>
        {application.terms.map((term) => (
          <ExpandableRow
            key={term.termId}
            title={termTitle(term)}
            description={termName(term) ? termDates(term) : undefined}
            status={<TermStatusBadge term={term} />}
          >
            <TermDetails
              application={application}
              term={term}
            />
          </ExpandableRow>
        ))}
      </RowList>
      {changeMode ? (
        <ParticipantTermChange
          application={application}
          mode={changeMode}
          onClose={() => setChangeMode(null)}
        />
      ) : null}
    </PageSection>
  )
}
