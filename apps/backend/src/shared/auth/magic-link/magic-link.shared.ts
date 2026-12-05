/* Pure parts of the magic link — kept apart from the plugin so unit tests don't load the e-mail templates. */

import { createHash } from "node:crypto"
import { Locale, toLocale } from "@/core/email/locale"

/** Magic links are valid for 7 days (docs/PROJEKT.md, section 9). */
export const MAGIC_LINK_TTL_SECONDS = 7 * 24 * 60 * 60

/**
 * `verification.identifier` of a magic-link token. The plugin stores the token hashed
 * (`storeToken: "hashed"`), so a leaked table holds no working link: better-auth (≥ 1.7.7) writes
 * `magic-link:` + the SHA-256 of the token in base64url without padding.
 */
export const magicLinkIdentifier = (token: string): string =>
  `magic-link:${createHash("sha256").update(token).digest("base64url")}`

/**
 * Hands the link to whoever asked for it instead of e-mailing it: the
 * confirmation e-mail (US-56) embeds the link itself. `null` means "no link
 * issued" (not a participant account).
 */
type LinkListener = (url: string | null) => void
const listeners = new Map<string, LinkListener>()

export const magicLinkCapture = {
  expect(requestId: string, listener: LinkListener): void {
    listeners.set(requestId, listener)
  },
  forget(requestId: string): void {
    listeners.delete(requestId)
  },
  /** Gives the result to the waiting caller; false when nobody waits (e-mail it instead). */
  publish(requestId: string | null, url: string | null): boolean {
    const listener = requestId ? listeners.get(requestId) : undefined
    listener?.(url)
    return listener !== undefined
  },
}

/** The link goes to a page of the frontend, not straight to the verify endpoint:
 * mail scanners open links with GET and would burn the one-time token before
 * the participant clicks. The page asks for the verify call after a click. */
export const magicLinkLandingUrl = (frontendUrl: string, token: string): string => {
  const url = new URL(`${frontendUrl}/participant/magic-link`)
  url.searchParams.set("token", token)
  return url.toString()
}

/**
 * Language of the stand-alone magic-link e-mail: the UI language at the moment
 * of the request, sent by the frontend as `metadata.locale`. Anything missing
 * or unsupported falls back to English — never an error.
 */
export const magicLinkLocale = (metadata: Record<string, unknown> | undefined): Locale =>
  toLocale(metadata?.locale)
