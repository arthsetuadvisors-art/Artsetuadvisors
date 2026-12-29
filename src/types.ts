export type ServiceCategory =
  | 'gst_registration'
  | 'gst_filing'
  | 'income_tax_filing'
  | 'tds_compliance'
  | 'company_registration'
  | 'roc_compliance'
  | 'tax_notice'
  | 'msme_udyam'
  | 'accounting_bookkeeping'
  | 'general_advisory';

export interface LeadRecord {
  id: string;
  createdAt: string;
  phone: string;
  name: string;
  businessName?: string;
  service: ServiceCategory;
  entityType?: string;
  turnoverBracket?: string;
  preferredCallbackTime?: string;
  language?: string;
  notes?: string;
  source: 'whatsapp' | 'simulator';
  status: 'new' | 'handoff_requested';
}

export interface HandoffRecord {
  id: string;
  createdAt: string;
  phone: string;
  customerName?: string;
  reason: string;
  urgency: 'low' | 'normal' | 'high';
  summary: string;
  status: 'open';
}

export interface UserSession {
  phone: string;
  profileName?: string;
  previousInteractionId?: string;
  messageCount: number;
  handoffActive: boolean;
  lastMessageAt: string;
  createdAt: string;
}

export interface IncomingWhatsAppMessage {
  messageId: string;
  from: string;
  profileName?: string;
  timestamp: string;
  type: 'text' | 'interactive' | 'audio' | 'image' | 'document' | 'unknown';
  text: string;
}
