// Reels 59 QA: "Pratinjau" executed the plan and rendered at once; the plan's music job was still running, so the preview had no music.
import Database from 'better-sqlite3-multiple-ciphers';
import { describe, expect, it } from 'vitest';
import { RenderService } from '../../src/s2/render-service.js';

describe('render waits for the timeline-inserting generator jobs', () => {
  it('counts queued / running music, voice and captions jobs of the project and waits until they finish', async () => {
    const db = new Database(':memory:');
    db.exec("CREATE TABLE generator_jobs (id TEXT PRIMARY KEY, project_id TEXT, kind TEXT, status TEXT)");
    db.prepare("INSERT INTO generator_jobs VALUES ('m','P','music','running'), ('t','P','thumbnail','running'), ('v','OTHER','voice','queued'), ('c','P','captions','done')").run();
    const svc = Object.create(RenderService.prototype) as RenderService;
    (svc as unknown as { ctx: unknown }).ctx = { db };
    expect(svc.pendingInserts('P')).toBe(1);                                   // the music job only (thumbnail does not insert; other project)
    setTimeout(() => db.prepare("UPDATE generator_jobs SET status = 'done' WHERE id = 'm'").run(), 120);
    const t0 = Date.now();
    await svc.waitForInserts('P', 5000, 20);
    expect(svc.pendingInserts('P')).toBe(0);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(100);
    await svc.waitForInserts('OTHER', 60, 20);                                 // a job that never ends: the wait is bounded
    expect(svc.pendingInserts('OTHER')).toBe(1);
    db.close();
  });
});
