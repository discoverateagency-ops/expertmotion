import { copyFile, cp, mkdir, mkdtemp, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { media, mediaSlots, site } from './site-config.mjs';
import { features, releasedFeatures } from './product-features.mjs';

const source = new URL('./public/', import.meta.url);
const mediaSource = new URL('./media-source/', import.meta.url);
const output = new URL('./dist/', import.meta.url);
const marker = key => new RegExp(`(<!-- media:${key}:start -->)[\\s\\S]*?(<!-- media:${key}:end -->)`);
const esc = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const fallbackCopy = 'Konfirmasi harga melalui WhatsApp';
const asPrice = amount => new Intl.NumberFormat(site.locale, {style:'currency', currency:site.currency, maximumFractionDigits:0}).format(amount).replace(/\s/g, '');
function whatsapp(message) {
  const link = new URL(`https://wa.me/${site.whatsapp}`);
  link.searchParams.set('text', message);
  return link.href;
}

export function resolveOffer(offers, time) {
  if (!Number.isFinite(time)) throw new Error('Invalid build time');
  const approved = offers.filter(offer => offer.approved === true).map(offer => {
    const start = Date.parse(offer.startsAt);
    const end = offer.expiresAt == null ? Infinity : Date.parse(offer.expiresAt);
    const hasOffset = value => typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value);
    if (!Number.isSafeInteger(offer.amount) || offer.amount <= 0 || !/^[a-z0-9-]+$/.test(offer.version ?? '') ||
        !hasOffset(offer.startsAt) || (end !== Infinity && !hasOffset(offer.expiresAt)) || !(start < end)) {
      throw new Error('Invalid approved offer');
    }
    return { ...offer, start, end };
  }).sort((a, b) => a.start - b.start);
  if (approved.some((offer, i) => i && offer.start < approved[i - 1].end)) throw new Error('Approved offers overlap');
  return approved.find(offer => offer.start <= time && time < offer.end);
}

const formats = { video: /\.mp4$/, audio: /\.(?:mp3|m4a)$/, image: /\.(?:webp|avif)$/ };
async function validateAsset(path, extension, assetDirectory) {
  if (typeof path !== 'string' || !/^\/assets\/demo\/[a-z0-9-]+\.[a-z0-9]+$/.test(path) || !extension.test(path)) throw new Error(`Invalid demo asset path ${path}`);
  if (!(await stat(localMedia(path, assetDirectory))).isFile()) throw new Error(`Demo asset missing: ${path}`);
}

const localMedia = (path, assetDirectory) => new URL(path.split('/').at(-1), assetDirectory);

export async function renderMedia(entries, slot, assetDirectory = mediaSource) {
  const figures = [];
  for (const entry of entries) {
    const { id, type, src, title, description, transcript, poster, captions, width, height, durationSeconds } = entry;
    if (!formats[type] || !/^[a-z0-9-]+$/.test(id ?? '') || !title || !description || !entry.release || !entry.verifiedAt || !entry.rightsRef ||
        (type !== 'image' && (!transcript || !Number.isFinite(durationSeconds) || durationSeconds <= 0)) ||
        (type !== 'audio' && (![width, height].every(Number.isSafeInteger) || width < 1 || height < 1))) throw new Error(`Incomplete demo entry ${id}`);
    await validateAsset(src, formats[type], assetDirectory);
    const fallback = `<p data-media-failure hidden>Media belum bisa diputar. ${transcript ? 'Baca transkrip atau ' : ''}<a href="${esc(src)}">buka berkas</a>. <button type="button">Coba lagi</button></p>`;
    let player;
    if (type === 'video') {
      await validateAsset(poster, formats.image, assetDirectory);
      await validateAsset(captions, /\.vtt$/, assetDirectory);
      if (slot === mediaSlots['editor-hero'] && (await stat(localMedia(poster, assetDirectory))).size > 200000) throw new Error('Hero poster exceeds 200 KB');
      player = `<video data-demo="${esc(id)}" aria-label="${esc(title)}" controls playsinline preload="none" poster="${esc(poster)}" width="${width}" height="${height}"><source src="${esc(src)}" type="video/mp4"><track kind="captions" src="${esc(captions)}" srclang="id" label="Bahasa Indonesia"></video>${fallback}`;
    } else if (type === 'audio') {
      player = `<audio data-demo="${esc(id)}" aria-label="${esc(title)}" controls preload="none" src="${esc(src)}"></audio>${fallback}`;
    } else {
      player = `<img src="${esc(src)}" alt="${esc(description)}" width="${width}" height="${height}" loading="lazy" decoding="async">`;
    }
    figures.push(`<figure id="${esc(id)}" class="demo-player"${slot.compare ? ' data-demo-panel' : ''}><figcaption><strong>${esc(title)}</strong><p>${esc(description)}</p></figcaption>${player}${transcript ? `<details><summary>Transkrip ${esc(title)}</summary><p>${esc(transcript)}</p></details>` : ''}</figure>`);
  }
  const controls = slot.compare ? `<div data-demo-picker hidden role="group" aria-label="Pilih contoh">${entries.map(entry => `<button type="button" data-demo-choice="${esc(entry.id)}" aria-controls="${esc(entry.id)}">${esc(entry.title)}</button>`).join('')}</div>` : '';
  const id = slot === mediaSlots['before-after'] ? ' id="bandingkan-video"' : '';
  return `<section${id} class="text-section"${slot.compare ? ' data-demo-group' : ''}><h3>${esc(slot.label)}</h3>${controls}${figures.join('')}</section>`;
}

function featureCards(features) {
  return features.map(feature => `<article id="${esc(feature.id.toLowerCase())}"><h3>${esc(feature.title)}</h3><p>${esc(feature.publicCopy)}</p><p>${esc(feature.prerequisites)}</p><p>${esc(feature.limits)}</p></article>`).join('');
}

async function videoPage({ route, title, description, entries, slot, extra = '', config, destination, assetDirectory }) {
  const home = await readFile(new URL('index.html', source), 'utf8');
  const header = home.match(/<body>[\s\S]*?<\/header>/)[0].replaceAll(' aria-current="page"', '');
  const footer = home.match(/<footer class="site-footer">[\s\S]*$/)[0];
  const url = `${config.origin}${route}`;
  const entry = entries.find(item => item.type === 'video');
  if (!entry || !/^\d{4}-\d\d-\d\d$/.test(entry.uploadDate ?? '')) throw new Error(`Video on ${route} requires uploadDate`);
  const thumbnail = `${config.origin}${entry.poster}`;
  const appId = `${config.origin}/#org`;
  const graph = { '@context':'https://schema.org', '@graph':[
    { '@type':'BreadcrumbList', itemListElement:[
      { '@type':'ListItem', position:1, name:'Beranda', item:`${config.origin}/` },
      { '@type':'ListItem', position:2, name:title, item:url },
    ] },
    { '@type':'VideoObject', name:entry.title, description:entry.description, thumbnailUrl:[thumbnail], uploadDate:entry.uploadDate,
      contentUrl:`${config.origin}${entry.src}`, duration:`PT${entry.durationSeconds}S`, publisher:{'@id':appId} },
  ] };
  const content = await renderMedia(entries, slot, assetDirectory);
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | Expertmotion</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(url)}"><meta property="og:type" content="website"><meta property="og:url" content="${esc(url)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${esc(thumbnail)}"><meta property="og:image:alt" content="${esc(entry.description)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(thumbnail)}"><link rel="stylesheet" href="/assets/css/style.css?v=16"><script type="application/ld+json">${JSON.stringify(graph).replaceAll('<','\\u003c')}</script><script src="/assets/js/main.js?v=11" defer></script></head>${header}<main id="main" tabindex="-1"><article class="reader"><nav class="crumb" aria-label="Jejak navigasi"><a href="/">Beranda</a> / <span aria-current="page">${esc(title)}</span></nav><header class="page-intro"><h1>${esc(title)}</h1><p>${esc(description)}</p><p class="fine">Direkam menggunakan Expertmotion ${esc(entry.release)}.</p></header><section><h2>Tonton rekaman</h2>${content}</section>${extra}<p><a href="/panduan/mulai/">Buka panduan mulai</a> · <a href="/harga/#penawaran">Cek harga dan spesifikasi</a></p></article></main>${footer}`;
  const directory = new URL(`.${route}`, destination);
  await mkdir(directory, {recursive:true});
  await writeFile(new URL('index.html', directory), html);
  return entry.uploadDate;
}

async function writeArtifact({ time, offers, entries, featureEntries, config, destination, assetDirectory }) {
  await cp(source, destination, { recursive: true, filter: file => !file.replaceAll('\\', '/').endsWith('/assets/demo') });
  let sitemap = await readFile(new URL('sitemap.xml', source), 'utf8');
  const routes = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => new URL(match[1]).pathname);
  const aliases = { '/fitur.html':'/fitur/', '/harga.html':'/harga/', '/blog.html':'/blog/' };
  const offer = resolveOffer(offers, time);
  if (config.checkout !== 'whatsapp') throw new Error('Only the WhatsApp checkout is enabled');
  const fallback = whatsapp('Halo Expertmotion, saya ingin memastikan harga lisensi untuk 1 komputer Windows dan langkah aktivasinya.');
  const visiblePrice = offer ? asPrice(offer.amount) : fallbackCopy;
  const checkout = offer ? whatsapp(`Halo Expertmotion, saya ingin membeli lisensi Expertmotion untuk 1 komputer Windows seharga ${visiblePrice}. Bagaimana langkah aktivasi dan pembayarannya?`) : fallback;
  const publicOffer = { version: offer?.version ?? 'confirm-whatsapp', expiresAt: offer?.expiresAt ?? null, fallback };
  await writeFile(new URL('offer.json', destination), JSON.stringify(publicOffer) + '\n');
  const released = releasedFeatures(featureEntries);
  const releasedIds = new Set(released.map(feature => feature.id));
  const approved = entries.filter(entry => entry.approved === true && entry.releaseStatus === 'Released' &&
    (entry.slot !== 'clip-machine' || ['F01','F02','F03','F04','F05','F06'].every(id => releasedIds.has(id))) &&
    (entry.featureId == null || releasedIds.has(entry.featureId)));
  if (new Set(approved.map(entry => entry.id)).size !== approved.length || approved.some(entry => !mediaSlots[entry.slot])) throw new Error('Duplicate media ID or unknown slot');
  for (const route of routes) {
    const page = `${route.slice(1)}index.html`;
    const dest = new URL(page, destination);
    let html = await readFile(dest, 'utf8');
    if (route === '/fitur/') {
      const updates = released.filter(feature => feature.routes.includes(route));
      if (updates.length) {
        html = html.replace('</main>', `<div class="container"><section class="text-section"><h2>Panduan fitur</h2>${featureCards(updates)}</section></div></main>`);
      }
    }
    for (const [key, slot] of Object.entries(mediaSlots)) {
      if (slot.page !== page) continue;
      const group = approved.filter(entry => entry.slot === key);
      if (!group.length) continue;
      if (!marker(key).test(html)) throw new Error(`Missing media slot ${key}`);
      const component = await renderMedia(group, slot, assetDirectory);
      html = key === 'editor-hero' ? html.replace(marker(key), (_, start, end) => `${start}<section id="contoh" class="example-panel"><h2>Contoh edit di Expertmotion</h2>${component}</section>${end}`) : html.replace(marker(key), (_, start, end) => `${start}${component}${end}`);
      if (key === 'editor-hero' && approved.some(entry => entry.slot === 'before-after')) {
        html = html.replace('href="#contoh">Lihat cara kerjanya', 'href="#bandingkan-video">Lihat sebelum dan sesudah');
      }
    }
    html = html.replace(/<!-- media:[a-z-]+:(?:start|end) -->/g, '');
    if (route === '/' || route === '/harga/') {
      html = html.replace(/(<span class="amount" data-price>)[^<]*/g, `$1${esc(visiblePrice)}`)
        .replace(/(<a[^>]+data-checkout[^>]+href=")[^"]+("[^>]*>)[^<]+/g, `$1${esc(checkout)}$2${offer ? 'Beli lisensi lewat WhatsApp' : fallbackCopy}`);
      if (offer) {
        html = html.replace('<html lang="id">', `<html lang="id" data-offer-version="${esc(offer.version)}" data-offer-fallback="${esc(fallback)}"${offer.expiresAt ? ` data-offer-expires="${esc(offer.expiresAt)}"` : ''}>`);
        html = html.replace(/(<script type="application\/ld\+json">)(.*?)(<\/script>)/, (_, start, json, end) => {
          const graph = JSON.parse(json);
          const app = graph['@graph'].find(item => item['@type'] === 'SoftwareApplication');
          if (app) app.offers = { '@type': 'Offer', price: offer.amount, priceCurrency: config.currency, url: `${config.origin}/harga/#penawaran` };
          return `${start}${JSON.stringify(graph)}${end}`;
        });
      }
    }
    await writeFile(dest, html);
  }
  const videoRoutes = [
    {route:'/demo/', title:'Demo edit video Expertmotion', description:'Lihat rekaman awal, keputusan edit di linimasa dan video yang diekspor dengan Expertmotion.', links:['index.html'], key:'editor-hero'},
    {route:'/fitur/mesin-klip/', title:'Potong podcast jadi klip vertikal dengan Mesin Klip', description:'Tinjau bagian sumber, alasan pemilihan dan hasil klip vertikal dari satu rekaman percakapan.', links:['index.html','fitur/index.html'], key:'clip-machine'},
  ];
  for (const page of videoRoutes) {
    const entries = approved.filter(entry => entry.slot === page.key && entry.type === 'video');
    if (!entries.length) continue;
    const extra = page.key === 'clip-machine' ? `<section class="text-section"><h2>Cara memakai Mesin Klip</h2>${featureCards(released.filter(feature => feature.routes.includes(page.route)))}</section>` : '';
    const lastmod = await videoPage({...page, entries, extra, slot:mediaSlots[page.key], config, destination, assetDirectory});
    routes.push(page.route);
    sitemap = sitemap.replace('</urlset>', `  <url><loc>${esc(config.origin + page.route)}</loc><lastmod>${lastmod}</lastmod></url>\n</urlset>`);
    for (const link of page.links) {
      const dest = new URL(link, destination);
      const html = await readFile(dest, 'utf8');
      await writeFile(dest, html.replace('</main>', `<div class="container"><p><a href="${page.route}">${esc(page.title)}</a></p></div></main>`));
    }
  }
  await writeFile(new URL('sitemap.xml', destination), sitemap);
  const llms = new URL('llms.txt', destination);
  if (offer) await writeFile(llms, (await readFile(llms, 'utf8')).replace('Minta konfirmasi harga lisensi dan total pembayaran lewat WhatsApp sebelum transfer.', `Harga lisensi ${visiblePrice} untuk 1 komputer Windows. Konfirmasi total lewat WhatsApp sebelum transfer.`));
  if (approved.length) await mkdir(new URL('assets/demo/', destination));
  for (const path of new Set(approved.flatMap(entry => [entry.src, entry.poster, entry.captions].filter(Boolean)))) {
    await copyFile(localMedia(path, assetDirectory), new URL(path.slice(1), destination));
  }
  const routeCode = (await readFile(new URL('hosting/routes.mjs', import.meta.url), 'utf8')).replaceAll('export function', 'function');
  const workerCode = (await readFile(new URL('hosting/worker-template.mjs', import.meta.url), 'utf8')).replace(/^import .*;\r?\n/gm, '');
  const workerConfig = `const origin = ${JSON.stringify(config.origin)};\nconst routes = new Set(${JSON.stringify(routes)});\nconst aliases = ${JSON.stringify(aliases)};\n`;
  await writeFile(new URL('_worker.js', destination), `${workerConfig}\n${routeCode}\n${workerCode}`);
  return `Built ${routes.length} pages with ${approved.length} approved media entries. Offer: ${publicOffer.version}`;
}

export async function build({ time = Date.now(), offers = site.offers, entries = media, featureEntries = features, config = site, destination = output, assetDirectory = mediaSource } = {}) {
  // A fresh artifact avoids retaining removed pages or withdrawn media between releases.
  try {
    await stat(destination);
    throw new Error(`Build destination already exists: ${fileURLToPath(destination)}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const temp = await mkdtemp(fileURLToPath(new URL('../dist-tmp-', destination)));
  const staging = pathToFileURL(`${temp}/`);
  const summary = await writeArtifact({time, offers, entries, featureEntries, config, destination:staging, assetDirectory});
  await rename(staging, destination);
  console.log(summary);
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase()) {
  const destination = process.argv[2] ? new URL(`./${encodeURIComponent(process.argv[2])}/`, import.meta.url) : output;
  if (process.argv[2] && !/^dist(?:-[a-z0-9-]+)?$/.test(process.argv[2])) throw new Error('Destination must be dist or dist-name');
  await build({ destination });
}
