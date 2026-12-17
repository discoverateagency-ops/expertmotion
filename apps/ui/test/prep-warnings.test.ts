// Reels 59 QA: footage-prep warnings are shown in the UI language.
import { describe, expect, it } from 'vitest';
import { prepWarningText } from '../src/agent/prep-warnings.js';

describe('prepWarningText', () => {
  it('renders the known analysis warnings in Indonesian and leaves others as written', () => {
    expect(prepWarningText('line 2: best take covers only 72 % of the words', 'id')).toBe('Kalimat 2: take terbaik hanya memuat 72 % kata naskah');
    expect(prepWarningText("line 2: no take reaches the line's ending; using the best try", 'id')).toBe('Kalimat 2: tidak ada take yang sampai akhir kalimat; dipakai percobaan terbaik');
    expect(prepWarningText('line 6 was not found in the recording', 'id')).toBe('Kalimat 6 tidak ditemukan di rekaman');
    expect(prepWarningText('cut-2: 5 script words were not heard in this take (risiko kejahatan siber melonjak tajam.); their times are estimated — check by ear', 'id'))
      .toBe('Potongan 2: 5 kata naskah tidak terdengar di take ini (risiko kejahatan siber melonjak tajam.); waktunya hanya perkiraan, dengarkan sendiri');
    expect(prepWarningText('cut-3: -41.9 dB in the 100 ms before the cut (target ≤ -43)', 'id')).toBe('Potongan 3: -41.9 dB dalam 100 ms sebelum potongan (target ≤ -43)');
    expect(prepWarningText('line 2: best take covers only 72 % of the words', 'en')).toBe('line 2: best take covers only 72 % of the words');
    expect(prepWarningText('something new', 'id')).toBe('something new');
  });
});

describe('prepWarningText: speech-rate reasons', () => {
  it('translates the reason part too', () => {
    expect(prepWarningText('piece 109.32-112.83 s "Gimana menurut pendapat kalian?" is 0.67x the median speech rate: too fast: words in the text that are not in this audio', 'id'))
      .toBe('Bagian 109.32–112.83 dtk "Gimana menurut pendapat kalian?" 0.67× kecepatan bicara rata-rata: terlalu cepat, ada kata di teks yang tidak terdengar di audio ini, dengarkan sendiri');
  });
});
