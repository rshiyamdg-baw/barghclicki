import type { D1Database, Fetcher, ExecutionContext, SendEmail } from '@cloudflare/workers-types';
import { AdminAuth } from '../server/admin-auth.ts';
import { ClientProjects } from '../server/client-projects.ts';
import { handleContent } from '../server/handler.ts';
import { Repository } from '../server/repository.ts';
import { d1Driver } from '../server/d1.ts';
import { callbackEmail } from '../server/callback-email.ts';

export type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  ADMIN_KEY_HASH?: string;
  SITE_ORIGIN?: string;
  IP_HASH_SALT?: string;
  GROQ_API_KEY?: string;
  CALLBACK_EMAIL?: SendEmail;
  CALLBACK_EMAIL_TO?: string;
};
export default {
  async fetch(request: Request, env: Env, context: ExecutionContext) {
    const url = new URL(request.url);
    let path: string;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      return new Response('Invalid URL', { status: 400 });
    }
    const driver = d1Driver(env.DB);
    const auth = new AdminAuth(driver, env);
    const portal = await new ClientProjects(driver, { salt: env.IP_HASH_SALT, authenticateAdmin: (req) => auth.authenticate(req) }).handle(request);
    if (portal) return portal;
    if (path.startsWith('/api/auth/')) {
      try {
        return (await auth.handle(request)) ?? new Response('Not found', { status: 404 });
      } catch {
        return Response.json(
          { error: 'Sign-in is temporarily unavailable.' },
          { status: 503, headers: { 'Cache-Control': 'no-store' } },
        );
      }
    }
    const store = new Repository(driver);
    const cache = (
      caches as unknown as {
        default: {
          match(request: Request): Promise<Response | undefined>;
          put(request: Request, response: Response): Promise<void>;
        };
      }
    ).default;
    const cacheable =
      request.method === 'GET' &&
      /^\/media\/[a-f0-9-]{36}\.(png|jpg|webp|mp4|webm|vtt)$/.test(path);
    if (cacheable && !request.headers.has('if-range')) {
      const cached = await cache.match(request);
      if (cached) return cached;
    }
    const recipient = env.CALLBACK_EMAIL_TO?.trim();
    const email = env.CALLBACK_EMAIL;
    const response = await handleContent(request, {
      store,
      authenticate: (req) => auth.authenticate(req),
      siteOrigin: env.SITE_ORIGIN,
      ai: { key: env.GROQ_API_KEY },
      notifyInquiry: email && recipient ? (inquiry) => {
        context.waitUntil(Promise.resolve().then(() => email.send(callbackEmail(inquiry, recipient))).catch((error: unknown) => {
          const code = (error as { code?: string } | null)?.code;
          console.error('Callback email failed', { inquiryId: inquiry.id, code });
        }));
      } : undefined,
      fingerprint: async (req) => {
        if (!env.IP_HASH_SALT) throw new Error('Configure IP_HASH_SALT before accepting enquiries');
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(
            `${env.IP_HASH_SALT}:${req.headers.get('cf-connecting-ip') ?? 'unknown'}`,
          ),
        );
        return Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
      },
    });
    if (
      cacheable &&
      response?.status === 200 &&
      !request.headers.has('range') &&
      !request.headers.has('if-none-match')
    )
      context.waitUntil(cache.put(request, response.clone()).catch(() => undefined));
    if (response) return response;
    const asset = (await env.ASSETS.fetch(
      request as unknown as Parameters<Fetcher['fetch']>[0],
    )) as unknown as Response;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/client' || path.startsWith('/client/')) {
      const secured = new Response(asset.body, asset);
      secured.headers.set('Cache-Control', 'no-store');
      secured.headers.set('X-Robots-Tag', 'noindex, nofollow');
      return secured;
    }
    return asset;
  },
};
