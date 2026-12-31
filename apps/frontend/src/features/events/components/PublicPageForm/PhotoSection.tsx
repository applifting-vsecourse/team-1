import { useTranslation } from "react-i18next"

import { UploadField } from "@/components/molecules/UploadField"

import { EVENT_PHOTO } from "@/features/events/api/events"
import type { useEventPhoto } from "@/features/events/components/PublicPageForm/hooks/useEventPhoto"

/** The photo of the event. It is sent as soon as it is chosen, without the save button. */
export function PhotoSection({
  fileName,
  photo,
}: {
  fileName: string | null
  photo: ReturnType<typeof useEventPhoto>
}) {
  const { t } = useTranslation("events")
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-6">
      <h4 className="text-base font-semibold tracking-tight">{t("publicPage.photoTitle")}</h4>
      <UploadField
        title={t(fileName ? "publicPage.upload.doneTitle" : "publicPage.upload.idleTitle")}
        description={fileName ?? undefined}
        buttonLabel={t("publicPage.upload.button")}
        note={t("publicPage.upload.limit")}
        removeLabel={fileName ? t("publicPage.upload.remove") : undefined}
        onRemove={fileName ? () => photo.remove() : undefined}
        previewUrl={photo.url}
        uploadLabel={photo.isUploading ? t("publicPage.upload.uploading") : undefined}
        uploadFraction={photo.uploadFraction}
        error={photo.error}
        accept={EVENT_PHOTO.types.join(",")}
        isDisabled={photo.isUploading || photo.isRemoving}
        onSelect={photo.select}
      />
    </section>
  )
}
