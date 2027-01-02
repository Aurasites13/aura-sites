// Homepage, AR side: every few seconds the whole picture (the place and the phone in front of it)
// slides to the next product: sauna, lamp, framed print, sofa. The four dots under the button choose one,
// and then it stays there. A swipe does the same on a phone.
// The sauna is in the page itself, the others load after it. With reduced motion nothing moves by itself
// and the dots change the picture without a slide.
(() => {
  const box = document.getElementById('ar-scenes');
  const dots = [...document.querySelectorAll('#ar-dots button')];
  if (!box || !dots.length) return;
  const STAY = 4000;    // how long one scene stays, in milliseconds
  const SLIDE = 950;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lang = document.documentElement.lang === 'ja' ? 'ja' : 'en';
  const places = box.querySelector('.field__places'), phones = box.querySelector('.field__phones');
  const scenes = [[places.firstElementChild, phones.firstElementChild]];
  let now = 0, timer = 0, seen = false, chosen = false, moving = [];

  const add = (parent, url, w, h) => {
    const img = parent.firstElementChild.cloneNode(false);
    img.removeAttribute('data-i18n-alt');
    img.alt = '';                                  // the first picture's text already describes all four
    img.width = w; img.height = h;
    img.src = url;
    img.hidden = true;
    parent.appendChild(img);
    return img;
  };
  // the pictures of one scene, loaded and ready to draw
  const ready = (i) => {
    if (!scenes[i]) {
      const name = dots[i].dataset.scene;
      scenes[i] = [add(places, `/assets/3d/ar/room-${name}-1400.webp`, 1400, 933), add(phones, `/assets/3d/ar/phone-${name}-${lang}.webp`, 600, 1318)];
    }
    return Promise.all(scenes[i].map((img) => img.decode().catch(() => {})));
  };

  // end a slide that is still running, so that a quick second press starts clean
  const settle = () => {
    moving.forEach((a) => a.cancel());
    moving = [];
    scenes.forEach((s, i) => s && s.forEach((img) => { img.hidden = i !== now; img.style.zIndex = ''; }));
  };

  let asked = 0;
  const go = async (next, way) => {
    const ask = ++asked;
    dots.forEach((d, i) => d.setAttribute('aria-pressed', String(i === next)));
    await ready(next);
    if (ask !== asked || next === now) return;
    settle();
    const old = scenes[now], fresh = scenes[next];
    const dir = way || (next > now ? 1 : -1);
    now = next;
    if (calm.matches || !fresh[0].animate) { settle(); return; }
    const wide = box.clientWidth;
    fresh.forEach((img) => { img.hidden = false; img.style.zIndex = 1; });
    const slide = (img, from, to) => img.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: SLIDE, easing: 'cubic-bezier(.62,.02,.16,1)', fill: 'both' });
    // the old place moves more slowly than the new one that covers it, which gives the slide some depth
    moving = [slide(fresh[0], dir * wide, 0), slide(old[0], 0, -dir * wide * 0.35), slide(fresh[1], dir * wide, 0), slide(old[1], 0, -dir * wide)];
    const mine = moving;
    Promise.all(mine.map((a) => a.finished)).then(() => { if (moving === mine) settle(); }).catch(() => {});
  };

  const plan = () => {
    clearInterval(timer);
    if (seen && !chosen && !document.hidden && !calm.matches) timer = setInterval(() => go((now + 1) % dots.length, 1), STAY);
  };
  const choose = (i, way) => { chosen = true; plan(); if (i !== now || asked) go(i, way); };
  dots.forEach((d, i) => d.addEventListener('click', () => choose(i)));

  // a sideways swipe
  const side = box.parentElement;
  let x0 = null, y0 = 0;
  side.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  side.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    const way = dx < 0 ? 1 : -1;
    choose((now + way + dots.length) % dots.length, way);
  }, { passive: true });

  const start = async () => {
    for (let i = 1; i < dots.length; i++) await ready(i);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; plan(); }, { threshold: 0.3 }).observe(box);
    document.addEventListener('visibilitychange', plan);
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
})();
