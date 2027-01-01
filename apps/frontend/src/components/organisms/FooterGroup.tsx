import { Link } from "@tanstack/react-router"

import { FOOTER_LINK_CLASS } from "@/components/organisms/footerLinkClass"

export function FooterGroup({
  title,
  links,
}: {
  title: string
  links: { to: string; label: string }[]
}) {
  return (
    <nav
      aria-label={title}
      className="flex flex-col gap-3"
    >
      <p className="font-medium">{title}</p>
      <ul className="flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.to}>
            <Link
              to={link.to}
              className={FOOTER_LINK_CLASS}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
