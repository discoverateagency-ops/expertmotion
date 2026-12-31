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
    setMenu(false, mobileMenu.contains(document.activeElement));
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
      const clip = figure.querySelector('video, audio');
      clip?.pause();
      if (!figure.hidden && clip?.readyState > 0) clip.currentTime = 0;
    }
    for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.demoChoice === id));
  }
  picker.hidden = false;
  select(choices[0].dataset.demoChoice);
  for (const button of choices) button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    select(button.dataset.demoChoice);
      history.replaceState(null, '', `#${button.dataset.demoChoice}`);
      record('example_select', button.dataset.demoChoice);
  });
  const selectFromHash = () => {
    const choice = choices.find(button => `#${button.dataset.demoChoice}` === location.hash);
    if (choice) select(choice.dataset.demoChoice);
  };
  addEventListener('hashchange', selectFromHash);
  selectFromHash();
}
const clips = [...document.querySelectorAll('video[data-demo], audio[data-demo]')];
for (const clip of clips) {
  let completed = false;
  clip.addEventListener('ended', () => {
    if (!completed) record('demo_complete', clip.dataset.demo);
    completed = true;
  });
  let started = false;
  clip.addEventListener('play', () => {
    if (!started) { started = true; record('demo_start', clip.dataset.demo); }
    for (const other of clips) if (other !== clip) other.pause();
  });
  const fallback = clip.closest('figure')?.querySelector('[data-media-failure]');
  const showFailure = () => {
    if (fallback && fallback.hidden) { fallback.hidden = false; record('demo_error', clip.dataset.demo); }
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
  const isPhone = button.dataset.copy === 'number';
  const field = isPhone ? null : document.getElementById('pc-url');
  const manual = field?.closest('details');
  if (manual) manual.hidden = true;
  button.hidden = false;
  button.addEventListener('click', async () => {
    if (button.hasAttribute('aria-busy')) return;
    const value = isPhone ? button.closest('section').querySelector('a[href^="tel:"]').textContent.trim() : field.value;
    const status = button.closest('section').querySelector('[data-copy-status]');
    button.setAttribute('aria-busy', 'true');
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = isPhone ? 'Nomor disalin.' : 'Tautan disalin.';
      if (!isPhone) record('copy_pc_link');
    } catch {
      status.textContent = `Salin secara manual. ${value}`;
      if (manual) {
        manual.hidden = false;
        manual.open = true;
        record('copy_pc_link_failed');
      }
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
}

// Opt-in adapter boundary. No storage or external transport is installed here.
const eventNames = new Set(['demo_start','demo_complete','demo_error','example_select','feature_open',
  'pricing_view','api_cost_open','copy_pc_link','copy_pc_link_failed','wa_buy_click','wa_question_click']);
function record(name, example) {
  if (!eventNames.has(name) || typeof window.expertmotionMeasure !== 'function') return;
  const payload = {name, page:location.pathname};
  if (example) payload.example = example;
  try { window.expertmotionMeasure(payload); } catch {}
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
const offerVersion = document.documentElement.dataset.offerVersion;
if (offerVersion) {
  let refreshTimer;
  const fallbackHref = document.documentElement.dataset.offerFallback;
  const confirmPrice = (href) => {
    for (const node of document.querySelectorAll('[data-price]')) {
      node.textContent = 'Konfirmasi harga melalui WhatsApp';
      const offerPrice = node.closest('.offer-content .price-number');
      if (offerPrice) offerPrice.hidden = true; // The confirmation button already conveys the fallback.
    }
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
      if (!Number.isFinite(serverTime) || offer.version !== offerVersion || (offer.expiresAt ?? undefined) !== expiry || (expiry && serverTime >= Date.parse(expiry))) {
        confirmPrice(fallbackHref);
        return;
      }
      refreshTimer = setTimeout(verifyOffer, expiry ? Math.min(Date.parse(expiry) - serverTime + 1000, 60000) : 60000);
    } catch {
      confirmPrice(fallbackHref);
    }
  }
  addEventListener('pageshow', verifyOffer);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verifyOffer(); });
}

// The progress line stays in sync with anchor jumps and browser history.
const header = document.querySelector('.site-header');
function readingProgress() {
  const range = document.documentElement.scrollHeight - innerHeight;
  header.style.setProperty('--read',range > 0 ? Math.max(0, Math.min(1,scrollY/range)) : 0);
}
addEventListener('scroll',readingProgress,{passive:true});
addEventListener('resize',readingProgress);
readingProgress();
if (observe && !reduced.matches) {
  const enter = new IntersectionObserver(items => {
    for (const item of items) if (item.isIntersecting) {
      if (item.boundingClientRect.top > innerHeight * .62) item.target.classList.add('revealed');
      enter.unobserve(item.target);
    }
  }, {rootMargin:'0px 0px -3%'});
  document.querySelectorAll('.home-body > section, .steps, .feature-row, .blog-row, .doc-entry, .show-card, .offer-card, .cost-card, .payment-card').forEach(node => enter.observe(node));
}

const hero = document.querySelector('#hero');
if (hero) {
  if (observe) new IntersectionObserver(([item]) => {
    hero.classList.toggle('in-frame', item.isIntersecting);
  }).observe(hero);
  import('./motion.js?v=5').then(({init}) => init(hero,reduced)).catch(() => { /* Static poster and script remain usable offline. */ });
}


// Filter the existing, server-visible list and restore open sections on clear.
const finder = document.querySelector('.find-motion');
if (finder) {
  const packages = [...document.querySelectorAll('[data-catalogue] details')];
  const field = finder.querySelector('input');
  const label = finder.querySelector('[role=status]');
  const normal = value => value.toLocaleLowerCase('id-ID').trim();
  let restore = null;
  field.addEventListener('input', () => {
    const term = normal(field.value);
    if (term && !restore) restore = packages.map(group => group.open);
    let count = 0;
    packages.forEach((group,i) => {
      const family = normal(group.querySelector('summary').textContent).replace(/\s*\(\d+\)$/,'');
      const all = family.includes(term);
      const rows = [...group.querySelectorAll('li')];
      const found = rows.filter(row => {
        row.hidden = !all && !normal(row.textContent).includes(term);
        return !row.hidden;
      }).length;
      count += found;
      group.hidden = !found;
      group.open = term ? Boolean(found) : (restore?.[i] ?? group.open);
    });
    if (!term) restore = null;
    label.textContent = !term ? '' : count ? count+' paket ditemukan' : 'Paket tidak ditemukan. Coba kata lain.';
  });
  finder.hidden=false;
}
