import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"

import { AdminFeesPage } from "@/features/admin-fees/components/AdminFeesPage"

export const Route = createFileRoute("/admin/_app/fees")({
  component: AdminFees,
})

function AdminFees() {
  const { t } = useTranslation("adminFees")
  return (
    <>
      <Seo title={t("title")} />
      <AdminFeesPage />
    </>
  )
}
