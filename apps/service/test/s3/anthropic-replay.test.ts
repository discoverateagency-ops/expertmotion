// QA 2026-11-02 (Windows, "Error saat disuruh bikin video 1 menit"): Diskusi failed with EM-4105, provider 400
// "messages.3: `web_search` tool use with id `srvtoolu_…` was found without a corresponding `web_search_tool_result` block",
// and "Try again" failed the same way. A replayed assistant turn must never carry a server tool call without its result.
import { describe, expect, it } from 'vitest';
import { anthropicMessages, pairedServerBlocks } from '../../src/s3/adapters.js';

const search = (id: string) => ({ type: 'server_tool_use', id, name: 'web_search', input: { query: 'harga nikel 2026' } });
const result = (id: string) => ({ type: 'web_search_tool_result', tool_use_id: id, content: [{ type: 'web_search_result', url: 'https://example.org', title: 'x' }] });
const thinking = { type: 'thinking', thinking: 'plan', signature: 'sig' };
const call = { type: 'tool_use', id: 'toolu_1', name: 'web.images', input: { query: 'nikel' } };

describe('Anthropic replay of server tool blocks', () => {
  it('drops a web_search call that has no result and keeps everything else unchanged', () => {
    const raw = [thinking, search('srvtoolu_ok'), result('srvtoolu_ok'), { type: 'text', text: 'Saya cari gambar.' }, search('srvtoolu_orphan'), call];
    expect(pairedServerBlocks(raw)).toEqual([thinking, search('srvtoolu_ok'), result('srvtoolu_ok'), { type: 'text', text: 'Saya cari gambar.' }, call]);
  });

  it('drops a result whose call is missing, web_fetch results included', () => {
    const raw = [{ type: 'web_fetch_tool_result', tool_use_id: 'srvtoolu_gone', content: {} }, call];
    expect(pairedServerBlocks(raw)).toEqual([call]);
  });

  it('the replayed thread never contains an unpaired server_tool_use', () => {
    const msgs = anthropicMessages([
      { role: 'user', content: 'Buat video 1 menit tentang nikel' },
      { role: 'assistant', content: '', toolCalls: [{ id: 'toolu_1', name: 'web.images', input: {} }], providerRaw: [thinking, search('srvtoolu_orphan'), call] },
      { role: 'user', content: '', toolResults: [{ id: 'toolu_1', name: 'web.images', content: '[]' }] },
    ]);
    const blocks = msgs[1]!.content as Array<{ type: string }>;
    expect(blocks.map((b) => b.type)).toEqual(['thinking', 'tool_use']);
  });

  it('falls back to the tool calls when nothing but thinking would be left', () => {
    const msgs = anthropicMessages([
      { role: 'user', content: 'x' },
      { role: 'assistant', content: 'cari', toolCalls: [{ id: 'toolu_1', name: 'web.images', input: {} }], providerRaw: [thinking, search('srvtoolu_orphan')] },
    ]);
    expect((msgs[1]!.content as Array<{ type: string }>).map((b) => b.type)).toEqual(['text', 'tool_use']);
  });
});
