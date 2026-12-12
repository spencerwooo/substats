import { commonProviderHandler } from '.'

// Only use fixed public profile endpoints, never URLs containing credentials.
export function publicBadgeCount(
  providerName: 'bilibili' | 'zhihu',
  queryKey: string,
  url: string,
  query: string,
) {
  const params = new URLSearchParams({
    url,
    query,
    label: providerName,
    cacheSeconds: '3600',
  })
  return commonProviderHandler<{ value?: string }>({
    providerName,
    queryKey,
    fetchUrl: `https://img.shields.io/badge/dynamic/json.json?${params}`,
    countObjPath: 'value',
    errorMessageObjPath: 'message',
    // Shields also returns HTTP 200 for errors (e.g. "invalid", "no result").
    isResponseValid: d => typeof d.value === 'string' && /^\d+$/.test(d.value),
  })
}
