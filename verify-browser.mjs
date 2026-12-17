import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import WebSocket from '../Code/node_modules/ws/wrapper.mjs';
import { preview } from './preview.mjs';

const debug = 'http://127.0.0.1:9327';
const tab = await fetch(`${debug}/json/new?about:blank`, { method:'PUT' }).then(response => response.json());
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((done, reject) => { ws.once('open', done); ws.once('error', reject); });
let nextId = 0;
const pending = new Map();
const listeners = new Map();
const errors = [];
ws.on('message', raw => {
  const message = JSON.parse(raw);
  if (message.id) {
    const {done, reject} = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else done(message.result);
  } else {
    for (const handler of listeners.get(message.method) ?? []) handler(message.params);
  }
});
function call(method, params = {}) {
  return new Promise((done, reject) => {
    const id = ++nextId;
    pending.set(id, {done, reject});
    ws.send(JSON.stringify({id, method, params}));
  });
}
function watch(name, handler) {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(handler);
}
async function readyEvent(name, action) {
  let handler;
  let timer;
  const ready = new Promise((done, reject) => {
    handler = done;
    watch(name, handler);
    timer = setTimeout(() => reject(new Error(`Timed out waiting for ${name}`)), 10000);
  });
  try { await Promise.all([ready, action()]); }
  finally { clearTimeout(timer); listeners.get(name).delete(handler); }
}
async function evaluate(expression) {
  const result = await call('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}
async function open(url, script = true) {
  await call('Emulation.setScriptExecutionDisabled', {value:!script});
  await readyEvent('Page.loadEventFired', () => call('Page.navigate', {url}));
  await evaluate('document.fonts.ready.then(() => true)');
}
async function size(width, height) {
  await call('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor:1, mobile:false});
}
async function shot(name) {
  const image = await call('Page.captureScreenshot', {format:'png'});
  await writeFile(`evidence/screenshots/${name}.png`, Buffer.from(image.data, 'base64'));
}

const before = await preview('baseline/public', 0, false);
const after = await preview(process.argv[2] ?? 'dist', 0);
const results = { viewports:[], screenshots:[], interactions:{}, performance:[] };
watch('Runtime.exceptionThrown', event => errors.push({type:'exception', message:event.exceptionDetails.exception?.description ?? event.exceptionDetails.text}));
watch('Network.responseReceived', event => {
  if (event.response.status >= 400) errors.push({type:'response', url:event.response.url, status:event.response.status});
});
watch('Network.loadingFailed', event => { if (!event.canceled) errors.push({type:'network', message:event.errorText}); });
watch('Runtime.consoleAPICalled', event => { if (event.type === 'error') errors.push({type:'console', message:event.args.map(arg => arg.value ?? arg.description).join(' ')}); });

try {
  await mkdir('evidence/screenshots', {recursive:true});
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Network.enable');
  await call('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  for (const [width, height] of [[320,760],[360,800],[390,844],[768,1024],[1280,720],[1440,900],[844,390]]) {
    await size(width, height);
    for (const path of ['/','/fitur/','/harga/','/blog/','/panduan/mulai/','/blog/bayar-sekali-vs-langganan-aplikasi-edit-video/']) {
      await open(after.url + path);
      const layout = await evaluate(`(() => {
        const bad = [...document.querySelectorAll('main a, main button, main h1, main h2')].filter(el => el.getClientRects().length && (el.getBoundingClientRect().right > innerWidth + 1 || el.getBoundingClientRect().left < -1));
        const targets = [...document.querySelectorAll('.actions a, .wa')].filter(el => el.getClientRects().length);
        return {overflow:Math.max(0,document.documentElement.scrollWidth - document.documentElement.clientWidth), clipped:bad.map(el=>el.textContent.trim()), undersized:targets.filter(el=>el.offsetWidth<44 || el.offsetHeight<44).map(el=>el.textContent.trim())};
      })()`);
      results.viewports.push({width,height,path,...layout});
    }
    if ([360,390,1280].includes(width)) {
      for (const [tag, instance] of [['before',before],['after',after]]) {
        await open(`${instance.url}/`);
        await shot(`${tag}-home-${width}`);
        results.screenshots.push(`${tag}-home-${width}.png`);
        const href = await evaluate(`document.querySelector('.hero .actions a:nth-child(2)').getAttribute('href')`);
        await open(instance.url + href);
        await shot(`${tag}-price-cta-${width}`);
        results.screenshots.push(`${tag}-price-cta-${width}.png`);
        if (tag === 'after') results.viewports.push({width,height,check:'offer visible', ...await evaluate(`(() => {const r=document.querySelector('#penawaran [data-checkout]').getBoundingClientRect(); const h=document.querySelector('.site-header').getBoundingClientRect().bottom;return {visible:r.top>=h && r.bottom<=innerHeight, top:r.top,bottom:r.bottom}})()`) });
      }
    }
  }

  await size(1280,720);
  await open('chrome://settings/appearance');
  await evaluate('chrome.settingsPrivate.setDefaultZoom(2)');
  try {
    results.interactions.zoom = { configured:await evaluate('new Promise(done=>chrome.settingsPrivate.getDefaultZoom(done))'), pages:[] };
    for (const path of ['/','/fitur/','/harga/']) {
      await open(after.url + path);
      const metrics = await evaluate('({cssWidth:innerWidth,devicePixelRatio,overflow:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth)})');
      results.interactions.zoom.pages.push({path,...metrics});
    }
    await shot('after-price-zoom-200');
    results.screenshots.push('after-price-zoom-200.png');
  } finally {
    await open('chrome://settings/appearance');
    await evaluate('chrome.settingsPrivate.setDefaultZoom(1)');
  }
  await size(390,844);
  await open(after.url + '/harga/?qa=no-js#faq-tutorial', false);
  results.interactions.noJs = await evaluate(`(() => {
     const contact=document.querySelector('#penawaran [data-checkout]');
     const faq=document.querySelector('#faq-tutorial');
     faq.querySelector('summary').click();
     return {menu:getComputedStyle(document.querySelector('.desktop-nav')).display !== 'none', faq:faq.open, fallback:contact.textContent.trim(), whatsapp:contact.href.startsWith('https://wa.me/')};
  })()`);
  await open(after.url + '/harga/?qa=js#faq-tutorial');
  assert.equal(await evaluate(`document.getElementById('faq-tutorial').open`), true);
  await evaluate(`document.querySelector('.menu-toggle').click()`);
  assert.equal(await evaluate('document.activeElement.textContent.trim()'), 'Beranda');
  await call('Input.dispatchKeyEvent', {type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await call('Input.dispatchKeyEvent', {type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert.equal(await evaluate(`document.activeElement.classList.contains('menu-toggle')`), true);
  results.interactions.mobileMenu = 'first link receives focus, Escape restores toggle focus';
  await open(after.url + '/');
  results.interactions.eventAndFallback = await evaluate(`(async () => {
    const events = [];
    window.expertmotionMeasure = event => events.push(event);
    document.addEventListener('click', e => { if (e.target.closest('a[href^="https://wa.me/"]')) e.preventDefault(); }, {capture:true});
    document.querySelector('.wa').click();
    document.querySelector('[data-checkout]').click();
    const button = document.querySelector('[data-copy="pc"]');
    const pause = () => new Promise(done => setTimeout(done, 35));
    let copied;
    Object.defineProperty(navigator, 'clipboard', { configurable:true, value:{writeText: async text => { copied=text; await pause(); }} });
    button.click(); button.click(); await pause(); await pause();
    const success=document.querySelector('[data-copy-status]').textContent;
    Object.defineProperty(navigator, 'clipboard', { configurable:true, value:{writeText: async () => { throw Error('Denied'); }} });
    button.click(); await pause();
    const failure=document.querySelector('[data-copy-status]').textContent;
    delete window.expertmotionMeasure;
    button.click(); await pause();
    return {events:events.filter(e=>e.name!=='pricing_view'), copied, success, failure, manual:document.querySelector('.pc-manual').open, videoCount:document.querySelectorAll('video,audio').length};
  })()`);
  assert.deepEqual(results.interactions.eventAndFallback.events.map(event => event.name), ['wa_question_click','wa_buy_click','copy_pc_link','copy_pc_link_failed']);
  await call('Emulation.setEmulatedMedia',{features:[]});
  await call('Page.addScriptToEvaluateOnNewDocument', {source:`
    window.qaVitals = {lcpMs:null, cls:0};
    new PerformanceObserver(list => { for (const entry of list.getEntries()) window.qaVitals.lcpMs = Math.round(entry.startTime); }).observe({type:'largest-contentful-paint',buffered:true});
    let sessionStart=0, lastShift=0, sessionValue=0;
    new PerformanceObserver(list => { for (const entry of list.getEntries()) { if(entry.hadRecentInput) continue;
      if(entry.startTime-lastShift>1000 || entry.startTime-sessionStart>5000) {sessionStart=entry.startTime;sessionValue=0;}
      lastShift=entry.startTime; sessionValue+=entry.value; window.qaVitals.cls=Math.max(window.qaVitals.cls,sessionValue);
    } }).observe({type:'layout-shift',buffered:true});
  `});
  for (const [tag, instance] of [['before',before],['after',after]]) for (const [width,height] of [[390,844],[1280,720]]) {
    await size(width,height);
    for (const path of ['/','/fitur/','/harga/','/blog/','/panduan/mulai/','/blog/bayar-sekali-vs-langganan-aplikasi-edit-video/']) for (let run=1; run<=3; run++) {
      for (const cache of ['cold','warm']) {
        await call('Network.setCacheDisabled',{cacheDisabled:cache==='cold'});
        if (cache === 'cold') await call('Network.clearBrowserCache');
        await open(instance.url + path);
        await evaluate('new Promise(done => setTimeout(done, 300))');
        results.performance.push({tag,width,path,run,cache,...await evaluate(`(() => {
          const entries=performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'));
          const nav=performance.getEntriesByType('navigation')[0];
          return {bytes:entries.reduce((sum,e)=>sum+e.transferSize,0),loadMs:Math.round(nav.loadEventEnd),dclMs:Math.round(nav.domContentLoadedEventEnd),requests:entries.length,...window.qaVitals};
        })()`)});
      }
    }
  }
  results.errors = errors.filter(error => !error.url?.startsWith('chrome://'));
  const failures = results.viewports.filter(item=>item.overflow || item.clipped?.length || item.undersized?.length || item.visible===false);
  console.log(JSON.stringify({layoutChecks:results.viewports.length, failures, errors, performanceRuns:results.performance.length, interactions:results.interactions},null,2));
} finally {
  await writeFile('evidence/local-browser.json', JSON.stringify(results,null,2)+'\n');
  ws.close();
  for (const instance of [before,after]) { instance.server.closeAllConnections(); instance.server.close(); }
  await fetch(`${debug}/json/close/${tab.id}`).catch(() => {});
}
