# Website security and discovery audit

**Scope:** source/config review of the Bharat GST Free Billing public web app, static marketing page, and published discovery assets. This is not a penetration test, live deployment check, or guarantee of search indexing.

## Search and AI discovery

- **Implemented:** canonical URLs and page titles/descriptions; SoftwareApplication JSON-LD; sitemap and `robots.txt`; public `llms.txt`; Open Graph and X/Twitter share cards; published social image.
- **Fixed in this audit:** the separate GST marketing page now links to `sitemap.xml` and `llms.txt`, includes social image alt/dimension metadata, and has a restrictive CSP with SHA-256 allowlisting for its inline executable scripts. The visibility regression test checks those hashes.
- **Fixed in this audit:** removed the sitemap's identical build-day `lastmod` value for every URL. It falsely implied all pages changed on every build. Root and `public/` sitemap copies are kept identical.
- **Fixed in this audit:** the `llms.txt` preamble now describes it as an optional convention, not a crawler protocol or promise of AI citations. Corrected its P2P pairing-PIN length to six digits and removed an unsupported “Zero-CVE” dependency claim.
- **Owner action required:** verify the canonical GitHub Pages property in Google Search Console and Bing Webmaster Tools, then submit the sitemap and review indexing reports. This requires control of the owner accounts and cannot be completed by repository code.
- A sitemap and metadata help discovery but do not guarantee crawling, indexing, ranking, link previews, or AI inclusion. Canonical tags direct search systems toward GitHub Pages; the Vercel deployment is an alternate host unless that policy is changed.

## Security

- **Implemented:** `SECURITY.md` and `.well-known/security.txt` provide a private vulnerability-reporting route; Vercel configures HSTS, `nosniff`, frame restrictions, a referrer policy, Permissions Policy, and related headers. The SPA and marketing page have document-level CSP policies; the marketing page's inline scripts are hash-pinned by a regression check.
- **Important limitation:** request-pattern checks in `middleware.js` are heuristic filters, not a managed WAF or complete vulnerability detector. The in-memory per-IP counters are best-effort per runtime instance, reset on restarts, and are not shared across scaled instances. They do **not** guarantee DDoS mitigation. Keep provider-level protections, monitoring, backups, and authorized testing in place.
- GitHub Pages does not receive the HTTP security headers configured in `vercel.json`. Document CSP applies where included in HTML; review other standalone static pages separately before assuming they receive the same policy.
- `npm audit --omit=dev` reported **0 production dependency vulnerabilities** in this workspace. The full development dependency tree reports five moderate advisories (including `glob`, `minimatch`, `semver`, `vite-plugin-pwa`, and `workbox-build`); npm suggests a `vite-plugin-pwa` version change that is not a safe automatic patch, so no dependency downgrade was made. Reassess these with a compatible upgrade plan.
- Autonomous red-team tools are not protective firewalls. Do not run them against a production site or third party without explicit authorization, a defined scope, and a safe test environment. No such tool was installed or run during this audit.

## Verification limits

- Source regression checks and dependency audit were run locally. No live DNS/HTTP checks, Google/Bing account verification, browser security scan, or authorized penetration test was performed for this audit.
- Vercel and GitHub Pages can apply different headers and routing; verify each deployed host separately after publishing changes.
