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
