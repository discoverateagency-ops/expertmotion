import { mkdir, writeFile } from 'node:fs/promises';
import { JSDOM } from '../Code/node_modules/jsdom/lib/api.js';

const origin = 'https://expertmotion.biz.id';
const snapshot = new URL(`./capture-baseline-${Date.now()}/`, import.meta.url);
const root = new URL('public/', snapshot);
const evidence = new URL('evidence/', snapshot);
await mkdir(evidence, { recursive: true });
const status = [];
const seen = new Set();
const missing = '/halaman-tidak-ada-prd10/';
const queue = ['/sitemap.xml', '/robots.txt', '/llms.txt', '/offer.json', '/assets/js/bg.js?v=2', missing];
async function get(url) {
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
  const bytes = Buffer.from(await response.arrayBuffer());
  status.push({ url, status: response.status, location: response.headers.get('location'), contentType: response.headers.get('content-type'), encodedLength: response.headers.get('content-length'), bytes: bytes.length });
  return { response, bytes };
}

async function capture(path) {
  const url = new URL(path, origin);
  if (url.origin !== origin || seen.has(url.pathname)) return;
  seen.add(url.pathname);
  const { response, bytes } = await get(url.href);
  if (!response.ok && !(response.status === 404 && url.pathname === missing)) throw new Error(`${url} returned ${response.status}`);
  const target = response.status === 404 ? '404.html' : url.pathname.endsWith('/') ? `${url.pathname.slice(1)}index.html` : url.pathname.slice(1);
  const file = new URL(target, root);
  await mkdir(new URL('.', file), { recursive: true });
  await writeFile(file, bytes);
  const mime = response.headers.get('content-type') ?? '';
  const add = value => { if (value) queue.push(new URL(value, url).href); };
  if (target === 'sitemap.xml') for (const match of bytes.toString().matchAll(/<loc>(.*?)<\/loc>/g)) add(match[1]);
  if (mime.includes('text/html')) {
    const dom = new JSDOM(bytes.toString());
    for (const element of dom.window.document.querySelectorAll('[src], link[rel="stylesheet"], link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"], link[rel="preload"], meta[property="og:image"], meta[name="twitter:image"]')) {
      add(element.getAttribute('src') ?? element.getAttribute('href') ?? element.getAttribute('content'));
    }
    dom.window.close();
  }
  if (mime.includes('text/css')) for (const match of bytes.toString().matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) add(match[1]);
  if (target.endsWith('.webmanifest')) for (const icon of JSON.parse(bytes).icons ?? []) add(icon.src);
}

while (queue.length) await Promise.all(queue.splice(0).map(capture));
const variants = ['http://expertmotion.biz.id/', 'http://expertmotion.biz.id/fitur?ref=prd10&uji=1', 'http://expertmotion.biz.id/fitur/?ref=prd10', 'https://www.expertmotion.biz.id/', ...['/fitur', '/harga', '/blog', '/panduan/mulai', '/index.html', '/fitur?ref=prd10&uji=1', '/harga?ref=prd10', '/index.html?ref=prd10', '/blog.html', '/fitur.html', '/harga.html'].map(path => `${origin}${path}`)];
await Promise.all(variants.map(url => get(url).catch(error => status.push({ url, error: error.cause?.code ?? error.message }))));
await writeFile(new URL('production-http.json', evidence), JSON.stringify(status.sort((a, b) => a.url.localeCompare(b.url)), null, 2) + '\n');
console.log(`${seen.size} files captured, ${status.length} HTTP observations`);
