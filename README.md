# BarghClick — the interactive house

Persian-first electrical contracting experience: a dark luxury-villa arrival and four photographic interior scenes with independent shader-controlled lighting, no-scroll Next/Previous navigation, a TV portfolio carousel and a desk-based project brief. Next.js exports public HTML and private sign-in shells; one Cloudflare Worker and one D1 database run the CMS, journal, media, client progress accounts and optional Groq assistant.

**Publication gate:** all changes in this revision remain local. Ask the owner to review localhost and publish to GitHub only after the exact approval **OK PUBLISH THIS NOW**. See [commercial strategy](docs/COMMERCIAL-STRATEGY.md) for the proposed major-project and bounded-job operating model.

## Local preview

First deployment: [GitHub, Cloudflare Free and Groq](docs/GO-LIVE.md).

Use Node 24 LTS. Dependencies are pinned in `package-lock.json`.

```sh
npm ci
npm run build
npm run preview
```

- Website: http://127.0.0.1:3100/fa/ and /en/
- Editor: http://127.0.0.1:3100/admin/
- Client access: http://127.0.0.1:3100/client/
- Journal: http://127.0.0.1:3100/fa/journal/

The integrated preview binds to loopback, validates the Host header and grants local editor access. Production has no local-auth bypass. `npm run dev` is frontend-only; use build + preview for the CMS. Restart preview after server changes. Optional starter articles: `npm run content:seed`.

Local content and media live in `.data/content.sqlite`, excluded from Git. Back up the SQLite database using SQLite's backup tools (or stop the preview before copying it). Legacy `.data/media/` files are imported into SQLite on startup and retained as a backup. `CONTENT_DIR` and `PORT` override their defaults. Local data is not automatically uploaded to Cloudflare.

To connect Groq locally, create the ignored `.dev.vars` file containing `GROQ_API_KEY=your-key`, then restart preview. Production uses a Worker secret. Never use a `NEXT_PUBLIC_` variable for credentials.

## Structure

```text
src/app/[[...locale]]/            server-rendered home, metadata and fa/en root layout
src/app/admin/                   separate noindex admin shell
src/app/client/                  separate noindex client access shell
src/widgets/house/               active Canvas, photo relighting, transitions and TV projection
src/shared/config/house.ts       five-room order, localized copy and history hash resolution
src/shared/config/scene-plates.ts normalized photo anchors, TV corners and mobile framing
src/shared/config/lighting.ts    four source labels, calibrated light fields and click regions
src/widgets/brands/              equipment and installation tool brands
src/widgets/work-gallery/        mirrored carousel, swipe controls and inline media expansion
src/features/project-brief/     four professional selections and contact handoff
src/features/assistant/         accessible assistant dialog; in-memory conversation
src/features/editor/            journal, media, portfolio, assistant settings and inbox
src/features/client-projects/   private client sign-in and project stage reports
src/entities/experience/        request-isolated Zustand state and motion preferences
src/shared/config/              locales, short copy and labeled concept previews
server/                         bounded HTTP API, validation, SQL repository, journal HTML
worker/index.ts                 one D1 database, secure session authentication and static assets
migrations/                     content, portfolio, settings and rate-limit schemas
scripts/                        local SQLite preview, optional seed and export normalization
public/previews/                optimized AI concept imagery, not completed projects
public/scenes/                  photographic concept plates and smaller mobile derivatives
```

The public route dynamically imports one HybridCanvas. Photographic plates provide the architecture; a photo-aware shader controls four independent light fields in each room. The villa starts dark; the first tap reveals its lighting. Click the photograph or open the compact lighting disclosure for labeled controls. The TV begins in standby and wakes on touch. The previous image stays mounted during loading, then crossfades into the new room and is disposed after removal. The earlier cabinet, procedural house and architecture components remain reference code and do not mount on the homepage. [Current villa art direction](docs/VILLA-ART-DIRECTION.md) identifies these spaces as generated concepts rather than completed projects.

## Experience and performance

See [experience implementation](docs/EXPERIENCE.md) for room navigation, history, raycast targets, responsive cameras, bounded rendering, the TV gallery and the project desk. The existing carousel remains inline and accessible. Customer project stages are real admin-authored records, scoped to their assigned account. No shop or payment flow is implemented.

## Content operations

Upload your images/videos in **Media library**, then select them in **Portfolio gallery**. Provide Persian/English titles and image descriptions, an optional video poster, project description, display order and publication status. The first published entry replaces all concept previews. Drafts never reach the public API. Conflicting saves/deletions fail instead of overwriting a newer revision.

Images: JPEG, PNG or WebP, up to 8 MB. Films: MP4 or WebM, up to 20 MB. Gallery captions: WebVTT, up to 512 KB. Upload spoken-film captions and an authored description; select the actual caption language in the editor. Larger films should be compressed before uploading. The server bounds request bodies, checks format signatures and rejects active SVG/HTML. Uploaded media URLs are public; keep private documents out of the media library.

The journal editor supports drafts, publishing/unpublishing, bilingual articles, editable slugs, summaries, categories, covers and preview. Paragraphs, `##`/`###` headings, `-` lists, `![description](/media/id.webp)` and `@video(/media/id.mp4)` are supported. Authored HTML is escaped. Include film transcripts in article text. Published HTML, metadata, BlogPosting JSON-LD and the sitemap update without a Next rebuild.

The brief records project type, stage, services and scale-specific technical readiness. It displays a proposed route and downloadable summary before asking for contact details and optional location/notes. Enquiries and their suggested route appear in the admin inbox; no email notifications are configured. Five submissions per hashed IP per 30 minutes are allowed. Existing timing-based enquiries remain readable.

Published portfolio items with at least 180 description characters in a language receive a server-rendered project record at `/fa/projects/<id>/` or `/en/projects/<id>/`. Records include real uploaded media, authored scope/outcome text, canonical/Open Graph metadata and CreativeWork JSON-LD. The sitemap includes eligible records; drafts, concept previews and sparse captions do not create project pages.

The assistant uses server-only Groq credentials, owner-editable persona/knowledge/model, a 20-request/hour hashed-IP cap, bounded history and a 20-second provider timeout. It cannot change content or submit enquiries. Replies are plain text; contract output is an editable initial draft. Chats stay in browser memory and are sent to Groq for generation. Provider failure preserves the visitor's input and does not substitute a fictional AI reply. No live provider request has been verified without a supplied key.

## Deployment and verification

See [Cloudflare deployment](docs/DEPLOYMENT.md) for one D1 database, generated admin credentials, optional Groq, Git integration and a future domain. No Access/Zero Trust, R2, KV or payment provider is used. This targets **Workers with static assets**; a plain static Pages upload does not run its CMS/API.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run worker:check
npm run test:d1
npm audit
```

Media uses 256 KiB BLOB chunks in D1. The admin sends one chunk per request; each streaming read retrieves at most four rows (1 MiB). Byte-range requests support video seeking; public full responses use the Worker Cache API and immutable browser caching. The media library is capped at 400 MB, reserving room below D1 Free's 500 MB database limit for content and SQLite overhead. Abandoned uploads expire after an hour and are cleared on the next upload. Admin shows usage and can delete unused media. Article/gallery references are transactionally protected; referenced files cannot be removed. Files are public and browser/edge cached copies may remain after deletion. This is a bounded library for compressed images and short films, not unlimited video hosting.

The Edge suite uses port 3200 and isolated test content. It verifies server HTML, mobile layouts, carousel/swipe/inline expansion, GPU uniforms and paused rendering, context loss, locales, content publishing, guided enquiries and assistant UI. Groq browser responses are mocked; unit tests verify the server request using a substituted transport. D1 runtime checks exercise real Worker login, revocation and media streaming locally. Remote D1 and production sign-in require account configuration and have not been deployed by these checks.

Concept preview prompts and asset provenance: [visual assets](docs/VISUAL-ASSETS.md).

`test:d1` runs an isolated Miniflare D1/Worker check for binary uploads, ranges, protected admin and transactional file deletion. It creates no remote resources.
