// --- the PUKU flavours (#one-model) ---
// Four bottles stand on a stone ledge. Pointing at one makes its juice swing; choosing it throws it into its own scene: a film of the
// bottle turning, with the pictures made from its model floating behind it. On a phone the first tap lifts a bottle and the second one
// chooses it. Arrows, the track, swipes and the left/right keys go from flavour to flavour.
// Built to be light: a still of the film's first frame, one canvas for the bottle in the air and one film; only opacity and transform
// ever change. Everything the throw needs is fetched and decoded while a bottle is being pointed at.
(function () {
  const root = document.getElementById('one-model');
  if (!root || !root.classList.contains('pk')) return;

  const FLAVOURS = ['yuzu', 'ume', 'kyoho', 'muscat'];
  // the two cuts of the film: their size, where the bottle stands in the first frame (the middle of its foot, foot to cap), and the
  // cards floating behind it (middle x, middle y, width, height) that open large when they are clicked
  const WIDE = { w: 2560, h: 1280, x: 1280, y: 1087, tall: 888, cards: { story: [850, 486, 420, 764], poster: [1712, 398, 366, 558], life: [436, 850, 408, 526], shop: [2024, 944, 680, 440] } };
  const TALL = { w: 1080, h: 1350, x: 546, y: 1156, tall: 791, cards: { story: [252, 392, 310, 562], poster: [840, 356, 260, 394], life: [176, 930, 266, 342], shop: [900, 978, 330, 262] } };
  const CUT = { w: 430, h: 1016, x: 0.3879, y: 0.9508, tall: 954 };             // the line-up picture: its foot, and foot to cap
  const $ = (selector, scope) => (scope || root).querySelector(selector);
  const all = (selector) => Array.from(root.querySelectorAll(selector));
  const label = (key) => (window.AuraI18n ? window.AuraI18n.t(key) : key);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phone = window.matchMedia('(max-width: 699px)');
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const english = document.documentElement.lang === 'en';
  const lang = english ? 'en' : 'ja';
  const cut = () => (phone.matches ? TALL : WIDE);
  // how large the scene is on the stage. It fills it; on a very wide screen it stops growing before its cards are cut (the same rule as --sw in the css)
  const scale = (c, W, H) => { const full = Math.max(W / c.w, H / c.h); return phone.matches ? full : Math.min(full, (H / c.h) * 1.05); };

  const stage = $('#pk-stage');
  const picks = all('.pk__pick');
  const segs = all('.pk__seg');
  const pics = $('#pk-pics');
  const back = $('#pk-back');
  const bottle = (i) => picks[i].querySelector('.pk__pimg');
  let index = 0;
  let mode = 'lineup';                         // lineup | moving | splash
  const setMode = (value) => { mode = value; root.dataset.mode = value; };
  const decoded = (img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve());
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const lively = () => !still.matches && !!document.body.animate;

  // the wall is a large photo, a long way down the page: fetched when the section is about a screen away
  const hang = () => $('.pk__wall').querySelectorAll('[data-srcset], [data-src]').forEach((el) => {
    if (el.dataset.srcset) el.srcset = el.dataset.srcset;
    if (el.dataset.src) el.src = el.dataset.src;
    delete el.dataset.srcset; delete el.dataset.src;
  });
  const whenNear = (el, margin, run) => {
    if (!('IntersectionObserver' in window)) { run(); return; }
    const watch = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { watch.disconnect(); run(); } }, { rootMargin: margin });
    watch.observe(el);
  };
  whenNear(root, `${window.innerHeight}px 0px`, hang);

  // --- the scenes: the first frame as a picture, and the film that carries on from it ---
  const picture = {};
  function pictureOf(flavour) {
    if (picture[flavour]) return picture[flavour];
    const base = `/assets/3d/puku/film/${flavour}`;
    const box = document.createElement('div');
    box.className = 'pk__pic';
    box.dataset.flavour = flavour;
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<picture><source media="(max-width: 699px)" srcset="${base}-tall-${lang}.webp"><source srcset="${base}-wide-${lang}-1280.webp 1280w, ${base}-wide-${lang}-2560.webp 2560w" sizes="max(100vw, 1080px)"><img alt="" decoding="async" src="${base}-wide-${lang}-1280.webp"></picture>`;
    const img = box.querySelector('img');
    img.alt = `${label('om.altBottle')} ${label('om.' + flavour)}`;
    pics.appendChild(box);
    picture[flavour] = { box, img, ready: decoded(img), film: null };
    return picture[flavour];
  }
  // the film lies over its own first frame and only shows once it is really running, so nothing jumps. It is fetched whole before it
  // starts, so a slow connection never stalls it half way round: until it has arrived, the first frame simply stands there.
  function filmOf(flavour) {
    const pic = pictureOf(flavour);
    if (pic.film || still.matches || saveData) return pic.film;
    const film = document.createElement('video');
    Object.assign(film, { muted: true, loop: true, playsInline: true, preload: 'auto', disablePictureInPicture: true });
    ['muted', 'playsinline', 'loop'].forEach((name) => film.setAttribute(name, ''));
    film.setAttribute('aria-hidden', 'true');
    film.tabIndex = -1;
    film.dataset.file = `${flavour}-${phone.matches ? 'tall' : 'wide'}-${lang}.mp4`;
    pic.box.appendChild(film);
    pic.film = film;
    fetchFilm(pic, `/assets/3d/puku/film/${film.dataset.file}`);
    return film;
  }
  function fetchFilm(pic, url) {
    const film = pic.film;
    const use = (src) => { pic.loading = null; film.src = src; roll(); };
    if (!window.fetch || !window.AbortController) { use(url); return; }
    const loading = new AbortController();
    pic.loading = loading;
    fetch(url, { signal: loading.signal })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error(answer.status))))
      .then((blob) => { if (!loading.signal.aborted) use(URL.createObjectURL(blob)); })
      .catch(() => { if (!loading.signal.aborted) use(url); });                 // the browser can still stream it
  }
  function dropFilm(pic) {
    if (!pic || !pic.film) return;
    if (pic.loading) pic.loading.abort();
    if (pic.film.src.startsWith('blob:')) URL.revokeObjectURL(pic.film.src);
    pic.film.remove();
    pic.film = null; pic.loading = null;
  }
  // a flavour has been chosen: films still on their way for the others give up their share of the connection
  const first = (flavour) => FLAVOURS.forEach((f) => { if (f !== flavour && picture[f] && picture[f].loading) dropFilm(picture[f]); });
  let seen = false;
  function roll() {
    FLAVOURS.forEach((f, n) => {
      const film = picture[f] && picture[f].film;
      if (!film || !film.getAttribute('src')) return;
      if (n === index && mode === 'splash' && seen && !document.hidden) {
        const start = film.play();
        if (start && start.then) start.then(() => film.classList.add('is-live')).catch(() => {});
      } else film.pause();
    });
  }
  function rewind(flavour) {
    const film = picture[flavour] && picture[flavour].film;
    if (film) { film.pause(); film.classList.remove('is-live'); try { film.currentTime = 0; } catch (e) { /* not loaded yet */ } }
  }
  function showOnly(flavour) {
    FLAVOURS.forEach((f) => {
      if (!picture[f]) return;
      picture[f].box.classList.remove('is-warm');
      picture[f].box.classList.toggle('is-on', f === flavour);
      picture[f].box.style.zIndex = '';
      picture[f].box.setAttribute('aria-hidden', String(f !== flavour));
    });
  }
  const neighbours = () => { filmOf(FLAVOURS[index]); roll(); setTimeout(() => [1, 3].forEach((n) => pictureOf(FLAVOURS[(index + n) % 4])), 900); };

  // --- the cards in the scene can be opened large: a see-through button lies over each one ---
  const cards = all('.pk__shot');
  function layCards() {
    const c = cut(); const W = stage.clientWidth; const H = stage.clientHeight; const k = scale(c, W, H);
    cards.forEach((card) => {
      const [x, y, w, h] = c.cards[card.dataset.kind];
      const at = { left: (W - c.w * k) / 2 + (x - w / 2) * k, top: (H - c.h * k) / 2 + (y - h / 2) * k, width: w * k, height: h * k };
      Object.keys(at).forEach((side) => { card.style[side] = `${at[side]}px`; });
    });
  }

  // --- the bar under the stage ---
  const spoken = $('#pk-name').children;
  function describe(flavour) {
    const n = FLAVOURS.indexOf(flavour);
    [[spoken[0], 'om.en_'], [spoken[1], 'om.'], [$('#pk-ja'), 'om.ja_'], [$('#pk-taste'), 'om.taste_']].forEach(([el, key]) => { el.textContent = label(key + flavour); el.setAttribute('data-i18n', key + flavour); });
    $('#pk-num').textContent = `0${n + 1} / 04`;
    $('.pk__track').style.setProperty('--n', String(n + 1));
    segs.forEach((seg) => seg.setAttribute('aria-pressed', String(seg.dataset.flavour === flavour)));
    cards.forEach((card) => {
      const kind = card.dataset.kind;
      card.dataset.src = `/assets/3d/puku/puku_use_${kind}_${flavour}${kind === 'shop' ? `_${lang}` : ''}-lg.webp`;
      card.setAttribute('aria-label', `${label({ story: 'om.altStory', shop: 'om.altShop', poster: 'om.altPoster', life: 'om.altLife' }[kind])} ${label('om.' + flavour)}`);
    });
    layCards();
  }

  // --- the juice: each flavour has one sheet of 17 renders of the top of the bottle, the juice tilted from one side (-1) to the other
  //     (1). A weight on a spring, one per bottle, says how far it is tilted; the two nearest renders are mixed. ---
  const SHEET = { x: 8, y: 130, w: 320, h: 315, across: 6, frames: 17 };       // where the renders sit in the line-up picture
  const SPRING = 175; const DRAG = 2.9;                                          // two swings a second, still again after a second and a half
  const sheets = {};
  const juice = FLAVOURS.map(() => ({ s: 0, v: 0, push: 0, on: false }));
  function sheet(flavour) {
    if (!sheets[flavour]) {
      const img = new Image();
      const entry = { ready: false };
      sheets[flavour] = entry;
      img.src = `/assets/3d/puku/puku_juice_${flavour}${window.innerWidth <= 900 ? '-ph' : ''}.webp`;
      entry.loaded = decoded(img).then(() => (window.createImageBitmap ? window.createImageBitmap(img).catch(() => img) : img)).then((map) => { if (img.naturalWidth) { entry.map = map; entry.ready = true; } });
    }
    return sheets[flavour];
  }
  // the line-up pictures as bitmaps, so that drawing one never has to decode it
  const lines = {};
  function lineOf(i) {
    const img = bottle(i); const src = img.currentSrc || img.src;
    if (!lines[src]) { lines[src] = img; if (window.createImageBitmap && img.complete && img.naturalWidth) window.createImageBitmap(img).then((map) => { lines[src] = map; }).catch(() => {}); else delete lines[src]; }
    return lines[src] || img;
  }
  function pour(ctx, i, s) {
    const { width, height } = ctx.canvas;
    const k = width / CUT.w;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(lineOf(i), 0, 0, width, height);
    const set = sheets[FLAVOURS[i]];
    if (!set || !set.ready) return;
    const at = ((Math.max(-1, Math.min(1, s)) + 1) / 2) * (SHEET.frames - 1);
    const low = Math.min(SHEET.frames - 2, Math.floor(at));
    const share = at - low;
    const cw = set.map.width / SHEET.across; const ch = set.map.height / Math.ceil(SHEET.frames / SHEET.across);
    const box = [Math.round(SHEET.x * k), Math.round(SHEET.y * k), Math.round(SHEET.w * k), Math.round(SHEET.h * k)];
    ctx.clearRect(...box);
    [[low, 1 - share], [low + 1, share]].forEach(([n, alpha]) => {
      if (alpha < 0.004) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(set.map, (n % SHEET.across) * cw, Math.floor(n / SHEET.across) * ch, cw, ch, ...box);
      ctx.globalCompositeOperation = 'lighter';                                  // the two shares add up to exactly one picture
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  const pixels = (cssWidth) => Math.round(Math.min(CUT.w, cssWidth * Math.min(2, window.devicePixelRatio || 1)));
  function fit(own, cssWidth) {
    const w = pixels(cssWidth); const h = Math.round((w * CUT.h) / CUT.w);
    if (own.width !== w || own.height !== h) { own.width = w; own.height = h; }
  }
  const sways = picks.map((pick) => {
    const own = document.createElement('canvas');
    own.className = 'pk__pimg pk__sway';
    own.setAttribute('aria-hidden', 'true');
    pick.appendChild(own);
    return own;
  });
  function rest(i) {
    Object.assign(juice[i], { on: false, s: 0, v: 0, push: 0 });
    sways[i].style.visibility = '';
    bottle(i).style.visibility = '';
  }
  function settleJuice(j, lean, dt) {
    for (let n = 0; n < 2; n += 1) {
      j.v += (-SPRING * (j.s - lean) - DRAG * j.v) * (dt / 2);
      j.s += j.v * (dt / 2);
      if (Math.abs(j.s) > 1) { j.s = Math.sign(j.s); j.v *= -0.25; }             // against the glass
    }
  }
  let beat = 0; let last = 0;
  function tick(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016);
    last = now;
    let moving = false;
    juice.forEach((j, i) => {
      if (!j.on) return;
      settleJuice(j, j.push, dt);
      if (Math.abs(j.s) < 0.012 && Math.abs(j.v) < 0.12 && !j.push) { rest(i); return; }
      moving = true;
      fit(sways[i], bottle(i).clientWidth);
      pour(sways[i].getContext('2d'), i, j.s);
      sways[i].style.visibility = 'visible';
      bottle(i).style.visibility = 'hidden';
    });
    beat = moving ? requestAnimationFrame(tick) : 0;
  }
  // set the juice of bottle i swinging; "force" is a speed, its sign the side it goes to
  function swing(i, force) {
    if (!lively() || !sheet(FLAVOURS[i]).ready || !bottle(i).complete) return;
    juice[i].v = Math.max(-15, Math.min(15, juice[i].v + force));
    juice[i].on = true;
    if (!beat) { last = performance.now(); beat = requestAnimationFrame(tick); }
  }
  const both = (i) => [bottle(i), sways[i]];
  const calm = (i) => both(i).forEach((el) => el.getAnimations().filter((a) => a.id === 'rock').forEach((a) => a.cancel()));
  function rock(i, side, amount) {
    if (!lively()) return;
    calm(i);
    both(i).forEach((el) => el.animate([0, amount, -amount * 0.52, amount * 0.22, 0].map((a, n) => ({ rotate: `${a * side}deg`, offset: [0, 0.2, 0.5, 0.78, 1][n], easing: 'ease-in-out' })), { duration: 820, id: 'rock' }));
  }

  // --- getting ready: the picture is fetched, decoded and handed to the graphics card while the bottle is still being pointed at ---
  function prepare(i) {
    const flavour = FLAVOURS[i];
    const pic = pictureOf(flavour);
    sheet(flavour); lineOf(i); filmOf(flavour);
    pic.ready.then(() => { if (mode === 'lineup') FLAVOURS.forEach((f) => picture[f] && picture[f].box.classList.toggle('is-warm', f === flavour)); });
    return pic.ready;
  }

  // --- the throw ---
  const flyer = document.createElement('div');
  flyer.className = 'pk__flyer';
  flyer.setAttribute('aria-hidden', 'true');
  const air = document.createElement('canvas');
  flyer.appendChild(air);
  stage.appendChild(flyer);
  const pen = air.getContext('2d');
  // where the bottle stands on the ledge and where its picture has it, in the stage's own pixels
  function places(i) {
    const pick = picks[i]; const p = cut();
    const W = stage.clientWidth; const H = stage.clientHeight;
    const k = scale(p, W, H);
    const size = (p.tall * k) / CUT.tall;                                        // stage pixels per line-up picture pixel, once landed
    return {
      size,
      ledge: { x: pick.offsetLeft + CUT.x * pick.offsetWidth, y: pick.offsetTop + CUT.y * pick.offsetHeight, s: pick.offsetWidth / CUT.w / size },
      picture: { x: (W - p.w * k) / 2 + p.x * k, y: (H - p.h * k) / 2 + p.y * k, s: 1, lean: 0 }
    };
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
  // fly from a to b in "time" ms, over an arc, with the juice thrown about by the movement; "near" is called just before it lands
  function fly(i, a, b, size, time, near) {
    return new Promise((resolve) => {
      const w = CUT.w * size; const h = CUT.h * size;
      fit(air, w);
      Object.assign(air.style, { width: `${w}px`, height: `${h}px`, left: `${-CUT.x * w}px`, top: `${-CUT.y * h}px`, transformOrigin: `${CUT.x * 100}% ${CUT.y * 100}%`, opacity: '1' });
      const top = Math.min(a.y, b.y) - 0.10 * stage.clientHeight;               // the highest point of the foot's path
      const bend = 2 * top - (a.y + b.y) / 2;
      const j = juice[i];
      let start = 0; let before = 0; let px = a.x; let pv = 0; let told = false;
      const frame = (now) => {
        if (!start) { start = now; before = now - 16; }
        const dt = Math.min(0.034, (now - before) / 1000);
        before = now;
        const t = Math.min(1, (now - start) / time);
        const e = ease(t); const r = 1 - e;
        const x = a.x + (b.x - a.x) * e;
        const y = r * r * a.y + 2 * r * e * bend + e * e * b.y;
        const lean = a.lean + (b.lean - a.lean) * e;
        const v = (x - px) / dt; const pushed = (v - pv) / dt;
        px = x; pv = v;
        settleJuice(j, Math.max(-1.1, Math.min(1.1, -pushed / 5200 - lean / 26)), dt);
        pour(pen, i, j.s);
        air.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${lean}deg) scale(${a.s + (b.s - a.s) * e})`;
        flyer.style.visibility = 'visible';
        if (!told && near && t >= near.at) { told = true; near.run(); }
        if (t < 1) requestAnimationFrame(frame); else resolve();
      };
      requestAnimationFrame(frame);
    });
  }
  const finished = (animation) => animation.finished.catch(() => {});
  const lean8 = (i) => (i < 2 ? -8.5 : 8.5);

  async function enter(i, viaKey) {
    if (mode !== 'lineup') return;
    const flavour = FLAVOURS[i];
    index = i;
    first(flavour);
    if (!lively()) {
      setMode('splash'); root.dataset.flavour = flavour; describe(flavour); pictureOf(flavour); showOnly(flavour); pics.style.visibility = 'visible';
      if (viaKey) back.focus({ preventScroll: true });
      neighbours();
      return;
    }
    setMode('moving');
    // it leans back, as if to take a run-up, and the juice climbs the glass; meanwhile the picture gets ready
    calm(i);
    swing(i, lean8(i) < 0 ? 9 : -9);
    juice[i].push = lean8(i) < 0 ? 0.42 : -0.42;
    const tips = both(i).map((el) => el.animate([{ rotate: '0deg' }, { rotate: `${lean8(i)}deg` }], { duration: 280, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards', id: 'rock' }));
    await Promise.all([finished(tips[0]), Promise.race([prepare(i), wait(1500)])]);
    const lift = parseFloat((getComputedStyle(bottle(i)).translate || '0 0').split(' ')[1]) || 0;
    const { ledge, picture: goal, size } = places(i);
    const { box } = pictureOf(flavour);
    const state = { s: juice[i].s, v: juice[i].v };
    // the picture bursts open round the bottle as it arrives: it only fades in and settles, which costs next to nothing
    const arrive = () => {
      box.classList.remove('is-warm');
      box.classList.add('is-on');
      pics.style.visibility = 'visible';
      box.style.transformOrigin = `${goal.x}px ${goal.y - (goal.s * size * CUT.tall) / 2}px`;
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      box.animate([{ transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 760, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    };
    const flight = fly(i, { ...ledge, y: ledge.y + lift, lean: lean8(i) }, goal, size, 620, { at: 0.8, run: arrive });
    requestAnimationFrame(() => { rest(i); calm(i); Object.assign(juice[i], state); picks[i].classList.add('is-gone'); picks[i].classList.remove('is-armed'); });
    await flight;
    await finished(air.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }));
    flyer.style.visibility = '';
    air.getAnimations().forEach((a) => a.cancel());
    root.dataset.flavour = flavour;
    describe(flavour);
    showOnly(flavour);
    setMode('splash');
    if (viaKey) back.focus({ preventScroll: true });
    neighbours();
  }

  async function leave(viaKey) {
    if (mode !== 'splash') return;
    const i = index; const flavour = FLAVOURS[i]; const { box, film } = pictureOf(flavour);
    if (film) film.pause();
    picks.forEach((p, n) => p.classList.toggle('is-gone', n === i && lively()));
    if (!lively()) { pics.style.visibility = ''; showOnly(null); } else {
      setMode('moving');
      const { ledge, picture: goal, size } = places(i);
      Object.assign(juice[i], { s: 0, v: 0, push: 0, on: false });
      const home = fly(i, goal, { ...ledge, lean: 0 }, size, 640);
      await finished(box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'forwards' }));
      pics.style.visibility = ''; showOnly(null); box.getAnimations().forEach((a) => a.cancel());
      await home;
      picks[i].classList.remove('is-gone');
      rest(i);
      requestAnimationFrame(() => { flyer.style.visibility = ''; });
    }
    setMode('lineup');
    rewind(flavour);
    swing(i, lean8(i));                                                          // it has just been put down
    if (viaKey) picks[i].focus({ preventScroll: true });
  }

  // --- from picture to picture ---
  let turn = 0;
  function goTo(next) {
    if (mode !== 'splash' || next === index || next < 0) return;
    const token = ++turn; const flavour = FLAVOURS[next];
    index = next;
    root.dataset.flavour = flavour;
    describe(flavour);
    const pic = pictureOf(flavour);
    first(flavour);
    filmOf(flavour);
    Promise.race([pic.ready, wait(1500)]).then(() => {
      if (token !== turn || mode !== 'splash') return;
      if (!lively()) { showOnly(flavour); neighbours(); return; }
      pic.box.style.zIndex = '2';
      pic.box.style.transformOrigin = '50% 50%';
      pic.box.classList.add('is-on');
      pic.box.animate([{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      finished(pic.box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })).then(() => { if (token === turn) { showOnly(flavour); FLAVOURS.forEach((f) => { if (f !== flavour) rewind(f); }); neighbours(); } });
    });
  }
  const go = (step) => goTo((index + step + 4) % 4);

  // --- the large view of a card ---
  let lightbox = null;
  function openLarge(card) {
    if (!lightbox) {
      lightbox = document.createElement('dialog');
      lightbox.className = 'pk-box';
      lightbox.innerHTML = '<button type="button" class="pk-box__close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><img alt="">';
      lightbox.addEventListener('click', () => lightbox.close());
      document.body.appendChild(lightbox);
    }
    lightbox.querySelector('button').setAttribute('aria-label', label('om.close'));
    const large = lightbox.querySelector('img');
    large.removeAttribute('src');
    large.src = card.dataset.src;
    large.alt = card.getAttribute('aria-label');
    lightbox.setAttribute('aria-label', large.alt);
    lightbox.showModal();
  }
  cards.forEach((card) => card.addEventListener('click', () => openLarge(card)));

  // the film runs only while the stage is on the screen
  if ('IntersectionObserver' in window) new IntersectionObserver((entries) => { seen = entries[entries.length - 1].isIntersecting; roll(); }, { threshold: 0.15 }).observe(stage); else seen = true;
  document.addEventListener('visibilitychange', roll);
  window.addEventListener('resize', layCards);
  // from phone to computer width or back: the other cut of the film
  phone.addEventListener('change', () => { FLAVOURS.forEach((f) => dropFilm(picture[f])); if (mode === 'splash') { filmOf(FLAVOURS[index]); roll(); } });

  // --- wiring ---
  const disarm = () => picks.forEach((p) => p.classList.remove('is-armed'));
  let pointer = 'mouse';
  $('.pk__lineup').addEventListener('pointerdown', (event) => { pointer = event.pointerType || 'mouse'; });
  picks.forEach((pick, i) => {
    let intent = 0;                            // a short pause, so sweeping across the row does not fetch all four pictures
    pick.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || mode !== 'lineup') return;
      intent = setTimeout(() => prepare(i), 90);
      // coming in from the left pushes the juice to the right
      const box = pick.getBoundingClientRect();
      const side = event.clientX < box.left + CUT.x * box.width ? 1 : -1;
      swing(i, 9.5 * side); rock(i, side, 2.6);
    });
    pick.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse' && mode === 'lineup') swing(i, Math.max(-1.6, Math.min(1.6, event.movementX * 0.09))); });
    pick.addEventListener('pointerleave', () => clearTimeout(intent));
    pick.addEventListener('focus', () => { if (mode === 'lineup') prepare(i); });
    pick.addEventListener('click', (event) => {
      if (event.detail !== 0 && pointer !== 'mouse' && !pick.classList.contains('is-armed')) {
        disarm(); pick.classList.add('is-armed'); swing(i, 11); rock(i, 1, 3.4); prepare(i);
        return;
      }
      enter(i, event.detail === 0);
    });
  });
  document.addEventListener('pointerdown', (event) => { if (!event.target.closest || !event.target.closest('.pk__pick')) disarm(); });
  $('.pk__arrow--prev').addEventListener('click', () => go(-1));
  $('.pk__arrow--next').addEventListener('click', () => go(1));
  back.addEventListener('click', (event) => leave(event.detail === 0));
  segs.forEach((seg) => seg.addEventListener('click', () => goTo(FLAVOURS.indexOf(seg.dataset.flavour))));

  let swipe = null;                            // a sideways swipe changes flavour; vertical movement still scrolls the page
  stage.addEventListener('touchstart', (event) => { swipe = mode === 'splash' && event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; }, { passive: true });
  stage.addEventListener('touchend', (event) => {
    if (!swipe) return;
    const dx = event.changedTouches[0].clientX - swipe.x; const dy = event.changedTouches[0].clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Escape'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || mode !== 'splash') return;
    const box = stage.getBoundingClientRect();
    if (box.bottom < 80 || box.top > window.innerHeight - 80) return;
    if (event.target && event.target.closest && event.target.closest('input, textarea, select, [contenteditable], model-viewer, video, dialog')) return;
    event.preventDefault();
    if (event.key === 'Escape') leave(true); else go(event.key === 'ArrowRight' ? 1 : -1);
  });

  // --- the line-up rises into place when it first comes into view; then the juice sheets are fetched, one after the other ---
  if (lively()) {
    root.classList.add('pk--pre');
    whenNear(stage, '-25% 0px', () => {
      picks.forEach((pick, i) => { pick.style.transitionDelay = `${i * 80}ms`; bottle(i).style.transitionDelay = `${i * 80}ms`; });
      root.classList.add('pk--rise');
      root.classList.remove('pk--pre');
      setTimeout(() => { root.classList.remove('pk--rise'); picks.forEach((pick, i) => { pick.style.transitionDelay = ''; bottle(i).style.transitionDelay = ''; }); }, 1200);
      if (!saveData) setTimeout(() => FLAVOURS.reduce((queue, f) => queue.then(() => sheet(f).loaded), Promise.resolve()), 300);
    });
  }
})();
