document.querySelectorAll('[data-year]').forEach(node => { node.textContent = new Date().getFullYear(); });

const toggle = document.querySelector('.menu-toggle');
const mobileMenu = document.querySelector('#mobile-menu');
const mobile = matchMedia('(max-width:600px)');
function setMenu(open, returnFocus = false) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
  mobileMenu.hidden = !open;
  if (open) mobileMenu.querySelector('a').focus();
  else if (returnFocus && mobile.matches) toggle.focus();
}
toggle.hidden = false;
toggle.addEventListener('click', () => setMenu(mobileMenu.hidden));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileMenu.hidden) setMenu(false, true);
});
document.addEventListener('click', event => {
  if (!mobileMenu.hidden && !mobileMenu.contains(event.target) && !toggle.contains(event.target)) {
    setMenu(false, true);
  }
});
mobileMenu.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
mobile.addEventListener('change', () => setMenu(false));
const faqTarget = () => {
  const id = location.hash.slice(1);
  const target = document.getElementById(id);
  if (target instanceof HTMLDetailsElement) target.open = true;
};
addEventListener('hashchange', faqTarget);
faqTarget();

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const observe = 'IntersectionObserver' in window;
const purchase = document.getElementById('beli');
if (purchase && observe) {
  const float = document.querySelector('.wa');
  new IntersectionObserver(([entry]) => { float.hidden = entry.isIntersecting; }).observe(purchase);
}
const tracks = document.querySelectorAll('[data-motion-track]');
if (tracks.length && observe && !reduced.matches) {
  const marker = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-moving');
      marker.unobserve(entry.target);
    }
  }, {threshold:0.22});
  tracks.forEach(node => marker.observe(node));
}

// Demo memakai kontrol native, termasuk suara, caption dan layar penuh.
for (const group of document.querySelectorAll('[data-demo-group]')) {
  const picker = group.querySelector('[data-demo-picker]');
  const choices = [...picker.querySelectorAll('button')];
  function select(id) {
    for (const figure of group.querySelectorAll('[data-demo-panel]')) {
      figure.hidden = figure.id !== id;
      const clip = figure.querySelector('video');
      clip.pause();
      if (!figure.hidden && clip.readyState > 0) clip.currentTime = 0;
    }
    for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.demoChoice === id));
  }
  picker.hidden = false;
  select(choices[0].dataset.demoChoice);
  for (const button of choices) button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    select(button.dataset.demoChoice);
    record('example_select');
  });
}
const clips = [...document.querySelectorAll('video[data-demo]')];
for (const clip of clips) {
  clip.addEventListener('ended', () => record('demo_complete'));
  let started = false;
  clip.addEventListener('play', () => {
    if (!started) { started = true; record('demo_start'); }
    for (const other of clips) if (other !== clip) other.pause();
  });
  const fallback = clip.closest('figure')?.querySelector('[data-media-failure]');
  const showFailure = () => {
    if (fallback && fallback.hidden) { fallback.hidden = false; record('demo_error'); }
  };
  clip.addEventListener('error', showFailure);
  for (const source of clip.querySelectorAll('source')) source.addEventListener('error', showFailure);
  fallback?.querySelector('button')?.addEventListener('click', () => {
    fallback.hidden = true;
    clip.load();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) for (const clip of clips) clip.pause();
});
for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const isPhone = button.dataset.copy === 'number';
    const value = isPhone ? '+62 896-7337-5779' : 'https://expertmotion.biz.id/';
    const status = button.closest('section').querySelector('[data-copy-status]');
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = isPhone ? 'Nomor disalin.' : 'Tautan disalin.';
    } catch {
      status.textContent = `Salin secara manual. ${value}`;
    }
    if (!isPhone) record('copy_pc_link');
  });
}

// Opt-in adapter boundary. No storage or external transport is installed here.
const eventNames = new Set(['demo_start','demo_complete','demo_error','example_select','feature_open',
  'pricing_view','api_cost_open','copy_pc_link','wa_buy_click','wa_question_click']);
function record(name) {
  if (!eventNames.has(name) || typeof window.expertmotionMeasure !== 'function') return;
  try { window.expertmotionMeasure({name, page:location.pathname}); } catch {}
}
document.addEventListener('click', event => {
  const cta = event.target.closest('[data-checkout],[data-ask]');
  if (cta) record(cta.hasAttribute('data-checkout') ? 'wa_buy_click' : 'wa_question_click');
  const destination = event.target.closest('a')?.getAttribute('href');
  if (destination?.startsWith('/fitur/')) record('feature_open');
  if (destination === '#biaya-api' || destination === '/panduan/mulai/#lokal-online') record('api_cost_open');
});

const pricing = document.querySelector('#penawaran');
if (pricing && observe) {
  const view = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { record('pricing_view'); view.disconnect(); }
  }, {threshold:0.15});
  view.observe(pricing);
}

const expiry = document.documentElement.dataset.offerExpires;
if (expiry) {
  let refreshTimer;
  const confirmPrice = (href) => {
    for (const node of document.querySelectorAll('[data-price]')) node.textContent = 'Konfirmasi harga melalui WhatsApp';
    for (const node of document.querySelectorAll('[data-promo-copy]')) node.hidden = true;
    for (const link of document.querySelectorAll('[data-checkout]')) {
      link.textContent = 'Konfirmasi harga melalui WhatsApp';
      link.href = href;
    }
    for (const block of document.querySelectorAll('script[type="application/ld+json"]')) {
      const graph = JSON.parse(block.textContent);
      for (const item of graph['@graph'] ?? []) if (item['@type'] === 'SoftwareApplication') delete item.offers;
      block.textContent = JSON.stringify(graph);
    }
  };
  async function verifyOffer() {
    clearTimeout(refreshTimer);
    try {
      const response = await fetch('/offer.json', {cache:'no-store'});
      if (!response.ok) throw new Error('Offer unavailable');
      const offer = await response.json();
      const ageMs = 1000 * (Number(response.headers.get('Age')) || 0);
      const serverTime = Date.parse(response.headers.get('Date') ?? '') + ageMs;
      if (!Number.isFinite(serverTime) || offer.expiresAt !== expiry || serverTime >= Date.parse(expiry)) {
        confirmPrice(offer.fallback);
        return;
      }
      refreshTimer = setTimeout(verifyOffer, Math.min(Date.parse(expiry) - serverTime + 1000, 60000));
    } catch {
      confirmPrice(document.documentElement.dataset.offerFallback);
    }
  }
  addEventListener('pageshow', verifyOffer);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verifyOffer(); });
}

const hero = document.querySelector('#hero');
if (hero) {
  const idle = fn => 'requestIdleCallback' in window ? requestIdleCallback(fn, {timeout:1500}) : setTimeout(fn,250);
  const mount = () => idle(() => import('/assets/js/bg.js?v=2').then(module => module.bootBackground(hero)).catch(() => {}));
  if (document.readyState === 'complete') mount();
  else addEventListener('load', mount, {once:true});
}
