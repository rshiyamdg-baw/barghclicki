# Barghino — clarity before the first cable

This is a proposed commercial operating model, not a promise of prices, profitability or response times. The site implements its two enquiry routes. The team must approve fees, service area, capacity and contract terms before advertising them.

## The problem to solve

An ordinary contact form mixes a tower tender, an unclear renovation and a single installation request in the same inbox. It gives the visitor no useful next step and the contractor no basis for assigning the right person. Price comparisons then happen before scope, drawings, equipment substitutions and responsibility boundaries are understood.

Barghino's advantage should be a documented route from brief to a buildable scope. The live current drawing expresses this: one clear starting point expands into coordinated work. Project scale changes the drawing and the actual enquiry, rather than changing a decorative service icon.

## Two commercial lanes

| Lane | First useful deliverable | Proposal format | How to protect the contribution |
| --- | --- | --- | --- |
| Towers, complexes and major refurbishments | Technical readiness review: available drawings, BOQ, interfaces, exclusions and unanswered questions | Defined base scope with priced alternatives for procurement and installation sequencing; agreed milestones and change process | Account for design/coordination time, procurement exposure, supervision and testing; do not quietly discount scope to win |
| Individual units, villas and bounded upgrades | Assessment of existing conditions and a prioritised scope | Itemised installation package with explicit inclusions, exclusions and optional upgrades | Group visits geographically, define minimum viable job value and recover survey/travel time; avoid unpaid repeated visits |

For smaller jobs, test three *commercial packages*, not three decorative website modes: an installation assessment; a defined electrical upgrade; and a defined intelligent-control installation. Each package still needs technical review. Do not quote a universal installation price from a few website answers. A survey fee credited against an accepted job is an option to test once the team approves it, not a current public offer.

For major projects, sell the quality of coordination rather than an unspecified discount: a scope/interface matrix, technical alternatives, a procurement plan, an installation sequence, testing records and handover documentation. These are proposed deliverables to scope with the client. Never imply that an online brief is a certified electrical design or a binding quote.

## The implemented handoff

1. Choose scale: development or individual space. Major renovations belong in the development lane.
2. State the project stage.
3. Choose the required disciplines.
4. State technical readiness. Developments: drawings, drawings plus quantities, or design needed. Smaller jobs: known scope, assessment needed, or advice needed.
5. See and download a suggested route; then leave contact details, location and optional notes. No confidential drawings are uploaded into the public media library.

The admin inbox keeps these answers and identifies the suggested lane. A human decides suitability, assigns a project lead and contacts the visitor. The current application has no automatic email, salesperson assignment, availability guarantee or outbound contact integration.

## Economics to measure before changing prices

For each job calculate: contribution = contract revenue minus equipment/materials, installation labour, travel, subcontractors, attributable survey/design/supervision and expected rework. Include allocated overhead and collection risk when deciding the minimum acceptable price. Distinguish contribution from net profit and cash received.

Start with actual records, then track qualified enquiries by lane, scope-review time, proposal preparation cost, award rate, contribution per crew-day, payment timing and unplanned scope changes. Compare the cost of acquiring a small job with its contribution. Reject or regroup jobs that consume too much travel or estimating time; do not automatically reject a useful smaller client based on website selection alone.

For a major tender, record missing information before estimating. Provide alternative equipment or phasing only after confirming compatibility and responsibilities. The final commercial terms and contracts require the owner's technical and professional review. The AI assistant can explain the workflow and draft a nonbinding outline; it cannot approve price, compliance or contracts.

## Trust and SEO: a publishing operation

Existing contractors already publish online, for example [Tavan Borj Ara](https://tavanborjara.com/). This limited search establishes that competition exists; it does not establish low keyword difficulty, market share or easy ranking. Use actual search-performance data after launch.

Publish one strong, owner-approved project record at a time: the building type, the team's actual scope, execution constraint, coordination decision, testing/handover evidence and permitted photographs. Name a tower, embassy or client only with evidence and publication permission. Do not publish fabricated numbers, certificates or anonymised sensitive plans. A large résumé should become evidence, not a decorative counter.

The CMS now generates individual server-rendered project records at `/fa/projects/<id>/` and `/en/projects/<id>/` when a published gallery item has at least 180 characters of description in that language. This is an eligibility threshold, not a quality score. Drafts, concept previews and sparse captions are excluded from these records and the sitemap. Use headings in descriptions for scope, constraints and outcome. Meaningful titles, alt text and genuine evidence still matter.

Suggested journal topics to validate against enquiries: preparing a BOQ for an electrical contractor; what an installation proposal should specify; coordinating electrical work with architecture and mechanical systems; testing and handover records; assessing an existing unit before intelligent-control upgrades. Explain the actual team process and avoid unsupported code/compliance claims.

Connect each social video to its documented project or relevant journal article. Treat social reach as distribution and the website as qualification and proof. There is no verified evidence here that influencers are incapable of winning major work.

After the domain is connected, use free Google Search Console, submit `/sitemap.xml`, inspect Persian project/article pages and review queries that result in *qualified* enquiries. Improve an existing useful article before making dozens of thin location pages. Publish English only when it has real translated content.

This follows Google's preference for original, helpful material with evidence of first-hand experience: [Google Search Central](https://developers.google.com/search/docs/fundamentals/creating-helpful-content). Rankings and growth are not guaranteed.

## Free infrastructure and publication gate

One Cloudflare D1 database holds articles, enquiries, media chunks, assistant settings and admin sessions. Worker assets serve the frontend. No R2, KV, Access/Zero Trust, PayPal, external login provider or paid notification service is required by this implementation. Groq is optional and limited by the provider/account; failure never becomes a fictional response.

The D1 Free database limit is 500 MB; the media library is capped at 400 MB to leave room for overhead. Compress films and curate the library. Free quotas can stop requests; unlimited storage or usage is not promised. See [deployment instructions](DEPLOYMENT.md) and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

Everything in this revision is a local preview. Before any GitHub publication, ask the owner to review it. Publish only after the owner says **OK PUBLISH THIS NOW**. No earlier publication approval applies to this revision.
