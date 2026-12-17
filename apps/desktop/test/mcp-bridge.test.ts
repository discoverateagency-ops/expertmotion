// ADR-044: the PowerShell stdio bridge (apps/desktop/mcp/expertmotion-mcp.ps1) against a fake POST /mcp — forwards requests with
// the token from the connection file, writes nothing for notifications, puts the request id on a guard refusal, refuses a
// connection file that is not on loopback, and answers with the "turn on Hubungkan Claude" error when nothing is reachable.
// Windows only (powershell.exe); packaged by electron-builder as resources\mcp\expertmotion-mcp.ps1.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const PS1 = path.resolve(__dirname, '../mcp/expertmotion-mcp.ps1');
const TOKEN = 'b'.repeat(43);
const win = process.platform === 'win32';

/** Runs the bridge with a fake %APPDATA%, sends the lines, returns stdout lines. */
function runBridge(appData: string, lines: string[], env: Record<string, string> = {}): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS1], { env: { ...process.env, APPDATA: appData, EXPERTMOTION_EXE: path.join(appData, 'none.exe'), ...env }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '';
    child.stdout.setEncoding('utf8'); child.stdout.on('data', (c) => { out += c; });
    child.on('error', reject);
    child.on('close', () => resolve(out.split(/\r?\n/).filter((l) => l.trim())));
    for (const l of lines) child.stdin.write(`${l}\n`);
    child.stdin.end();
  });
}

describe.runIf(win)('expertmotion-mcp.ps1 (ADR-044)', () => {
  let server: http.Server; let port = 0; const seen: Array<{ auth: string | undefined; body: string }> = [];
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let body = ''; req.on('data', (c) => { body += c; });
      req.on('end', () => {
        seen.push({ auth: req.headers.authorization, body });
        const m = JSON.parse(body) as { id?: number; method: string };
        if (m.method === 'refuse') { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end('{"jsonrpc":"2.0","id":null,"error":{"code":-32001,"message":"MCP is off."}}'); return; }
        if (m.id === undefined) { res.writeHead(202); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { echo: m.method, text: 'Usulan dari Claude ✓' } }));
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    port = (server.address() as { port: number }).port;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));
  const appDataWith = (conn: unknown) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'em-mcp-')); fs.mkdirSync(path.join(d, 'Expertmotion')); if (conn) fs.writeFileSync(path.join(d, 'Expertmotion', 'mcp-connection.json'), JSON.stringify(conn)); return d; };

  it('forwards requests with the MCP token (UTF-8 intact); notifications write nothing; guard errors get the request id', async () => {
    const d = appDataWith({ url: `http://127.0.0.1:${port}/mcp`, port, token: TOKEN });
    const out = await runBridge(d, ['{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}', '{"jsonrpc":"2.0","method":"notifications/initialized"}', '{"jsonrpc":"2.0","id":2,"method":"refuse"}', '{oops']);
    expect(out).toHaveLength(3);
    expect(JSON.parse(out[0]!)).toEqual({ jsonrpc: '2.0', id: 1, result: { echo: 'initialize', text: 'Usulan dari Claude ✓' } });
    expect(JSON.parse(out[1]!)).toMatchObject({ id: 2, error: { code: -32001 } });
    expect(JSON.parse(out[2]!)).toMatchObject({ id: null, error: { code: -32700 } });
    expect(seen.every((s) => s.auth === `Bearer ${TOKEN}`)).toBe(true);
  }, 60_000);

  it('a connection file that is not on loopback is ignored → "turn on Hubungkan Claude" error', async () => {
    const d = appDataWith({ url: 'http://example.com:80/mcp', token: TOKEN });
    const out = await runBridge(d, ['{"jsonrpc":"2.0","id":"x","method":"ping"}'], { EXPERTMOTION_MCP_WAIT: '0' });
    expect(JSON.parse(out[0]!)).toMatchObject({ id: 'x', error: { code: -32001 } });
    expect(JSON.parse(out[0]!).error.message).toMatch(/Hubungkan Claude/);
  }, 60_000);
});
