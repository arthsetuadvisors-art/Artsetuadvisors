import fs from 'node:fs';
import path from 'node:path';
import type { UserSession } from '../types.js';

export class SessionStore {
  private readonly filePath: string;
  private readonly sessions = new Map<string, UserSession>();

  constructor(private readonly dataDir: string) {
    this.filePath = path.join(dataDir, 'sessions.json');
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const content = fs.readFileSync(this.filePath, 'utf-8').trim();
      if (!content) return;
      const list = JSON.parse(content) as UserSession[];
      for (const s of list) {
        this.sessions.set(s.phone, s);
      }
    } catch {
      // Corrupt state should not block incoming customer messages
      this.sessions.clear();
    }
  }

  private persist(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify(Array.from(this.sessions.values()), null, 2),
      'utf-8',
    );
    fs.renameSync(tmpPath, this.filePath);
  }

  getOrCreate(phone: string, profileName?: string): UserSession {
    const now = new Date().toISOString();
    const existing = this.sessions.get(phone);
    if (existing) {
      if (profileName && !existing.profileName) {
        existing.profileName = profileName;
      }
      return existing;
    }

    const created: UserSession = {
      phone,
      profileName,
      messageCount: 0,
      handoffActive: false,
      lastMessageAt: now,
      createdAt: now,
    };
    this.sessions.set(phone, created);
    this.persist();
    return created;
  }

  update(
    phone: string,
    patch: Partial<Omit<UserSession, 'phone' | 'createdAt'>>,
  ): UserSession {
    const current = this.getOrCreate(phone);
    const updated: UserSession = {
      ...current,
      ...patch,
      lastMessageAt: new Date().toISOString(),
    };
    this.sessions.set(phone, updated);
    this.persist();
    return updated;
  }

  reset(phone: string): void {
    this.sessions.delete(phone);
    this.persist();
  }
}
