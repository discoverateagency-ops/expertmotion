import { canonicalRedirect } from './_routes.js';
import { origin, routes, aliases } from './_site.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const production = url.hostname === new URL(origin).hostname || url.hostname === `www.${new URL(origin).hostname}`;
    const target = canonicalRedirect(url, origin, routes, aliases, { normalizeOrigin: production });
    if (target) return Response.redirect(target, 308);
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    if (!production) headers.set('X-Robots-Tag', 'noindex, nofollow');
    if (url.pathname === '/offer.json') headers.set('Cache-Control', 'no-store');
    return new Response(response.body, { status: response.status, headers });
  },
};
