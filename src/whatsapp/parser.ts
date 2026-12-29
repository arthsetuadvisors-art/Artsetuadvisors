import type { IncomingWhatsAppMessage } from '../types.js';

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: {
        contacts?: Array<{
          wa_id?: string;
          profile?: { name?: string };
        }>;
        messages?: Array<{
          id?: string;
          from?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          interactive?: {
            type?: string;
            button_reply?: { title?: string; id?: string };
            list_reply?: { title?: string; id?: string };
          };
          image?: { caption?: string };
          document?: { caption?: string; filename?: string };
        }>;
      };
    }>;
  }>;
}

/**
 * Extracts user messages from a Meta WhatsApp Cloud API webhook payload.
 * Status updates (sent/delivered/read) are intentionally skipped.
 */
export function parseWhatsAppWebhook(payload: unknown): IncomingWhatsAppMessage[] {
  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const body = payload as MetaWebhookPayload;
  if (body.object && body.object !== 'whatsapp_business_account') {
    return [];
  }

  const extracted: IncomingWhatsAppMessage[] = [];

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value?.messages?.length) continue;

      const nameByPhone = new Map<string, string>();
      for (const contact of value.contacts ?? []) {
        if (contact.wa_id && contact.profile?.name) {
          nameByPhone.set(contact.wa_id, contact.profile.name);
        }
      }

      for (const msg of value.messages) {
        if (!msg.id || !msg.from) continue;

        const base = {
          messageId: msg.id,
          from: msg.from,
          profileName: nameByPhone.get(msg.from),
          timestamp: msg.timestamp ?? String(Math.floor(Date.now() / 1000)),
        };

        switch (msg.type) {
          case 'text': {
            const text = msg.text?.body?.trim() ?? '';
            if (text) {
              extracted.push({ ...base, type: 'text', text });
            }
            break;
          }
          case 'interactive': {
            const title =
              msg.interactive?.button_reply?.title ??
              msg.interactive?.list_reply?.title ??
              msg.interactive?.button_reply?.id ??
              msg.interactive?.list_reply?.id ??
              '';
            if (title.trim()) {
              extracted.push({ ...base, type: 'interactive', text: title.trim() });
            }
            break;
          }
          case 'audio':
            extracted.push({
              ...base,
              type: 'audio',
              text: '[User sent a voice note]',
            });
            break;
          case 'image':
            extracted.push({
              ...base,
              type: 'image',
              text: msg.image?.caption?.trim()
                ? `[User sent an image with caption]: ${msg.image.caption.trim()}`
                : '[User sent an image]',
            });
            break;
          case 'document':
            extracted.push({
              ...base,
              type: 'document',
              text: msg.document?.caption?.trim()
                ? `[User sent document "${msg.document.filename ?? 'file'}" with caption]: ${msg.document.caption.trim()}`
                : `[User sent document "${msg.document?.filename ?? 'file'}"]`,
            });
            break;
          default:
            extracted.push({
              ...base,
              type: 'unknown',
              text: `[User sent unsupported message type: ${msg.type ?? 'unknown'}]`,
            });
            break;
        }
      }
    }
  }

  return extracted;
}
