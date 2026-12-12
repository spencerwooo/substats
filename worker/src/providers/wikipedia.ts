import type { SubstatsResponse } from '@/types'
import { commonProviderHandler } from '.'

type WikipediaZhResponse = {
  query?: {
    users: { editcount?: number; missing?: string; invalid?: string }[]
  }
}

export default async function wikipediaZhProvider(
  key: string,
): Promise<SubstatsResponse> {
  return commonProviderHandler<WikipediaZhResponse>({
    providerName: 'wikipediazh',
    queryKey: key,
    fetchUrl: `https://zh.wikipedia.org/w/api.php?action=query&list=users&ususers=${encodeURIComponent(
      key,
    )}&usprop=editcount&format=json`,
    countObjPath: 'query.users.0.editcount',
    errorMessageObjPath: 'error.info',
    isResponseValid: d => {
      const users = d.query?.users
      return (
        users?.length === 1 &&
        !('missing' in users[0]) &&
        !('invalid' in users[0])
      )
    },
  })
}
