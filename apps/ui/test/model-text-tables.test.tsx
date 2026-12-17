// @vitest-environment jsdom
// Reels 59 QA: a PRD's fact-check and cut tables were shown as raw "| a | b |" lines in the Diskusi chat.
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ModelText, markdownBlocks, tableCells } from '../src/agent/ModelText.js';

const PRD = ['2. Cek fakta', '', '| Klaim | Verdict | Sumber + tanggal |', '|---|---|---|', '| AI sudah dipakai | **Didukung** | CISA, 19 Agu 2026 |', '| Satu kota padam | Tidak didukung |', '', 'PRD siap.'].join('\n');

describe('pipe tables in model text', () => {
  it('parses header, separator and rows into a table block', () => {
    const b = markdownBlocks(PRD);
    expect(b.map((x) => x.kind)).toEqual(['ol', 'table', 'p']);
    expect(b[1]).toEqual({ kind: 'table', head: ['Klaim', 'Verdict', 'Sumber + tanggal'], rows: [['AI sudah dipakai', '**Didukung**', 'CISA, 19 Agu 2026'], ['Satu kota padam', 'Tidak didukung']] });
    expect(tableCells('| a | b |')).toEqual(['a', 'b']);
  });
  it('renders a real table with inline formatting, missing cells empty; a lone pipe line stays text', () => {
    const { container } = render(<ModelText text={PRD} raw />);
    const table = container.querySelector('[data-md-table] table')!;
    expect(table.querySelectorAll('th')).toHaveLength(3);
    expect(table.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(table.querySelector('tbody td strong')?.textContent).toBe('Didukung');
    expect(table.querySelectorAll('tbody tr')[1]!.querySelectorAll('td')).toHaveLength(3);
    expect(container.textContent).not.toContain('|---|');
    const lone = render(<ModelText text={'Gunakan | sebagai pemisah'} raw />);
    expect(lone.container.querySelector('table')).toBeNull();
  });
});
