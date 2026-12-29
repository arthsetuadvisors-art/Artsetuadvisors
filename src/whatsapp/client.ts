import type { AppConfig } from '../config.js';

const WHATSAPP_MAX_TEXT_LENGTH = 4000;

/**
 * Splits long replies cleanly on paragraph or line boundaries for WhatsApp's 4096-char limit.
 */
export function splitWhatsAppMessage(
  text: string,
  maxLength = WHATSAPP_MAX_TEXT_LENGTH,
): string[] {
  const cleaned = text.trim();
  if (cleaned.length <= maxLength) {
    return cleaned ? [cleaned] : [];
  }

  const chunks: string[] = [];
  let remaining = cleaned;

  while (remaining.length > maxLength) {
    let splitIdx = remaining.lastIndexOf('\n\n', maxLength);
    if (splitIdx < maxLength * 0.4) {
      splitIdx = remaining.lastIndexOf('\n', maxLength);
    }
    if (splitIdx < maxLength * 0.4) {
      splitIdx = remaining.lastIndexOf(' ', maxLength);
    }
    if (splitIdx <= 0) {
      splitIdx = maxLength;
    }

    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) {
    chunks.push(remaining);
  }

  return chunks;
}

export class WhatsAppClient {
  private readonly baseUrl: string;

  constructor(
    private readonly config: Pick<
      AppConfig,
      'WHATSAPP_API_VERSION' | 'WHATSAPP_ACCESS_TOKEN' | 'WHATSAPP_PHONE_NUMBER_ID'
    >,
  ) {
    this.baseUrl = `https://graph.facebook.com/${config.WHATSAPP_API_VERSION}/${config.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  }

  isConfigured(): boolean {
    return Boolean(this.config.WHATSAPP_ACCESS_TOKEN && this.config.WHATSAPP_PHONE_NUMBER_ID);
  }

  async markAsRead(messageId: string): Promise<void> {
    if (!this.isConfigured()) return;

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: messageId,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.warn(`[WhatsApp] Failed to mark ${messageId} as read: ${response.status} ${errText}`);
    }
  }

  async sendText(to: string, body: string): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error(
        'WhatsApp Cloud API credentials missing (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID).',
      );
    }

    const chunks = splitWhatsAppMessage(body);
    for (const chunk of chunks) {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'text',
          text: {
            preview_url: false,
            body: chunk,
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`WhatsApp sendText failed (${response.status}): ${errText}`);
      }
    }
  }
}
