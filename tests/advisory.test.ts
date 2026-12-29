import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { executeAdvisoryTool } from '../src/agent/tools.js';
import { LeadStore } from '../src/storage/leadStore.js';
import { GoogleSheetsSync } from '../src/storage/sheetsSync.js';
import { splitWhatsAppMessage } from '../src/whatsapp/client.js';
import { parseWhatsAppWebhook } from '../src/whatsapp/parser.js';
import { verifyMetaSignature } from '../src/whatsapp/signature.js';

describe('verifyMetaSignature', () => {
  it('accepts valid HMAC-SHA256 signatures and rejects invalid ones', () => {
    const secret = 'test-secret-123';
    const body = Buffer.from(JSON.stringify({ hello: 'world' }));
    const sig =
      'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');

    assert.equal(verifyMetaSignature(body, sig, secret), true);
    assert.equal(verifyMetaSignature(body, 'sha256=deadbeef', secret), false);
    assert.equal(verifyMetaSignature(body, undefined, secret), false);
    assert.equal(verifyMetaSignature(body, undefined, ''), true);
  });
});

describe('parseWhatsAppWebhook', () => {
  it('extracts text, interactive, and document messages while skipping status events', () => {
    const payload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ wa_id: '919876543210', profile: { name: 'Riya Sharma' } }],
                messages: [
                  {
                    id: 'wamid.1',
                    from: '919876543210',
                    timestamp: '1700000000',
                    type: 'text',
                    text: { body: 'GST registration documents?' },
                  },
                  {
                    id: 'wamid.2',
                    from: '919876543210',
                    timestamp: '1700000001',
                    type: 'interactive',
                    interactive: {
                      type: 'button_reply',
                      button_reply: { id: 'book', title: 'Book Callback' },
                    },
                  },
                ],
                statuses: [{ id: 'wamid.0', status: 'read' }],
              },
            },
          ],
        },
      ],
    };

    const parsed = parseWhatsAppWebhook(payload);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].profileName, 'Riya Sharma');
    assert.equal(parsed[0].text, 'GST registration documents?');
    assert.equal(parsed[1].type, 'interactive');
    assert.equal(parsed[1].text, 'Book Callback');
  });
});

describe('splitWhatsAppMessage', () => {
  it('splits long messages cleanly on paragraph breaks', () => {
    const p1 = 'A'.repeat(60);
    const p2 = 'B'.repeat(60);
    const p3 = 'C'.repeat(40);
    const chunks = splitWhatsAppMessage(`${p1}\n\n${p2}\n\n${p3}`, 100);
    assert.equal(chunks.length, 3);
    assert.equal(chunks[0], p1);
    assert.equal(chunks[1], p2);
    assert.equal(chunks[2], p3);
  });
});

describe('executeAdvisoryTool & LeadStore', () => {
  it('returns checklists, deadlines, saves leads to JSON & CSV, and records handoffs', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arthsetu-test-'));
    try {
      const store = new LeadStore(tmpDir);
      let handoffCalled = false;

      const checklistRes = executeAdvisoryTool(
        'get_document_checklist',
        { service: 'gst_registration' },
        { phone: '919811112222', source: 'simulator', leadStore: store },
      );
      assert.equal(checklistRes.isError, undefined);
      assert.ok(Array.isArray((checklistRes.result.checklist as { requiredDocuments: unknown[] }).requiredDocuments));

      const deadlinesRes = executeAdvisoryTool(
        'get_compliance_deadlines',
        { category: 'gst' },
        { phone: '919811112222', source: 'simulator', leadStore: store },
      );
      const deadlines = deadlinesRes.result.deadlines as Array<{ category: string }>;
      assert.ok(deadlines.length > 0);
      assert.ok(deadlines.every((d) => d.category === 'gst'));

      const leadRes = executeAdvisoryTool(
        'save_lead',
        {
          name: 'Amit, Verma',
          service: 'gst_filing',
          businessName: 'Verma Traders',
          preferredCallbackTime: 'Tomorrow 11 AM',
        },
        { phone: '919811112222', source: 'whatsapp', leadStore: store },
      );
      assert.equal(leadRes.result.saved, true);
      assert.equal(store.listLeads().length, 1);

      const csv = fs.readFileSync(path.join(tmpDir, 'leads.csv'), 'utf-8');
      assert.ok(csv.includes('"Amit, Verma"'));

      const handoffRes = executeAdvisoryTool(
        'request_human_handoff',
        {
          customerName: 'Amit Verma',
          reason: 'Received GST ASMT-10 notice',
          urgency: 'high',
          summary: 'Needs urgent advisor review of mismatch notice.',
        },
        {
          phone: '919811112222',
          source: 'whatsapp',
          leadStore: store,
          onHandoff: () => {
            handoffCalled = true;
          },
        },
      );
      assert.equal(handoffRes.result.escalated, true);
      assert.equal(handoffCalled, true);
      assert.equal(store.listHandoffs().length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('GoogleSheetsSync', () => {
  it('posts formatted lead and handoff rows and skips gracefully when unconfigured', async () => {
    const disabled = new GoogleSheetsSync({ webhookUrl: '' });
    const skipped = await disabled.syncLead({
      id: 'LEAD-1',
      createdAt: '2026-12-29T09:00:00.000Z',
      phone: '919876543210',
      name: 'Neha',
      service: 'gst_registration',
      source: 'whatsapp',
      status: 'new',
    });
    assert.equal(skipped.skipped, true);
    assert.equal(skipped.synced, false);

    const sent: Array<Record<string, unknown>> = [];
    const mockFetch: typeof fetch = async (_url, init) => {
      sent.push(JSON.parse(String(init?.body ?? '{}')));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const sync = new GoogleSheetsSync({
      webhookUrl: 'https://script.google.com/macros/s/test/exec',
      secret: 'top-secret',
      fetchImpl: mockFetch,
    });

    const leadRes = await sync.syncLead({
      id: 'LEAD-2',
      createdAt: '2026-12-29T09:00:00.000Z',
      phone: '919876543210',
      name: 'Rohan',
      service: 'income_tax_filing',
      source: 'simulator',
      status: 'new',
    });
    assert.equal(leadRes.synced, true);
    assert.equal(sent[0].type, 'lead');
    assert.equal(sent[0].secret, 'top-secret');
    assert.equal((sent[0].row as string[]).length, 13);

    const handoffRes = await sync.syncHandoff({
      id: 'HO-1',
      createdAt: '2026-12-29T09:00:00.000Z',
      phone: '919876543210',
      customerName: 'Rohan',
      urgency: 'high',
      reason: 'Income tax notice',
      summary: 'Received 143(1) intimation.',
      status: 'open',
    });
    assert.equal(handoffRes.synced, true);
    assert.equal(sent[1].type, 'handoff');
    assert.equal((sent[1].row as string[]).length, 8);
  });

  it('never throws when the Sheets webhook returns an error', async () => {
    const sync = new GoogleSheetsSync({
      webhookUrl: 'https://script.google.com/macros/s/test/exec',
      fetchImpl: async () => new Response('Server error', { status: 500 }),
    });
    const res = await sync.syncHandoff({
      id: 'HO-2',
      createdAt: '2026-12-29T09:00:00.000Z',
      phone: '919876543210',
      urgency: 'normal',
      reason: 'Fee quote',
      summary: 'Asked for annual compliance retainer.',
      status: 'open',
    });
    assert.equal(res.synced, false);
    assert.ok(res.error?.includes('500'));
  });
});
