import express, { type Request, type Response, type NextFunction } from 'express';
import type { AdvisoryAgent } from './agent/advisoryAgent.js';
import type { AppConfig } from './config.js';
import type { LeadStore } from './storage/leadStore.js';
import type { SessionStore } from './storage/sessionStore.js';
import type { GoogleSheetsSync } from './storage/sheetsSync.js';
import type { WhatsAppClient } from './whatsapp/client.js';
import { parseWhatsAppWebhook } from './whatsapp/parser.js';
import { verifyMetaSignature } from './whatsapp/signature.js';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

const MAX_SEEN_IDS = 1000;

export function createApp(deps: {
  config: AppConfig;
  agent: AdvisoryAgent;
  whatsapp: WhatsAppClient;
  leadStore: LeadStore;
  sessionStore: SessionStore;
  sheetsSync?: GoogleSheetsSync;
}) {
  const { config, agent, whatsapp, leadStore, sessionStore, sheetsSync } = deps;
  const app = express();

  // Deduplicate Meta webhook retries so users don't get double replies.
  const seenMessageIds = new Set<string>();
  const trackMessageId = (id: string): boolean => {
    if (seenMessageIds.has(id)) return false;
    seenMessageIds.add(id);
    if (seenMessageIds.size > MAX_SEEN_IDS) {
      const oldest = seenMessageIds.values().next().value;
      if (oldest) seenMessageIds.delete(oldest);
    }
    return true;
  };

  app.use(
    express.json({
      limit: '2mb',
      verify: (req: RawBodyRequest, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );

  const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
    if (!config.ADMIN_API_KEY) {
      next();
      return;
    }
    const provided = req.header('x-api-key');
    if (provided !== config.ADMIN_API_KEY) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    next();
  };

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      business: config.BUSINESS_NAME,
      model: config.GEMINI_MODEL,
      geminiConfigured: Boolean(config.GEMINI_API_KEY),
      whatsappConfigured: whatsapp.isConfigured(),
      sheetsSyncEnabled: Boolean(sheetsSync?.isEnabled()),
      simulatorEnabled: config.ENABLE_SIMULATOR,
    });
  });

  // Meta Webhook Verification (GET /webhook)
  app.get('/webhook', (req: Request, res: Response) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === config.WHATSAPP_VERIFY_TOKEN) {
      res.status(200).send(challenge);
      return;
    }
    res.status(403).send('Forbidden');
  });

  // Meta Webhook Message Receiver (POST /webhook)
  app.post('/webhook', (req: RawBodyRequest, res: Response) => {
    if (config.WHATSAPP_APP_SECRET) {
      const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
      const sigHeader = req.header('x-hub-signature-256');
      if (!verifyMetaSignature(rawBody, sigHeader, config.WHATSAPP_APP_SECRET)) {
        res.status(401).json({ error: 'Invalid signature' });
        return;
      }
    }

    const messages = parseWhatsAppWebhook(req.body);
    // Respond immediately so Meta doesn't time out and retry the webhook.
    res.status(200).send('EVENT_RECEIVED');

    for (const msg of messages) {
      if (!trackMessageId(msg.messageId)) {
        continue;
      }

      void (async () => {
        try {
          await whatsapp.markAsRead(msg.messageId);
          const reply = await agent.handleMessage({
            phone: msg.from,
            text: msg.text,
            profileName: msg.profileName,
            source: 'whatsapp',
          });

          if (whatsapp.isConfigured()) {
            await whatsapp.sendText(msg.from, reply.replyText);
          } else {
            console.log(`[WhatsApp dry-run -> ${msg.from}]:\n${reply.replyText}`);
          }
        } catch (err) {
          console.error(`[Webhook] Error processing message ${msg.messageId}:`, err);
        }
      })();
    }
  });

  // Local test simulator (POST /simulate) — test the AI agent without Meta credentials
  if (config.ENABLE_SIMULATOR) {
    app.post('/simulate', requireAdmin, async (req: Request, res: Response) => {
      const phone = String(req.body?.phone ?? '919999999999').trim();
      const message = String(req.body?.message ?? '').trim();
      const name = req.body?.name ? String(req.body.name).trim() : undefined;

      if (!message) {
        res.status(400).json({ error: 'Field "message" is required.' });
        return;
      }

      try {
        const reply = await agent.handleMessage({
          phone,
          text: message,
          profileName: name,
          source: 'simulator',
        });
        res.json({
          phone,
          reply: reply.replyText,
          toolsCalled: reply.toolsCalled,
          handoffTriggered: reply.handoffTriggered,
          interactionId: reply.interactionId,
        });
      } catch (err) {
        const messageText = err instanceof Error ? err.message : 'Unexpected error';
        res.status(500).json({ error: messageText });
      }
    });
  }

  // View captured leads & escalations (protect with ADMIN_API_KEY in production)
  app.get('/api/leads', requireAdmin, (_req: Request, res: Response) => {
    res.json({
      leads: leadStore.listLeads(),
      handoffs: leadStore.listHandoffs(),
    });
  });

  app.post('/api/sessions/:phone/reset', requireAdmin, (req: Request, res: Response) => {
    const phone = String(req.params.phone);
    sessionStore.reset(phone);
    res.json({ reset: true, phone });
  });

  return app;
}
