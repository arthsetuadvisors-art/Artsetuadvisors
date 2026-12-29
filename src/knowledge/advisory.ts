import type { ServiceCategory } from '../types.js';

export interface AdvisoryServiceInfo {
  id: ServiceCategory;
  name: string;
  shortDescription: string;
  idealFor: string[];
  requiredDocuments: string[];
  typicalTimeline: string;
  /** Optional starting-from indicative fee range shown on WhatsApp (e.g., "₹1,499 onwards"). */
  indicativeFeeRange?: string;
  notes: string;
}

export interface ComplianceDeadline {
  compliance: string;
  category: 'gst' | 'income_tax' | 'tds' | 'roc';
  frequency: string;
  dueDate: string;
  appliesTo: string;
}

export const ADVISORY_SERVICES: Record<ServiceCategory, AdvisoryServiceInfo> = {
  gst_registration: {
    id: 'gst_registration',
    name: 'GST Registration',
    shortDescription:
      'End-to-end GSTIN application, business activity mapping, and portal setup.',
    idealFor: [
      'New businesses crossing the GST turnover threshold',
      'Inter-state suppliers and e-commerce sellers',
      'Service providers & consultants opting for voluntary registration',
    ],
    requiredDocuments: [
      'PAN card of proprietor / partners / company',
      'Aadhaar card & passport-size photo of proprietor / directors / partners',
      'Proof of business address (electricity bill / property tax receipt + rent agreement & NOC if rented)',
      'Bank account proof (cancelled cheque / bank statement front page)',
      'Certificate of Incorporation / Partnership Deed (for companies/LLPs/firms)',
      'Digital Signature Certificate (DSC) for Companies and LLPs',
    ],
    typicalTimeline: '3–7 working days (subject to GST officer verification)',
    notes: 'Exact threshold depends on state and goods vs services; an advisor will confirm applicability.',
  },
  gst_filing: {
    id: 'gst_filing',
    name: 'GST Return Filing (GSTR-1, GSTR-3B, Annual)',
    shortDescription:
      'Monthly or quarterly return filing, ITC reconciliation (GSTR-2B), and annual return support.',
    idealFor: [
      'Regular GST-registered businesses',
      'QRMP scheme taxpayers',
      'Composition dealers (CMP-08 / GSTR-4)',
    ],
    requiredDocuments: [
      'Sales register / B2B & B2C invoice summary',
      'Purchase register for Input Tax Credit (ITC) matching',
      'Credit/debit notes and advance receipts (if any)',
      'HSN/SAC summary',
      'Previous period return acknowledgements (for new onboarding)',
    ],
    typicalTimeline: 'Monthly or quarterly before statutory due dates',
    notes: 'Share invoice data 3–5 days before due dates to allow GSTR-2B reconciliation.',
  },
  income_tax_filing: {
    id: 'income_tax_filing',
    name: 'Income Tax Return (ITR) Filing & Planning',
    shortDescription:
      'ITR preparation for salaried individuals, freelancers, proprietors, firms, and companies.',
    idealFor: [
      'Salaried individuals & NRIs',
      'Freelancers & professionals (Section 44ADA)',
      'Proprietors, partnership firms, LLPs & companies',
    ],
    requiredDocuments: [
      'PAN & Aadhaar card',
      'Form 16 / Form 16A / Form 26AS & AIS/TIS',
      'Bank statements for all active accounts (full financial year)',
      'Investment & deduction proofs (80C, 80D, NPS, home loan interest, etc., if opting for Old Regime)',
      'Capital gains statements (stocks, mutual funds, property)',
      'Books of accounts / sales & expense summary (for business/freelance income)',
    ],
    typicalTimeline: '2–5 working days after complete document submission',
    notes: 'Regime comparison (Old vs New) is performed by an advisor before filing.',
  },
  tds_compliance: {
    id: 'tds_compliance',
    name: 'TDS Compliance & Returns',
    shortDescription:
      'TAN registration, TDS deduction guidance, challan deposit tracking, quarterly returns (24Q/26Q/27Q), and Form 16/16A.',
    idealFor: [
      'Companies, LLPs, and businesses liable for tax audit',
      'Businesses deducting TDS on salaries, rent, contractor, or professional fees',
    ],
    requiredDocuments: [
      'TAN details & TRACES portal access',
      'Monthly payroll / vendor payment sheet with PANs',
      'TDS challan payment receipts (CIN)',
      'Lower/Nil deduction certificates (if applicable)',
    ],
    typicalTimeline: 'Monthly challan + quarterly return cycle',
    notes: 'Late deposit or late filing attracts statutory interest and fees.',
  },
  company_registration: {
    id: 'company_registration',
    name: 'Company / LLP / Firm Registration',
    shortDescription:
      'Entity selection advisory and incorporation for Private Limited Company, OPC, LLP, or Partnership Firm.',
    idealFor: [
      'Founders starting a new venture',
      'Freelancers or proprietors upgrading to a formal entity',
      'Startups preparing for institutional funding',
    ],
    requiredDocuments: [
      'PAN & Aadhaar of all directors/partners',
      'Identity proof (Passport / Driving License / Voter ID)',
      'Latest address proof (bank statement / utility bill < 2 months old)',
      'Registered office utility bill + rent agreement & NOC from owner',
      'Passport-size photographs and proposed business names',
    ],
    typicalTimeline: '7–15 working days depending on MCA name & SPICe+ approval',
    notes: 'We help compare Pvt Ltd vs LLP vs OPC vs Proprietorship before you incorporate.',
  },
  roc_compliance: {
    id: 'roc_compliance',
    name: 'ROC & Annual MCA Compliance',
    shortDescription:
      'Annual filings (AOC-4, MGT-7/7A, LLP Form 8 & 11), DIR-3 KYC, board meetings, and statutory registers.',
    idealFor: [
      'Private Limited Companies & OPCs',
      'LLPs registered with MCA',
    ],
    requiredDocuments: [
      'Certificate of Incorporation, MOA/AOA or LLP Agreement',
      'Audited financial statements & trial balance',
      'Director/Designated Partner KYC details (mobile, email, DIN)',
      'Shareholding / partner contribution changes during the year',
    ],
    typicalTimeline: 'Annual / event-based per MCA statutory timelines',
    notes: 'Even companies with zero turnover must complete annual ROC filings to avoid heavy penalties.',
  },
  tax_notice: {
    id: 'tax_notice',
    name: 'GST / Income Tax Notice Assistance',
    shortDescription:
      'Review, reconciliation, and advisor-led response drafting for GST or Income Tax department notices.',
    idealFor: [
      'Taxpayers who received ASMT-10, DRC-01, GSTR-2A/3B mismatch, or Income Tax 139(9)/143(1)/142(1) notices',
    ],
    requiredDocuments: [
      'Copy of the notice (PDF/image) with DIN/reference number',
      'Original return filed for the relevant period',
      'Supporting invoices, bank statements, or reconciliation sheets',
    ],
    typicalTimeline: 'Urgent — depends strictly on the response deadline mentioned in the notice',
    notes: 'All notice responses require human advisor review immediately. Always escalate notice cases.',
  },
  msme_udyam: {
    id: 'msme_udyam',
    name: 'MSME / Udyam Registration',
    shortDescription:
      'Udyam registration for micro, small, and medium enterprises to access government schemes and priority credit.',
    idealFor: ['Small manufacturers, traders, and service businesses'],
    requiredDocuments: [
      'Aadhaar number of proprietor / managing partner / authorized director (linked to mobile for OTP)',
      'PAN of the business / proprietor',
      'Bank account number & IFSC',
      'NIC business activity description & investment/turnover details',
    ],
    typicalTimeline: '1–2 working days',
    notes: 'Quick online process once OTP verification is ready.',
  },
  accounting_bookkeeping: {
    id: 'accounting_bookkeeping',
    name: 'Accounting & Bookkeeping',
    shortDescription:
      'Monthly cloud bookkeeping, bank reconciliation, MIS reports, and audit-ready financials.',
    idealFor: ['Startups, SMEs, clinics, e-commerce sellers, and agencies'],
    requiredDocuments: [
      'Monthly sales & purchase invoices',
      'Expense bills and petty cash log',
      'Monthly bank & credit card statements',
      'Existing Tally / Zoho Books / QuickBooks backup (if migrating)',
    ],
    typicalTimeline: 'Ongoing monthly retainer',
    notes: 'Monthly bookkeeping makes GST, TDS, and year-end ITR filing smooth and error-free.',
  },
  general_advisory: {
    id: 'general_advisory',
    name: 'General Tax & Business Compliance Advisory',
    shortDescription:
      'Consultation on business structure, tax planning, registrations, and ongoing compliance roadmap.',
    idealFor: ['Founders, SMEs, and individuals exploring advisory support'],
    requiredDocuments: ['Brief summary of business type, turnover range, and key question'],
    typicalTimeline: 'Consultation callback within 1 business day',
    notes: 'Specific statutory advice is finalized by a qualified ArthSetu advisor during consultation.',
  },
};

export const COMPLIANCE_DEADLINES: ComplianceDeadline[] = [
  {
    compliance: 'GSTR-1 (Monthly)',
    category: 'gst',
    frequency: 'Monthly',
    dueDate: '11th of the following month',
    appliesTo: 'Regular taxpayers filing monthly',
  },
  {
    compliance: 'GSTR-1 / IFF (QRMP)',
    category: 'gst',
    frequency: 'Quarterly (IFF optional monthly)',
    dueDate: '13th of the month following the quarter (IFF: 13th of M1 & M2)',
    appliesTo: 'QRMP scheme taxpayers',
  },
  {
    compliance: 'GSTR-3B (Monthly)',
    category: 'gst',
    frequency: 'Monthly',
    dueDate: '20th of the following month',
    appliesTo: 'Regular taxpayers filing monthly',
  },
  {
    compliance: 'GSTR-3B (QRMP)',
    category: 'gst',
    frequency: 'Quarterly',
    dueDate: '22nd or 24th of the month following the quarter (state-dependent)',
    appliesTo: 'QRMP scheme taxpayers',
  },
  {
    compliance: 'GSTR-9 / 9C (Annual Return)',
    category: 'gst',
    frequency: 'Annual',
    dueDate: '31st December following the financial year',
    appliesTo: 'Eligible GST-registered taxpayers above turnover thresholds',
  },
  {
    compliance: 'TDS Payment Challan',
    category: 'tds',
    frequency: 'Monthly',
    dueDate: '7th of the following month (30th April for March)',
    appliesTo: 'All deductors',
  },
  {
    compliance: 'TDS Quarterly Returns (24Q / 26Q / 27Q)',
    category: 'tds',
    frequency: 'Quarterly',
    dueDate: '31st Jul, 31st Oct, 31st Jan, 31st May',
    appliesTo: 'All deductors with TAN',
  },
  {
    compliance: 'Advance Tax Installments',
    category: 'income_tax',
    frequency: 'Quarterly',
    dueDate: '15th Jun (15%), 15th Sep (45%), 15th Dec (75%), 15th Mar (100%)',
    appliesTo: 'Taxpayers with net tax liability above threshold',
  },
  {
    compliance: 'Income Tax Return (Non-Audit)',
    category: 'income_tax',
    frequency: 'Annual',
    dueDate: '31st July (check official CBDT notifications for any extensions)',
    appliesTo: 'Individuals, HUFs, firms not requiring tax audit',
  },
  {
    compliance: 'LLP Form 11 & Form 8',
    category: 'roc',
    frequency: 'Annual',
    dueDate: 'Form 11: 30th May | Form 8: 30th October',
    appliesTo: 'All registered LLPs',
  },
  {
    compliance: 'DIR-3 KYC',
    category: 'roc',
    frequency: 'Annual',
    dueDate: '30th September',
    appliesTo: 'All individuals holding an active DIN',
  },
  {
    compliance: 'Company AOC-4 & MGT-7 / 7A',
    category: 'roc',
    frequency: 'Annual',
    dueDate: 'AOC-4: 30 days from AGM | MGT-7/7A: 60 days from AGM',
    appliesTo: 'Private Limited, OPC (separate timelines apply), and Public Companies',
  },
];

export function listServicesSummary() {
  return Object.values(ADVISORY_SERVICES).map((s) => ({
    id: s.id,
    name: s.name,
    shortDescription: s.shortDescription,
    typicalTimeline: s.typicalTimeline,
    ...(s.indicativeFeeRange ? { indicativeFeeRange: s.indicativeFeeRange } : {}),
  }));
}

export function getServiceChecklist(serviceId: ServiceCategory): AdvisoryServiceInfo {
  return ADVISORY_SERVICES[serviceId] ?? ADVISORY_SERVICES.general_advisory;
}

export function getComplianceDeadlines(category?: 'gst' | 'income_tax' | 'tds' | 'roc' | 'all') {
  if (!category || category === 'all') {
    return COMPLIANCE_DEADLINES;
  }
  return COMPLIANCE_DEADLINES.filter((d) => d.category === category);
}
