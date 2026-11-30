// Deterministic, presenter-driven step engine.
// Modes:  index.html          → present
//         index.html?test     → harness drives window.deck, no hash updates
//         index.html?export   → all slides stacked at final step, for PDF
(() => {
  const W = 1920, H = 1080;
  const params = new URLSearchParams(location.search);
  const mode = params.has('export') ? 'export' : params.has('test') ? 'test' : 'present';
  document.documentElement.classList.add(mode);

  const slides = [...document.querySelectorAll('section.slide')];
  const stepsOf = (i) => {
    const s = slides[i];
    const nums = [...s.querySelectorAll('[data-step],[data-until]')].flatMap((e) => [
      +(e.dataset.step || 0),
      e.dataset.until !== undefined ? +e.dataset.until + 1 : 0,
    ]);
    return Math.max(0, ...nums);
  };

  function setStep(s, k, instant) {
    s.dataset.current = k;
    s.querySelectorAll('[data-step],[data-until]').forEach((e) => {
      const from = +(e.dataset.step || 0);
      const until = e.dataset.until !== undefined ? +e.dataset.until : Infinity;
      e.classList.toggle('shown', k >= from && k <= until);
      e.classList.toggle('now', k === from);
    });
    s.dispatchEvent(new CustomEvent('step', { detail: { step: k, instant } }));
  }

  let cur = 0, step = 0;
  function goto(i, k = 0, instant = false) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    k = Math.max(0, Math.min(stepsOf(i), k));
    const changedSlide = i !== cur;
    slides.forEach((s, j) => {
      s.classList.toggle('active', j === i);
      s.classList.toggle('past', j < i);
    });
    cur = i; step = k;
    setStep(slides[i], k, instant || changedSlide);
    if (mode === 'present') history.replaceState(null, '', `#${i + 1}.${k}`);
    document.body.dataset.slide = i + 1;
  }
  const next = () => (step < stepsOf(cur) ? goto(cur, step + 1) : goto(cur + 1, 0));
  const prev = () => (step > 0 ? goto(cur, step - 1) : goto(cur - 1, stepsOf(cur - 1), true));

  function fit() {
    const scale = Math.min(innerWidth / W, innerHeight / H);
    document.documentElement.style.setProperty('--scale', scale);
  }

  if (mode === 'export') {
    slides.forEach((s, i) => setStep(s, stepsOf(i), true));
  } else {
    fit(); addEventListener('resize', fit);
    const [si, sk] = (location.hash.slice(1) || '1.0').split('.').map(Number);
    goto((si || 1) - 1, sk || 0, true);

    let typed = '', gMode = false;
    addEventListener('keydown', (e) => {
      if (gMode) {
        if (/^\d$/.test(e.key)) { typed += e.key; return; }
        if (e.key === 'Enter' && typed) goto(+typed - 1, 0, true);
        gMode = false; typed = ''; return;
      }
      switch (e.key) {
        case 'ArrowRight': case ' ': case 'PageDown': case 'Enter': next(); break;
        case 'ArrowLeft': case 'PageUp': case 'Backspace': prev(); break;
        case 'Home': goto(0, 0, true); break;
        case 'End': goto(slides.length - 1, stepsOf(slides.length - 1), true); break;
        case 'g': case 'G': gMode = true; break;
        case 'b': case 'B': document.body.classList.toggle('blackout'); break;
        case 'n': case 'N': document.body.classList.toggle('show-notes'); break;
        case 'o': case 'O': document.body.classList.toggle('overview'); break;
        default: return;
      }
      e.preventDefault();
    });
  }

  window.deck = { slides, stepsOf, goto, next, prev, mode, get state() { return { slide: cur, step }; } };
})();
