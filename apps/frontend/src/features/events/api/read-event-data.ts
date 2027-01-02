import type { QueryFunctionContext } from "@tanstack/react-query"

import { isForbidden } from "@/lib/api-client"

export async function readEventData<T>(
  { client, queryKey, signal }: QueryFunctionContext,
  request: Promise<T>,
): Promise<T> {
  try {
    return await request
  } catch (error) {
    // A later outage replaces the 403. Drop the data now, keeping observers and their retry.
    if (!signal.aborted && isForbidden(error)) {
      client
        .getQueryCache()
        .find({ queryKey, exact: true })
        ?.setState({ data: undefined, status: "pending" })
    }
    throw error
  }
}
