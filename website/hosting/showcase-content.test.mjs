import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const read = path => readFile(new URL('../public/' + path, import.meta.url), 'utf8');

test('feature showcase retains its deep links, disclosure content, and catalogue', async () => {
  const page = await read('fitur/index.html');
  assert.match(page, /showcase\.css\?v=1/);
  assert.equal((page.match(/class="show-card(?: show-card-wide)?"/g) ?? []).length, 5);
  assert.equal((page.match(/class="feature-detail"/g) ?? []).length, 5);
  for (const id of ['edit-dengan-ai','potong-otomatis','motion','pilih-paket','suara-caption-musik','ekspor','spesifikasi','pilih-tugas','motion-find']) {
    assert.equal((page.match(new RegExp('id="' + id + '"','g')) ?? []).length, 1);
  }
  const catalogue = page.match(/<div data-catalogue>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(catalogue);
  assert.equal((catalogue.match(/<details>/g) ?? []).length, 10);
  assert.equal(new Set([...catalogue.matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1])).size, 50);
  for (const slot of ['agent-chat','smart-cut','packages-strip','inserts-strip']) {
    assert.ok(page.includes('<!-- media:' + slot + ':start -->'));
    assert.ok(page.includes('<!-- media:' + slot + ':end -->'));
  }
});

test('pricing showcase retains release-controlled pricing, contact links and FAQ', async () => {
  const page = await read('harga/index.html');
  assert.match(page, /<span class="amount" data-price>Konfirmasi harga melalui WhatsApp<\/span>/);
  assert.equal((page.match(/<a[^>]+data-checkout[^>]+href="https:\/\/wa\.me\/6289673375779\?/g) ?? []).length, 2);
  for (const id of ['penawaran','biaya-api','perangkat','bandingkan','faq','faq-tutorial','beli']) assert.ok(page.includes('id="' + id + '"'));
  const faq = page.match(/<section class="text-section faq" id="faq">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(faq);
  assert.equal((faq.match(/<details(?:\s|>)/g) ?? []).length, 13);
  const graph = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])['@graph'];
  const questions = graph.find(item => item['@type'] === 'FAQPage').mainEntity;
  assert.equal(questions.length, 13);
  assert.ok(graph.every(item => !item.offers));
});

test('Beranda keeps both visual studies, official contacts and release-controlled pricing', async () => {
  const page = await read('index.html');
  assert.match(page, /studio\.css\?v=\d+/);
  assert.match(page, /studio\.js\?v=\d+/);
  for (const id of ['paket', 'sisipan']) {
    assert.ok(page.includes('aria-controls="' + id + '"'));
    assert.ok(page.includes('id="' + id + '" class="sampler"'));
  }
  assert.equal((page.match(/class="poster-art /g) ?? []).length, 6);
  assert.equal((page.match(/aria-label="Putar contoh [^"]+"/g) ?? []).length, 6);
  assert.equal((page.match(/data-checkout[^>]+href="https:\/\/wa\.me\/6289673375779\?/g) ?? []).length, 2);
  assert.ok(page.includes('<span class="amount" data-price>Konfirmasi harga melalui WhatsApp</span>'));
  assert.ok(page.includes('href="tel:+6289673375779"'));
  for (const id of ['harga','penawaran','perangkat','biaya-api','beli','mengapa','perhatian']) {
    assert.equal(page.split('id="' + id + '"').length, 2, id);
  }
});

test('Panduan keeps inbound anchors, accessible export checks and local artwork', async () => {
  const guide = await read('panduan/mulai/index.html');
  for (const id of ['instalasi','pc-8gb','lokal-online','model','rekaman','jualan','naskah','ekspor']) {
    assert.equal(guide.split('id="' + id + '"').length, 2, id);
  }
  assert.equal((guide.match(/<label><input type="checkbox">/g) ?? []).length, 4);
  assert.match(guide, /<progress value="0" max="4" aria-label=/);
  const pages = guide + await read('index.html');
  const art = new Set(Array.from(pages.matchAll(/src="\/(assets\/img\/studio\/[a-z]+\.webp)"/g), m => m[1]));
  assert.equal(art.size, 7);
  for (const path of art) {
    const data = await readFile(new URL('../public/' + path, import.meta.url));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
  }
});

test('all website pages use the same current company details and branded footer', async () => {
  const { readdir } = await import('node:fs/promises');
  const paths = (await readdir(new URL('../public/', import.meta.url), { recursive: true }))
    .filter(path => path.endsWith('.html'));
  assert.ok(paths.includes('404.html'));
  assert.equal(paths.length, 12);
  const home = await read('index.html');
  const footer = source => source.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  for (const path of paths) {
    const page = await read(path);
    assert.equal(footer(page), footer(home), path);
    assert.ok(footer(page).includes('class="brand footer-brand"'));
    assert.ok(footer(page).includes('/assets/img/brand/expertmotion-lime.svg'));
    assert.ok(footer(page).includes('PT Kontiner Kerja Optima'));
    assert.ok(footer(page).includes('No. 19A, Kec. Mampang Prapatan'));
    assert.ok(footer(page).includes('class="footer-contact"'));
    assert.doesNotMatch(page, /PT Global Digital Niaga|No\.25A|merek milik pemiliknya masing-masing/);
    const graph = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])['@graph'];
    const org = graph.find(item => item['@type'] === 'Organization');
    assert.equal(org.name, 'PT Kontiner Kerja Optima', path);
    assert.equal(org.address.streetAddress, 'Jl. Kemang Utara No. 19A, Kec. Mampang Prapatan', path);
    assert.equal(org.address.addressLocality, 'Kota Jakarta Selatan', path);
    assert.equal(org.address.addressRegion, 'Daerah Khusus Ibukota Jakarta', path);
  }
  assert.doesNotMatch(await read('llms.txt'), /PT Global Digital Niaga|No\.25A/);
});
