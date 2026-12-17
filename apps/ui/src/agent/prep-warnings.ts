// Reels 59 QA: the footage-prep warnings come from the analysis kit in English ("line 2: best take covers only 72 % of the words")
// and were shown as-is in the Indonesian UI. Known shapes are rendered in the UI language; anything else stays as written.
import type { Lang } from '../i18n/index.js';

type Rule = [RegExp, (m: RegExpExecArray) => string];
/** The reason part of a speech-rate warning (emkit's rate check). */
const rateWhy = (why: string): string => {
  if (/^too slow/.test(why)) return 'terlalu lambat, mungkin ada kata tambahan yang tersembunyi (ulangan atau salah mulai?), dengarkan sendiri';
  if (/^too fast/.test(why)) return 'terlalu cepat, ada kata di teks yang tidak terdengar di audio ini, dengarkan sendiri';
  return why;
};
const ID: Rule[] = [
  [/^line (\d+): best take covers only (\d+) % of the words$/, (m) => `Kalimat ${m[1]}: take terbaik hanya memuat ${m[2]} % kata naskah`],
  [/^line (\d+): last complete take covers only (\d+) % of the words$/, (m) => `Kalimat ${m[1]}: take utuh terakhir hanya memuat ${m[2]} % kata naskah`],
  [/^line (\d+): no take reaches the line's ending; using the best try$/, (m) => `Kalimat ${m[1]}: tidak ada take yang sampai akhir kalimat; dipakai percobaan terbaik`],
  [/^line (\d+): no take ends in silence \(≤ (-?\d+) dB\); using the last one$/, (m) => `Kalimat ${m[1]}: tidak ada take yang berakhir di bagian hening (≤ ${m[2]} dB); dipakai take terakhir`],
  [/^line (\d+) was not found in the recording$/, (m) => `Kalimat ${m[1]} tidak ditemukan di rekaman`],
  [/^line (\d+): weak match \((\d+) %\) — check by ear$/, (m) => `Kalimat ${m[1]}: kecocokan lemah (${m[2]} %), dengarkan sendiri`],
  [/^cut-(\d+): (\d+) script words were not heard in this take \((.*)\); their times are estimated — check by ear$/, (m) => `Potongan ${m[1]}: ${m[2]} kata naskah tidak terdengar di take ini (${m[3]}); waktunya hanya perkiraan, dengarkan sendiri`],
  [/^cut-(\d+): (-?[\d.]+) dB in the 100 ms (before|after) the cut \(target ≤ (-?\d+)\)$/, (m) => `Potongan ${m[1]}: ${m[2]} dB dalam 100 ms ${m[3] === 'before' ? 'sebelum' : 'sesudah'} potongan (target ≤ ${m[4]})`],
  [/^cut (\S*) (start|end) at ([\d.]+) s is inside speech \((-?[\d.]+) dB, floor (-?[\d.]+) dB\): check by ear$/, (m) => `Potongan ${m[1]}: ${m[2] === 'start' ? 'awal' : 'akhir'} di ${m[3]} dtk masih di tengah ucapan (${m[4]} dB, lantai ${m[5]} dB), dengarkan sendiri`],
  [/^the script lines and the sign-off run ([\d.]+) s, over the ([\d.]+) s budget$/, (m) => `Kalimat naskah dan penutup berdurasi ${m[1]} dtk, melebihi batas ${m[2]} dtk`],
  [/^piece ([\d.]+)-([\d.]+) s "(.*)" is ([\d.]+)x the median speech rate: (.*)$/, (m) => `Bagian ${m[1]}–${m[2]} dtk "${m[3]}" ${m[4]}× kecepatan bicara rata-rata: ${rateWhy(m[5]!)}`],
  [/^orientation heuristic failed$/, () => 'Arah video tidak bisa ditebak otomatis'],
  [/^second listening pass failed$/, () => 'Pendengaran kedua gagal'],
];

export function prepWarningText(w: string, lang: Lang): string {
  if (lang !== 'id') return w;
  for (const [re, f] of ID) { const m = re.exec(w); if (m) return f(m); }
  return w;
}
