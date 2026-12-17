import { BookOpen, Users, Calculator, ShieldCheck } from 'lucide-react';

const REPORT_PILLARS = [
  {
    id: 'FINANCIAL',
    label: 'Financial Statements',
    Icon: BookOpen,
    tabs: [
      { id: 'pl', label: 'Profit & Loss' },
      { id: 'doubleentry', label: 'Trial Balance & JV (F4–F7)' },
      { id: 'balancesheet', label: 'Schedule III Balance Sheet' },
    ],
  },
  {
    id: 'PARTY_STOCK',
    label: 'Party, Stock & Aging',
    Icon: Users,
    tabs: [
      { id: 'aging', label: 'Outstanding & Aging' },
      { id: 'party', label: 'Party Outstanding' },
      { id: 'clients', label: 'Client Analytics' },
      { id: 'products', label: 'Product Performance' },
      { id: 'stock', label: 'Stock Valuation' },
      { id: 'costcentres', label: 'By Cost Centre', requiresCostCentre: true },
    ],
  },
  {
    id: 'TAX',
    label: 'Income Tax & 2B',
    Icon: Calculator,
    tabs: [
      { id: 'ent:fuzzy2b', label: 'GSTR-2B ITC Action Sheet' },
      { id: 'ent:itr', label: 'ITR-3/4, AIS & Form 26Q' },
      { id: 'ent:munim', label: 'Sec 43B(h) MSME & AI Munim' },
      { id: 'ent:notice', label: 'GST Notice Shield & GSTR-9' },
      { id: 'tds', label: 'TDS & TCS Register' },
    ],
  },
  {
    id: 'CA_AUDIT',
    label: 'CA Audit & Year-End',
    Icon: ShieldCheck,
    tabs: [
      { id: 'cadesk', label: 'SHA-256 Audit Chain & .bharatca' },
      { id: 'ent:cahub', label: 'CA Multi-Client Hub' },
      { id: 'ent:rollover', label: '31 March Year-End Rollover' },
      { id: 'ent:supplychain', label: 'Multi-Godown, FEFO & BOM' },
      { id: 'ent:forecast', label: '30-Day Cash & Dead-Stock AI' },
    ],
  },
];

export { REPORT_PILLARS };
