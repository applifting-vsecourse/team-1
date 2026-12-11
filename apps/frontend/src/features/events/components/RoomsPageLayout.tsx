import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { SectionHeader } from "@/components/molecules/SectionHeader"

import type { RoomsView } from "@/features/events/lib/rooms-search"

import { RoomsViewToolbar, type RoomsViewToolbarProps } from "./RoomsViewToolbar"

export function RoomsPageLayout({
  view,
  toolbar,
  children,
}: {
  view: RoomsView
  toolbar: RoomsViewToolbarProps | undefined
  children: ReactNode
}) {
  const { t } = useTranslation("events")
  const title =
    view === "nightly"
      ? "nightlyOccupancy.title"
      : view === "wishes"
        ? "roomWishes.title"
        : "rooms.title"
  return (
    <div className="flex flex-col gap-6">
      <Seo title={t(title)} />
      <SectionHeader
        isTitleHidden
        title={t("rooms.title")}
      />
      {toolbar ? <RoomsViewToolbar {...toolbar} /> : null}
      {children}
    </div>
  )
}
