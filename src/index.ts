import { AdvisoryAgent } from './agent/advisoryAgent.js';
import { loadConfig } from './config.js';
import { createApp } from './server.js';
import { LeadStore } from './storage/leadStore.js';
import { SessionStore } from './storage/sessionStore.js';
import { GoogleSheetsSync } from './storage/sheetsSync.js';
import { WhatsAppClient } from './whatsapp/client.js';

const config = loadConfig();
const sessionStore = new SessionStore(config.DATA_DIR);
const sheetsSync = new GoogleSheetsSync({
  webhookUrl: config.GOOGLE_SHEETS_WEBHOOK_URL,
  secret: config.GOOGLE_SHEETS_WEBHOOK_SECRET,
});
const leadStore = new LeadStore(config.DATA_DIR, sheetsSync);
const whatsapp = new WhatsAppClient(config);
const agent = new AdvisoryAgent(config, sessionStore, leadStore);

const app = createApp({ config, agent, whatsapp, leadStore, sessionStore, sheetsSync });

app.listen(config.PORT, () => {
  console.log(`${config.BUSINESS_NAME} WhatsApp AI Agent running on port ${config.PORT}`);
  console.log(`  Health check : http://localhost:${config.PORT}/health`);
  console.log(`  Webhook URL  : http://localhost:${config.PORT}/webhook`);
  if (config.ENABLE_SIMULATOR) {
    console.log(`  Simulator    : POST http://localhost:${config.PORT}/simulate`);
  }
  console.log(`  Gemini model : ${config.GEMINI_MODEL} (configured: ${Boolean(config.GEMINI_API_KEY)})`);
  console.log(`  WhatsApp API : configured=${whatsapp.isConfigured()}`);
  console.log(`  Sheets sync  : enabled=${sheetsSync.isEnabled()}`);
});
