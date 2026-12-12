import type { SubstatsResponse } from '@/types'
import { commonProviderHandler } from '.'

export default async function inoreaderProvider(
  key: string,
): Promise<SubstatsResponse> {
  let approximate = false
  const result = await commonProviderHandler<{
    count?: number
    message?: string
  }>({
    providerName: 'inoreader',
    queryKey: key,
    fetchUrl: `https://www.inoreader.com/feed/${encodeURIComponent(key)}`,
    countObjPath: 'count',
    errorMessageObjPath: 'message',
    isResponseValid: d => d.count !== undefined,
    parseResponse: async response => {
      const html = await response.text()
      if (/<title>Sign in\b/i.test(html))
        return { message: 'Inoreader requires sign-in' }
      const match = html.match(
        /\b(\d+(?:,\d{3})*(?:\.\d+)?)(k?)\s+followers?\b/i,
      )
      if (!match) return { message: 'Inoreader follower count unavailable' }
      const value = Number(match[1].replace(/,/g, ''))
      approximate = !!match[2]
      return { count: approximate ? Math.round(value * 1000) : value }
    },
  })
  return !result.failed && approximate
    ? { ...result, approximate: true }
    : result
}
