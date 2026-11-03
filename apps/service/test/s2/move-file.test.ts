// Build kit S17.4 (verified delivery): a finished file moved to another drive is a copy, trusted only when its hash equals the
// source's, checked twice; the source is removed only then.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fileSha256, moveFile } from '../../src/s2/ingest.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'em-move-'));
const exdev = () => vi.spyOn(fs.promises, 'rename').mockRejectedValue(Object.assign(new Error('cross-device link'), { code: 'EXDEV' }));
afterEach(() => { vi.restoreAllMocks(); });

describe('moveFile (verified copy across drives)', () => {
  it('same drive: a rename', async () => {
    const d = tmp(); const src = path.join(d, 'a.mp4'), dst = path.join(d, 'b.mp4'); fs.writeFileSync(src, 'video');
    await moveFile(src, dst);
    expect(fs.existsSync(src)).toBe(false); expect(fs.readFileSync(dst, 'utf8')).toBe('video');
  });
  it('EXDEV: copy, hash checked twice, then the source is removed', async () => {
    const d = tmp(); const src = path.join(d, 'a.mp4'), dst = path.join(d, 'out', 'b.mp4'); fs.mkdirSync(path.dirname(dst));
    const data = crypto.randomBytes(300_000); fs.writeFileSync(src, data);
    exdev();
    await moveFile(src, dst, { settleMs: 5 });
    expect(fs.existsSync(src)).toBe(false);
    expect(await fileSha256(dst)).toBe(crypto.createHash('sha256').update(data).digest('hex'));
  });
  it('EXDEV: a copy that does not match the source fails with EM-3204 and keeps the source', async () => {
    const d = tmp(); const src = path.join(d, 'a.mp4'), dst = path.join(d, 'b.mp4'); fs.writeFileSync(src, 'video');
    exdev();
    const real = fs.createWriteStream;
    vi.spyOn(fs, 'createWriteStream').mockImplementation(((p: fs.PathLike, o?: unknown) => { const w = real(p, o as never); const write = w.write.bind(w); w.write = ((c: Buffer, ...rest: unknown[]) => write(Buffer.from('other'), ...(rest as []))) as typeof w.write; return w; }) as typeof fs.createWriteStream);
    await expect(moveFile(src, dst, { settleMs: 5 })).rejects.toMatchObject({ code: 'EM-3204' });
    expect(fs.existsSync(src)).toBe(true);
  });
});
