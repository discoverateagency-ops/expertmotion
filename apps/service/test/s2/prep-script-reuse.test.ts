// Reels 59 QA: "Siapkan rekaman" from the chat menu sends no script; the prep then kept raw recognition text and false starts.
// Without a script the newest prep of the same recording that had one gives its script lines again.
import Database from 'better-sqlite3-multiple-ciphers';
import { describe, expect, it } from 'vitest';
import { lastPrepScript, sameScript } from '../../src/s2/generators-service.js';
import type { ServiceContext } from '../../src/context.js';

describe('lastPrepScript', () => {
  it('returns the script lines of the newest prep that had a script, skipping script-less and other recordings', () => {
    const db = new Database(':memory:');
    db.exec('CREATE TABLE footage_analyses (id TEXT PRIMARY KEY, project_id TEXT, voice_asset_id TEXT, camera_asset_id TEXT, master_asset_id TEXT, json TEXT, created_at TEXT)');
    const add = (id: string, voice: string, at: string, lines: Array<{ text: string; source: string }>) =>
      db.prepare('INSERT INTO footage_analyses VALUES (?,?,?,?,?,?,?)').run(id, 'P', voice, null, null, JSON.stringify({ lines }), at);
    add('a1', 'V', '2026-11-26T10:00:00Z', [{ text: 'Sadar gak, peretasan AI sudah mulai terjadi?', source: 'script' }, { text: 'Gimana menurut kalian?', source: 'extra' }, { text: 'Inilah alasan utamanya.', source: 'script' }]);
    add('a2', 'V', '2026-11-27T08:00:00Z', [{ text: 'Dengan makin banyaknya model AI open source yang bisa diundus,', source: 'extra' }]);   // the script-less re-run
    add('b1', 'OTHER', '2026-11-27T09:00:00Z', [{ text: 'Naskah lain.', source: 'script' }]);
    const ctx = { db } as unknown as ServiceContext;
    expect(lastPrepScript(ctx, 'P', 'V')).toBe('Sadar gak, peretasan AI sudah mulai terjadi?\nInilah alasan utamanya.');
    expect(lastPrepScript(ctx, 'P', 'NONE')).toBeNull();
    db.close();
  });
});

describe('sameScript (media.analyze reuse)', () => {
  it('reuses a stored analysis only when it was made with the same script lines', () => {
    const lines = [{ text: 'Sadar gak, peretasan AI sudah mulai terjadi?', source: 'script' }, { text: 'Gimana menurut kalian?', source: 'extra' }, { text: 'Inilah alasan utamanya.', source: 'script' }];
    expect(sameScript(lines, ['Sadar gak, peretasan AI sudah mulai terjadi?', 'Inilah  alasan utamanya.'].join(String.fromCharCode(10)))).toBe(true);
    expect(sameScript(lines, 'Sadar gak, peretasan AI sudah mulai terjadi?')).toBe(false);
    expect(sameScript([{ text: 'Dengan makin banyaknya model AI open source yang bisa diundus,', source: 'extra' }], 'Dengan makin banyaknya model AI open-source.')).toBe(false);   // a script-less prep
  });
});
