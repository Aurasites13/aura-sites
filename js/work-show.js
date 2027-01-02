// Recent work: the sites in one turning row. The one in the middle is full size, the others stand behind it
// on both sides. It turns by itself every few seconds while it is on screen, waits while a mouse rests on a
// card, and stops for good once the visitor chooses one. Without this script the cards stay a plain grid.
(() => {
  const box = document.getElementById('work-show');
  if (!box) return;
  const row = box.querySelector('.work-grid'), nav = box.querySelector('.work-nav');
  const dots = nav.querySelector('.work-nav__dots');
  const cards = [...row.children], n = cards.length;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const STAY = 4000;   // how long one site stays in the middle, in milliseconds
  let now = 0, timer = 0, seen = false, chosen = false, held = false;

  const show = (next) => {
    now = (next + n) % n;
    cards.forEach((card, k) => {
      let at = (k - now + n) % n;
      if (at > n / 2) at -= n;                       // -2 -1 0 1 2, left to right
      // a card going round from one end to the other does not cross the row: it fades in on the far side
      const jump = card.dataset.at !== undefined && Math.abs(at - card.dataset.at) > 2;
      card.classList.toggle('is-jump', jump);
      card.dataset.at = at;
      if (jump && !calm.matches) card.animate([{ opacity: 0, offset: 0 }], { duration: 700, easing: 'ease' });
    });
    [...dots.children].forEach((dot, k) => dot.setAttribute('aria-pressed', String(k === now)));
  };
  const plan = () => {
    clearTimeout(timer);
    if (!seen || chosen || held || calm.matches || document.hidden) return;
    timer = setTimeout(() => { show(now + 1); plan(); }, STAY);
  };
  const choose = (i) => { chosen = true; plan(); show(i); };
  const hold = (on) => { held = on; plan(); };

  cards.forEach((card, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', card.querySelector('h3').textContent);
    dot.addEventListener('click', () => choose(i));
    dots.appendChild(dot);
    // a card at the side comes to the middle first; its link works once it is there
    card.addEventListener('click', (e) => { if (i !== now) { e.preventDefault(); choose(i); } });
    card.addEventListener('focusin', () => { if (i !== now) choose(i); });
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(true); });
    card.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hold(false); });
  });
  nav.querySelectorAll('[data-step]').forEach((button) => button.addEventListener('click', () => choose(now + Number(button.dataset.step))));

  // swipe left or right on a phone
  let from = null;
  row.addEventListener('touchstart', (e) => { from = e.touches[0]; hold(true); }, { passive: true });
  row.addEventListener('touchend', (e) => {
    const to = e.changedTouches[0];
    const dx = from ? to.clientX - from.clientX : 0, dy = from ? to.clientY - from.clientY : 0;
    held = false;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) choose(now + (dx < 0 ? 1 : -1));
    else plan();
  }, { passive: true });
  row.addEventListener('touchcancel', () => hold(false), { passive: true });

  box.classList.add('is-show');
  nav.hidden = false;
  show(0);
  requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('is-moving')));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; plan(); }, { threshold: 0.4 }).observe(row);
  document.addEventListener('visibilitychange', plan);
})();
