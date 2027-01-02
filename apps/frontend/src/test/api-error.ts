import { HTTPError } from "@/lib/api-client"

/** The error the API client throws for a refused request, with the code from the response. */
export const apiError = (code: string, status = 409) =>
  Object.assign(
    new HTTPError(new Response(null, { status }), new Request("http://test"), {} as never),
    { code },
  )
