import type { HandoffRecord, LeadRecord } from '../types.js';

export interface SheetsSyncOptions {
  webhookUrl: string;
  secret?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface SheetsSyncResult {
  synced: boolean;
  skipped?: boolean;
  error?: string;
}

function formatIST(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Syncs captured WhatsApp leads and human-handoff escalations to Google Sheets
 * via a Google Apps Script Web App webhook (see scripts/google-sheets-webhook.gs).
 *
 * Sync failures are logged and returned without throwing so customer replies
 * and local JSON/CSV persistence are never disrupted.
 */
export class GoogleSheetsSync {
  private readonly webhookUrl: string;
  private readonly secret: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: SheetsSyncOptions) {
    this.webhookUrl = options.webhookUrl.trim();
    this.secret = (options.secret ?? '').trim();
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 8000;
  }

  isEnabled(): boolean {
    return Boolean(this.webhookUrl);
  }

  async syncLead(lead: LeadRecord): Promise<SheetsSyncResult> {
    return this.post({
      type: 'lead',
      secret: this.secret || undefined,
      row: [
        lead.id,
        formatIST(lead.createdAt),
        lead.phone,
        lead.name,
        lead.businessName ?? '',
        lead.service,
        lead.entityType ?? '',
        lead.turnoverBracket ?? '',
        lead.preferredCallbackTime ?? '',
        lead.language ?? '',
        lead.notes ?? '',
        lead.source,
        lead.status,
      ],
    });
  }

  async syncHandoff(handoff: HandoffRecord): Promise<SheetsSyncResult> {
    return this.post({
      type: 'handoff',
      secret: this.secret || undefined,
      row: [
        handoff.id,
        formatIST(handoff.createdAt),
        handoff.phone,
        handoff.customerName ?? '',
        handoff.urgency,
        handoff.reason,
        handoff.summary,
        handoff.status,
      ],
    });
  }

  private async post(payload: Record<string, unknown>): Promise<SheetsSyncResult> {
    if (!this.isEnabled()) {
      return { synced: false, skipped: true };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        const msg = `Google Sheets webhook returned HTTP ${response.status}: ${body.slice(0, 200)}`;
        console.warn(`[SheetsSync] ${msg}`);
        return { synced: false, error: msg };
      }

      const json = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (json.ok === false) {
        const msg = json.error || 'Apps Script webhook reported ok: false';
        console.warn(`[SheetsSync] ${msg}`);
        return { synced: false, error: msg };
      }

      return { synced: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[SheetsSync] Failed to sync to Google Sheets: ${msg}`);
      return { synced: false, error: msg };
    } finally {
      clearTimeout(timer);
    }
  }
}
