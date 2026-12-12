import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'
import { publicBadgeCount } from './badge'

// https://www.zhihu.com/people/bi-xiao-tian-99
type ZhihuResponse =
  | { id: string; url_token: string; name: string; follower_count: number }
  | { error: { code: number; name: string; message: string } }

export default async function zhihuProvider(
  key: string,
): Promise<SubstatsResponse> {
  if (!/^[\w.-]+$/.test(key) || key === '.' || key === '..') {
    return providerErrorHandler(new Error('Invalid Zhihu user'), 'zhihu', key)
  }
  const url = `https://www.zhihu.com/api/v4/members/${key}?include=follower_count`
  const profile = await commonProviderHandler<ZhihuResponse>({
    providerName: 'zhihu',
    queryKey: key,
    fetchUrl: url,
    countObjPath: 'follower_count',
    errorMessageObjPath: 'error.message',
    isResponseValid: d =>
      'follower_count' in d && (!d.url_token || d.url_token === key),
  })
  if (!profile.failed) return profile
  return publicBadgeCount('zhihu', key, url, '$.follower_count')
}
