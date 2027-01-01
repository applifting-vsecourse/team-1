import type { QueryFunctionContext } from "@tanstack/react-query"

import { apiErrorCode, HTTPError } from "@/lib/api-client"

export async function readPaymentData<T>(
  { client, queryKey }: QueryFunctionContext,
  read: () => Promise<T>,
) {
  try {
    return await read()
  } catch (error) {
    // A later network failure must not bring back data we no longer have permission to read.
    // Removing the query here would make its screen ask again at once.
    if (
      apiErrorCode(error) === "FORBIDDEN" ||
      (error instanceof HTTPError && [401, 403].includes(error.response.status))
    ) {
      client
        .getQueryCache()
        .find({ queryKey, exact: true })
        ?.setState({ data: undefined, status: "pending" })
    }
    throw error
  }
}
