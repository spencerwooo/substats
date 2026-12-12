import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'

// https://unsplash.com/@adamhoang
type UnsplashResponse =
  | { id: string; download: number; followers_count: number }
  | { errors: Array<string> }

export default async function unsplashProvider(
  key: string,
  env: Env,
): Promise<SubstatsResponse> {
  if (!env.UNSPLASH_ACCESS_TOKEN) {
    return providerErrorHandler(
      new Error('Missing UNSPLASH_ACCESS_TOKEN'),
      'unsplash',
      key,
    )
  }
  return commonProviderHandler<UnsplashResponse>({
    providerName: 'unsplash',
    queryKey: key,
    fetchUrl: `https://api.unsplash.com/users/${encodeURIComponent(key)}`,
    optionalHeaders: {
      Authorization: `Client-ID ${env.UNSPLASH_ACCESS_TOKEN}`,
    },
    countObjPath: 'followers_count',
    errorMessageObjPath: 'errors.0',
    isResponseValid: d => 'followers_count' in d,
  })
}
