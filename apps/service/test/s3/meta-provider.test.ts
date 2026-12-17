// Meta Model API connections (Muse models). Request / response shapes follow dev.meta.ai/docs (read 2026-11-26): OpenAI Chat
// Completions compatible, Bearer `LLM_…` keys, GET /v1/models with ids only, tool_choice "auto" only, web search on the
// Responses API only. Migration 36 rebuilds provider_connections without touching the rows that reference it.
import crypto from 'node:crypto';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ChatRequest } from '@expertmotion/agents';
import { mapProviderError } from '@expertmotion/agents';
import { chatProviderFor, listModels, metaFacts, metaLabel, validateKey } from '../../src/s3/adapters.js';
import { providerSearch, researchConfigFor } from '../../src/s3/research.js';
import { PROVIDER_HOSTS } from '../../src/services/egress.js';
import { ProviderKind } from '../../src/s3/dto.js';
import { DEFAULT_PROVIDERS, PROVIDER_INFO } from '../../src/modules/providers.js';
import { listMigrations, migrate, openRaw } from '../../src/db/open.js';
import { tempDir } from '../helpers.js';

const KEY = 'LLM_1607358788850350_nx9abcdefghijklmnopLJY';
type Seen = { url: string; headers: Record<string, string>; body: Record<string, unknown> };
const capture = (res: (url: string) => Response) => {
  const seen: Seen[] = [];
  const f = (async (u: string, init: RequestInit = {}) => {
    seen.push({ url: String(u), headers: (init.headers ?? {}) as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {} });
    return res(String(u));
  }) as unknown as typeof fetch;
  return { f, seen };
};
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
const sse = (chunks: unknown[]) => new Response(chunks.map((c) => `data: ${typeof c === 'string' ? c : JSON.stringify(c)}\n\n`).join(''), { status: 200, headers: { 'content-type': 'text/event-stream' } });
const TOOLS = [{ name: 'catalogue_search', description: 'Search', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } }];
const req = (extra: Partial<ChatRequest> = {}): ChatRequest => ({ system: 'sys', messages: [{ role: 'user', content: 'ide video' }], maxTokens: 4000, temperature: 0.4, ...extra });
const answer = (content: string | null, extra: Record<string, unknown> = {}) => ({ id: 'chatcmpl-1', object: 'chat.completion', created: 1, model: 'muse-spark-1.3',
  choices: [{ index: 0, message: { role: 'assistant', content, refusal: null, ...extra }, finish_reason: extra['tool_calls'] ? 'tool_calls' : 'stop' }],
  usage: { prompt_tokens: 25, completion_tokens: 19, total_tokens: 44, completion_tokens_details: { reasoning_tokens: 12 } } });

describe('Meta provider registration', () => {
  it('is a provider kind, enabled by default, on the egress allow-list, with the documented key shape', () => {
    expect(ProviderKind.parse('meta')).toBe('meta');
    expect(DEFAULT_PROVIDERS).toContain('meta');
    expect(PROVIDER_HOSTS).toContain('api.meta.ai');
    const re = new RegExp(PROVIDER_INFO.meta.keyPattern);
    expect(re.test(KEY)).toBe(true);
    expect(re.test('sk-or-v1-abcdefghijklmnopqrstuvwxyz')).toBe(false);
  });
  it('redacts a Meta key in a provider error reason', () => {
    const e = mapProviderError(Object.assign(new Error(`provider HTTP 400: ${JSON.stringify({ error: { message: `bad key ${KEY}`, type: 'invalid_request_error' } })}`), { statusCode: 400 }));
    expect(String((e.details as { reason?: string }).reason)).not.toContain('nx9abcdefghijklmnop');
  });
});

describe('Meta validate + model list', () => {
  it('validates with GET /v1/models and a Bearer key; 401 is EM-4002', async () => {
    const { f, seen } = capture(() => json({ object: 'list', data: [] }));
    await validateKey('meta', KEY, f);
    expect(seen[0]!.url).toBe('https://api.meta.ai/v1/models');
    expect(seen[0]!.headers['Authorization']).toBe(`Bearer ${KEY}`);
    const bad = capture(() => json({ error: { message: 'Invalid API key', type: 'authentication_error', code: 'invalid_api_key' } }, 401));
    await expect(validateKey('meta', KEY, bad.f)).rejects.toMatchObject({ code: 'EM-4002' });
  });
  it('lists only the Muse chat models, with the documented facts; unknown ids stay unknown', async () => {
    const { f } = capture(() => json({ object: 'list', data: ['muse-spark-1.3', 'muse-spark-1.3-contributor', 'muse-wonder-1.0', 'muse-image-1.0', 'muse-voice-transcribe-1.0', 'sam-3.1', 'muse-spark-2.0']
      .map((id) => ({ id, object: 'model', created: 1751932800, owned_by: 'meta' })) }));
    const rows = await listModels('meta', KEY, f);
    expect(rows.map((r) => r.modelId)).toEqual(['muse-spark-1.3', 'muse-spark-1.3-contributor', 'muse-wonder-1.0', 'muse-spark-2.0']);
    expect(rows[0]).toMatchObject({ label: 'Muse Spark 1.3', contextLength: 1_048_576, toolCalling: true, structuredOutput: true, imageInput: true, pricePerMInput: 1.25, pricePerMOutput: 4.25, created: 1751932800 });
    expect(rows[1]).toMatchObject({ label: 'Muse Spark 1.3 (contributor)', pricePerMInput: 0.1, pricePerMOutput: 0.2 });
    expect(rows[3]).toMatchObject({ contextLength: null, toolCalling: null, pricePerMInput: null });
    expect(metaLabel('odd-id')).toBe('odd-id');
    expect(metaFacts('muse-ember-1.0').pricePerMOutput).toBe(0.5);
  });
});

describe('Meta chat (Chat Completions)', () => {
  it('posts to api.meta.ai with max_completion_tokens, no temperature, tools with tool_choice auto', async () => {
    const { f, seen } = capture(() => json(answer(null, { tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'catalogue_search', arguments: '{"query":"gradient"}' } }] })));
    const r = await chatProviderFor('meta', KEY, 'muse-spark-1.3', f).complete(req({ tools: TOOLS, toolChoice: 'auto' }));
    const b = seen[0]!.body;
    expect(seen[0]!.url).toBe('https://api.meta.ai/v1/chat/completions');
    expect(b['model']).toBe('muse-spark-1.3');
    expect(b['max_completion_tokens']).toBeGreaterThanOrEqual(4000);
    expect(b).not.toHaveProperty('temperature');
    expect(b).not.toHaveProperty('max_tokens');
    expect(b['tool_choice']).toBe('auto');
    expect(b['reasoning_effort']).toBe('high');   // Wonder's API default "max" thought silently for minutes
    expect(r.toolCalls).toEqual([{ id: 'call_1', name: 'catalogue_search', input: { query: 'gradient' } }]);
    expect(r.usage).toMatchObject({ inputTokens: 25, outputTokens: 19 });
    expect(r.reasoningTokens).toBe(12);
  });
  it('"answer now" (toolChoice none) is sent without tools: Meta refuses tool_choice "none"', async () => {
    const { f, seen } = capture(() => json(answer('Selesai.')));
    const r = await chatProviderFor('meta', KEY, 'muse-spark-1.3', f).complete(req({ tools: TOOLS, toolChoice: 'none' }));
    expect(seen[0]!.body).not.toHaveProperty('tools');
    expect(seen[0]!.body).not.toHaveProperty('tool_choice');
    expect(r.text).toBe('Selesai.');
  });
  it('streams content deltas and reads the usage chunk', async () => {
    const { f, seen } = capture(() => sse([
      { id: 'c', object: 'chat.completion.chunk', created: 1, model: 'muse-spark-1.3', choices: [{ index: 0, delta: { role: 'assistant', content: '', reasoning_content: '' }, finish_reason: null }] },
      { id: 'c', object: 'chat.completion.chunk', created: 1, model: 'muse-spark-1.3', choices: [{ index: 0, delta: { content: 'Halo ' }, finish_reason: null }] },
      { id: 'c', object: 'chat.completion.chunk', created: 1, model: 'muse-spark-1.3', choices: [{ index: 0, delta: { content: 'Kreator.' }, finish_reason: 'stop' }] },
      { id: 'c', object: 'chat.completion.chunk', created: 1, model: 'muse-spark-1.3', choices: [], usage: { prompt_tokens: 30, completion_tokens: 40, total_tokens: 70 } },
      '[DONE]',
    ]));
    const deltas: string[] = [];
    const r = await chatProviderFor('meta', KEY, 'muse-spark-1.3', f).stream!(req(), (d) => deltas.push(d));
    expect(deltas.join('')).toBe('Halo Kreator.');
    expect(r.usage).toMatchObject({ inputTokens: 30, outputTokens: 40 });
    expect(seen[0]!.body).toMatchObject({ stream: true, stream_options: { include_usage: true } });
  });
  it('maps Meta error bodies: 402 billing → EM-4201, 429 → EM-4102 (retried with Retry-After)', async () => {
    const billing = capture(() => json({ error: { message: 'Billing is not configured', type: 'billing_error', code: 'billing_not_configured' } }, 402));
    await expect(chatProviderFor('meta', KEY, 'muse-spark-1.3', billing.f, { retries: 0 }).complete(req())).rejects.toMatchObject({ code: 'EM-4201' });
    let n = 0;
    const f = (async () => (n++ === 0 ? new Response(JSON.stringify({ error: { message: 'Rate limit', type: 'rate_limit_error', code: 'rate_limit_exceeded' } }), { status: 429, headers: { 'retry-after': '1' } }) : json(answer('ok')))) as unknown as typeof fetch;
    const r = await chatProviderFor('meta', KEY, 'muse-spark-1.3', f, { sleep: async () => {} }).complete(req());
    expect(r.text).toBe('ok'); expect(n).toBe(2);
  });
});

describe('Meta web research (Responses API web_search)', () => {
  it('is tools mode and searches through /v1/responses, the summary is the last message (not the narration), citations deduplicated', async () => {
    expect(researchConfigFor({ privateMode: false, setting: true, provider: 'meta' })).toMatchObject({ available: true, mode: 'tools' });
    const { f, seen } = capture(() => json({ id: 'resp_1', object: 'response', output: [
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'I will search the web first.', annotations: [] }] },
      { type: 'web_search_call', id: 'ws_1', status: 'completed' },
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Hasil pencarian.', annotations: [
        { type: 'url_citation', url: 'https://example.com/a', title: 'A', start_index: 0, end_index: 5 },
        { type: 'url_citation', url: 'https://example.com/a', title: 'A', start_index: 6, end_index: 9 },
        { type: 'url_citation', url: 'https://example.com/b', start_index: 6, end_index: 9 }] }] }] }));
    const r = await providerSearch('meta', KEY, 'muse-spark-1.3', f, 'tren video pendek');
    expect(seen[0]!.url).toBe('https://api.meta.ai/v1/responses');
    expect(seen[0]!.body).toMatchObject({ model: 'muse-spark-1.3', tools: [{ type: 'web_search' }] });
    expect(r.summary).toBe('Hasil pencarian.');
    expect(r.sources).toEqual([{ url: 'https://example.com/a', title: 'A', cited: true }, { url: 'https://example.com/b', cited: true }]);
  });
});

describe('migration 36 (provider_connections rebuilt for meta)', () => {
  it('keeps every connection and every row that references one, and accepts meta afterwards', () => {
    const db = openRaw(path.join(tempDir(), 'meta.db'), crypto.randomBytes(32).toString('hex'));
    const all = listMigrations();
    migrate(db, undefined, all.filter((m) => m.version < 36));
    const now = 'now';
    db.prepare("INSERT INTO provider_connections(id, provider, label, secret_enc, secret_hint, status, created_at, updated_at) VALUES ('c1','openrouter','OR',x'00','abcd','valid',?,?)").run(now, now);
    db.prepare("INSERT INTO projects(id, name, settings_json, language, created_at, updated_at) VALUES ('p1','P','{}','id',?,?)").run(now, now);
    db.prepare("INSERT INTO model_assignments(agent, connection_id, model_id, settings_json, updated_at) VALUES ('editor','c1','m','{}',?)").run(now);
    db.prepare("INSERT INTO provider_defaults(id, default_connection_id, updated_at) VALUES (1,'c1',?)").run(now);
    db.prepare("INSERT INTO project_connection_budgets(project_id, connection_id, limit_usd, updated_at) VALUES ('p1','c1',5,?)").run(now);
    db.prepare("INSERT INTO agent_runs(id, project_id, agent, connection_id, model_id, status, started_at) VALUES ('r1','p1','editor','c1','m','done',?)").run(now);
    expect(() => db.prepare("INSERT INTO provider_connections(id, provider, label, secret_enc, secret_hint, status, created_at, updated_at) VALUES ('x','meta','M',x'00','abcd','valid',?,?)").run(now, now)).toThrow();

    expect(migrate(db, undefined, all)).toContain(36);
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(db.prepare('SELECT id, provider, label, status FROM provider_connections').all()).toEqual([{ id: 'c1', provider: 'openrouter', label: 'OR', status: 'valid' }]);
    expect(db.prepare('SELECT connection_id c FROM model_assignments').get()).toEqual({ c: 'c1' });
    expect(db.prepare('SELECT default_connection_id d FROM provider_defaults').get()).toEqual({ d: 'c1' });
    expect(db.prepare('SELECT limit_usd l FROM project_connection_budgets').get()).toEqual({ l: 5 });
    expect(db.pragma('foreign_key_check')).toEqual([]);
    db.prepare("INSERT INTO provider_connections(id, provider, label, secret_enc, secret_hint, status, created_at, updated_at) VALUES ('c2','meta','Muse',x'00','abcd','valid',?,?)").run(now, now);
    // the references still point at the rebuilt table: cascades and checks work on it
    expect(() => db.prepare("INSERT INTO model_assignments(agent, connection_id, model_id, settings_json, updated_at) VALUES ('brainstorm','nope','m','{}',?)").run(now)).toThrow();
    db.prepare("DELETE FROM project_connection_budgets WHERE connection_id = 'c1'").run();
    db.close();
  });
});
