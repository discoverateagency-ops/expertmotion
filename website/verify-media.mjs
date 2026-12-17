import assert from 'node:assert/strict';
import { mkdtemp, readFile, rmdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from '../Code/node_modules/jsdom/lib/api.js';
import { build } from './build.mjs';

// Use an internal playback fixture. The normal build never imports this file.
const assetDirectory = new URL('./dist-fixtures/', import.meta.url);
await writeFile(new URL('qa-poster.webp', assetDirectory), Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64'));
await writeFile(new URL('qa-captions.vtt', assetDirectory), 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nInternal playback fixture\n');
const folder = await mkdtemp(fileURLToPath(new URL('./dist-qa-media-', import.meta.url)));
const destination = pathToFileURL(`${folder}/`);
await rmdir(folder);
const fixture = {
  id:'qa-hero', slot:'editor-hero', type:'video', title:'QA playback fixture', description:'Fixture teknis internal',
  src:'/assets/demo/qa-video.mp4', poster:'/assets/demo/qa-poster.webp', captions:'/assets/demo/qa-captions.vtt',
  width:320, height:180, durationSeconds:2, transcript:'Internal playback fixture', uploadDate:'2026-12-17',
  release:'QA fixture', verifiedAt:'2026-12-17', rightsRef:'qa-only', releaseStatus:'Released', approved:true,
};
await build({destination, assetDirectory, entries:[fixture,
  {...fixture, slot:'before-after', id:'qa-before'}, {...fixture, slot:'before-after', id:'qa-after'},
  {...fixture, id:'internal-hidden', slot:'editor-preview', approved:false},
  {...fixture, id:'clip-gated', slot:'clip-machine'},
]});
const home = await readFile(new URL('index.html', destination), 'utf8');
const {document} = new JSDOM(home).window;
assert.equal(document.querySelectorAll('video').length, 3);
assert.equal(document.querySelectorAll('[data-demo-panel]:not([hidden])').length, 2);
assert.equal(document.querySelectorAll('[data-demo-picker][hidden] button').length, 2);
assert.equal(document.querySelector('video').getAttribute('preload'), 'none');
assert.equal(document.querySelector('track').srclang, 'id');
assert.equal(document.querySelector('.hero .actions a').getAttribute('href'), '#bandingkan-video');
assert.doesNotMatch(home, /internal-hidden|clip-gated|qa-only/);
const demo = await readFile(new URL('demo/index.html', destination), 'utf8');
const demoDocument = new JSDOM(demo).window.document;
const graph = JSON.parse(demoDocument.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
assert.equal(graph.find(item=>item['@type']==='VideoObject').contentUrl, 'https://expertmotion.biz.id/assets/demo/qa-video.mp4');
const sitemap = await readFile(new URL('sitemap.xml', destination), 'utf8');
assert.match(sitemap, /https:\/\/expertmotion\.biz\.id\/demo\//);
assert.doesNotMatch(sitemap, /fitur\/mesin-klip/);
await writeFile(new URL('evidence/local-media.json', import.meta.url), JSON.stringify({
  fixtureOnly:true, folder:folder.split(/[\\/]/).at(-1), videoCount:3, fallbackPanelsWithoutJs:2, captionLanguage:'id',
  videoObject:true, videoSitemap:true, unapprovedAndUnreleasedHidden:true,
}, null, 2) + '\n');
console.log(`Media markup verified in ${folder}`);
