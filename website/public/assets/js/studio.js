// Leave both sample sets readable and the checklist usable without scripting.
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const entrance = !motionPreference.matches && 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entrance?.unobserve(entry.target);
        if (!motionPreference.matches) entry.target.classList.add('run');
      }
    }, { threshold: 0.22 })
  : null;

for (const art of document.querySelectorAll('.poster,.step-art,.connection-art,.setup-art,.demo-film')) {
  entrance?.observe(art);
}

const picker = document.querySelector('.switcher');
if (picker instanceof HTMLElement) {
  const choices = Array.from(picker.querySelectorAll('button'));
  /** @param {HTMLButtonElement} active */
  function select(active) {
    for (const choice of choices) {
      const panel = document.getElementById(choice.getAttribute('aria-controls') || '');
      choice.setAttribute('aria-pressed', String(active === choice));
      if (panel) panel.hidden = active !== choice;
    }
  }
  for (const choice of choices) choice.addEventListener('click', () => select(choice));
  select(choices[0]);
  picker.hidden = false;
}

for (const poster of document.querySelectorAll('.poster')) {
  const button = poster.querySelector('button');
  if (!button) continue;
  button.hidden = false;
  button.addEventListener('click', () => {
    entrance?.unobserve(poster);
    poster.classList.remove('run');
    poster.getBoundingClientRect(); // Restart even when the previous pass just finished.
    poster.classList.add('run');
  });
}

const review = document.querySelector('.review');
if (review) {
  const checks = Array.from(review.querySelectorAll('input'));
  const meter = review.querySelector('progress');
  const status = review.querySelector('output');
  const update = () => {
    if (!meter || !status) return;
    const count = checks.filter(check => check.checked).length;
    meter.max = checks.length;
    meter.value = count;
    status.value = count === checks.length ? 'Semua poin sudah dicek' : count + ' dari ' + checks.length + ' sudah dicek';
    meter.hidden = status.hidden = false;
  };
  review.addEventListener('change', update);
  addEventListener('pageshow', update);
  update();
}
