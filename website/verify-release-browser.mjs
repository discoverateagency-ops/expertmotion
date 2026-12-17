import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import WebSocket from '../Code/node_modules/ws/wrapper.mjs';
import { preview } from './preview.mjs';

const debug = 'http://127.0.0.1:9327';
const fixture = JSON.parse(await readFile('evidence/local-media.json', 'utf8'));
const promo = (await Promise.all((await readdir('.')).filter(name=>name.startsWith('dist-qa-0-')).map(async name=>({name, mtime:(await stat(name)).mtimeMs}))))
  .sort((a,b)=>b.mtime-a.mtime)[0].name;
const media = await preview(fixture.folder, 0);
const pricing = await preview(promo, 0);
const tab = await fetch(`${debug}/json/new?about:blank`, {method:'PUT'}).then(r=>r.json());
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((done,reject)=>{ws.once('open',done);ws.once('error',reject);});
let seq = 0;
const calls = new Map();
const output = {};
ws.on('message',raw=>{
  const msg=JSON.parse(raw);
  if (!msg.id) return;
  const {resolve,reject}=calls.get(msg.id);
  calls.delete(msg.id);
  if (msg.error) reject(new Error(msg.error.message));
  else resolve(msg.result);
});
function call(method,params={}) {
  return new Promise((resolve,reject)=>{const id=++seq;calls.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
}
async function run(expression) {
  const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
}
async function open(url, selector) {
  await call('Page.navigate',{url});
  for (let attempt=0;attempt<40;attempt++) {
    await new Promise(done=>setTimeout(done,100));
    if (await run(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && !!document.querySelector(${JSON.stringify(selector)})`)) return;
  }
  throw new Error(`Navigation stalled: ${url}`);
}

try {
  await call('Page.enable');
  await open(`${media.url}/`,'[data-demo-picker] button');
  output.mediaFixture = await run(`(async () => {
    const group=document.querySelector('[data-demo-group]');
    const buttons=[...group.querySelectorAll('button[data-demo-choice]')];
    const first=document.getElementById('qa-before').querySelector('video');
    const second=document.getElementById('qa-after').querySelector('video');
    const hero=document.getElementById('qa-hero').querySelector('video');
    const timeout=promise=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('Video timeout')),3500))]);
    const initiallyPaused=first.paused && second.paused && hero.paused;
    await timeout(first.play());
    const firstPlayed=!first.paused;
    buttons[1].focus(); buttons[1].click();
    const switched=first.paused && group.querySelector('#qa-before').hidden && buttons[1].getAttribute('aria-pressed')==='true' && location.hash==='#qa-after';
    await timeout(second.play());
    await timeout(hero.play());
    const onlyHeroPlays=second.paused && !hero.paused;
    const videoError=timeout(new Promise(done=>hero.querySelector('source').addEventListener('error',done,{once:true})));
    hero.querySelector('source').src='/assets/demo/nonexistent-fixture.mp4'; hero.load(); await videoError;
    const fallback=hero.closest('figure').querySelector('[data-media-failure]');
    const failureVisible=!fallback.hidden;
    hero.querySelector('source').src='/assets/demo/qa-video.mp4'; fallback.querySelector('button').click();
    const retryHidden=fallback.hidden;
    return {initiallyPaused,firstPlayed,switched,onlyHeroPlays,failureVisible,retryHidden};
  })()`);
  assert.ok(Object.values(output.mediaFixture).every(Boolean));
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
    const nativeFetch=window.fetch.bind(window);
    window.qaOffer={version:'qa-promo', expiresAt:'2027-01-01T00:00:00+07:00', serverDate:'Thu, 31 Dec 2026 16:59:59 GMT'};
    Date.now=()=>Date.parse('2060-01-01T00:00:00Z');
    window.fetch=(input, init)=>input==='/offer.json' ? Promise.resolve(new Response(JSON.stringify(window.qaOffer),{headers:{Date:window.qaOffer.serverDate}})) : nativeFetch(input,init);
  `});
  await open(`${pricing.url}/harga/`,'[data-price]');
  output.staleTab = await run(`(async () => {
    const wait=()=>new Promise(done=>setTimeout(done,150));
    await wait();
    const before=document.querySelector('[data-price]').textContent;
    window.qaOffer={version:'qa-followup',expiresAt:null,serverDate:'Thu, 31 Dec 2026 17:00:00 GMT'};
    dispatchEvent(new Event('pageshow'));
    await wait();
    const after=document.querySelector('[data-price]').textContent;
    const href=decodeURIComponent(document.querySelector('[data-checkout]').href);
    return {before,after,oldPriceInWhatsApp:href.includes('299.000'),oldOfferInSchema:document.querySelector('script[type="application/ld+json"]').textContent.includes('299000')};
  })()`);
  assert.deepEqual(output.staleTab,{before:'Rp299.000',after:'Konfirmasi harga melalui WhatsApp',oldPriceInWhatsApp:false,oldOfferInSchema:false});
} finally {
  await writeFile('evidence/local-release-browser.json',JSON.stringify(output,null,2)+'\n');
  console.log(output);
  ws.close();
  for (const instance of [media,pricing]) {instance.server.closeAllConnections();instance.server.close();}
  await fetch(`${debug}/json/close/${tab.id}`).catch(()=>{});
}
