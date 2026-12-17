// ADR-044: the MCP endpoint — off by default, its own token + connection file, Private Mode blocks it, JSON-RPC initialize /
// tools/list / tools/call, external plans validated like Editor Agent replies, apply gated by the Creator's switch.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MODULES } from '../s1/helpers.js';
import { mcpModule, MCP_CONNECTION_FILE } from '../../src/modules/mcp.js';
import { startService } from '../helpers.js';

/** The S1 stack (projects, composition, intents) + the MCP module, with one ready video asset. */
async function startWithMcp() {
  const svc = await startService({ modules: [...MODULES, mcpModule] });
  svc.ctx.hooks.assetFacts = () => [{ id: 'a1', kind: 'video', status: 'ready', durationMs: 10_000, name: 'unboxing.mp4', hasAudio: true }];
  return svc;
}
const conn = (dataDir: string) => path.join(dataDir, MCP_CONNECTION_FILE);
async function rpc(base: string, token: string | null, body: unknown) {
  const r = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, body: t ? JSON.parse(t) : null };
}

describe('MCP endpoint (ADR-044)', () => {
  it('is off by default: no connection file, POST /mcp refused', async () => {
    const m = await startWithMcp();
    try {
      expect(fs.existsSync(conn(m.cfg.dataDir))).toBe(false);
      const r = await rpc(m.base, 'x', { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
      expect(r.status).toBe(403);
      expect(r.body.error.message).toMatch(/Hubungkan Claude/);
    } finally { await m.close(); }
  });

  it('turning it on writes the connection file; the token is required; Private Mode removes it', async () => {
    const m = await startWithMcp();
    try {
      m.ctx.settings.update({ mcpEnabled: true });
      const c = JSON.parse(fs.readFileSync(conn(m.cfg.dataDir), 'utf8')) as { url: string; token: string; port: number };
      expect(c.port).toBe(m.cfg.port); expect(c.url).toBe(`http://127.0.0.1:${m.cfg.port}/mcp`); expect(c.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(c.token).not.toBe(m.token);                                          // never the Service Token
      expect((await rpc(m.base, null, { jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(401);
      expect((await rpc(m.base, m.token, { jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(401);
      expect((await rpc(m.base, c.token, { jsonrpc: '2.0', id: 1, method: 'ping' })).body).toEqual({ jsonrpc: '2.0', id: 1, result: {} });
      m.ctx.settings.update({ privateMode: true });
      expect(fs.existsSync(conn(m.cfg.dataDir))).toBe(false);
      expect((await rpc(m.base, c.token, { jsonrpc: '2.0', id: 2, method: 'ping' })).status).toBe(403);
    } finally { await m.close(); }
  });

  it('initialize + tools/list: own tools and the Editor read tools (no web, no mutate)', async () => {
    const m = await startWithMcp();
    try {
      m.ctx.settings.update({ mcpEnabled: true });
      const { token } = JSON.parse(fs.readFileSync(conn(m.cfg.dataDir), 'utf8')) as { token: string };
      const init = await rpc(m.base, token, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-ai', version: '1' } } });
      expect(init.body.result.protocolVersion).toBe('2025-06-18');
      expect(init.body.result.capabilities).toEqual({ tools: { listChanged: false } });
      expect(init.body.result.instructions).toMatch(/get_editor_brief/);
      expect((await rpc(m.base, token, { jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
      const list = await rpc(m.base, token, { jsonrpc: '2.0', id: 2, method: 'tools/list' });
      const names = (list.body.result.tools as Array<{ name: string; inputSchema: { required?: string[] } }>).map((t) => t.name);
      expect(names).toEqual(expect.arrayContaining(['list_projects', 'get_editor_brief', 'submit_plan', 'apply_plan', 'export_video', 'composition_get', 'assets_list', 'catalogue_search', 'composition_frames']));
      expect(names.some((n) => n.startsWith('web_'))).toBe(false);
      expect(names).not.toContain('composition_applyOps');
      const perProject = (list.body.result.tools as Array<{ name: string; inputSchema: { required?: string[] } }>).filter((t) => !['list_projects', 'get_plan', 'apply_plan', 'export_status'].includes(t.name));
      for (const t of perProject) expect(t.inputSchema.required ?? []).toContain('projectId');
      const status = await m.api('/mcp/status'); const st = await status.json() as { enabled: boolean; client: { name: string } | null };
      expect(st.enabled).toBe(true); expect(st.client?.name).toBe('Claude');
      expect((await rpc(m.base, token, { jsonrpc: '2.0', id: 3, method: 'nope' })).body.error.code).toBe(-32601);
    } finally { await m.close(); }
  });

  it('submit_plan validates like an Editor reply; apply_plan needs the Creator switch', async () => {
    const m = await startWithMcp();
    try {
      m.ctx.settings.update({ mcpEnabled: true });
      const { token } = JSON.parse(fs.readFileSync(conn(m.cfg.dataDir), 'utf8')) as { token: string };
      const call = async (name: string, args: Record<string, unknown>) => (await rpc(m.base, token, { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name, arguments: args } })).body.result as { content: Array<{ type: string; text: string }>; isError?: boolean };
      const created = await m.api('/projects', { method: 'POST', json: { name: 'MCP test', settings: {} } });
      const project = await created.json() as { id: string; headHash: string };
      const projects = JSON.parse((await call('list_projects', {})).content[0]!.text) as { projects: Array<{ id: string }> };
      expect(projects.projects.map((p) => p.id)).toContain(project.id);

      // an invalid plan: unknown asset → correction text, status not valid
      const bad = await call('submit_plan', { projectId: project.id, plan: { baseVersion: project.headHash, goal: 'Tambah klip', steps: [{ n: 1, tool: 'composition.applyOps', expectedDiff: 'klip', ops: [{ op: 'op:clip.insert', target: { kind: 'sequence' }, args: { assetId: 'nope' } }] }] } });
      expect(bad.isError).toBe(true);
      const badBody = JSON.parse(bad.content[0]!.text) as { status: string; correction?: string };
      expect(badBody.status).not.toBe('valid'); expect(badBody.correction).toMatch(/rejected by validation/);

      const ok = await call('submit_plan', { projectId: project.id, request: 'tambah klip', plan: JSON.stringify({ baseVersion: project.headHash, goal: 'Tambah klip', steps: [{ n: 1, tool: 'composition.applyOps', expectedDiff: 'klip', ops: [{ op: 'op:clip.insert', target: { kind: 'sequence' }, args: { assetId: 'a1' } }] }] }) });
      const okBody = JSON.parse(ok.content[0]!.text) as { planId: string; status: string; next: string };
      expect(okBody.status).toBe('valid'); expect(okBody.next).toMatch(/Terapkan/);
      const plan = await (await m.api(`/plans/${okBody.planId}`)).json() as { origin: string; client: string };
      expect(plan.origin).toBe('external'); expect(plan.client).toBe('Claude');

      const refused = await call('apply_plan', { planId: okBody.planId });
      expect(refused.isError).toBe(true); expect(refused.content[0]!.text).toMatch(/Izinkan Claude/);
      m.ctx.settings.update({ mcpAllowApply: true });
      const applied = await call('apply_plan', { planId: okBody.planId });
      expect(applied.isError).toBeUndefined();
      expect((JSON.parse(applied.content[0]!.text) as { ok: boolean; appliedOps: number }).appliedOps).toBe(1);
      const undone = await call('undo', { projectId: project.id });
      expect(undone.isError).toBeUndefined();
    } finally { await m.close(); }
  });
});
