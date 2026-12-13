import "@/lib/zod-config"

import { StrictMode } from "react"
import { reactErrorHandler } from "@sentry/react"
import ReactDOM from "react-dom/client"

import "@/i18n"

import { installGlobalErrorHandlers } from "@/app/globalErrorHandlers"
import { Providers } from "@/app/Providers"
import { RootErrorBoundary } from "@/app/RootErrorBoundary"
import { router } from "@/app/router"
import { initSentry } from "@/config/sentry"
import { initChunkReload } from "@/lib/chunk-reload"

const rootElement = document.getElementById("root")!

// The entry file carries a content hash that changes whenever the chunks it loads do.
initChunkReload(import.meta.url)
initSentry(router)
installGlobalErrorHandlers()

if (!rootElement.innerHTML) {
  // React's errors go to Sentry too: caught by an error boundary (the router's error
  // page, RootErrorBoundary) or not caught at all. The error pages still log them.
  ReactDOM.createRoot(rootElement, {
    onUncaughtError: reactErrorHandler((error) => console.error(error)),
    onCaughtError: reactErrorHandler(),
    onRecoverableError: reactErrorHandler(),
  }).render(
    <StrictMode>
      <RootErrorBoundary>
        <Providers />
      </RootErrorBoundary>
    </StrictMode>,
  )
}
