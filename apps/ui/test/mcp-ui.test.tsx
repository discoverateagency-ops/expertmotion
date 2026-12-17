// ADR-044: "Usulan dari Claude" on the Plan Card of an external (MCP) plan, and the config snippets of Hubungkan Claude.
import { describe, expect, it } from 'vitest';
import { mcpSnippets } from '../src/screens/Providers.js';
import id from '../src/i18n/id.json';
import en from '../src/i18n/en.json';

describe('Hubungkan Claude (MCP)', () => {
  it('the snippets run this install\'s PowerShell bridge (Claude Desktop JSON + Claude Code command)', () => {
    const ps1 = String.raw`C:\Users\x\AppData\Local\Programs\Expertmotion\resources\mcp\expertmotion-mcp.ps1`;
    const s = mcpSnippets(ps1);
    expect(JSON.parse(s.desktop)).toEqual({ mcpServers: { expertmotion: { command: 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1] } } });
    expect(s.code).toBe(`claude mcp add expertmotion -- powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${ps1}"`);
    expect(mcpSnippets(null).desktop).toContain('expertmotion-mcp.ps1');
  });
  it('the Plan Card label names the client in both languages', () => {
    expect((id as Record<string, string>)['ui.agent.plan.origin.external']).toBe('Usulan dari {client} · belum diterapkan');
    expect((en as Record<string, string>)['ui.agent.plan.origin.external']).toContain('{client}');
  });
});
