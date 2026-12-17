// ADR-044 "Hubungkan Claude (MCP)": a Model Context Protocol endpoint so an assistant such as Claude Desktop or Claude Code can
// work in Expertmotion the way the in-app Editor Agent does — read the project, get the Editor brief, write an EditPlan, see the
// preview, and (only when the Creator allowed it) apply the plan and export.
//
// Transport: Streamable HTTP, JSON responses only (no SSE stream), `POST /mcp` on the loopback Local Service, behind the same
// Host/Origin guard as every route. Credential: its own MCP token (not the Service Token, which changes on every launch), kept in
// `<dataDir>/mcp-token`. Clients connect through the stdio bridge `<install>\resources\mcp\expertmotion-mcp.ps1` (apps/desktop/mcp,
// started with powershell.exe: an Electron GUI process gets no stdio pipes on Windows), which reads the connection file
// `<dataDir>/mcp-connection.json` {url, port, token} that this module writes while MCP is on and removes when it is off.
// Off by default; Private Mode blocks it (an external assistant sends project data to its own cloud).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import { EDITOR_TOOL_NAMES, TOOL_DEFINITIONS, runTool, wireToolName, type ToolName } from '@expertmotion/agents';
import { EmError } from '@expertmotion/shared';
import type { ServiceContext } from '../context.js';
import type { ServiceModule } from './types.js';
import { route } from '../http/route.js';
import { makeTokenMatcher } from '../http/guards.js';
import { s1 } from '../s1/index.js';
import { brainstormTools } from './agents.js';
import { renderServiceOf } from '../s2/render-service.js';
import { getJob, toJobDto } from '../s2/render-repo.js';
import { latestPlanCredits } from '../s2/reels/credits.js';

export const MCP_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;
export const MCP_TOKEN_FILE = 'mcp-token';
export const MCP_CONNECTION_FILE = 'mcp-connection.json';
/** Read-only tools of the Editor Agent offered over MCP: everything except web research (the assistant has its own). */
export const MCP_READ_TOOLS: readonly ToolName[] = EDITOR_TOOL_NAMES.filter((n) => !n.startsWith('web.') && n !== 'composition.validateOps');

const PROJECT_ID = { type: 'string', description: 'Project id (from list_projects).' } as const;
const GATED_NOTE = 'Needs "Izinkan Claude menerapkan & mengekspor" in Expertmotion Settings; otherwise ask the Creator to press Terapkan / Ekspor in the app.';

interface McpTool { name: string; description: string; inputSchema: Record<string, unknown>; gated?: boolean }
const OWN_TOOLS: McpTool[] = [
  { name: 'list_projects', description: 'List the Expertmotion projects (newest first): id, name, duration, ratio, asset count.', inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 100 } }, additionalProperties: false } },
  { name: 'get_editor_brief', description: 'The brief the in-app Editor Agent gets for a request: its instructions (the EditPlan contract, operations, presets, the Reels composer rules) and the project envelope (composition summary, assets, footage analysis, channel profile, baseVersion). Read it, then write ONE EditPlan JSON exactly as the instructions say and send it with submit_plan.',
    inputSchema: { type: 'object', properties: { projectId: PROJECT_ID, request: { type: 'string', maxLength: 8000, description: 'What the Creator wants, in their words (e.g. "Versi B: latar pink, musik beat-one, SFX di setiap gerakan").' } }, required: ['projectId', 'request'], additionalProperties: false } },
  { name: 'submit_plan', description: 'Submit an EditPlan (the JSON object the brief asks for). It is parsed and validated exactly like an Editor Agent reply (Locked Keys, Reels composer, generator steps). A valid plan appears as a Plan Card "Usulan dari Claude" in the Expertmotion Editor. An invalid plan returns `correction`: fix those points and submit again. Nothing is applied yet.',
    inputSchema: { type: 'object', properties: { projectId: PROJECT_ID, plan: { description: 'The EditPlan JSON object (or its JSON text).', anyOf: [{ type: 'object' }, { type: 'string', maxLength: 2_000_000 }] }, request: { type: 'string', maxLength: 4000, description: 'The request this plan answers (shown with the plan).' } }, required: ['projectId', 'plan'], additionalProperties: false } },
  { name: 'get_plan', description: 'A submitted plan: status (valid / invalid / stale / executed / failed), its steps and validation issues, and the execution result.', inputSchema: { type: 'object', properties: { planId: { type: 'string' } }, required: ['planId'], additionalProperties: false } },
  { name: 'apply_plan', description: `Apply (Execute) a valid plan: the timeline gets a new version (undoable). ${GATED_NOTE}`, gated: true,
    inputSchema: { type: 'object', properties: { planId: { type: 'string' }, confirmDestructive: { type: 'boolean', description: 'Required true when the plan removes elements.' } }, required: ['planId'], additionalProperties: false } },
  { name: 'undo', description: `Undo the last change of a project (one version back). ${GATED_NOTE}`, gated: true, inputSchema: { type: 'object', properties: { projectId: PROJECT_ID }, required: ['projectId'], additionalProperties: false } },
  { name: 'export_video', description: `Export (render) the project's current version to a video file in the project's output folder; returns a jobId for export_status. ${GATED_NOTE}`, gated: true,
    inputSchema: { type: 'object', properties: { projectId: PROJECT_ID, resolution: { type: 'string', enum: ['720p', '1080p', '2k', '2160p'], description: 'Default: the project resolution.' }, fileName: { type: 'string', maxLength: 80 } }, required: ['projectId'], additionalProperties: false } },
  { name: 'export_status', description: 'Progress or result of an export job (status, percent, output path when done).', inputSchema: { type: 'object', properties: { jobId: { type: 'string' } }, required: ['jobId'], additionalProperties: false } },
];

const INSTRUCTIONS = [
  'Expertmotion is a local video editor (Reels / YouTube) on the Creator\'s PC. You work on it like its own Editor Agent:',
  '1. list_projects → pick the project. 2. get_editor_brief(projectId, request) → follow its instructions exactly. 3. submit_plan with ONE EditPlan JSON; if the result is not valid, fix what `correction` lists and submit again.',
  '4. Check the result with composition_frames (stills of the preview) and media tools. 5. apply_plan, then export_video / export_status — only when the Creator allowed it in Settings; otherwise tell the Creator to press Terapkan on the Plan Card "Usulan dari Claude" in the Editor tab.',
  'Never invent asset ids, cut ids, preset ids or times: read them from the brief and the tools. Every change is a new version the Creator can undo.',
].join('\n');

// ───────────────────────────── token + connection file ─────────────────────────────
function tokenPath(ctx: ServiceContext) { return path.join(ctx.cfg.dataDir, MCP_TOKEN_FILE); }
function connectionPath(ctx: ServiceContext) { return path.join(ctx.cfg.dataDir, MCP_CONNECTION_FILE); }
function readToken(ctx: ServiceContext): string | null {
  try { const t = fs.readFileSync(tokenPath(ctx), 'utf8').trim(); return /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null; } catch { return null; }
}
function newToken(ctx: ServiceContext): string {
  const t = crypto.randomBytes(32).toString('base64url');
  fs.writeFileSync(tokenPath(ctx), t, { mode: 0o600 });
  return t;
}
/** Writes (MCP on, not Private Mode) or removes the connection file the stdio bridge reads. */
export function syncConnectionFile(ctx: ServiceContext): void {
  const s = ctx.settings.get();
  const file = connectionPath(ctx);
  if (!s.mcpEnabled || s.privateMode) { try { fs.rmSync(file, { force: true }); } catch { /* already gone */ } return; }
  const token = readToken(ctx) ?? newToken(ctx);
  const body = JSON.stringify({ url: `http://127.0.0.1:${ctx.cfg.port}/mcp`, port: ctx.cfg.port, token, pid: process.pid, version: ctx.cfg.version });
  fs.writeFileSync(file, body, { mode: 0o600 });
}

/** The installed stdio bridge next to the executable (`<install>\resources\mcp\expertmotion-mcp.ps1`); null in development. */
export function bridgePath(ctx: ServiceContext): string | null {
  return ctx.cfg.exePath ? path.join(path.dirname(ctx.cfg.exePath), 'resources', 'mcp', 'expertmotion-mcp.ps1') : null;
}

// ───────────────────────────── per-call state ─────────────────────────────
const lastClient = new WeakMap<ServiceContext, { name: string; version?: string; at: string }>();
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const textResult = (value: unknown, isError = false) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 1) }], ...(isError ? { isError: true } : {}) });
const errorResult = (e: unknown) => {
  const em = e instanceof EmError ? e : null;
  return textResult({ error: { code: em?.code ?? 'EM-9001', message: em?.message ?? (e instanceof Error ? e.message : 'Something went wrong.'), ...(em?.details ? { details: em.details } : {}) } }, true);
};

function toolList(ctx: ServiceContext): McpTool[] {
  const handlers = brainstormTools(ctx, '__list__', 'id');
  const read: McpTool[] = MCP_READ_TOOLS.filter((n) => !!handlers[n]).map((n) => {
    const def = TOOL_DEFINITIONS[n];
    const schema = def.inputSchema as { properties?: Record<string, unknown>; required?: string[] };
    return { name: wireToolName(n), description: def.description,
      inputSchema: { ...schema, type: 'object', properties: { projectId: PROJECT_ID, ...(schema.properties ?? {}) }, required: ['projectId', ...(schema.required ?? [])] } };
  });
  return [...OWN_TOOLS, ...read];
}

const Str = z.string().min(1).max(128);
async function callTool(ctx: ServiceContext, name: string, args: Record<string, unknown>): Promise<unknown> {
  const { store, workflow, projects } = s1(ctx);
  const allowApply = ctx.settings.get().mcpAllowApply;
  const own = OWN_TOOLS.find((t) => t.name === name);
  if (own?.gated && !allowApply) {
    return textResult({ error: { code: 'EM-4502', message: `${name} is not allowed: the Creator has not turned on "Izinkan Claude menerapkan & mengekspor" (Pengaturan ▸ Hubungkan Claude). Ask the Creator to press Terapkan / Ekspor in Expertmotion, or to turn that switch on.` } }, true);
  }
  const projectOf = (v: unknown) => { const id = Str.parse(v); store.projectRow(id); return id; };
  switch (name) {
    case 'list_projects': {
      const limit = typeof args['limit'] === 'number' ? Math.min(100, Math.max(1, Math.floor(args['limit']))) : 30;
      const page = projects.list({ limit, includeDeleted: false }) as { items: Array<Record<string, unknown>> };
      return textResult({ projects: page.items.map((p) => ({ id: p['id'], name: p['name'], updatedAt: p['updatedAt'], durationMs: p['durationMs'] ?? null, settings: p['settings'] ?? undefined, assetCount: p['assetCount'] ?? undefined })) });
    }
    case 'get_editor_brief': {
      const projectId = projectOf(args['projectId']);
      const request = z.string().min(1).max(8000).parse(args['request']);
      const b = await workflow.externalBrief(projectId, request);
      return textResult({ baseVersion: b.baseVersion, reply: 'Answer with ONE EditPlan JSON object via submit_plan (set "baseVersion" to the value above).', instructions: b.instructions, envelope: b.envelope });
    }
    case 'submit_plan': {
      const projectId = projectOf(args['projectId']);
      const raw = args['plan'];
      const text = typeof raw === 'string' ? raw : JSON.stringify(raw ?? null);
      if (text.length > 2_000_000) throw new EmError('EM-8006', 'The plan is too large.', { status: 413 });
      const r = await workflow.submitExternalPlan(projectId, text, { client: lastClient.get(ctx)?.name ?? 'Claude', ...(typeof args['request'] === 'string' ? { message: args['request'] } : {}) });
      const p = r.plan as { id: string; status: string; goal: string; steps: Array<{ n: number; tool: string; expectedDiff: string; opCount?: number }>; risks: unknown[] };
      return textResult({ planId: p.id, status: p.status, goal: p.goal, steps: p.steps.map((s) => ({ n: s.n, tool: s.tool, expectedDiff: s.expectedDiff, ops: s.opCount ?? 0 })), risks: p.risks,
        issues: r.issues.slice(0, 20), ...(r.correction ? { correction: r.correction } : {}), ...(r.fixes.length ? { repairs: r.fixes.slice(0, 20) } : {}),
        next: p.status === 'valid' ? (allowApply ? 'Valid. Call apply_plan to apply it, or let the Creator press Terapkan.' : 'Valid. It is shown in the Expertmotion Editor as "Usulan dari Claude"; the Creator presses Terapkan to apply it.') : 'Not valid: fix what `correction` lists and call submit_plan again.' }, p.status !== 'valid');
    }
    case 'get_plan': return textResult(workflow.planDtoFor(Str.parse(args['planId'])));
    case 'apply_plan': {
      const r = await workflow.execute(Str.parse(args['planId']), { confirmDestructive: args['confirmDestructive'] === true });
      return textResult(r, !r.ok);
    }
    case 'undo': {
      const projectId = projectOf(args['projectId']);
      const undone = store.head(projectId).hash; const c = store.undo(projectId); workflow.syncSettingsWithVersion(projectId, 'undo', undone);
      return textResult({ ok: true, head: c.version });
    }
    case 'export_video': {
      const projectId = projectOf(args['projectId']);
      const st = store.head(projectId).model.settings as { ratio: string; resolution: string; fps: number };
      const resolution = z.enum(['720p', '1080p', '2k', '2160p']).optional().parse(args['resolution']) ?? st.resolution;
      const fileName = z.string().max(80).optional().parse(args['fileName']);
      const r = await renderServiceOf(ctx).create({ projectId, outputProfile: { ratio: st.ratio, resolution, fps: st.fps, format: 'mp4', alpha: false }, performanceProfile: ctx.settings.get().performanceProfile,
        ...(fileName ? { fileName } : {}), credits: latestPlanCredits(ctx, projectId) } as never);
      return textResult({ jobId: (r.job as { id: string }).id, status: (r.job as { status: string }).status, notices: r.notices, next: 'Poll export_status(jobId) every ~20 s.' });
    }
    case 'export_status': { const j = getJob(ctx, Str.parse(args['jobId'])); if (!j) throw new EmError('EM-9003', 'No export job with that id.', { status: 404 }); return textResult(toJobDto(j)); }
  }
  // the Editor Agent's read-only tools, per project
  const tool = MCP_READ_TOOLS.find((n) => wireToolName(n) === name);
  if (!tool) return textResult({ error: { code: 'EM-4501', message: `Unknown tool ${name}.` } }, true);
  const projectId = projectOf(args['projectId']);
  const { projectId: _p, ...input } = args; void _p;
  const lang = store.head(projectId).model.settings.language;
  const rec = await runTool(tool, input, brainstormTools(ctx, projectId, lang), MCP_READ_TOOLS);
  const content: Array<Record<string, unknown>> = [{ type: 'text', text: JSON.stringify(rec.output ?? null, null, 1).slice(0, 60_000) }];
  if (rec.image) content.push({ type: 'image', data: rec.image.data, mimeType: rec.image.mediaType });
  return { content, ...(rec.ok ? {} : { isError: true }) };
}

/** One JSON-RPC message → its response (null for a notification). */
export async function handleRpc(ctx: ServiceContext, msg: unknown): Promise<object | null> {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return rpcError(null, -32600, 'Invalid request');
  const m = msg as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: Record<string, unknown> };
  if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') return rpcError(m.id, -32600, 'Invalid request');
  const isNotification = m.id === undefined;
  if (isNotification) return null;
  const params = (m.params && typeof m.params === 'object' ? m.params : {}) as Record<string, unknown>;
  switch (m.method) {
    case 'initialize': {
      const asked = typeof params['protocolVersion'] === 'string' ? params['protocolVersion'] : '';
      const protocolVersion = (MCP_PROTOCOL_VERSIONS as readonly string[]).includes(asked) ? asked : MCP_PROTOCOL_VERSIONS[1];
      const info = (params['clientInfo'] ?? {}) as { name?: unknown; version?: unknown };
      const name = typeof info.name === 'string' && info.name.trim() ? info.name.trim().slice(0, 60) : 'Claude';
      lastClient.set(ctx, { name: /claude/i.test(name) ? 'Claude' : name, ...(typeof info.version === 'string' ? { version: info.version.slice(0, 40) } : {}), at: ctx.now() });
      ctx.log.info({ caller: 'external', client: name }, 'mcp client connected');
      return { jsonrpc: '2.0', id: m.id, result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'expertmotion', title: 'Expertmotion', version: ctx.cfg.version }, instructions: INSTRUCTIONS } };
    }
    case 'ping': return { jsonrpc: '2.0', id: m.id, result: {} };
    case 'tools/list': return { jsonrpc: '2.0', id: m.id, result: { tools: toolList(ctx).map(({ gated: _g, ...t }) => { void _g; return t; }) } };
    case 'tools/call': {
      const name = typeof params['name'] === 'string' ? params['name'] : '';
      const args = (params['arguments'] && typeof params['arguments'] === 'object' ? params['arguments'] : {}) as Record<string, unknown>;
      const t0 = Date.now();
      let result: unknown;
      try { result = await callTool(ctx, name, args); } catch (e) { result = e instanceof z.ZodError ? textResult({ error: { code: 'EM-9002', message: `Invalid arguments: ${e.issues[0]?.path.join('.') ?? ''} ${e.issues[0]?.message ?? ''}`.trim() } }, true) : errorResult(e); }
      const c = lastClient.get(ctx); if (c) c.at = ctx.now();
      ctx.log.info({ caller: 'external', client: c?.name, tool: name, projectId: typeof args['projectId'] === 'string' ? args['projectId'] : undefined, ok: !(result as { isError?: boolean }).isError, ms: Date.now() - t0 }, 'mcp tool');
      return { jsonrpc: '2.0', id: m.id, result };
    }
    default: return rpcError(m.id, -32601, `Method not found: ${m.method}`);
  }
}

export const mcpModule: ServiceModule = {
  name: 'mcp',
  start(ctx) {
    try { syncConnectionFile(ctx); } catch (e) { ctx.log.warn({ err: String(e).slice(0, 200) }, 'mcp connection file not written'); }
    ctx.settings.onChange((_s, changed) => { if (changed.some((k) => k === 'mcpEnabled' || k === 'privateMode')) { try { syncConnectionFile(ctx); } catch (e) { ctx.log.warn({ err: String(e).slice(0, 200) }, 'mcp connection file not written'); } } });
  },
  stop(ctx) { try { fs.rmSync(connectionPath(ctx), { force: true }); } catch { /* gone */ } },
  register(router, ctx) {
    // Settings ▸ Hubungkan Claude (MCP): state for the panel and the config snippet; rotating the token disconnects old clients.
    route(router, 'get', '/mcp/status', {}, () => {
      const s = ctx.settings.get(); const c = lastClient.get(ctx);
      return { enabled: s.mcpEnabled, allowApply: s.mcpAllowApply, privateMode: s.privateMode, available: s.mcpEnabled && !s.privateMode,
        client: c ? { name: c.name, at: c.at } : null, exePath: ctx.cfg.exePath ?? null, bridgePath: bridgePath(ctx), tools: toolList(ctx).length };
    });
    route(router, 'post', '/mcp/token/rotate', {}, () => { newToken(ctx); syncConnectionFile(ctx); lastClient.delete(ctx); return { ok: true }; });
  },
  registerRoot(router, ctx) {
    const json = express.json({ limit: '4mb' });
    let matches: ((c: unknown) => boolean) | null = null; let matchFor = '';
    const authorised = (req: Request) => {
      const t = readToken(ctx); if (!t) return false;
      if (t !== matchFor) { matches = makeTokenMatcher(t); matchFor = t; }
      const h = req.headers.authorization;
      return typeof h === 'string' && h.startsWith('Bearer ') && matches!(h.slice(7));
    };
    router.get('/mcp', (_req, res: Response) => { res.setHeader('Allow', 'POST'); res.status(405).json(rpcError(null, -32000, 'Use POST (JSON responses; no SSE stream).')); });
    router.delete('/mcp', (_req, res: Response) => { res.status(405).end(); });
    router.post('/mcp', json, async (req: Request, res: Response) => {
      const s = ctx.settings.get();
      if (!s.mcpEnabled) return res.status(403).json(rpcError(null, -32001, 'Expertmotion MCP is off. Turn it on in Expertmotion: Pengaturan ▸ Hubungkan Claude (MCP).'));
      if (s.privateMode) return res.status(403).json(rpcError(null, -32001, 'Expertmotion is in Private Mode: assistants cannot connect. Turn Private Mode off to use MCP.'));
      if (!authorised(req)) { res.setHeader('WWW-Authenticate', 'Bearer realm="expertmotion-mcp"'); return res.status(401).json(rpcError(null, -32001, 'Authentication required.')); }
      if (Array.isArray(req.body)) return res.status(400).json(rpcError(null, -32600, 'Batches are not supported.'));
      try {
        const out = await handleRpc(ctx, req.body);
        if (out === null) return res.status(202).end();
        return res.status(200).json(out);
      } catch (e) {
        ctx.log.error({ code: 'EM-9001', msg: e instanceof Error ? e.message : String(e) }, 'mcp failed');
        return res.status(500).json(rpcError((req.body as { id?: unknown })?.id, -32603, 'Internal error'));
      }
    });
  },
};
