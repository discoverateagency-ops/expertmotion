import assert from 'node:assert/strict';
import { mkdtemp, readFile, rmdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { canonicalRedirect } from './hosting/routes.mjs';
import { build, resolveOffer } from './build.mjs';
import { features, releasedFeatures } from './product-features.mjs';
import { preview } from './preview.mjs';

const origin = 'https://expertmotion.biz.id';
const evidence = {};
const active = await preview(process.argv[2] ?? 'dist', 0);
const load = async path => {
  const response = await fetch(new URL(path, active.url), {redirect:'manual'});
  return {response, text:await response.text()};
};

try {
  const sitemap = await load('/sitemap.xml');
  const paths = new Set([...sitemap.text.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => new URL(match[1]).pathname));
  const docs = new Map();
  const assets = new Set();
  const titles = new Set();
  const descriptions = new Set();
  let faqs = 0;
  let whatsapp = 0;
  for (const path of paths) {
    const {response,text} = await load(path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.doesNotMatch(text, /Katalog berdasarkan daftar|\bbuild kamu\b|Rp299\.000|Rp1\.000\.000|seumur hidup|without watermark|auto clipping|mesin klip/i);
    const {document:doc} = new JSDOM(text).window;
    docs.set(path, doc);
    assert.equal(doc.documentElement.lang, 'id');
    assert.equal(doc.querySelectorAll('h1').length, 1, path);
    assert.equal(doc.querySelector('link[rel=canonical]').href, `${origin}${path}`);
    assert.ok(doc.querySelector('meta[property="og:image:alt"]').content);
    assert.ok(!doc.querySelector('meta[name=robots]')?.content.includes('noindex'));
    titles.add(doc.title);
    descriptions.add(doc.querySelector('meta[name=description]').content);
    for (const node of doc.querySelectorAll('[src],link[rel=stylesheet],link[rel=preload],link[rel=icon],link[rel=apple-touch-icon],link[rel=manifest],meta[property="og:image"],meta[name="twitter:image"]')) {
      const url = new URL(node.getAttribute('src') ?? node.getAttribute('href') ?? node.getAttribute('content'), origin);
      if (url.origin === origin) assets.add(url.pathname + url.search);
    }
    for (const link of doc.querySelectorAll('a[href^="https://wa.me/"]')) {
      const url = new URL(link.href);
      assert.equal(url.pathname, '/6289673375779');
      assert.ok(url.searchParams.get('text')?.startsWith('Halo Expertmotion'));
      assert.ok(link.matches('[data-ask],[data-checkout]'));
      whatsapp++;
    }
    for (const block of doc.querySelectorAll('script[type="application/ld+json"]')) {
      const graph = JSON.parse(block.textContent)['@graph'];
      assert.ok(graph.some(item => item['@type'] === 'Organization'));
      assert.ok(graph.every(item => !item.offers));
      for (const item of graph.filter(item => item['@type'] === 'FAQPage')) {
        const visible = [...doc.querySelectorAll('.faq details')];
        assert.ok(visible.length > 0, path);
        assert.equal(item.mainEntity.length, visible.length, path);
        for (const [i, answer] of item.mainEntity.entries()) {
          assert.equal(answer.name, visible[i].querySelector('summary').textContent.trim());
          assert.equal(answer.acceptedAnswer.text, [...visible[i].querySelectorAll('p')].map(p => p.textContent.trim()).join(' '));
          faqs++;
        }
      }
    }
  }
  assert.equal(titles.size, paths.size);
  assert.equal(descriptions.size, paths.size);
  assert.equal(docs.get('/').querySelector('.hero .actions a:nth-child(2)').getAttribute('href'), '/harga/#penawaran');
  const sceneIDs = new Set();
  for (const [route, page] of docs) {
    if (route === '/' || !page.querySelector('.page-intro, .article-head')) continue;
    const hero = page.querySelector('#hero[data-scene]');
    assert.ok(hero, route);
    const id = hero.dataset.scene;
    assert.ok(id && !sceneIDs.has(id), route);
    sceneIDs.add(id);
    assert.ok(hero.querySelector('canvas.scene') && hero.querySelector('.still[src$="/' + id + '.webp"]'), route);
    assert.ok(hero.querySelector('button.play[aria-label]') && hero.querySelector('.transport input[type="range"][max="1200"]'), route);
  }
  assert.ok(sceneIDs.size >= 10);
  for (const module of ['motion','sections','stage']) assets.add('/assets/js/' + module + '.js');
  const links = new Set();
  for (const [path, doc] of docs) for (const a of doc.querySelectorAll('a[href]')) {
    const url = new URL(a.getAttribute('href'), `${origin}${path}`);
    if (url.origin !== origin) continue;
    assert.ok(docs.has(url.pathname), `${path} -> ${url}`);
    if (url.hash) assert.ok(docs.get(url.pathname).getElementById(decodeURIComponent(url.hash.slice(1))), `${path} -> ${url}`);
    links.add(url.href);
  }
  for (const path of assets) {
    const response = await fetch(new URL(path, active.url));
    assert.equal(response.status, 200, path);
    await response.arrayBuffer();
  }
  const studio = docs.get('/').getElementById('galeri');
  assert.equal(studio.querySelector('#custom-caption').maxLength, 40);
  const styles = [...studio.querySelectorAll('.theme-pick button')];
  assert.equal(styles.length, 3);
  for (const control of styles) {
    const card = docs.get('/').getElementById(control.getAttribute('aria-controls'));
    assert.equal(card.querySelector('strong').textContent, control.textContent);
    assert.equal(card.querySelector('.words').textContent, studio.querySelector('input').placeholder);
    assert.equal(card.querySelector('img').getAttribute('loading'), 'lazy');
  }
  const catalogue = docs.get('/fitur/').querySelector('[data-catalogue]');
  const names = [...catalogue.querySelectorAll('details li')].map(li => li.textContent.trim());
  assert.equal(new Set(names).size, 50);
  assert.equal(catalogue.querySelectorAll('details').length, 10);
  assert.equal((await load('/halaman-tidak-ada-prd10/')).response.status, 404);
  assert.match((await load('/robots.txt')).text, /Sitemap: https:\/\/expertmotion\.biz\.id\/sitemap.xml/);
  assert.equal((await load('/offer.json')).response.headers.get('cache-control'), 'no-store');
  evidence.static = { sitemap: paths.size, internalLinks:links.size, assets:assets.size, faqs, whatsapp, catalogue:names.length };

  const aliases = {'/fitur.html':'/fitur/','/harga.html':'/harga/','/blog.html':'/blog/'};
  const inputs = [
    ['http://expertmotion.biz.id/', '/'], ['http://expertmotion.biz.id/fitur?from=old&x=2', '/fitur/?from=old&x=2'],
    ['https://expertmotion.biz.id/index.html?ref=p', '/?ref=p'], ['https://expertmotion.biz.id/harga.html', '/harga/'],
    ['https://expertmotion.biz.id/fitur/index.html?ref=p', '/fitur/?ref=p'], ['https://www.expertmotion.biz.id/panduan/mulai', '/panduan/mulai/'],
  ];
  for (const [from, to] of inputs) assert.equal(canonicalRedirect(new URL(from), origin, paths, aliases), `${origin}${to}`);
  for (const route of ['/fitur?ref=qa&x=2', '/index.html?ref=qa', '/harga.html', '/panduan/mulai']) {
    const {response} = await load(route);
    assert.equal(response.status, 308, route);
    assert.equal((await fetch(response.headers.get('location'))).status, 200, route);
    assert.equal(new URL(response.headers.get('location')).search, new URL(route, active.url).search);
  }
  evidence.redirect = { originAndPathCases:inputs.length, workerRequests:4, unknownStatus:404 };

  const cutoff = '2027-01-01T00:00:00+07:00';
  const offers = [
    {approved:true, amount:299000, version:'qa-promo', startsAt:'2026-12-17T00:00:00+07:00', expiresAt:cutoff},
    {approved:true, amount:1000000, version:'qa-followup', startsAt:cutoff},
  ];
  const cases = [-2000, -1000, 0, 1000];
  for (const shift of cases) {
    const time = Date.parse(cutoff) + shift;
    const expected = shift < 0 ? offers[0] : offers[1];
    assert.equal(resolveOffer(offers, time).amount, expected.amount);
    const folder = await mkdtemp(fileURLToPath(new URL(`./dist-qa-${shift + 2000}-`, import.meta.url)));
    const dest = pathToFileURL(`${folder}/`);
    await rmdir(folder);
    await build({time, offers, destination:dest});
    const published = JSON.parse(await readFile(new URL('offer.json', dest), 'utf8'));
    assert.equal(published.version, expected.version);
    const price = shift < 0 ? 'Rp299.000' : 'Rp1.000.000';
    for (const path of ['index.html','harga/index.html']) {
      const {document:doc} = new JSDOM(await readFile(new URL(path, dest), 'utf8')).window;
      for (const node of doc.querySelectorAll('[data-price]')) assert.equal(node.textContent, price);
      for (const link of doc.querySelectorAll('[data-checkout]')) assert.ok(new URL(link.href).searchParams.get('text').includes(price));
      const app = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find(item => item['@type'] === 'SoftwareApplication');
      assert.equal(app.offers.price, expected.amount);
    }
    assert.ok((await readFile(new URL('llms.txt', dest), 'utf8')).includes(price));
  }
  assert.throws(() => resolveOffer([...offers, {...offers[0], version:'overlap'}], Date.parse(cutoff)), /overlap/);
  evidence.offer = { boundaryOffsetsMilliseconds:cases, approvedOffersInReleaseConfig:0 };

  assert.equal(features.length, 35);
  assert.equal(releasedFeatures(features).length, 0);
  assert.throws(() => releasedFeatures([{...features[28], status:'Released'}]), /requires build/);
  const approvedTest = [{...features[28], status:'Released', build:'qa-only', verifiedAt:'2026-12-17', verifiedBy:'QA', evidence:'test fixture'}];
  const folder = await mkdtemp(fileURLToPath(new URL('./dist-qa-feature-', import.meta.url)));
  const dest = pathToFileURL(`${folder}/`);
  await rmdir(folder);
  await build({destination:dest, featureEntries:approvedTest});
  const visible = await readFile(new URL('fitur/index.html', dest), 'utf8');
  assert.match(visible, /id="f29"/);
  assert.doesNotMatch(visible, /id="f30"|test fixture|qa-only/);
  evidence.featureVisibility = { registryCount:features.length, releaseConfigurationCount:0, simulatedPublishedId:'F29', hiddenAdjacentId:'F30' };
} finally {
  active.server.closeAllConnections();
  active.server.close();
  await writeFile('evidence/local-static.json', JSON.stringify(evidence, null, 2) + '\n');
  console.log(evidence);
}
