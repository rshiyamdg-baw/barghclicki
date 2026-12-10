# Cloudflare Free — one D1 database, no Access or R2

For the first launch, use the shorter [go-live checklist](GO-LIVE.md). This document covers the detailed access and operational behaviour.

The local preview must be approved before GitHub publication. Publish this revision only after the owner says **OK PUBLISH THIS NOW**. These are deployment instructions; running local checks does not deploy anything.

Use Cloudflare **Workers with static assets**, on Workers Free. The Next.js frontend is statically exported, while the Worker runs content, enquiries, media, authentication and chat. A plain static Pages upload will not run these APIs. The implementation does not use Zero Trust, Cloudflare Access, R2, KV, PayPal or a separate authentication provider.

## 1. Create one database

After publication is approved, sign in to Cloudflare and run:

```sh
npx wrangler login
npx wrangler d1 create barghino-content
```

Replace the placeholder `database_id` in `wrangler.jsonc` with the returned ID. Keep the `DB` binding and apply all five migrations:

```sh
npx wrangler d1 migrations apply barghino-content --remote
```

The fourth migration creates admin sessions and login limits; the fifth creates private client accounts, project reports and client sessions. Local `.data/content.sqlite` is not copied to the deployed D1 database.

## 2. Create private admin credentials

```sh
npm run admin:key
```

This creates `.data/admin-credentials.txt`, an ignored local file. It refuses to overwrite an existing file. Copy its administrator sign-in key into a password manager. Never commit the file or upload it into Media library. The key is randomly generated with 256 bits of entropy; it is not a human password. Its SHA-256 digest is the server verifier, so replacing it with a short password is unsafe.

Set the two runtime secrets from that file through the interactive prompts:

```sh
npx wrangler secret put ADMIN_KEY_HASH
npx wrangler secret put IP_HASH_SALT
```

Paste the corresponding values, not the sign-in key. They belong in Worker **Secrets**, never `NEXT_PUBLIC_` variables or public `wrangler` vars. `IP_HASH_SALT` must be at least 32 characters. Missing configuration blocks sign-in and public enquiry/chat processing rather than enabling a fallback.

The deployed `/admin/` route displays a sign-in shell with no private data. Admin API reads and writes require a one-hour opaque session. Cookies use `__Host-`, HTTPS, HttpOnly, Secure and SameSite=Strict. D1 stores session digests, not browser tokens. Logout deletes the session; changing `ADMIN_KEY_HASH` invalidates existing sessions. Login allows five attempts per IP per 15-minute window and fifty globally. Writes require a matching Origin header. Keep your Cloudflare account and private key secure; no multifactor sign-in is implemented inside this application.

The loopback-only local preview grants editor access for development. Client sign-in still requires a real provisioned key. Local client cookies are HttpOnly and SameSite=Strict, scoped to the validated loopback preview; production uses separate HTTPS-only `__Host-` Secure cookies. The production Worker has no local bypass. To recover admin access, generate a fresh private key in a separate safe local folder and update `ADMIN_KEY_HASH`; do not add a temporary public login bypass.

### Client accounts and reports

In **Admin → Client projects**, create a named account. Save the private access key immediately; the server stores only its SHA-256 verifier and cannot display the key again. Share it directly with that client using your own secure channel. No email service or outbound messaging is configured. These are invite-only accounts, not public self-registration or human-password accounts.

Assign a project to that account, name its real stages, and save updates. The client visits `/client/` and signs in with the key. Reports include the current stage, stage notes, completed-stage count and last update. The count is not a measured construction or financial completion percentage. Customer access is read-only, scoped in SQL to the authenticated account, excluded from indexing and never returned by public content APIs. No private attachments are implemented; Media library URLs remain public.

Client sessions expire after eight hours. Logout revokes the token. **Replace access key** invalidates all prior sessions and credentials, then displays the replacement once. **Revoke access** blocks sign-in while preserving reports. Client login permits ten attempts per hashed IP and one hundred globally per 15-minute window. Account and session secrets are never stored in browser persistence. Administrators control account assignment and report updates. A stale project revision returns 409; preserve your unsaved text and reload to reconcile it. This initial editor lists at most 500 accounts/reports; each client view lists its most recent 100 projects.

## 3. Optional AI and origin metadata

```sh
npx wrangler secret put GROQ_API_KEY
```

Groq is optional. Keep its key in runtime Secrets; edit only the assistant persona, knowledge, model and enabled state in the CMS. The provider's account limits still apply. Missing configuration displays a disconnected assistant. No real provider request has been verified without an API key.

Set runtime `SITE_ORIGIN` in `wrangler.jsonc` to the primary HTTPS origin. Set build variable `NEXT_PUBLIC_SITE_URL` to the same value for landing canonical/Open Graph metadata. You can initially use the Worker hostname, then replace both when you connect a domain.

## 4. Build and deploy after approval

```sh
npm run build
npm run worker:check
npx wrangler deploy
```

`worker:check` is a dry run. Only the last command deploys. Open `/fa/`, `/en/`, `/fa/journal/`, `/fa/projects/` and `/admin/`. Sign in with the private administrator key. Confirm that logged-out requests to `/api/admin/posts` return 401, login works, logout revokes access and enquiries appear in the inbox.

If using Git integration later, connect the approved repository in Workers & Pages → your Worker → Settings → Builds. Use repository root, Node 24, build command `npm run build`, deployment command `npx wrangler deploy` and the intended production branch. Keep `package-lock.json`. Preserve runtime Secrets when configuring builds. A Git push can trigger deployment once integration is enabled, so the owner approval gate also applies to future pushes.

## 5. Domain and SEO

After buying a domain, activate it in Cloudflare DNS, then add it to the Worker under Settings → Domains & Routes → Custom Domain. Update `SITE_ORIGIN` and `NEXT_PUBLIC_SITE_URL`, rebuild and deploy. Verify home, project and article canonical URLs and `/sitemap.xml` use the primary domain. Submit the sitemap through free Google Search Console. Domain purchase/renewal is a separate cost.

Upload real images/videos through Media library; add bilingual Portfolio entries and publish them. Project descriptions of at least 180 characters enable an individual project record in that language. Use actual scope, constraints and outcomes. This minimum only avoids automatic pages containing a tiny caption; it does not make content high quality. Drafts and concept imagery are excluded. Publish useful journal articles as evidence becomes available. See [commercial and content plan](COMMERCIAL-STRATEGY.md).

## Free-tier budget

- D1 Free offers 5 GB total across the account, with a maximum of 500 MB for this one database. Media payloads are capped at 400 MB to reserve space for content, indexes and other overhead; monitor actual database size too.
- D1 Free daily allowances: 5 million rows read and 100,000 rows written, shared with other databases in the account. Index maintenance also counts. Exceeding free allowances makes queries fail until reset; unlimited traffic is not promised.
- Workers Free: 100,000 dynamic requests/day and 10 ms CPU per invocation. Static asset requests served without invoking the Worker are free and unlimited. Media/API routes invoke the Worker even when using its Cache API.
- JPEG/PNG/WebP images up to 8 MiB; MP4/WebM clips up to 20 MiB; WebVTT captions up to 512 KiB. Compress and curate media. D1 is not an unlimited video archive.
- Keep the account on Free and monitor usage. This application needs no paid platform feature; Cloudflare/Groq account eligibility and future service policies are outside the application and have not been tested in your dashboard.

Uploaded media URLs are public. Never upload private drawings, credentials or client documents. Enquiries remain in the authenticated inbox; no email notification service is configured. Back up content using D1 export/Time Travel and store copies privately.

## Official references

- [Worker static assets](https://developers.cloudflare.com/workers/static-assets/)
- [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Workers Free pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- [D1 free daily allowances](https://developers.cloudflare.com/d1/platform/pricing/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Search Console](https://developers.google.com/search/docs/monitor-debug/search-console-start)
