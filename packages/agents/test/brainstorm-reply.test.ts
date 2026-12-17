import { describe, expect, it } from 'vitest';
import { fakeProvider, parseBrainstormReply, runBrainstorm } from '../src/index.js';

// QA 2026-10-25 #16: the Brainstorming Agent bubble must never show the JSON wrapper, literal "\n" or the raw object.
const REPLY = 'Siap! Untuk kelas …\n\n**Hook (0-3 detik):** sapa penonton.';

describe('parseBrainstormReply', () => {
  it('a valid BrainstormTurn is kept, with its reply unwrapped when it nests JSON', () => {
    const t = parseBrainstormReply(JSON.stringify({ reply: REPLY, questions: ['Durasi?'], suggestedNextStep: 'none' }));
    expect(t).toEqual({ reply: REPLY, questions: ['Durasi?'], suggestedNextStep: 'none' });
    expect(parseBrainstormReply(JSON.stringify({ reply: JSON.stringify({ reply: REPLY }) })).reply).toBe(REPLY);
  });
  it('fenced, prose-wrapped, truncated and double-encoded replies give the text', () => {
    const enc = JSON.stringify({ reply: REPLY });
    for (const raw of ['```json\n' + enc + '\n```', 'Jawaban:\n' + enc + '\nSelesai.', JSON.stringify(enc)]) expect(parseBrainstormReply(raw).reply, raw).toBe(REPLY);
    const cut = parseBrainstormReply(enc.slice(0, -8)).reply;
    expect(cut.startsWith('Siap! Untuk kelas …\n\n**Hook')).toBe(true);
    expect(cut).not.toMatch(/[{}]|\\n|"reply"/);
  });
  it('an object that fails the schema keeps its reply and the valid parts', () => {
    const t = parseBrainstormReply(JSON.stringify({ reply: REPLY, questions: ['a', 'b', 'c'], suggestedNextStep: 'later',
      proposedIntents: [{ category: 'transition', presetId: 'preset:transition.fade', needsInterpretation: false, source: 'brainstorm' }, { category: 'nope' }] }));
    expect(t.reply).toBe(REPLY);
    expect(t.questions).toEqual(['a', 'b']);
    expect(t.proposedIntents?.map((p) => p.presetId)).toEqual(['preset:transition.fade']);
    expect(t.suggestedNextStep).toBeUndefined();
    expect(parseBrainstormReply(JSON.stringify({ reply: 'x'.repeat(20000) })).reply).toHaveLength(16000);
  });
  it('prose stays prose; an empty object becomes a placeholder', () => {
    expect(parseBrainstormReply('Halo! Mau bikin video apa?').reply).toBe('Halo! Mau bikin video apa?');
    expect(parseBrainstormReply('{}').reply).toBe('…');
  });
  it('runBrainstorm stores the clean reply for a fenced / literal-escape answer', async () => {
    const raw = '```json\n{"reply": "Siap!\\n\\n**Hook:** sapa", "questions": ["Untuk siapa?"]}\n```';
    const r = await runBrainstorm([{ role: 'user', content: 'ide video' }], {}, 'id', fakeProvider([raw]));
    expect(r.ok && r.turn).toEqual({ reply: 'Siap!\n\n**Hook:** sapa', questions: ['Untuk siapa?'] });
    const t = await runBrainstorm([{ role: 'user', content: 'ide video' }], {}, 'id', fakeProvider(['{"reply": "Siap! Untuk kelas…\\n\\n**Hook']));
    expect(t.ok && t.turn.reply).toBe('Siap! Untuk kelas…\n\n**Hook');
  });
});

// Reels 59 QA (Muse Wonder): a PRD-first reply is 8–10k characters. It was cut at 4000 characters, and a reply that hit the output
// limit (finish 'length') was shown as if complete.
describe('long Diskusi replies', () => {
  it('keeps a reply longer than 4000 characters', async () => {
    const long = 'PRD '.repeat(2000).trim() + ' PRD siap.';
    const r = await runBrainstorm([{ role: 'user', content: 'buat PRD' }], {}, 'id', fakeProvider([JSON.stringify({ reply: long })]));
    expect(r.ok && r.turn.reply).toBe(long);
  });
  it('a reply cut by the output limit is continued and joined', async () => {
    const p = fakeProvider([{ text: JSON.stringify({ reply: '1. Tujuan\n2. Cek fakta | klaim | sumb' }), finishReason: 'length' }, JSON.stringify({ reply: 'er |\n3. File mentah\n\nPRD siap.' })]);
    const r = await runBrainstorm([{ role: 'user', content: 'buat PRD' }], {}, 'id', p);
    expect(r.ok && r.turn.reply).toBe('1. Tujuan\n2. Cek fakta | klaim | sumber |\n3. File mentah\n\nPRD siap.');
    expect(p.calls).toHaveLength(2);
    expect(p.calls[1]!.messages.at(-1)!.content).toMatch(/cut off by the length limit/);
  });
  it('continues at most twice', async () => {
    const cut = { text: JSON.stringify({ reply: 'a' }), finishReason: 'length' };
    const p = fakeProvider([cut, cut, cut, cut]);
    const r = await runBrainstorm([{ role: 'user', content: 'x' }], {}, 'id', p);
    expect(p.calls).toHaveLength(3);
    expect(r.ok && r.turn.reply).toBe('aaa');
  });
});
