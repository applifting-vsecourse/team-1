export function MobileTransactionLabel({ children }: { children: string }) {
  return <span className="block text-muted-foreground md:hidden">{children}</span>
}
