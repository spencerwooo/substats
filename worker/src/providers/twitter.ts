import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'

type TwitterResponse = {
  code: number
  user?: { screen_name: string; followers: number }
}

export default async function twitterProvider(
  key: string,
  env: Env,
): Promise<SubstatsResponse> {
  const username = key.replace(/^@/, '')
  if (!/^\w{1,15}$/.test(username)) {
    return providerErrorHandler(
      new Error('Invalid Twitter handle'),
      'twitter',
      key,
    )
  }
  if (env.X_BEARER_TOKEN) {
    return commonProviderHandler<{ data?: { username: string } }>({
      providerName: 'twitter',
      queryKey: key,
      fetchUrl: `https://api.x.com/2/users/by/username/${username}?user.fields=public_metrics`,
      optionalHeaders: { Authorization: `Bearer ${env.X_BEARER_TOKEN}` },
      countObjPath: 'data.public_metrics.followers_count',
      errorMessageObjPath: 'detail',
      isResponseValid: d =>
        d.data?.username?.toLowerCase() === username.toLowerCase(),
    })
  }
  return commonProviderHandler<TwitterResponse>({
    providerName: 'twitter',
    queryKey: key,
    fetchUrl: `https://api.fxtwitter.com/${username}`,
    countObjPath: 'user.followers',
    errorMessageObjPath: 'message',
    isResponseValid: d =>
      d.code === 200 &&
      d.user?.screen_name?.toLowerCase() === username.toLowerCase(),
  })
}
