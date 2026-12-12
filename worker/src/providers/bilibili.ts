import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'
import { publicBadgeCount } from './badge'

export default async function bilibiliProvider(
  key: string,
): Promise<SubstatsResponse> {
  if (!/^[1-9]\d*$/.test(key)) {
    return providerErrorHandler(
      new Error('Invalid Bilibili UID'),
      'bilibili',
      key,
    )
  }
  const url = `https://api.bilibili.com/x/relation/stat?vmid=${key}`
  const profile = await commonProviderHandler<{
    code: number
    data?: { mid: number }
  }>({
    providerName: 'bilibili',
    queryKey: key,
    fetchUrl: url,
    countObjPath: 'data.follower',
    errorMessageObjPath: 'message',
    isResponseValid: d => d.code === 0 && String(d.data?.mid) === key,
  })
  if (!profile.failed) return profile

  const live = await commonProviderHandler<{
    code: number
    data?: { info?: { uid: number } }
  }>({
    providerName: 'bilibili',
    queryKey: key,
    fetchUrl: `https://api.live.bilibili.com/live_user/v1/Master/info?uid=${key}`,
    countObjPath: 'data.follower_num',
    errorMessageObjPath: 'message',
    isResponseValid: d => d.code === 0 && String(d.data?.info?.uid) === key,
  })
  if (!live.failed) return live
  return publicBadgeCount('bilibili', key, url, '$.data.follower')
}
