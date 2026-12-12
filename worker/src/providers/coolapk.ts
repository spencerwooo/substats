import type { SubstatsResponse } from '@/types'
import { commonProviderHandler } from '.'

// Do not ship a hard-coded app token or pretend a sign-in page is a count.
export default async function coolapkProvider(
  key: string,
): Promise<SubstatsResponse> {
  return commonProviderHandler<{ data?: { fans: number } }>({
    providerName: 'coolapk',
    queryKey: key,
    fetchUrl: `https://api.coolapk.com/v6/user/profile?uid=${encodeURIComponent(
      key,
    )}`,
    countObjPath: 'data.fans',
    errorMessageObjPath: 'message',
    isResponseValid: d => !!d.data,
  })
}
