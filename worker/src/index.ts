import { cachedStats } from './cache'
import handler from './handler'

export default {
  async fetch(
    request: Request,
    env: Env,
    context: ExecutionContext,
  ): Promise<Response> {
    const load = () => handler(request, env, context)
    if (env.ENVIRONMENT !== 'production' || request.method !== 'GET') {
      return load()
    }
    return cachedStats(request, context, load)
  },
}
