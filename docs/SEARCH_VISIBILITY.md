# Search and AI discovery checklist

The production app is a static-first React/PWA with a separate Express/Vercel API; it is **not a WordPress site**. WordPress REST API settings in third-party guides do not apply directly. Keep the existing `websiteSecurityShield.js`, Express route guards, Vercel security headers, and API tests as the relevant controls.

## Implemented in the repository

- Canonical public URL: <https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/>. Both HTML entry points publish this canonical URL; the Vercel copy is treated as an alternate deployment.
- `robots.txt` allows public pages, disallows `/api/` from crawling, and points to the XML sitemap. This is a crawler hint, **not** an API access-control mechanism.
- `sitemap.xml` contains the canonical app, policy pages, marketing page, and published user-guide HTML pages. `lastmod` is intentionally omitted until per-page modification dates can be supplied accurately. The machine-readable `llms.txt` is linked separately and is not listed as an indexable HTML sitemap page.
- `llms.txt` describes the product and links to its public app, documentation, source repository, and release. It is an optional, emerging convention—not an established crawler protocol, sitemap replacement, or guarantee that ChatGPT, Gemini, Claude, or other AI systems will fetch, trust, or cite the site.
- Both HTML entry points have a human-readable title and description, canonical URL, Open Graph and Twitter share-card metadata (including image alt text), and SoftwareApplication JSON-LD.
- The app share image is checked by the visibility regression test for local existence; its declared URL is the canonical GitHub Pages asset.

## Owner actions required (cannot be completed by a code-only change)

1. **Google Search Console:** add the URL-prefix property `https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/`, complete Google's ownership verification, then submit `https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/sitemap.xml`.
2. **Bing Webmaster Tools:** add the same canonical URL, verify ownership (or import the verified Google Search Console property), then submit the sitemap.
3. Inspect coverage/indexing reports after verification. Sitemap submission is a discovery hint; it does not guarantee crawling, indexing, ranking, or AI citations.

Do not commit a made-up verification token. The site owner must copy the actual HTML verification file or meta token supplied by each webmaster service. A token can be added to the repository after the owner provides it through the normal secure workflow; never paste passwords or access tokens into source files.

## Maintenance checks

- Keep root and `public/` copies of `robots.txt` and `sitemap.xml` in sync; `scripts/publish-static-pages.mjs` is the generator for the GitHub Pages copies.
- After publishing, verify the canonical site, sitemap, robots file, `llms.txt`, and social image in both deployment previews. The current working branch has not been deployed, so its live HTTP responses have not been verified.
- Do not use `robots.txt` as a security boundary. API authorization, trusted-origin checks, request limits, body-size caps, and response headers remain enforced by server/middleware code and must continue to be covered by security tests.
- The security shield's URL/UA pattern checks are heuristic defense-in-depth, not a substitute for a managed WAF or vulnerability assessment. The in-memory IP/request counters are best-effort per runtime instance; they reset on restart and are not shared across scaled instances. Do not describe them as guaranteed DDoS prevention.
- The interactive marketing page is a separate static HTML document with inline scripts/styles. App-shell CSP metadata does not automatically secure that separate document; review its own CSP and response headers before treating the marketing page as having the same browser policy.
