const FRESH_SECONDS = 300
const RETAIN_SECONDS = 86400
const SAVED_AT = 'X-Substats-Saved-At'

// Cache API doesn't implement stale-if-error. Keep one successful snapshot in
// the local edge cache and decide when to refresh it independently of its TTL.
export async function cachedStats(
  request: Request,
  context: ExecutionContext,
  load: () => Promise<Response>,
): Promise<Response> {
  const cache = caches.default
  const key = new Request(request.url)
  const publicProfile = /^\/stats\/[^/]+\/[^/]+\/?$/.test(
    new URL(request.url).pathname,
  )
  const ttl = publicProfile ? RETAIN_SECONDS : FRESH_SECONDS
  const cached = await cache.match(key).catch(() => undefined)
  const savedAt = Number(cached?.headers.get(SAVED_AT))
  const age = (Date.now() - savedAt) / 1000
  const usable = cached && savedAt > 0 && age >= 0 && age < ttl

  if (usable && age < FRESH_SECONDS) return serve(cached, 'HIT')
  const response = await load()
  if (!response.ok || response.headers.get('Cache-Control') === 'no-store') {
    if (usable && response.ok) return serve(cached, 'STALE')
    return response
  }

  const snapshot = response.clone()
  snapshot.headers.set('Cache-Control', `public, max-age=${ttl}`)
  snapshot.headers.set(SAVED_AT, String(Date.now()))
  context.waitUntil(cache.put(key, snapshot).catch(() => undefined))
  return serve(response, 'MISS')
}

function serve(response: Response, status: 'HIT' | 'MISS' | 'STALE') {
  const result = new Response(response.body, response)
  result.headers.set('CF-Cache-Status', status)
  result.headers.set('Cache-Control', 'max-age=0')
  if (status === 'STALE') {
    result.headers.set('X-Substats-Stale', 'true')
    result.headers.set(
      'Access-Control-Expose-Headers',
      `X-Substats-Stale, ${SAVED_AT}`,
    )
  }
  return result
}
