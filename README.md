# Free GST Billing Software for India — Bharat GST Free Billing

Bharat GST Free Billing is free, open-source (MIT) invoicing and business-record software for Indian shops and small businesses. Create GST and non-GST invoices, manage stock, maintain customer and supplier records, track payments, and review business reports. Core billing workflows are offline-first after setup.

Business records are stored locally by default. Optional connected features need configuration and may require internet access. The app prepares supported GST summaries and exports for review; it does **not** submit returns to the GST portal and is not tax or legal advice.

- **Use the app:** [Open Bharat GST Free Billing](https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/)
- **Explore:** [GST billing software overview](https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/gst-billing-software.html)
- **Get started:** [Read the user guide](https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/user-guide/)
- **Privacy and security:** [Privacy notice](https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/privacy.html) · [Security policy](./SECURITY.md)
- **Source and downloads:** [GitHub repository](https://github.com/abhishekagrahari307-max/Bharat-GST-Free-Billing) · [Releases](https://github.com/abhishekagrahari307-max/Bharat-GST-Free-Billing/releases)

## What it helps with

- GST and non-GST invoices and related sales documents.
- Customer and supplier records, payment tracking, purchases, inventory and reports.
- Supported GST summaries and export files to help prepare records for review.
- Local-first records, offline use after setup, and user-controlled export/backup options.
- Optional QR-based mobile-to-PC pairing; availability depends on network and device configuration.

The marketing page includes illustrative figures and interface visuals; consult the live app and guide for actual behavior. Review invoices, exports and filing decisions with a qualified tax professional and current GST guidance.

## Quick start

### Use the hosted app

Open the [web app](https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/) in a supported browser. See the [installation guide](https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/user-guide/install.html) for offline/PWA setup and platform-specific details.

### Run locally

Requirements and available scripts are listed in `package.json`. For a local development environment:

```bash
npm ci
npm run dev
```

For production build and static publishing:

```bash
npm run build:pages
```

### Tests and checks

```bash
npm run lint
npm run test:unit
node scripts/website-visibility-test.mjs
node scripts/website-security-test.mjs
```

The security regression suite is not a penetration test. See the [security policy](./SECURITY.md) for vulnerability reporting.

## License

Open-source under the [MIT License](./LICENSE). Created and maintained by Abhishek Agrahari.
