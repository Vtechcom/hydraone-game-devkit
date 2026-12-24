import type { ContentfulStatusCode } from 'hono/utils/http-status'

/** An error that is safe to show to the client as `{ error: { code, message } }`. */
export class ApiError extends Error {
  readonly status: ContentfulStatusCode
  readonly code: string

  constructor(status: ContentfulStatusCode, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** What Cloudflare throws once a daily allowance of Durable Objects on the Free plan is used up. */
export const isDailyLimit = (error: unknown): boolean =>
  /Exceeded allowed .+ in Durable Objects free tier/i.test((error as Error | undefined)?.message ?? '')

export const dailyLimit = () =>
  new ApiError(503, 'DAILY_LIMIT', 'This game has used its free visits for today. Try again after 00:00 UTC.')
