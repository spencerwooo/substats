import type { SubstatsResponse } from '@/types'
import { commonProviderHandler } from '.'

// https://www.reddit.com/user/jushoro/about.json
type RedditResponse =
  | { kind: string; data: { total_karma: number } }
  | { error: number; message: string }

export default async function redditProvider(
  key: string,
  env: Env,
): Promise<SubstatsResponse> {
  const auth = env.REDDIT_ACCESS_TOKEN
  const host = auth ? 'oauth.reddit.com' : 'www.reddit.com'
  return commonProviderHandler<RedditResponse>({
    providerName: 'reddit',
    queryKey: key,
    fetchUrl: `https://${host}/user/${encodeURIComponent(key)}/about.json`,
    optionalHeaders: auth ? { Authorization: `Bearer ${auth}` } : {},
    countObjPath: 'data.total_karma',
    errorMessageObjPath: 'message',
    isResponseValid: d => 'data' in d,
  })
}
