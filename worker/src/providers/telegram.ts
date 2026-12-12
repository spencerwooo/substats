import type { SubstatsResponse } from '@/types'
import { commonProviderHandler, providerErrorHandler } from '.'

type TelegramResponse =
  | { ok: true; result: number }
  | { ok: false; error_code: number; description: string }

export default async function telegramProvider(
  key: string,
  env: Env,
): Promise<SubstatsResponse> {
  const username = key.replace(/^@/, '')
  if (!/^\w+$/.test(username)) {
    return providerErrorHandler(
      new Error('Invalid Telegram handle'),
      'telegram',
      key,
    )
  }
  if (!env.TG_BOT_TOKEN) {
    return commonProviderHandler<{ count?: string }>({
      providerName: 'telegram',
      queryKey: key,
      fetchUrl: `https://t.me/${username}`,
      countObjPath: 'count',
      errorMessageObjPath: 'message',
      isResponseValid: d => !!d.count,
      parseResponse: async response => {
        const html = await response.text()
        const extra = html.match(
          /<div class="tgme_page_extra">\s*(\d+(?:[\s,]\d{3})*)\s+(?:subscribers?|members?)\b/i,
        )
        return { count: extra?.[1].replace(/[\s,]/g, '') }
      },
    })
  }
  return commonProviderHandler<TelegramResponse>({
    providerName: 'telegram',
    queryKey: key,
    fetchUrl: `https://api.telegram.org/bot${env.TG_BOT_TOKEN}/getChatMemberCount?chat_id=@${username}`,
    countObjPath: 'result',
    errorMessageObjPath: 'description',
    isResponseValid: d => d.ok && 'result' in d,
  })
}
