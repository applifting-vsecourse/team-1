set -e
. /tmp/claude-1000/s/317908611129/scratchpad/eo/x.sh
S=$O/cp.tsx; cp CapacityPage.tsx $S
m EO/CapacityPage RT/-CapacityPage
D=Capacity; mkdir -p $D
l(){ grep -n -- "$1" $S | sed -n "${2:-1}p" | cut -d: -f1; }
echo 'export const GENDERS = ["FEMALE", "MALE"] as const' > $D/constants.ts
cut_ $S $(l '^function ManageRooms') $(($(l '^/\*\* "48')-1)) | sed 's/^function/export function/' > $D/ManageRoomsButton.tsx
cut_ $S $(l '^/\*\* "48') $(($(l '^export function TermList')-1)) | sed 's/^function Filled/export function FilledBeds/' > $D/FilledBeds.tsx
cut_ $S $(l '^export function TermList') $(($(l '^/\*\* A cell')-1)) > $D/TermList.tsx
cut_ $S $(l '^/\*\* A cell') $(($(l 'detail termínu · nad')-1)) | sed 's/^function Cell/export function TermListCell/' > $D/TermListCell.tsx
cut_ $S $(l 'detail termínu · nad') $(($(l '^function freeText')-1)) | sed 's/^function/export function/' > $D/TermDetail.tsx
cut_ $S $(l '^/\*\* A figure of') 9999 | sed 's/^function/export function/' > $D/MetricCard.tsx
RT="$RT" python3 - <<'PY'
import os,re
p=os.environ['RT']+'/-CapacityPage.tsx'; s=open(p).read()
s=s[:s.index('\nfunction ManageRoomsButton')].replace('const GENDERS = ["FEMALE", "MALE"] as const\n\n',''); open(p,'w').write(s)
D='Capacity/'
s=open(D+'TermList.tsx').read()
s=s.replace('<Cell','<TermListCell').replace('</Cell>','</TermListCell>').replace('<Filled','<FilledBeds')
a=s.index('              {/* The term'); b=s.index('            </li>')
row=s[a:b]
s=s[:a]+'<TermListRow eventId={eventId} term={term} isGendered={isGendered} columns={columns} />\n'+s[b:]
open(D+'TermList.tsx','w').write(s)
c=re.search(r'\{/\* (.*?) \*/\}\n',row); row=row[c.end():]
open(D+'TermListRow.tsx','w').write('''/** A term of the list: its beds taken (by gender when its rooms are gendered) and its waitlist. */
export function TermListRow({
  eventId,
  term,
  isGendered,
  columns,
}: {
  eventId: string
  term: TermOccupancy
  /** The list has the women / men columns: any of its terms is gendered. */
  isGendered: boolean
  columns: string
}) {
  const { t } = useTranslation("eventOverview")
  return (
    // '''+c.group(1)+'\n'+row+'  )\n}\n')
s=open(D+'TermDetail.tsx').read()
s=s.replace('freeText(term, t)','t("capacity.freePlaces", { count: Math.max(0, term.free) })')
a=s.index('        <Alert\n'); b=s.index('      ) : null}\n      {byGender && (isWomen')
al=s[a:b]
s=s[:a]+'<CapacityIncreaseAlert increase={increase} figures={changedFigures} />\n'+s[b:]
open(D+'TermDetail.tsx','w').write(s)
open(D+'CapacityIncreaseAlert.tsx','w').write('''/** What the beds just added in the rooms changed in the term. */
export function CapacityIncreaseAlert({
  increase,
  figures,
}: {
  increase: RoomCapacityIncrease
  /** The figures of the gender the beds were added to. */
  figures: OccupancyFigures
}) {
  const { t } = useTranslation("eventOverview")
  return (
'''+al.replace('changedFigures','figures')+'  )\n}\n')
PY
fix $D/*.tsx "$RT/-CapacityPage.tsx"
