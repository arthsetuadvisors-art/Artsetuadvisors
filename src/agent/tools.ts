import {
  getComplianceDeadlines,
  getServiceChecklist,
  listServicesSummary,
} from '../knowledge/advisory.js';
import type { LeadStore } from '../storage/leadStore.js';
import type { ServiceCategory } from '../types.js';

export const SERVICE_ENUM: ServiceCategory[] = [
  'gst_registration',
  'gst_filing',
  'income_tax_filing',
  'tds_compliance',
  'company_registration',
  'roc_compliance',
  'tax_notice',
  'msme_udyam',
  'accounting_bookkeeping',
  'general_advisory',
];

export const ADVISORY_TOOLS = [
  {
    type: 'function' as const,
    name: 'list_services',
    description:
      'Returns the summary list of Tax, GST, and Business Compliance advisory services offered by ArthSetu Advisors.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function' as const,
    name: 'get_document_checklist',
    description:
      'Returns the required document checklist, ideal audience, typical timeline, and notes for a specific advisory service.',
    parameters: {
      type: 'object',
      properties: {
        service: {
          type: 'string',
          enum: SERVICE_ENUM,
          description: 'The advisory service identifier.',
        },
      },
      required: ['service'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_compliance_deadlines',
    description:
      'Returns standard Indian statutory filing due dates for GST, Income Tax, TDS, or ROC/MCA compliance.',
    parameters: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['gst', 'income_tax', 'tds', 'roc', 'all'],
          description: 'Compliance category to filter by. Defaults to all.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'save_lead',
    description:
      'Saves a prospective client lead and callback request once the user provides at least their name and required service.',
    parameters: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Full name of the user.',
        },
        service: {
          type: 'string',
          enum: SERVICE_ENUM,
          description: 'Primary service the user is interested in.',
        },
        businessName: {
          type: 'string',
          description: 'Business or company name, if shared.',
        },
        entityType: {
          type: 'string',
          description:
            'Entity type if known (e.g., Individual, Proprietorship, Partnership, LLP, Pvt Ltd, OPC).',
        },
        turnoverBracket: {
          type: 'string',
          description: 'Approximate annual turnover bracket, if shared.',
        },
        preferredCallbackTime: {
          type: 'string',
          description: 'When the user prefers an advisor callback (e.g., Tomorrow 11 AM IST).',
        },
        language: {
          type: 'string',
          description: 'Preferred conversation language (e.g., English, Hindi, Hinglish).',
        },
        notes: {
          type: 'string',
          description: 'Concise summary of the user query or requirements.',
        },
      },
      required: ['name', 'service'],
    },
  },
  {
    type: 'function' as const,
    name: 'request_human_handoff',
    description:
      'Escalates the conversation to a human ArthSetu advisor for tax notices, audits, disputes, fee quotes, or explicit human requests.',
    parameters: {
      type: 'object',
      properties: {
        customerName: {
          type: 'string',
          description: 'Customer name if known.',
        },
        reason: {
          type: 'string',
          description: 'Short reason for escalation (e.g., GST DRC-01 notice, explicit human request).',
        },
        urgency: {
          type: 'string',
          enum: ['low', 'normal', 'high'],
          description: 'Use high for tax notices with response deadlines or urgent compliance risks.',
        },
        summary: {
          type: 'string',
          description: 'Brief 1-2 sentence context summary for the advisor.',
        },
      },
      required: ['reason', 'urgency', 'summary'],
    },
  },
];

export interface ToolExecutionContext {
  phone: string;
  profileName?: string;
  source: 'whatsapp' | 'simulator';
  leadStore: LeadStore;
  onHandoff?: (handoffId: string) => void;
}

export interface ToolExecutionOutput {
  result: Record<string, unknown>;
  isError?: boolean;
}

export function executeAdvisoryTool(
  toolName: string,
  args: Record<string, unknown> | undefined,
  ctx: ToolExecutionContext,
): ToolExecutionOutput {
  const safeArgs = args ?? {};

  switch (toolName) {
    case 'list_services': {
      return {
        result: { services: listServicesSummary() },
      };
    }

    case 'get_document_checklist': {
      const serviceRaw = String(safeArgs.service ?? 'general_advisory');
      const service = SERVICE_ENUM.includes(serviceRaw as ServiceCategory)
        ? (serviceRaw as ServiceCategory)
        : 'general_advisory';
      return {
        result: { checklist: getServiceChecklist(service) },
      };
    }

    case 'get_compliance_deadlines': {
      const categoryRaw = String(safeArgs.category ?? 'all');
      const allowed = ['gst', 'income_tax', 'tds', 'roc', 'all'];
      const category = allowed.includes(categoryRaw)
        ? (categoryRaw as 'gst' | 'income_tax' | 'tds' | 'roc' | 'all')
        : 'all';
      return {
        result: {
          deadlines: getComplianceDeadlines(category),
          disclaimer:
            'Standard statutory due dates shown. Government portals may notify extensions; confirm with an advisor before filing.',
        },
      };
    }

    case 'save_lead': {
      const name = String(safeArgs.name ?? ctx.profileName ?? '').trim();
      const serviceRaw = String(safeArgs.service ?? 'general_advisory');
      const service = SERVICE_ENUM.includes(serviceRaw as ServiceCategory)
        ? (serviceRaw as ServiceCategory)
        : 'general_advisory';

      if (!name) {
        return {
          isError: true,
          result: { error: 'Customer name is required to save a lead.' },
        };
      }

      const lead = ctx.leadStore.saveLead({
        phone: ctx.phone,
        name,
        service,
        businessName: safeArgs.businessName ? String(safeArgs.businessName) : undefined,
        entityType: safeArgs.entityType ? String(safeArgs.entityType) : undefined,
        turnoverBracket: safeArgs.turnoverBracket ? String(safeArgs.turnoverBracket) : undefined,
        preferredCallbackTime: safeArgs.preferredCallbackTime
          ? String(safeArgs.preferredCallbackTime)
          : undefined,
        language: safeArgs.language ? String(safeArgs.language) : undefined,
        notes: safeArgs.notes ? String(safeArgs.notes) : undefined,
        source: ctx.source,
      });

      return {
        result: {
          saved: true,
          leadId: lead.id,
          message: `Lead ${lead.id} saved for ${lead.name} (${lead.service}).`,
        },
      };
    }

    case 'request_human_handoff': {
      const reason = String(safeArgs.reason ?? 'Advisor consultation requested').trim();
      const urgencyRaw = String(safeArgs.urgency ?? 'normal');
      const urgency =
        urgencyRaw === 'low' || urgencyRaw === 'high' ? urgencyRaw : 'normal';
      const summary = String(safeArgs.summary ?? reason).trim();

      const handoff = ctx.leadStore.saveHandoff({
        phone: ctx.phone,
        customerName: safeArgs.customerName
          ? String(safeArgs.customerName)
          : ctx.profileName,
        reason,
        urgency,
        summary,
      });

      ctx.onHandoff?.(handoff.id);

      return {
        result: {
          escalated: true,
          handoffId: handoff.id,
          urgency: handoff.urgency,
          message:
            'Human advisor escalation recorded. Assure the user that an advisor will reach out promptly.',
        },
      };
    }

    default:
      return {
        isError: true,
        result: { error: `Unknown tool: ${toolName}` },
      };
  }
}
