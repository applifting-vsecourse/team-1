import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import {
  NOTIFICATION_KINDS,
  type AppNotification,
} from "@/features/notifications/api/notifications"
import { composeNotification } from "@/features/notifications/lib/compose"

const base = (kind: AppNotification["kind"]): AppNotification => ({
  id: "n1",
  type: kind.startsWith("PAYMENT")
    ? "PAYMENT"
    : kind.startsWith("BOARD")
      ? "BOARD"
      : kind.startsWith("REQUEST") || kind === "TRANSPORT_REMOVED" || kind === "APPLICATION_EDITED"
        ? "REQUEST"
        : "STATUS_CHANGED",
  kind,
  applicationId: "a1",
  params: {
    eventName: "Letní kemp Lipno 2027",
    participantName: "Adam Dvořák",
    termStartsOn: "2027-07-12",
    termEndsOn: "2027-07-18",
    amountCzk: 500,
    owedCzk: 4400,
    fromStatus: "WAITLISTED",
    toStatus: "CONFIRMED",
    postTitle: "Změna programu",
  },
  createdAt: "2027-03-11T09:32:00.000Z",
  readAt: null,
})

const compose = (kind: AppNotification["kind"], language: "en" | "cs") =>
  composeNotification(base(kind), i18n.getFixedT(language, "notifications"), language)

describe("composeNotification", () => {
  it("identifies own transport and named rides in both languages", () => {
    const notice = base("TRANSPORT_REMOVED")
    const unnamed = compose("TRANSPORT_REMOVED", "cs")
    expect(unnamed.title).toContain("vlastní doprava")
    expect(unnamed.note).toBeUndefined()
    expect(unnamed.context).toBe("12.–18. 7. 2027 · Letní kemp Lipno 2027")
    expect(compose("TRANSPORT_REMOVED", "en").title).toContain("own transport")
    notice.params.transportName = "Bus Praha"
    notice.params.termName = "Lezení"
    for (const language of ["cs", "en"] as const) {
      const text = composeNotification(notice, i18n.getFixedT(language, "notifications"), language)
      expect(text.title).toContain("Bus Praha")
      expect(text.note).toBeUndefined()
      expect(text.participant).toBe("Adam Dvořák")
      expect(text.context).toContain("2027 · Lezení · Letní kemp Lipno 2027")
    }
  })

  it.each([
    ["cs", "Odjezd: Praha · 12. 7. 2027 8:30"],
    ["en", "Departure: Praha · 12 Jul 2027, 08:30"],
  ] as const)("identifies namesakes and departures in %s", (language, departure) => {
    const notice = base("TRANSPORT_REMOVED")
    const t = i18n.getFixedT(language, "notifications")
    notice.params = {
      ...notice.params,
      applicationCode: "LKL-0048",
      transportName: "Bus",
      departurePlace: "Praha",
      departureAt: new Date(2027, 6, 12, 8, 30).toISOString(),
    }
    const first = composeNotification(notice, t, language)
    expect(first.participant).toBe("Adam Dvořák (LKL-0048)")
    expect(first.note).toBe(departure)

    notice.params.applicationCode = "LKL-0049"
    notice.params.departureAt = new Date(2027, 6, 12, 9, 15).toISOString()
    const second = composeNotification(notice, t, language)
    expect(second.participant).toBe("Adam Dvořák (LKL-0049)")
    expect(second.note).toMatch(/9:15$/)
  })

  it("localizes the number of an otherwise indistinguishable term", () => {
    const notice = base("TRANSPORT_REMOVED")
    notice.params.termNumber = 7
    expect(composeNotification(notice, i18n.getFixedT("cs", "notifications"), "cs").context).toBe(
      "12.–18. 7. 2027 · Termín\u00a07 · Letní kemp Lipno 2027",
    )
    expect(composeNotification(notice, i18n.getFixedT("en", "notifications"), "en").context).toBe(
      "12–18 Jul 2027 · Term\u00a07 · Letní kemp Lipno 2027",
    )
  })

  it("distinguishes a parallel term's number from a name that looks like a number", () => {
    const notice = base("TRANSPORT_REMOVED")
    notice.params.termNumber = 9
    notice.params.termName = "Termín 7"
    expect(
      composeNotification(notice, i18n.getFixedT("cs", "notifications"), "cs").context,
    ).toContain("Termín\u00a09 „Termín 7“")
    expect(
      composeNotification(notice, i18n.getFixedT("en", "notifications"), "en").context,
    ).toContain("Term\u00a09 “Termín 7”")
  })

  it("names the post and the event of a board notification", () => {
    const notification = {
      ...base("BOARD_POST_PUBLISHED"),
      params: {
        eventName: "Letní kemp Lipno 2027",
        participantName: "Adam Dvořák",
        postId: "p1",
        postTitle: "Změna programu",
      },
    }
    const text = composeNotification(notification, i18n.getFixedT("cs", "notifications"), "cs")
    expect(text).toMatchObject({
      title: "Nový příspěvek na nástěnce",
      participant: "Změna programu",
      context: "Letní kemp Lipno 2027",
    })
  })

  it("tells that the organizer cancelled the term, in both languages", () => {
    expect(compose("TERM_CANCELLED", "cs").title).toBe(
      "Organizátor zrušil termín akce, přihláška v něm je zrušená",
    )
    expect(compose("TERM_CANCELLED", "en").title).toBe(
      "The organizer cancelled the event term, the application for it is cancelled",
    )
  })

  it("separates who and where", () => {
    expect(compose("CONFIRMED", "cs")).toMatchObject({
      title: "Přihláška byla potvrzena",
      participant: "Adam Dvořák",
      context: "12.–18. 7. 2027 · Letní kemp Lipno 2027",
    })
  })

  it("tells a substitute who got a place from one who was confirmed straight away", () => {
    const fromWaitlist = compose("CONFIRMED_FROM_WAITLIST", "cs")
    const confirmed = compose("CONFIRMED", "cs")

    expect(fromWaitlist.title).toBe("Uvolnilo se místo, účast je potvrzená")
    expect(fromWaitlist.title).not.toBe(confirmed.title)
    expect(compose("WAITLISTED", "cs").title).toBe("Jste náhradník")
  })

  it("tells a substitute in English too", () => {
    expect(compose("WAITLISTED", "en").title).toBe("You are a substitute")
  })

  it("shows a payment with the amount and what is still owed", () => {
    const text = compose("PAYMENT_RECORDED", "cs")

    expect(text.title).toMatch(/^Přijatá platba 500\s+Kč$/)
    expect(text.note).toMatch(/^Zbývá zaplatit: 4\s400\s+Kč$/)
  })

  it("formats the time of the notification", () => {
    expect(compose("CONFIRMED", "cs").time).toMatch(/^\d{1,2}\. \d{1,2}\. 2027 · \d{2}:\d{2}$/)
  })

  it("shows an application edit without inventing a term", () => {
    const notice = base("APPLICATION_EDITED")
    delete notice.params.termStartsOn
    delete notice.params.termEndsOn
    expect(composeNotification(notice, i18n.getFixedT("cs", "notifications"), "cs")).toMatchObject({
      title: "Přihlašovatel upravil přihlášku",
      context: "Letní kemp Lipno 2027",
    })
  })

  it("names the event once and shows the undelivered count in both languages", () => {
    const delivery: AppNotification = {
      ...base("EMAIL_DELIVERY_ISSUE"),
      type: "EMAIL_DELIVERY",
      applicationId: null,
      params: { eventName: "Letní tábor", eventId: "e2", participantName: "", count: 30 },
    }
    const text = composeNotification(delivery, i18n.getFixedT("cs", "notifications"), "cs")
    expect(text).toMatchObject({
      title: "Letní tábor · Nedoručené e-maily: 30",
      participant: "",
      context: "",
    })
    expect(composeNotification(delivery, i18n.getFixedT("en", "notifications"), "en").title).toBe(
      "Letní tábor · Undelivered emails: 30",
    )
  })

  it.each(NOTIFICATION_KINDS.filter((kind) => kind !== "EMAIL_DELIVERY_ISSUE"))(
    "has a title and a context for %s in both languages",
    (kind) => {
      for (const language of ["en", "cs"] as const) {
        const { title, participant, context } = compose(kind, language)
        expect(title).not.toMatch(/^title\.|\{\{/)
        expect(title.length).toBeGreaterThan(0)
        expect(participant).toBe(kind === "BOARD_POST_PUBLISHED" ? "Změna programu" : "Adam Dvořák")
        expect(context).toContain("Letní kemp Lipno 2027")
      }
    },
  )
})
