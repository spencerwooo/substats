import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import worker from '../dist/index.mjs'

const originalFetch = globalThis.fetch
const originalCaches = globalThis.caches
const originalNow = Date.now
afterEach(() => {
  globalThis.fetch = originalFetch
  globalThis.caches = originalCaches
  Date.now = originalNow
})

function mock(...responses) {
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(url), init })
    const next = responses.shift()
    if (next instanceof Error) throw next
    if (next instanceof Response) return next
    return Response.json(next)
  }
  return calls
}

async function request(path, env = {}, method = 'GET') {
  const pending = []
  const response = await worker.fetch(
    new Request(`https://substats.example/stats/${path}`, { method }),
    { ENVIRONMENT: 'dev', ...env },
    { waitUntil: p => pending.push(p) },
  )
  await Promise.all(pending)
  return response
}

async function stats(path, env) {
  const response = await request(path, env)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
  return response.json()
}

test('homepage routes keep the old response shape and do not call unnecessary fallbacks', async () => {
  const calls = mock(
    { url_token: 'user', follower_count: 12 },
    { code: 0, data: { mid: 123, following: 999, follower: 0 } },
    { followers: 45 },
    { code: 200, profile: { follows: 22, followeds: 9 } },
  )
  for (const [source, key, count] of [
    ['zhihu', 'user', 12],
    ['bilibili', '123', 0],
    ['github', 'dev', 45],
    ['neteasemusic', '98', 9],
  ]) {
    assert.deepEqual(await stats(`${source}/${key}`), {
      source,
      key,
      count,
      failed: false,
    })
  }
  assert.equal(calls.length, 4)
  assert.ok(calls.every(c => c.init.signal instanceof AbortSignal))
})

test('Zhihu falls back to a numeric public badge, never a badge error', async () => {
  const calls = mock(new Response('denied', { status: 403 }), { value: '2959' })
  assert.equal((await stats('zhihu/a-b')).count, 2959)
  assert.equal(calls[1].url.hostname, 'img.shields.io')
  assert.equal(calls[1].url.searchParams.get('url'), calls[0].url.href)
  assert.equal(calls[1].url.searchParams.get('query'), '$.follower_count')
  mock(new Response('<html>challenge</html>'), { value: 'invalid' })
  assert.equal((await stats('zhihu/a-b')).failed, true)
})

test('Bilibili tries the live profile then a badge, checking account IDs', async () => {
  const calls = mock(new Response('<html>'), {
    code: 0,
    data: { info: { uid: 42 }, follower_num: 123 },
  })
  assert.equal((await stats('bilibili/42')).count, 123)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].url.hostname, 'api.live.bilibili.com')
  mock(
    { code: 0, data: { mid: 123, follower: 8 } },
    { code: 0, data: { info: { uid: 10 }, follower_num: 77 } },
    { value: '1024' },
  )
  assert.equal((await stats('bilibili/42')).count, 1024)
  mock(
    { code: -1 },
    { code: 0, data: { info: { uid: 42 } } },
    { value: 'no result' },
  )
  assert.equal((await stats('bilibili/42')).failed, true)
})

test('invalid IDs and unsupported routes do not trigger upstream requests', async () => {
  const calls = mock()
  for (const path of [
    'bilibili/12%26a',
    'zhihu/a%2Fb',
    'twitter/a%3Fb',
    'telegram/a-b',
  ]) {
    assert.equal((await stats(path)).failed, true)
  }
  assert.equal((await request('unknown/abc')).status, 501)
  assert.equal((await request('%63onstructor/abc')).status, 501)
  assert.equal((await request('github/%xx')).status, 400)
  assert.equal((await request('common/foo')).status, 501)
  assert.equal((await request('common')).status, 400)
  assert.equal(calls.length, 0)
})

test('the catalog, preflight and not-found routes retain HTTP semantics', async () => {
  const catalog = await worker.fetch(
    new Request('https://example.org/stats'),
    {},
  )
  const names = await catalog.json()
  assert.ok(names.includes('common') && names.includes('zhihu'))
  const options = await request('github/name', {}, 'OPTIONS')
  assert.equal(options.status, 204)
  assert.match(options.headers.get('Access-Control-Allow-Methods'), /GET/)
  assert.equal((await request('github/name/more')).status, 404)
  assert.equal((await request('github/name', {}, 'POST')).status, 404)
})

test('malformed, missing, private and HTTP error counts are not reported as zero', async () => {
  for (const value of [
    null,
    -1,
    1.5,
    '',
    '**',
    'NaN',
    {},
    true,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    mock({ followers: value })
    const data = await stats('github/test')
    assert.equal(data.failed, true)
    assert.ok(!('count' in data))
  }
  mock(
    { code: 200, profile: {} },
    Response.json({ followers: 13 }, { status: 429 }),
    new Response('<html>secret</html>'),
  )
  assert.equal((await stats('neteasemusic/12')).failed, true)
  assert.match((await stats('github/test')).message, /429/)
  assert.doesNotMatch((await stats('github/test')).message, /secret/)
  mock({ data: { total_karma: -5 } })
  assert.equal((await stats('reddit/test')).count, -5)
})

test('Wikipedia checks the actual user rather than the array', async () => {
  mock(
    { query: { users: [{ editcount: 0 }] } },
    { query: { users: [{ missing: '', editcount: 0 }] } },
  )
  assert.equal((await stats('wikipediazh/User')).count, 0)
  assert.equal((await stats('wikipediazh/User')).failed, true)
})

test('Afdian distinguishes a hidden count from a real zero', async () => {
  const profile = monthly_fans => ({
    ec: 200,
    data: { user: { creator: { monthly_fans } } },
  })
  mock(profile('**'), profile(0))
  assert.equal((await stats('afdian/test')).failed, true)
  assert.equal((await stats('afdian/test')).count, 0)
})

test('Yuque supports public logins and numeric IDs; Twitter checks handle', async () => {
  const data = encodeURIComponent(
    JSON.stringify({
      user: { login: 'alice', followers_count: 45 },
      me: { followers_count: 5 },
    }),
  )
  mock(
    new Response(`window.appData = JSON.parse(decodeURIComponent("${data}"))`),
    { data: { count: 45 } },
    { code: 200, user: { screen_name: 'Alice', followers: 78 } },
    { code: 200, user: { screen_name: 'other', followers: 78 } },
  )
  assert.equal((await stats('yuque/alice')).count, 45)
  assert.equal((await stats('yuque/123')).count, 45)
  assert.equal((await stats('twitter/@alice')).count, 78)
  assert.equal((await stats('twitter/alice')).failed, true)
})

test('an X bearer token selects the official API without contacting a third party', async () => {
  const calls = mock({
    data: { username: 'alice', public_metrics: { followers_count: 72 } },
  })
  assert.equal(
    (await stats('twitter/alice', { X_BEARER_TOKEN: 'TOKEN' })).count,
    72,
  )
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url.hostname, 'api.x.com')
  assert.equal(calls[0].init.headers.Authorization, 'Bearer TOKEN')
  assert.equal(calls[0].init.redirect, 'manual')
})

test('public page counts distinguish rounded numbers, real zero and sign-in pages', async () => {
  const instagram = n =>
    new Response(
      `<meta property="og:url" content="https://www.instagram.com/user/"><meta property="og:description" content="${n} Followers, 3 Following">`,
    )
  mock(
    instagram('1.2M'),
    instagram('0'),
    new Response('<title>Sign in | Inoreader</title>1k followers'),
    new Response('1.5K followers'),
    new Response('<div class="tgme_page_extra">1 067 subscribers</div>'),
  )
  assert.deepEqual(await stats('instagram/user'), {
    source: 'instagram',
    key: 'user',
    count: 1200000,
    approximate: true,
    failed: false,
  })
  assert.equal((await stats('instagram/user')).count, 0)
  assert.equal((await stats('inoreader/feed')).failed, true)
  assert.equal((await stats('inoreader/feed')).count, 1500)
  assert.equal((await stats('telegram/user')).count, 1067)
})

test('keyed providers fail explicitly without credentials and never echo them', async () => {
  const calls = mock(
    new Error('URL containing TOKEN'),
    { errors: ['invalid TOKEN'] },
    { ok: 1, data: { user: { followers_count: 4 } } },
  )
  for (const path of ['unsplash/user', 'steamfriends/1', 'steamgames/1']) {
    assert.equal((await stats(path)).failed, true)
  }
  assert.equal(calls.length, 0)
  assert.doesNotMatch(
    (await stats('telegram/user', { TG_BOT_TOKEN: 'TOKEN' })).message,
    /TOKEN/,
  )
  assert.doesNotMatch(
    (await stats('unsplash/user', { UNSPLASH_ACCESS_TOKEN: 'TOKEN' })).message,
    /TOKEN/,
  )
  assert.equal((await stats('weibo/123', { WEIBO_COOKIE: 'TOKEN' })).count, 4)
  assert.ok(calls.every(c => c.init.redirect === 'manual'))
})

test('URL-encoded feed keys and string-valued common paths remain supported', async () => {
  const feed = 'https://example.org/feed?a=one&b=two'
  const calls = mock(
    { source: { subscribers: 8 } },
    { data: { feed: { followerCount: 2 } } },
    { items: [{ name: 'v2' }] },
    {},
  )
  assert.equal((await stats('feedly/' + encodeURIComponent(feed))).key, feed)
  assert.equal((await stats('feedspub/' + encodeURIComponent(feed))).count, 2)
  assert.equal(JSON.parse(calls[1].url.searchParams.get('variables')).id, feed)
  const path =
    'common/?endpoint=https%3A%2F%2Fexample.org&datapath=items.0.name'
  assert.equal((await stats(path)).count, 'v2')
  assert.equal((await stats(path)).failed, true)
})

test('production cache retains only successful snapshots, serves stale on failure and expires', async () => {
  const store = new Map()
  globalThis.caches = {
    default: {
      match: async key => store.get(key.url)?.clone(),
      put: async (key, response) => store.set(key.url, response),
    },
  }
  let now = Date.now()
  Date.now = () => now
  const env = { ENVIRONMENT: 'production' }
  const calls = mock({}, { followers: 5 }, {}, { followers: 7 }, {})
  const load = () => request('github/user', env)
  assert.equal((await load()).headers.get('Cache-Control'), 'no-store')
  assert.equal(store.size, 0)
  assert.equal((await load()).headers.get('CF-Cache-Status'), 'MISS')
  assert.equal((await load()).headers.get('CF-Cache-Status'), 'HIT')
  assert.equal(calls.length, 2)
  now += 301000
  const stale = await load()
  assert.equal(stale.headers.get('X-Substats-Stale'), 'true')
  assert.equal(Number(stale.headers.get('X-Substats-Saved-At')), now - 301000)
  assert.equal((await stale.json()).count, 5)
  assert.equal((await (await load()).json()).count, 7)
  now += 86400000
  assert.equal((await (await load()).json()).failed, true)
  assert.equal((await request('github/user', env, 'OPTIONS')).status, 204)
  assert.equal(calls.length, 5)

  const common = 'common?endpoint=https%3A%2F%2Fexample.org&datapath=version'
  mock({ version: 'v1' }, {})
  assert.equal((await stats(common, env)).count, 'v1')
  now += 301000
  assert.equal((await stats(common, env)).failed, true)
})
