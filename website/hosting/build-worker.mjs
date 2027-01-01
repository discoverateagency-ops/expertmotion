import { access, readFile, unlink } from 'node:fs/promises';
import { build } from '../build.mjs';

// Keep the standard build usable for local preview and Pages. The production
// Worker serves static files only, so its upload must omit the Pages handler.
const dist = new URL('../dist/', import.meta.url);
await build({ destination: dist });
await unlink(new URL('_worker.js', dist));

const sitemap = await readFile(new URL('sitemap.xml', dist), 'utf8');
const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)];
if (!pages.length) throw new Error('Empty website sitemap');
for (const [, url] of pages) {
  const path = new URL(url).pathname.slice(1);
  await access(new URL(path + 'index.html', dist));
}
// A missing lazy-loaded module would otherwise silently leave the hero still.
const required = [
  'index.html', '404.html', '_headers', 'offer.json', 'assets/css/style.css',
  'assets/js/main.js', 'assets/js/motion.js', 'assets/js/stage.js',
  'assets/img/keyframe.webp', 'assets/img/reel.webp', 'assets/img/creators.webp',
];
for (const file of required) {
  await access(new URL(file, dist));
}
console.log(`Checked ${pages.length} public routes and ${required.length} required files for Cloudflare Workers.`);
