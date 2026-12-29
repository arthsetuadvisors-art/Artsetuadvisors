# ArthSetu Advisors — AI WhatsApp Agent

A production-ready TypeScript AI WhatsApp agent for **Tax, GST, and Business Compliance Advisory**, built with:

- **Node.js + TypeScript + Express**
- **Gemini API (Interactions API)** via `@google/genai` (`gemini-helium`)
- **Meta WhatsApp Cloud API** (official API, no middleman markup)

## Features

- **English, Hindi & Hinglish auto-detection** — replies naturally in the user's language and concise WhatsApp style.
- **Stateful multi-turn conversations** — tracks per-phone `previous_interaction_id` so context is preserved across turns (`/reset` starts a fresh chat).
- **Deterministic advisory tools (function calling)**:
  - `list_services` — GST, Income Tax (ITR), TDS, Incorporation, ROC/MCA, MSME/Udyam, Bookkeeping, Tax Notices
  - `get_document_checklist` — exact required documents, timeline, and notes per service
  - `get_compliance_deadlines` — standard Indian statutory due dates (GST, Income Tax, TDS, ROC)
  - `save_lead` — captures name, service, business/entity type, turnover bracket, and callback slot to `data/leads.json` & `data/leads.csv`
  - `request_human_handoff` — escalates tax notices, audits, disputes, fee quotes, or explicit human requests to `data/handoffs.json`
- **Production webhook security**:
  - `GET /webhook` Meta verification handshake
  - `X-Hub-Signature-256` HMAC-SHA256 verification (when `WHATSAPP_APP_SECRET` is set)
  - Webhook retry deduplication (prevents duplicate replies)
  - Automatic chunking for long replies (WhatsApp 4,096-character limit)
- **Built-in local simulator (`POST /simulate`)** so you can test the AI agent immediately before connecting a Meta WhatsApp Business number.

---

## Project Structure

```text
src/
├── config.ts                  # Zod-validated environment configuration
├── types.ts                   # Shared TypeScript interfaces
├── knowledge/advisory.ts      # Services, document checklists & statutory deadlines
├── storage/
│   ├── leadStore.ts           # JSON + CSV lead & handoff persistence
│   └── sessionStore.ts        # Per-user session & interaction ID tracking
├── agent/
│   ├── prompt.ts              # ArthSetu Advisors system instructions & guardrails
│   ├── tools.ts               # Gemini function definitions & executor
│   └── advisoryAgent.ts       # Multi-turn Gemini Interactions API loop
├── whatsapp/
│   ├── signature.ts           # Meta X-Hub-Signature-256 verifier
│   ├── parser.ts              # Incoming WhatsApp webhook parser
│   └── client.ts              # Meta Graph API sender & message splitter
├── server.ts                  # Express app (/health, /webhook, /simulate, /api/leads)
└── index.ts                   # Entrypoint
```

---

## Quick Start (Local)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` and add at least:
- `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey)
- Update `BUSINESS_PHONE`, `BUSINESS_EMAIL`, and `BUSINESS_HOURS` as needed.

### 3. Run in development mode

```bash
npm run dev
```

Or build and run for production:

```bash
npm run build
npm start
```

### 4. Test immediately with the Simulator (no WhatsApp setup needed)

```bash
curl -X POST http://localhost:3000/simulate \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "919876543210",
    "name": "Rahul",
    "message": "GST registration ke liye kaunse documents chahiye?"
  }'
```

Inspect captured leads and escalations:

```bash
curl http://localhost:3000/api/leads
```

Reset a conversation:

```bash
curl -X POST http://localhost:3000/api/sessions/919876543210/reset
```

---

## Connecting Meta WhatsApp Cloud API

1. Go to [Meta for Developers](https://developers.facebook.com/apps) → **Create App** → **Business** → add the **WhatsApp** product.
2. From **WhatsApp → API Setup**, copy:
   - **Phone Number ID** → `WHATSAPP_PHONE_NUMBER_ID`
   - **Permanent Access Token** (recommended via System User) → `WHATSAPP_ACCESS_TOKEN`
3. From **App Settings → Basic**, copy **App Secret** → `WHATSAPP_APP_SECRET`.
4. Set a strong custom string in `WHATSAPP_VERIFY_TOKEN`.
5. Expose your server over HTTPS (for local testing: `ngrok http 3000`; for production: deploy to Cloud Run, Render, Railway, or Fly.io).
6. In **WhatsApp → Configuration → Webhook**:
   - **Callback URL**: `https://your-domain.com/webhook`
   - **Verify Token**: the exact value from `WHATSAPP_VERIFY_TOKEN`
   - Subscribe to the **`messages`** webhook field.

---

## Connecting Google Sheets (Automatic Lead & Escalation Sync)

A Google Sheet is already linked for **ArthSetu Advisors — WhatsApp Leads** with formatted `Leads` and `Handoffs` tabs (IST timezone + status dropdowns):

- **Sheet URL**: `https://docs.google.com/spreadsheets/d/1cyhCzMZzwd-XT8pMZkEEstwQdpRZVDw-z9mtPSpsNE4/edit`

To enable live auto-sync (2 minutes, zero extra GCP/npm setup):

1. Open the Google Sheet above and go to **Extensions → Apps Script**.
2. Paste the contents of [`scripts/google-sheets-webhook.gs`](scripts/google-sheets-webhook.gs).
3. *(Recommended)* In **Project Settings → Script Properties**, add `WEBHOOK_SECRET` with a random secret string.
4. Click **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
5. Copy the Web App URL into `.env`:
   ```env
   GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
   GOOGLE_SHEETS_WEBHOOK_SECRET=same_random_secret
   ```

Leads and escalations are **always** saved locally to `data/leads.json`, `data/leads.csv`, and `data/handoffs.json` first, so no lead is ever lost if the Sheets webhook is temporarily unavailable.

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start with hot reload (`tsx watch`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production build |
| `npm run typecheck` | Run strict TypeScript check |
| `npm test` | Run unit & HTTP integration tests |