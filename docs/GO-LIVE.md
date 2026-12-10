# First launch: GitHub, Cloudflare Free and Groq

The public brand is برق‌آرا / Barghara. The repository and Cloudflare resource names remain `barghino`. Publish the reviewed revision to `https://github.com/R3dPixelStudio/barghino` after the owner's final release approval.

## Free-plan storage

Cloudflare D1 includes **5 GB total per account**, with **500 MB per individual Free database**. This application uses one database and caps uploaded media payloads at 400 MB. Articles, gallery titles, enquiries, accounts and assistant settings share that database. No R2, KV, Access, Zero Trust or payment account is required. Workers Free includes 100,000 dynamic requests per day; static requests that bypass the Worker are free and unlimited. Stay on Free and monitor usage; the application does not promise unlimited API or video traffic.

Official limits: [D1](https://developers.cloudflare.com/d1/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).

## First deployment from this computer

This uses **Workers with static assets**, because a plain static Pages upload would not run the admin, database, media or chat APIs. Start from the reviewed repository root with Node 24 installed:

```sh
npm ci
npx wrangler login
npx wrangler d1 create barghino-content
```

Wrangler opens Cloudflare sign-in. Choose your Free account. Copy the returned `database_id` into the existing `DB` entry in `wrangler.jsonc`, replacing the all-zero placeholder. Preserve `migrations_dir` and the asset routing rules. Apply the five migrations:

```sh
npx wrangler d1 migrations apply DB --remote
npm run admin:key
```

The credential command creates the ignored `.data/admin-credentials.txt` file and prints no secrets. Save its **Administrator sign-in key** in a password manager. This is the key used at `/admin/`; it is different from the server verifier. If the file already exists, reuse its saved credentials rather than overwriting it.

Configure these **encrypted Worker Secrets**, through interactive prompts:

```sh
npx wrangler secret put ADMIN_KEY_HASH
npx wrangler secret put IP_HASH_SALT
npx wrangler secret put GROQ_API_KEY
```

For the first two prompts, paste the corresponding values from the private credential file. For `GROQ_API_KEY`, paste your GroqCloud key. Never paste keys into repository files, public variables, article content or the assistant persona.

Build and deploy:

```sh
npm run build
npm run worker:check
npx wrangler deploy
```

`worker:check` is only a dry run. The last command deploys and prints the public `https://barghino.<your-account-subdomain>.workers.dev` URL. A purchased domain is not needed for this first launch.

## Set the real public origin

Once the Worker hostname is known, set runtime `SITE_ORIGIN` in `wrangler.jsonc` to that HTTPS origin. Set `NEXT_PUBLIC_SITE_URL` to the same origin in your local `.env.local` or the Cloudflare **build variables**. Rebuild and deploy once more. These origin values are public; they are not Secrets.

| Setting | Where it belongs | Purpose |
| --- | --- | --- |
| `DB` | D1 binding in `wrangler.jsonc` | One content/media database |
| `ADMIN_KEY_HASH` | Encrypted runtime Secret | Verifies administrator sign-in |
| `IP_HASH_SALT` | Encrypted runtime Secret | Private rate-limit fingerprints |
| `GROQ_API_KEY` | Encrypted runtime Secret | Server-side assistant access |
| `SITE_ORIGIN` | Public runtime variable/config | Journal/project canonical URLs |
| `NEXT_PUBLIC_SITE_URL` | Public build variable | Landing canonical/Open Graph URLs |

Worker Settings → Variables and Secrets is an alternative to the `secret put` prompts after the Worker exists. Choose **Secret** for the three credential fields, then deploy the saved configuration. Build secrets and runtime secrets are different: adding a Groq key only to a build environment will not connect the assistant.

## Verify the deployed admin and assistant

1. Open `/fa/`, `/en/`, `/fa/journal/` and `/admin/` on the public hostname.
2. Sign into `/admin/` with the saved **Administrator sign-in key**. A remote deployment never has the local editor bypass.
3. In **Media library**, upload a compressed image. In **Portfolio**, add its Persian/English title, description and image alt text, then publish. Confirm it appears in the gallery. Images are limited to 8 MiB; compressed MP4/WebM clips to 20 MiB.
4. Create a journal draft, choose its language, add a cover from Media library, preview and publish. Confirm its article URL works. Drafts stay private.
5. In **Assistant**, check that Groq is configured, review the company knowledge and persona, choose a model available on your account and enable it. The initial default is `openai/gpt-oss-20b`. Test a short Persian FAQ and an English FAQ. The key stays on the Worker; the response contains only the final answer. Groq Free account limits apply separately.
6. Submit a project brief and confirm it appears in the authenticated inbox. With callback email configured, check that the verified destination receives it.
7. Sign out. Opening `/api/admin/posts` while signed out must return `401`.

Local `.data/content.sqlite` is not uploaded by a code deployment. Populate the live database through the deployed admin. Media URLs are public; private client drawings should not go into Media library.

Groq references: [API keys](https://console.groq.com/keys), [supported models](https://console.groq.com/docs/models), [reasoning response controls](https://console.groq.com/docs/reasoning). A real provider request still needs your key and has not been verified locally without it.

## Callback emails

The Worker saves each accepted brief in D1 and sends a plain-text callback notification with the visitor’s phone number and project details. If delivery fails, the saved brief is still available under **Admin → Project enquiries**. Failed delivery is logged with the request ID.

1. In Cloudflare, open **Compute → Email Service → Email Sending** and onboard `barghclick.ir`. The Worker sends as `callbacks@barghclick.ir`.
2. Under **Email Routing → Destination Addresses**, add the team's Gmail and confirm the verification email.
3. Set the Worker runtime secret `CALLBACK_EMAIL_TO` to the verified Gmail. Use **Settings → Variables and Secrets** on the production Worker. The `CALLBACK_EMAIL` binding is in Wrangler config.
4. Deploy and submit a sample brief with permission to use the callback phone number. Confirm that it appears in both Gmail and the admin inbox.

[Send emails with Cloudflare](https://developers.cloudflare.com/email-service/get-started/send-emails/) · [Verify a destination address](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)

## Connect GitHub builds after the first successful launch

In Cloudflare **Workers & Pages → your Worker → Settings → Builds**, connect `R3dPixelStudio/barghino`. Configure:

- Production branch: `main`.
- Root directory: repository root.
- Node version: 24 (`NODE_VERSION=24` if a build variable is needed).
- Build command: `npm run build`.
- Deploy command: `npx wrangler deploy`.
- Public build variable: `NEXT_PUBLIC_SITE_URL=https://your-worker-hostname.workers.dev`.

Commit the real D1 `database_id` and `SITE_ORIGIN` configuration after setup; neither value is a credential. Keep the three runtime Secrets in Cloudflare. Enable production builds for approved `main` changes; leave preview deployments off until you have separate preview data. A Git push can deploy once this integration is enabled, so the owner's release gate applies to later pushes too. Migrations remain an explicit operation when a future version changes the schema.

## Later: a domain

Add the purchased domain to Cloudflare DNS, then Worker Settings → Domains & Routes → Custom Domain. Change both origin values, rebuild and deploy. Existing code already supplies locale metadata, indexable journal/project pages, canonical URLs and a sitemap. An SEO specialist can then build the content plan; no fabricated projects or keyword articles are seeded automatically.
