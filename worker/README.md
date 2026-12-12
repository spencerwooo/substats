<div align="center">
  <img src="../docs/public/assets/icons/256.png" alt="substats-icon" width="100" />
  <p><strong><em>Worker - substats</em></strong></p>
</div>

## Details

- Uses Miniflare for a local Cloudflare Worker environment.
- Bindings (i.e., [variables and secrets](https://miniflare.dev/core/variables-secrets)) are defined in `.env`.
- A list of currently used secrets are defined in [`bindings.d.ts`](bindings.d.ts).

## Provider behavior

- Check `failed` before reading `count`. Missing or hidden counts are errors, not zero. Instagram and Inoreader include `approximate: true` for abbreviated public counts (e.g. `1.2M`). A sign-in page is not a result.
- Zhihu tries the public member endpoint. Bilibili tries relation statistics, then the live profile. If those requests fail, Shields.io is asked for a numeric badge for the same public profile URL. The badge may be cached and never receives credentials.
- Twitter uses the official X API if `X_BEARER_TOKEN` is set, otherwise it tries FxTwitter. Reddit and Weibo can use `REDDIT_ACCESS_TOKEN` and `WEIBO_COOKIE`. Telegram uses the public channel page when `TG_BOT_TOKEN` is absent. Steam and Unsplash still require their respective keys. Instagram reads public metadata and no longer needs a session cookie.
- Production caches successful GET responses for five minutes. When a profile refresh fails, an edge location may serve its last good count for up to 24 hours from the original fetch, marked with `X-Substats-Stale: true` and `X-Substats-Saved-At` (Unix milliseconds). `/stats/common` never serves stale results.

## Development

```bash
# Install dependencies for both packages
pnpm install
```

To run the worker locally with hot reload (powered by Miniflare):

```bash
# Under ./worker -- this directory ...
pnpm run dev

# or ... in root directory
pnpm --filter ./worker run dev
```

Run `pnpm test` in `worker/` with Node 18.20+ to build and run the offline regression suite. It mocks upstream requests and Cloudflare's Cache API; no secrets are needed.
