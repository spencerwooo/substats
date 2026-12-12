import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'

// https://weibo.com/u/5648729445
type WeiboResponse = {
  ok: 1
  data: { user: { followers_count: number } }
}

export default async function weiboProvider(
  key: string,
  env: Env,
): Promise<SubstatsResponse> {
  if (!/^\d+$/.test(key)) {
    return providerErrorHandler(new Error('Invalid Weibo UID'), 'weibo', key)
  }
  return commonProviderHandler<WeiboResponse>({
    providerName: 'weibo',
    queryKey: key,
    fetchUrl: `https://weibo.com/ajax/profile/info?uid=${key}`,
    optionalHeaders: env.WEIBO_COOKIE ? { Cookie: env.WEIBO_COOKIE } : {},
    countObjPath: 'data.user.followers_count',
    errorMessageObjPath: 'msg',
    isResponseValid: d => d.ok === 1,
  })
}
