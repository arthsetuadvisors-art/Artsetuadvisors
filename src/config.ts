import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-helium'),

  WHATSAPP_API_VERSION: z.string().default('v22.0'),
  WHATSAPP_ACCESS_TOKEN: z.string().default(''),
  WHATSAPP_PHONE_NUMBER_ID: z.string().default(''),
  WHATSAPP_VERIFY_TOKEN: z.string().default('arthsetu_verify_token_change_me'),
  WHATSAPP_APP_SECRET: z.string().default(''),

  ADMIN_API_KEY: z.string().default(''),
  DATA_DIR: z.string().default('./data'),
  ENABLE_SIMULATOR: z
    .string()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true' || v === '1'),

  BUSINESS_NAME: z.string().default('ArthSetu Advisors'),
  BUSINESS_HOURS: z.string().default('Mon-Sat, 10:00 AM - 7:00 PM IST'),
  BUSINESS_EMAIL: z.string().default('arthsetuadvisors@gmail.com'),
  BUSINESS_PHONE: z.string().default('+91-XXXXXXXXXX'),
  BUSINESS_ADDRESS: z.string().default(''),

  // Google Sheets sync (via Apps Script Web App webhook — see scripts/google-sheets-webhook.gs)
  GOOGLE_SHEETS_SPREADSHEET_ID: z
    .string()
    .default('1cyhCzMZzwd-XT8pMZkEEstwQdpRZVDw-z9mtPSpsNE4'),
  GOOGLE_SHEETS_WEBHOOK_URL: z.string().default(''),
  GOOGLE_SHEETS_WEBHOOK_SECRET: z.string().default(''),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return EnvSchema.parse(env);
}
