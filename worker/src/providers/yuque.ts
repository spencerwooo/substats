import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'

// https://www.yuque.com/lyndon
// https://www.yuque.com/api/actions?action_type=follow&target_id=85213&target_type=User
type YuqueResponse =
  | { data: { count: number } }
  | {
      code: string
      key: string
      status: string
      detail: [{ message: string; field: string; code: string }]
      message: string
    }

export default async function yuqueProvider(
  key: string,
): Promise<SubstatsResponse> {
  if (!/^[\w-]+$/.test(key)) {
    return providerErrorHandler(new Error('Invalid Yuque user'), 'yuque', key)
  }
  // The actions API only accepts numeric IDs. Public profiles embed the
  // requested user separately from the current viewer ("me").
  if (!/^\d+$/.test(key)) {
    return commonProviderHandler<{
      user?: { login: string; followers_count: number }
    }>({
      providerName: 'yuque',
      queryKey: key,
      fetchUrl: `https://www.yuque.com/${key}`,
      countObjPath: 'user.followers_count',
      errorMessageObjPath: 'message',
      isResponseValid: d => d.user?.login?.toLowerCase() === key.toLowerCase(),
      parseResponse: async response => {
        const html = await response.text()
        const data = html.match(
          /window\.appData\s*=\s*JSON\.parse\(decodeURIComponent\("([^"]+)"\)\)/,
        )
        return data ? JSON.parse(decodeURIComponent(data[1])) : {}
      },
    })
  }
  return commonProviderHandler<YuqueResponse>({
    providerName: 'yuque',
    queryKey: key,
    fetchUrl: `https://www.yuque.com/api/actions?action_type=follow&target_id=${key}&target_type=User`,
    countObjPath: 'data.count',
    errorMessageObjPath: 'message',
    isResponseValid: d => 'data' in d && 'count' in d.data,
  })
}
