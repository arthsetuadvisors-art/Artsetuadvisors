import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  AdvisoryAgent,
  type GeminiInteractionsClient,
} from '../src/agent/advisoryAgent.js';
import { loadConfig } from '../src/config.js';
import { createApp } from '../src/server.js';
import { LeadStore } from '../src/storage/leadStore.js';
import { SessionStore } from '../src/storage/sessionStore.js';
import { WhatsAppClient } from '../src/whatsapp/client.js';

describe('AdvisoryAgent multi-turn tool loop', () => {
  it('re-sends tools & system_instruction and chains previous_interaction_id across function calls', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arthsetu-agent-'));
    try {
      const config = loadConfig({
        DATA_DIR: tmpDir,
        GEMINI_API_KEY: 'fake-key-for-test',
        GEMINI_MODEL: 'gemini-helium',
        WHATSAPP_VERIFY_TOKEN: 'verify-abc',
      });
      const sessionStore = new SessionStore(tmpDir);
      const leadStore = new LeadStore(tmpDir);

      const calls: Array<Record<string, unknown>> = [];
      const mockClient: GeminiInteractionsClient = {
        interactions: {
          async create(params) {
            calls.push(params);
            if (calls.length === 1) {
              return {
                id: 'ix_1',
                steps: [
                  {
                    type: 'function_call',
                    id: 'fc_1',
                    name: 'get_document_checklist',
                    arguments: { service: 'gst_registration' },
                  },
                ],
              };
            }
            if (calls.length === 2) {
              return {
                id: 'ix_2',
                output_text: 'GST registration ke liye PAN, Aadhaar, address proof aur bank proof chahiye.',
              };
            }
            return {
              id: 'ix_3',
              output_text: 'Sure, main aapka callback schedule kar deta hoon.',
            };
          },
        },
      };

      const agent = new AdvisoryAgent(config, sessionStore, leadStore, mockClient);
      const res1 = await agent.handleMessage({
        phone: '919800001111',
        profileName: 'Rahul',
        text: 'GST registration ke liye kya documents chahiye?',
        source: 'simulator',
      });

      assert.equal(calls.length, 2);
      assert.deepEqual(res1.toolsCalled, ['get_document_checklist']);
      assert.equal(calls[1].previous_interaction_id, 'ix_1');
      assert.ok(Array.isArray(calls[1].tools), 'tools must be re-sent on turn 2');
      assert.ok(
        typeof calls[1].system_instruction === 'string',
        'system_instruction must be re-sent on turn 2',
      );
      const sentResults = calls[1].input as Array<{ type: string; call_id: string }>;
      assert.equal(sentResults[0].type, 'function_result');
      assert.equal(sentResults[0].call_id, 'fc_1');

      // Follow-up user turn should chain from ix_2
      await agent.handleMessage({
        phone: '919800001111',
        text: 'Callback book kar do',
        source: 'simulator',
      });
      assert.equal(calls[2].previous_interaction_id, 'ix_2');

      // Reset clears session
      const resetRes = await agent.handleMessage({
        phone: '919800001111',
        text: '/reset',
        source: 'simulator',
      });
      assert.equal(resetRes.resetTriggered, true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('HTTP server endpoints', () => {
  it('handles /health, Meta webhook verification, and /simulate', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arthsetu-http-'));
    const config = loadConfig({
      DATA_DIR: tmpDir,
      GEMINI_API_KEY: 'fake-key',
      WHATSAPP_VERIFY_TOKEN: 'my-secret-token',
      ENABLE_SIMULATOR: 'true',
    });
    const sessionStore = new SessionStore(tmpDir);
    const leadStore = new LeadStore(tmpDir);
    const whatsapp = new WhatsAppClient(config);
    const mockClient: GeminiInteractionsClient = {
      interactions: {
        async create() {
          return { id: 'ix_http', output_text: 'Namaste! How can ArthSetu Advisors help?' };
        },
      },
    };
    const agent = new AdvisoryAgent(config, sessionStore, leadStore, mockClient);
    const app = createApp({ config, agent, whatsapp, leadStore, sessionStore });

    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });

    try {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const base = `http://127.0.0.1:${port}`;

      const healthRes = await fetch(`${base}/health`);
      assert.equal(healthRes.status, 200);
      const health = (await healthRes.json()) as { status: string };
      assert.equal(health.status, 'ok');

      const verifyOk = await fetch(
        `${base}/webhook?hub.mode=subscribe&hub.verify_token=my-secret-token&hub.challenge=12345`,
      );
      assert.equal(verifyOk.status, 200);
      assert.equal(await verifyOk.text(), '12345');

      const verifyBad = await fetch(
        `${base}/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345`,
      );
      assert.equal(verifyBad.status, 403);

      const simRes = await fetch(`${base}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '919999000111', name: 'Priya', message: 'Hi' }),
      });
      assert.equal(simRes.status, 200);
      const sim = (await simRes.json()) as { reply: string };
      assert.ok(sim.reply.includes('ArthSetu Advisors'));
    } finally {
      server.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
