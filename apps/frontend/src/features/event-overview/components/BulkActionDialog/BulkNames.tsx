/** The names of the selected applications, one per line, scrolling when there are many. */
export function BulkNames({ names }: { names: string[] }) {
  return (
    <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
      {names.map((name, index) => (
        <li key={`${name}-${index}`}>{name}</li>
      ))}
    </ul>
  )
}
