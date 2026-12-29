import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { HandoffRecord, LeadRecord } from '../types.js';

import type { GoogleSheetsSync } from './sheetsSync.js';

function escapeCsvCell(value: string | undefined): string {
  const raw = value ?? '';
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export class LeadStore {
  private readonly leadsJsonPath: string;
  private readonly leadsCsvPath: string;
  private readonly handoffsJsonPath: string;
  private readonly sheetsSync?: GoogleSheetsSync;

  constructor(private readonly dataDir: string, sheetsSync?: GoogleSheetsSync) {
    this.leadsJsonPath = path.join(dataDir, 'leads.json');
    this.leadsCsvPath = path.join(dataDir, 'leads.csv');
    this.handoffsJsonPath = path.join(dataDir, 'handoffs.json');
    this.sheetsSync = sheetsSync;
    this.ensureDir();
  }

  private ensureDir(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  private readJsonArray<T>(filePath: string): T[] {
    if (!fs.existsSync(filePath)) return [];
    const content = fs.readFileSync(filePath, 'utf-8').trim();
    if (!content) return [];
    return JSON.parse(content) as T[];
  }

  private writeJsonAtomic(filePath: string, data: unknown): void {
    this.ensureDir();
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, filePath);
  }

  saveLead(input: Omit<LeadRecord, 'id' | 'createdAt' | 'status'>): LeadRecord {
    const leads = this.readJsonArray<LeadRecord>(this.leadsJsonPath);
    const record: LeadRecord = {
      ...input,
      id: `LEAD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      createdAt: new Date().toISOString(),
      status: 'new',
    };
    leads.push(record);
    this.writeJsonAtomic(this.leadsJsonPath, leads);
    this.appendLeadCsv(record);
    if (this.sheetsSync?.isEnabled()) {
      void this.sheetsSync.syncLead(record);
    }
    return record;
  }

  private appendLeadCsv(lead: LeadRecord): void {
    const headers = [
      'id',
      'createdAt',
      'phone',
      'name',
      'businessName',
      'service',
      'entityType',
      'turnoverBracket',
      'preferredCallbackTime',
      'language',
      'notes',
      'source',
      'status',
    ];

    const exists = fs.existsSync(this.leadsCsvPath);
    const row = headers
      .map((key) => escapeCsvCell(String(lead[key as keyof LeadRecord] ?? '')))
      .join(',');

    if (!exists) {
      fs.writeFileSync(this.leadsCsvPath, `${headers.join(',')}\n${row}\n`, 'utf-8');
    } else {
      fs.appendFileSync(this.leadsCsvPath, `${row}\n`, 'utf-8');
    }
  }

  listLeads(): LeadRecord[] {
    return this.readJsonArray<LeadRecord>(this.leadsJsonPath);
  }

  saveHandoff(input: Omit<HandoffRecord, 'id' | 'createdAt' | 'status'>): HandoffRecord {
    const handoffs = this.readJsonArray<HandoffRecord>(this.handoffsJsonPath);
    const record: HandoffRecord = {
      ...input,
      id: `HO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      createdAt: new Date().toISOString(),
      status: 'open',
    };
    handoffs.push(record);
    this.writeJsonAtomic(this.handoffsJsonPath, handoffs);
    if (this.sheetsSync?.isEnabled()) {
      void this.sheetsSync.syncHandoff(record);
    }
    return record;
  }

  listHandoffs(): HandoffRecord[] {
    return this.readJsonArray<HandoffRecord>(this.handoffsJsonPath);
  }
}
