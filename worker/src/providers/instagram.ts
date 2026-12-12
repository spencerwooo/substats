import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'
import cheerio from 'cheerio'

export default async function instagramProvider(
  key: string,
): Promise<SubstatsResponse> {
  const username = key.replace(/^@/, '').toLowerCase()
  if (!/^[\w.]{1,30}$/.test(username) || !/\w/.test(username)) {
    return providerErrorHandler(
      new Error('Invalid Instagram handle'),
      'instagram',
      key,
    )
  }
  const url = `https://www.instagram.com/${username}/`
  let approximate = false
  const result = await commonProviderHandler<{ count?: number }>({
    providerName: 'instagram',
    queryKey: key,
    fetchUrl: url,
    optionalHeaders: { 'Accept-Language': 'en-US' },
    countObjPath: 'count',
    errorMessageObjPath: 'message',
    isResponseValid: d => d.count !== undefined,
    parseResponse: async response => {
      // Parse only the head; a login page or suggested account is not a result.
      const $ = cheerio.load((await response.text()).split('</head>', 1)[0])
      const meta = (name: string) =>
        $(`meta[property="og:${name}"]`).attr('content')
      if (meta('url')?.toLowerCase() !== url) return {}
      const match = meta('description')?.match(
        /^(\d+(?:,\d{3})*(?:\.\d+)?)([KMB]?)\s+Followers?\b/i,
      )
      if (!match) return {}
      const scale = ['', 'K', 'M', 'B'].indexOf(match[2].toUpperCase())
      approximate = scale > 0
      const value = Number(match[1].replace(/,/g, ''))
      return { count: approximate ? Math.round(value * 1000 ** scale) : value }
    },
  })
  return !result.failed && approximate
    ? { ...result, approximate: true }
    : result
}
