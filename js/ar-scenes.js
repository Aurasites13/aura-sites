// Homepage, AR side: every few seconds the whole picture (the place and the phone in front of it)
// slides to the next product: sauna, lamp, framed print, sofa. The four dots under the button choose one,
// and then it stays there. On a phone the picture follows the finger.
// The sauna is in the page itself. The next one loads when this part comes near the screen, then one at a
// time, so that the first slide does not wait for the rest of the page. With reduced motion nothing moves by itself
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
  const n = dots.length, mod = (k) => ((k % n) + n) % n;
  const loaded = [true];
  let now = 0, timer = 0, turn = 0, seen = false, chosen = false;

  const add = (parent, url, w, h) => {
    const img = parent.firstElementChild.cloneNode(false);
    img.removeAttribute('data-i18n-alt');
    img.alt = '';                                  // the first picture's text already describes all four
    img.width = w; img.height = h;
    img.fetchPriority = 'high';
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
    return Promise.all(scenes[i].map((img) => img.decode().catch(() => {}))).then(() => { if (!loaded[i]) { loaded[i] = true; scenes[i].forEach((img) => { img.hidden = false; }); draw(); } });
  };

  // The scenes lie in a row and pos says which part of the row is in view: 1 is the lamp, 1.5 is halfway
  // between the lamp and the print. The row goes round, so after the sofa comes the sauna.
  // jump puts another scene next to this one, for a dot that is further away.
  // Loaded pictures wait just outside the box, ready drawn, so that nothing has to be prepared when a finger comes.
  let pos = 0, jump = null, frame = 0, moving = [], wide = box.clientWidth;
  const at = (k) => (jump && k === jump.at ? jump.scene : mod(k));
  const shift = (x) => `translate3d(${(x * wide).toFixed(2)}px,0,0)`;
  // where the place and the phone of scene i are, when the row is at left + part
  // the place on the left moves more slowly and the next one covers it, which gives the slide some depth
  const where = (i, left, part) => (i === at(left) ? [-part * 0.35, -part, 0] : i === at(left + 1) ? [1 - part, 1 - part, 1] : [1.3, 1.3, 1]);
  const draw = (left = Math.floor(pos), part = pos - left) => {
    scenes.forEach((s, i) => {
      if (!s || !loaded[i]) return;
      const [place, phone, z] = where(i, left, part);
      s.forEach((img, k) => {
        const to = shift(k ? phone : place);
        if (img.to === to && img.z === z) return;
        img.to = to; img.z = z;
        img.style.zIndex = z;
        img.style.transform = to;
      });
    });
  };
  const stop = () => { cancelAnimationFrame(frame); moving.forEach((a) => a.cancel()); moving = []; };
  const settle = () => { jump = null; pos = now; draw(); stop(); };
  // stop a slide where it is
  const hold = () => {
    if (moving.length) {
      const phone = scenes[at(moving.left)][1];
      pos = moving.left - new DOMMatrix(getComputedStyle(phone).transform).m41 / wide;
      draw();
    }
    stop();
  };
  const SOFT = 'cubic-bezier(.62,.02,.16,1)', OUT = 'cubic-bezier(.3333,1,.6667,1)';
  const run = (to, time, ease) => {
    stop();
    if (calm.matches || to === pos) { settle(); return; }
    const from = pos, left = Math.floor(Math.min(from, to));
    if (Math.max(from, to) <= left + 1) {
      // the browser moves the pictures by itself, which stays smooth when the page is busy
      draw(left, from - left);
      const mine = [];
      [at(left), at(left + 1)].forEach((i) => {
        if (!loaded[i]) return;
        const a = where(i, left, from - left), b = where(i, left, to - left);
        scenes[i].forEach((img, k) => mine.push(img.animate([{ transform: shift(a[k]), easing: ease }, { transform: shift(b[k]) }], { duration: time, fill: 'both' })));
      });
      mine.left = left;
      moving = mine;
      Promise.all(mine.map((a) => a.finished)).then(() => { if (moving === mine) settle(); }).catch(() => {});
      return;
    }
    // a second quick swipe passes over a whole scene: three pictures, step by step
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / time));
      if (k === 1) { settle(); return; }
      pos = from + (to - from) * (1 - (1 - k) ** 3);
      draw();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  new ResizeObserver(() => { wide = box.clientWidth; draw(); }).observe(box);
  box.querySelectorAll('img').forEach((img) => { img.style.willChange = 'transform'; });
  const mark = (i) => dots.forEach((d, k) => d.setAttribute('aria-pressed', String(k === i)));

  let asked = 0;
  const go = async (next, way) => {
    const ask = ++asked;
    mark(next);
    await ready(next);
    if (ask !== asked || next === now) return;
    settle();
    const dir = way || (next > now ? 1 : -1);
    jump = { at: now + dir, scene: next };
    now = next;
    run(pos + dir, SLIDE, SOFT);
  };

  const plan = () => {
    clearTimeout(timer);
    const mine = ++turn;
    if (!seen || chosen || document.hidden || calm.matches) return;
    const next = (now + 1) % dots.length;
    const got = ready(next);
    timer = setTimeout(async () => {
      await got;
      if (mine !== turn) return;
      await go(next, 1);
      if (mine === turn) plan();
    }, STAY);
  };
  const choose = (i) => { chosen = true; plan(); if (i !== now || asked) go(i); };
  dots.forEach((d, i) => d.addEventListener('click', () => choose(i)));

  // A finger: the picture moves with it, and when it lifts the slide ends at the speed of the finger.
  // A quick flick or a third of the way is enough for the next scene, otherwise the picture goes back.
  const side = box.parentElement;
  let drag = null;
  side.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { lift(); return; }
    const t = e.touches[0];
    drag = { x: t.clientX, y: t.clientY, on: false };
  }, { passive: true });
  side.addEventListener('touchmove', (e) => {
    if (!drag) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (!drag.on) {
      const dx = Math.abs(x - drag.x), dy = Math.abs(y - drag.y);
      if (Math.max(dx, dy) < 6) return;
      if (dy > dx) { drag = null; return; }        // the page is scrolling
      chosen = true; plan(); asked++;
      if (jump) settle(); else hold();
      mark(now);
      // a slide that was still running is picked up where it is
      const home = Math.round(pos + mod(now - pos + n / 2) - n / 2);
      drag = { on: true, x: drag.x + Math.sign(x - drag.x) * 6, from: pos, home, trail: [] };
      ready(mod(home + 1)); ready(mod(home - 1));
    }
    if (e.cancelable) e.preventDefault();
    let to = drag.from - (x - drag.x) / wide;
    to = Math.max(drag.home - 1, Math.min(drag.home + 1, to));
    // a scene that is not loaded yet: the picture gives a little and no more
    if (to !== drag.home && !loaded[mod(drag.home + Math.sign(to - drag.home))]) to = drag.home + (to - drag.home) * 0.15;
    pos = to;
    draw();
    drag.trail.push([e.timeStamp, x]);
    if (drag.trail.length > 6) drag.trail.shift();
  }, { passive: false });
  const lift = (e) => {
    const d = drag;
    drag = null;
    if (!d || !d.on) return;
    const home = d.home, off = pos - home;
    const late = d.trail.filter(([t]) => e && e.timeStamp - t < 100), a = late[0], z = late[late.length - 1];
    const speed = a && z[0] > a[0] ? -(z[1] - a[1]) / (z[0] - a[0]) / wide : 0;   // scenes per millisecond
    let step = Math.abs(speed) * wide > 0.25 ? Math.sign(speed) : Math.abs(off) > 0.33 ? Math.sign(off) : 0;
    // flicked back towards where it began (but a second quick flick, on a slide still running, counts)
    if (step && off * step < 0 && (d.from - home) * step >= 0) step = 0;
    if (step && !loaded[mod(home + step)]) step = 0;
    const to = home + step, left = Math.abs(to - pos);
    now = mod(to);
    mark(now);
    // this ease starts at three times its average speed, so this time makes it leave at the finger's speed
    run(to, Math.max(220, Math.min(480, speed ? (3 * left) / Math.abs(speed) : 480)), OUT);
  };
  side.addEventListener('touchend', lift, { passive: true });
  side.addEventListener('touchcancel', () => lift(), { passive: true });

  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    (async () => { for (let i = 1; i < dots.length; i++) await ready(i); })();
  }, { rootMargin: '400px' }).observe(box);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; plan(); }, { threshold: 0.3 }).observe(box);
  document.addEventListener('visibilitychange', plan);
})();
