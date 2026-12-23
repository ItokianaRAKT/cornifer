import type { MiddlewareHandler } from 'hono'

/** Fixed window shared by every caller: the server is local and single-user. */
export function rateLimit(max: number, windowMs: number): MiddlewareHandler {
  let count = 0
  let resetAt = 0
  return async (c, next) => {
    const now = Date.now()
    if (now >= resetAt) {
      count = 0
      resetAt = now + windowMs
    }
    if (++count > max) {
      c.header('Retry-After', String(Math.ceil((resetAt - now) / 1000)))
      return c.json({ error: 'Trop de scans, réessayez dans un instant.' }, 429)
    }
    await next()
  }
}
