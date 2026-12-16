# Bharat GST — feature inventory, implementation evidence, and gaps

**Reviewed:** 21 November 2026  
**Purpose:** a product-grounded inventory for owners and developers. This is not a promise that every feature advertised by another vendor exists here, and it is not tax/legal advice.

## How to read the status

- **Implemented (repo evidence):** a dedicated screen/component, calculation/export workflow, or supporting service exists in this repository.
- **Test-covered:** one or more automated tests exercise core logic or output. This is not a substitute for testing every device, server deployment, portal response, or tax scenario.
- **Manual / file hand-off:** the app creates a document or file for the user to review and submit elsewhere; this is not a live government integration.
- **Not verified / gap:** the feature was not found as a complete working workflow in this review. Do not advertise it as supported until it is built and end-to-end tested.

## 1. Billing and sales documents

**Implemented:** tax invoices; proforma/quotation-style documents; bill of supply; credit notes and debit notes; delivery challans; invoice numbering and print settings; PDF preview/print; invoice list, search, filters, saved filters, sorting, bulk actions, cancelled-document and trash workflows; duplicate/convert flows where applicable. Main implementation lives in `src/components/InvoiceGenerator.jsx`, `InvoicePreview.jsx`, `Dashboard.jsx`, `DebitNotes.jsx`, `InvoiceTrash.jsx`, and print-settings components.

**Test evidence:** `scripts/invoice-start-test.mjs`, `scripts/invoice-cards-test.mjs`, `scripts/debit-note-test.mjs`, `scripts/invoice-fit-test.mjs`, `scripts/whatsapp-pdf-test.mjs`.

**Conditional features:** sales orders and purchase orders are optional modules. Their availability is controlled from Settings and can vary with module preferences.

## 2. GST, invoice tax and rate calculation

**Implemented:** GST-inclusive/exclusive line pricing; CGST/SGST or IGST based on supply context; GST rate and HSN/SAC fields; discounts, round-off, cess, reverse-charge and TDS/TCS-related workflows where enabled; GSTIN validation helpers; place-of-supply fields; LUT/export/SEZ and currency options in invoice workflows. A separate **GST Calculator** page now estimates taxable value, CGST/SGST or IGST and total, with custom rates and copyable results.

**Test evidence:** `scripts/tax-test.mjs`, `scripts/discount-modes-test.mjs`, `scripts/hsnrates-test.mjs`, `scripts/lut-tds-test.mjs`, `scripts/fx-test.mjs`, `scripts/einvoice-test.mjs`, and `scripts/owner-home-test.mjs` (calculator calculation assertions).

**Limit:** the calculator is an estimate. It does not decide whether a supply is taxable, choose a legally correct rate for a product, or file a return.

## 3. GST returns and compliance files

**Implemented:** GST Returns workspace; GSTR-1 CSV and JSON generation/validation paths; GSTR-3B preparation/export and return summaries, now with an in-app structural JSON preflight before download; HSN summaries; purchase/GSTR-2B matching and discrepancy workflows; GSTR-9/CMP-08 working-paper and notice/audit support in the returns/CA areas; e-way-bill data export; NIC IRP e-invoice JSON construction/validation; manual import/save of IRN response values and printing IRN/signed-QR data on invoices.

**Test evidence:** `scripts/govt-gstr1-csv-test.mjs`, `scripts/gstr1-json-test.mjs`, `scripts/gstr3b-json-test.mjs`, `scripts/gstr2b-bill-test.mjs`, `scripts/complete-statutory-audit-test.mjs`, `scripts/einvoice-test.mjs`, `scripts/reverse-charge-test.mjs`.

**Manual / file hand-off—not direct filing:** return and e-way-bill exports are files for portal/offline-tool use. E-invoice JSON generation plus importing an IRP response is **not** direct IRP submission or automatic IRN generation. GSTR working papers are **not** proof that a return was filed. Direct GSTN/IRP submission needs a supported authorised integration and credentials; this repository should not claim it without that end-to-end integration.

## 4. Customers, suppliers and Khata

**Implemented:** client records, client capture/autofill, phone-first customer entry, customer ledger/payment history, opening balances and outstanding summaries; supplier information and supplier statements; customer search and invoice linking. Related code includes `ClientsView.jsx`, `ClientModal.jsx`, `ClientPaymentHistory.jsx`, `SupplierStatement.jsx`, and client-ledger utilities.

**Test evidence:** `scripts/client-ux-audit-test.mjs`, `scripts/client-ledger-test.mjs`, `scripts/phone-test.mjs`, `scripts/supplier-statement-test.mjs`.

## 5. Receipts, payments, expenses and cash

**Implemented:** receipts/payment vouchers; part payments and balances; payment history and editing; expense records/categories and payment state; cashbook entries; purchase bills, supplier payments and purchase orders (module dependent); payment and outstanding reports/reminders.

**Test evidence:** `scripts/cashbook-test.mjs`, `scripts/purchase-payments-test.mjs`, `scripts/purchase-lines-test.mjs`, and `scripts/client-ledger-test.mjs`.

## 6. Products, stock, POS and production

**Implemented:** products/services catalogue; stock movement and adjustments; units; low-stock alerts; barcode fields/scanning/labels; purchase-to-stock and sales-stock flows; stock valuation/COGS reports; price levels (optional); manufacturing/BOM production workflows (optional); size-based billing for supported trade workflows; counter POS helpers, cash-tender/change calculation, UPI QR generation and shop essentials.

**Test evidence:** `scripts/stock-test.mjs`, `scripts/barcode-test.mjs`, `scripts/cogs-test.mjs`, `scripts/manufacturing-test.mjs`, `scripts/price-levels-test.mjs`, `scripts/mrp-test.mjs`, `scripts/v55-express-pos-khata-test.mjs`.

**Not verified as full vertical POS:** no full restaurant KOT/KDS/table-service system or pharmacy batch-and-expiry management is claimed by this inventory. Industry fields are not equivalent to a full vertical ERP.

## 7. Accounting and reports

**Implemented:** cashbook and receipt flows; management/GST reports; sales, outstanding/ageing, party, stock and product reports; double-entry/accounting reports including trial balance, journal/ledger and financial statements in the accounting/report workspaces; cost-centre/project tagging where enabled; TDS/TCS report areas.

**Test evidence:** `scripts/double-entry-audit-test.mjs`, `scripts/cashbook-test.mjs`, `scripts/costcentre-test.mjs`, `scripts/supplier-statement-test.mjs`, `scripts/tally-xml-test.mjs`, `scripts/v5-autonomous-os-test.mjs`.

**Limit:** accounting outputs must be reviewed by the business/accountant. A test passing does not certify statutory books for every jurisdiction or business configuration.

## 8. Income tax and accountant workflows

**Implemented:** old-vs-new personal tax regime comparison, presumptive-taxing helpers, advance-tax and bank-statement CSV workflows, ITR summary/supporting workpapers, TDS/TCS reporting and CA/multi-client export/import utilities where configured.

**Test evidence:** `scripts/complete-statutory-audit-test.mjs`, `scripts/tally-xml-test.mjs`, and `scripts/v53-rollover-cahub-test.mjs`.

**Not direct submission:** no claim of automated login/submission to the Income Tax portal. Any generated working papers or files need user/accountant review.

## 9. Security, local storage, backups and device use

**Implemented:** local/PWA/offline-oriented workflows; app/staff locks and roles; encrypted-vault/recovery-key paths; backup/restore tooling; optional Google Drive backup; update controls; notification and system-health views; activity/integrity controls in supported audit paths; phone/PC pairing and sync utilities.

**Test evidence:** `scripts/security-backup-notif-test.mjs`, `scripts/server-lock-test.mjs`, `scripts/phone-access-test.mjs`, `scripts/phone-access-server-test.mjs`, `scripts/webrtc-p2p-test.mjs`, `scripts/progress-health-test.mjs`.

**Deployment caveat:** availability differs between local desktop, static hosting, and cloud/server deployments. Check the current deployment guide and test the chosen target; do not assume a local-only function is present in every hosted build.

## 10. Sharing, search and usability

**Implemented:** searchable navigation/quick search; user guide/help dictionary; WhatsApp/email/PDF sharing paths; keyboard shortcuts; notifications; menu customisation; light/dark mode; owner-simple and professional workspace modes; responsive layouts in many screens; separate component/view workspaces rather than one all-features content sheet. The new owner home provides shortcut cards and recent bills; the GST calculator is its own view.

**Test evidence:** `scripts/search-test.mjs`, `scripts/howto-test.mjs`, `scripts/attention-test.mjs`, `scripts/css-classes-test.mjs`, `scripts/client-ux-audit-test.mjs`, and `scripts/owner-home-test.mjs`.

## 11. Known gaps to build and verify before claiming parity with full ERP/POS suites

1. Direct GSTN return upload/filing and payment challan automation through an authorised integration.
2. Direct IRP API submit/cancel/status handling for e-invoices and direct e-way-bill API lifecycle, rather than file hand-off.
3. Automated bank feeds and production-grade reconciliation connectors; a CSV/manual workflow is not a bank feed.
4. Payroll, attendance, leave and statutory payroll filings.
5. Full restaurant POS: table management, KOT/KDS, recipe depletion and delivery-aggregator order sync.
6. Pharmacy/serial/batch/expiry and regulated vertical workflows end to end.
7. Full procurement/warehouse/barcode weighing and omnichannel retail operations where not covered by current screens.
8. Customer self-service portal and online storefront/payment gateway settlement integration, with plan/deployment-independent proof.
9. Automated scheduling/dispatch for recurring invoices and notifications where not currently present.
10. True app-wide interaction/E2E testing across each deployment, role, device size and data migration path.

## Suggested delivery order

**P0 — correctness and safety:** invoice/return calculations, supported file schemas, backup/restore, import validation, permissions, and honest user-facing status.  
**P1 — owner workflows:** finish the Owner mode usability pass screen by screen; guided first bill, payments/Khata, purchase/stock, reports and calculator.  
**P2 — integrations:** identify the authorised APIs/GSP/IRP provider and credentials/terms before implementing direct filings or payment/bank connections.  
**P3 — vertical products:** build restaurant, pharmacy, payroll and omnichannel workflows as separate tested modules only after their data models and acceptance tests exist.

## Important honesty rule

A feature is not "fully working" merely because a menu item, marketing card, data model, export file or test helper exists. For a strong claim, verify the user flow in the UI, persistence and error handling, automated tests, and an end-to-end deployment test. Never present manual exports as automatic filing or a calculation as professional tax advice.
