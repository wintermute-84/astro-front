import { handle } from '@astrojs/cloudflare/handler';
import { hostRoute } from './lib/storeHost';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const route = hostRoute(new URL(request.url));
    if (route && 'redirect' in route) return Response.redirect(new URL(route.redirect, request.url), route.status ?? 301);
    if (route && 'status' in route) return new Response('Not found', { status: 404 });
    if (route) return env.ASSETS.fetch(new Request(new URL(route.rewrite, request.url), request));
    return handle(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
