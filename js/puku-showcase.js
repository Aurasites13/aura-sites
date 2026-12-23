// --- homepage: the PUKU flavour showcase (#one-model) ---
// The section opens as a line-up of the four bottles standing on a stone ledge. Hovering lifts one (on a phone the first tap does, the
// second tap chooses), tints the wall behind it and gets everything for it ready. Choosing it: one GSAP timeline hops it up, flies it
// over an arc and drops it into the crown while the splash fades in and the others drop away, then it hands over to that flavour's splash
// view. Three layers, back to front: the splash plate, the flying bottle, the splash's front lip (its own layer above the bottle, so the
// bottle arrives behind it). The lip is a second copy of the plate cut to the lip's shape, so over a finished plate it changes nothing
// until a bottle is behind it. The flying bottle is one canvas that mixes the line-up picture into the splash picture on the way, from
// images decoded before the jump starts. In the splash view the bottle is a looping video: Blender renders of the bottle turning (18 degrees either way, 12 s there
// and back, 30 fps) standing in front of its own splash plate, so the glass bends the real splash. The video's first frame is its poster,
// which is all that reduced motion and Data Saver ever show. Arrows, the track, swipes and the left/right keys switch flavour; "All
// flavours" runs the same jump backwards. Nothing for the splash views is downloaded until a bottle is hovered or chosen; the next
// flavour's video is fetched only when the browser is idle and Data Saver is off. Add #debug to the address for a frame counter.
(function () {
  const root = document.getElementById('one-model');
  if (!root || !root.classList.contains('pk')) return;

  const FLAVOURS = ['yuzu', 'ume', 'kyoho', 'muscat'];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const label = (key) => (window.AuraI18n ? window.AuraI18n.t(key) : key);
  const $ = (selector, scope) => (scope || root).querySelector(selector);

  const frame = $('.pk__frame');
  const stage = $('#pk-stage');
  const lineup = $('.pk__lineup');
  const picks = Array.from(root.querySelectorAll('.pk__pick'));
  const segs = Array.from(root.querySelectorAll('.pk__seg'));
  const track = $('.pk__track');
  const textEl = $('#pk-text');
  const nameEl = $('#pk-name');
  const [nameShown, nameSpoken] = nameEl.children;    // capitals to look at, the name in the page's language to hear
  const jaEl = $('#pk-ja');
  const tasteEl = $('#pk-taste');
  const numEl = $('#pk-num');
  const thumbs = Array.from(root.querySelectorAll('.pk__thumb'));
  // on phones and tablets the proof row sits under the section, so the section itself stays one screen tall
  const proof = $('#pk-proof');
  const compact = window.matchMedia('(max-width: 1099px)');
  const placeProof = () => { if (compact.matches) root.after(proof); else stage.after(proof); };
  placeProof();
  if (compact.addEventListener) compact.addEventListener('change', placeProof);

  // one video per flavour and size: 1920 px wide for screens above 460 px, a 1080 px strip round the crown for phones
  const phone = window.matchMedia('(max-width: 460px)');
  const size = () => (phone.matches ? 'sm' : 'lg');
  const FADE_MS = 600;
  const QUICK = 'cubic-bezier(0.1, 0.6, 0.3, 1)';          // a fade that shows from its first frame
  // GSAP and its MotionPathPlugin come from cdnjs; if they did not arrive, choosing a bottle simply switches view
  const gsap = window.gsap && window.MotionPathPlugin ? window.gsap : null;
  if (gsap) gsap.registerPlugin(window.MotionPathPlugin);
  const still = () => reduced.matches || !gsap;
  // where the upright line-up cut-out has to land to cover the bottle in the video's first frame (measured against the renders, in the
  // 2560 px plate's own pixels): its foot, its scale (plate px per cut-out px at the 430 px width) and its lean
  const LANDING = { x: 1242, y: 1279.5, scale: 0.8328, angle: 7.88 };
  const saveData = !!(navigator.connection && navigator.connection.saveData);

  const pad = (n) => String(n).padStart(2, '0');
  const plateBase = (flavour) => `/assets/3d/puku/splash_${flavour}`;
  const posterUrl = (flavour) => `/assets/3d/puku/puku_poster_${flavour}-${size()}.webp`;
  const videoUrl = (flavour) => `/assets/3d/puku/puku_turn_${flavour}-${size()}.mp4`;
  // the poster has a headline painted on it, so the English page has its own
  const english = document.documentElement.lang === 'en';
  const proofUrl = (kind, flavour) => `/assets/3d/puku/puku_proof_${kind}_${flavour}${kind === 'poster' && english ? '_en' : ''}.webp`;

  let index = 0;                 // the flavour on show (or about to be)
  let mode = 'lineup';           // lineup | fly-in | splash | fly-out
  let visible = false;
  let direction = 1;
  let holding = false;           // the video waits on its first frame until the flying bottle has handed over to it
  let busy = false;              // a jump is running
  const setMode = (value) => { mode = value; root.dataset.mode = value; syncPlayback(); };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const decoded = (img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve());

  const wall = $('.pk__wall');
  // its photo is a large one, a long way down the page: fetched when the section is about a screen away
  const hangWall = () => wall.querySelectorAll('[data-srcset], [data-src]').forEach((el) => {
    if (el.dataset.srcset) el.srcset = el.dataset.srcset;
    if (el.dataset.src) el.src = el.dataset.src;
    delete el.dataset.srcset;
    delete el.dataset.src;
  });
  if ('IntersectionObserver' in window) {
    const coming = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      coming.disconnect();
      hangWall();
    }, { rootMargin: `${window.innerHeight}px 0px` });
    coming.observe(root);
  } else hangWall();
  const meta = $('#pk-meta');
  const hint = $('.pk__hint');
  const arrows = Array.from(root.querySelectorAll('.pk__arrow'));
  const tint = document.createElement('div');
  tint.className = 'pk__tint';
  tint.setAttribute('aria-hidden', 'true');
  root.prepend(tint);
  // the front lips of the splashes live above the flying bottle: a layer laid out exactly like the plate's, holding only those
  const front = document.createElement('div');
  front.className = 'pk__world pk__world--front';
  front.setAttribute('aria-hidden', 'true');
  const lips = document.createElement('div');
  lips.className = 'pk__front';
  front.appendChild(lips);
  stage.appendChild(front);
  // change the section's colours by laying the old background over the new one and fading it away
  function retheme(change) {
    if (reduced.matches) { change(); return; }
    const before = getComputedStyle(root).backgroundImage;
    tint.getAnimations().forEach((a) => a.cancel());
    change();
    tint.style.backgroundImage = before;
    tint.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: QUICK });
  }

  // --- one scene per flavour: the plain plate (the flying bottle lands on it), a glow, the landing box and the video, which is the whole
  //     splash picture again with the bottle in it. The four scenes are the same composition, so they stack and cross-fade. ---
  const scenes = { yuzu: frame.querySelector('.pk__scene') };
  // a plate that fails to arrive (a dropped connection) falls back to the small JPEG, so the background never goes missing
  const guard = (img, flavour) => {
    const retry = () => { if (!img.dataset.retried) { img.dataset.retried = '1'; img.parentElement.querySelectorAll('source').forEach((s) => s.remove()); img.classList.add('is-whole'); img.src = `${plateBase(flavour)}-1000.jpg`; } };
    img.addEventListener('error', retry);
    if (img.complete && img.naturalWidth === 0) retry();
  };
  guard(scenes.yuzu.querySelector('.pk__plate img'), 'yuzu');
  const videoOf = (flavour) => scenes[flavour] && scenes[flavour].querySelector('.pk__video');
  // the video says what the picture shows, for screen readers (the section's heading and the label already say the rest)
  function describe(flavour) {
    const video = videoOf(flavour);
    if (video) video.setAttribute('aria-label', `${label('om.altBottle')} ${label('om.' + flavour)}`);
  }
  describe('yuzu');

  function ensureScene(flavour) {
    if (scenes[flavour]) return scenes[flavour];
    const base = plateBase(flavour);
    const scene = document.createElement('div');
    scene.className = 'pk__scene';
    scene.dataset.flavour = flavour;
    scene.setAttribute('aria-hidden', 'true');

    const picture = document.createElement('picture');
    picture.className = 'pk__plate';
    picture.setAttribute('aria-hidden', 'true');
    const narrow = document.createElement('source');
    narrow.media = '(max-width: 460px)';
    narrow.type = 'image/webp';
    narrow.srcset = `${base}-phone.webp`;
    const source = document.createElement('source');
    source.type = 'image/webp';
    source.srcset = `${base}-800.webp 800w, ${base}-1600.webp 1600w, ${base}-2560.webp 2560w`;
    source.sizes = '(max-width: 699px) 1240px, clamp(1180px, 100vw, 1500px)';
    const img = document.createElement('img');
    img.src = `${base}-1000.jpg`;
    img.width = 1000; img.height = 563; img.alt = ''; img.decoding = 'async';
    picture.append(narrow, source, img);
    guard(img, flavour);

    const glow = document.createElement('div');
    glow.className = 'pk__glow';
    glow.setAttribute('aria-hidden', 'true');

    const bottle = document.createElement('div');
    bottle.className = 'pk__bottle';
    bottle.setAttribute('aria-hidden', 'true');

    const video = document.createElement('video');
    video.className = 'pk__video';
    video.setAttribute('role', 'img');

    scene.append(picture, glow, bottle, video);
    frame.appendChild(scene);
    scenes[flavour] = scene;
    describe(flavour);
    return scene;
  }
  // what every video element needs, whether it came from the page or from here
  function tuneVideo(video) {
    video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
    video.disablePictureInPicture = true; video.disableRemotePlayback = true;
    video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'false');
    video.setAttribute('tabindex', '-1'); video.preload = 'none';
    if (video.dataset.tuned) return;
    video.dataset.tuned = '1';
    video.addEventListener('playing', () => {
      const show = () => { if (!video.paused) video.classList.add('is-live'); };
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(show); else show();
      preloadAfter(video);
    });
  }
  tuneVideo(videoOf('yuzu'));

  // a picture is only swapped in once it has arrived (and been decoded), so a switch never shows a gap
  const arrived = {};
  function picture(src) {
    if (!arrived[src]) {
      arrived[src] = new Promise((resolve) => {
        const img = new Image();
        img.onload = () => (img.decode ? img.decode().catch(() => {}).then(resolve) : resolve());
        img.onerror = () => resolve();
        img.src = src;
      });
    }
    return arrived[src];
  }
  // the video's first frame as a picture, lying under the video: on screen from the moment the scene is, whatever the video is doing
  function firstFrame(flavour) {
    const scene = ensureScene(flavour);
    let img = scene.querySelector('.pk__still img');
    if (img) return img;
    const holder = document.createElement('picture');
    holder.className = 'pk__still';
    holder.setAttribute('aria-hidden', 'true');
    const narrow = document.createElement('source');
    narrow.media = '(max-width: 460px)';
    narrow.srcset = `/assets/3d/puku/puku_poster_${flavour}-sm.webp`;
    img = document.createElement('img');
    img.alt = ''; img.decoding = 'async';
    holder.append(narrow, img);
    scene.insertBefore(holder, videoOf(flavour));
    img.src = `/assets/3d/puku/puku_poster_${flavour}-lg.webp`;
    return img;
  }
  // all four plates and first frames, as soon as the splash view opens, so that a switch never waits for a picture
  const loadStills = () => FLAVOURS.forEach((flavour) => { sceneReady(flavour); });
  const readyScenes = {};
  function sceneReady(flavour) {
    if (readyScenes[flavour]) return readyScenes[flavour];
    const scene = ensureScene(flavour);
    const video = videoOf(flavour);
    tuneVideo(video);
    if (video.getAttribute('poster') !== posterUrl(flavour)) video.setAttribute('poster', posterUrl(flavour));
    const first = firstFrame(flavour);
    // the first scene is in the page's HTML with lazy images: ask for them now
    scene.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
    const plate = scene.querySelector('.pk__plate img');
    const plateDone = plate.complete && plate.naturalWidth
      ? (plate.decode ? plate.decode().catch(() => {}) : Promise.resolve())
      : new Promise((resolve) => { plate.addEventListener('load', resolve, { once: true }); plate.addEventListener('error', resolve, { once: true }); });
    readyScenes[flavour] = Promise.all([plateDone, decoded(first)]);
    return readyScenes[flavour];
  }

  // The two things the jump lands on: the bottle of the video's first frame (in the flavour's scene, under the flying bottle) and the
  // splash's front lip (above it). The lip is the plate and its glow once more, masked to the lip's shape.
  const lipShape = (flavour) => `/assets/3d/puku/puku_lip_${flavour}-${size()}.webp`;
  function landing(flavour) {
    const scene = ensureScene(flavour);
    let land = scene.querySelector('.pk__land');
    if (!land) {
      land = document.createElement('img');
      land.className = 'pk__land';
      land.alt = '';
      land.setAttribute('aria-hidden', 'true');
      scene.appendChild(land);
    }
    const src = `/assets/3d/puku/puku_land_${flavour}-${size()}.webp`;
    if (land.getAttribute('src') !== src) land.src = src;
    let lip = lips.querySelector(`[data-flavour="${flavour}"]`);
    if (!lip) {
      lip = document.createElement('div');
      lip.className = 'pk__lip';
      lip.dataset.flavour = flavour;
      lip.append(scene.querySelector('.pk__plate').cloneNode(true), scene.querySelector('.pk__glow').cloneNode(true));
      lip.querySelector('img').loading = 'eager';
      guard(lip.querySelector('img'), flavour);
      lips.appendChild(lip);
    }
    const mask = `url(${lipShape(flavour)})`;
    if (lip.style.maskImage !== mask && lip.dataset.mask !== mask) { lip.dataset.mask = mask; lip.style.webkitMaskImage = mask; lip.style.maskImage = mask; }
    return [land, lip];
  }

  // --- the videos: the chosen flavour's file streams; once it plays, the next and previous are fetched whole, so a switch starts at once ---
  const videoReady = {};
  const fetching = {};
  const wanted = () => !(reduced.matches || saveData);
  function prepareVideo(flavour) {
    if (!wanted()) return Promise.resolve(false);
    if (videoReady[flavour]) return videoReady[flavour];
    if (fetching[flavour]) { fetching[flavour].abort(); delete fetching[flavour]; }     // needed now: stream it instead
    ensureScene(flavour);
    const video = videoOf(flavour);
    tuneVideo(video);
    videoReady[flavour] = new Promise((resolve) => {
      let finished = false;
      const done = (ok) => { if (finished) return; finished = true; clearTimeout(timer); resolve(ok); };
      const timer = setTimeout(() => done(video.readyState >= 3), 4000);       // slow connection: carry on with what there is
      video.addEventListener('canplaythrough', () => done(true), { once: true });
      video.addEventListener('error', () => { delete videoReady[flavour]; done(false); }, { once: true });
      video.preload = 'auto';
      video.src = videoUrl(flavour);
      video.load();
    });
    return videoReady[flavour];
  }
  function preloadVideo(flavour) {
    if (!wanted() || videoReady[flavour] || fetching[flavour] || !window.fetch || !window.AbortController) return Promise.resolve();
    const control = new AbortController();
    fetching[flavour] = control;
    return fetch(videoUrl(flavour), { signal: control.signal })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(response.status))))
      .then((file) => {
        delete fetching[flavour];
        if (mode !== 'splash' || videoReady[flavour]) return;
        ensureScene(flavour);
        const video = videoOf(flavour);
        tuneVideo(video);
        video.dataset.blob = URL.createObjectURL(file);
        video.preload = 'auto';
        video.src = video.dataset.blob;
        video.load();
        videoReady[flavour] = Promise.resolve(true);
      })
      .catch(() => { if (fetching[flavour] === control) delete fetching[flavour]; });
  }
  // once the flavour on show is running and has enough in hand, fetch its two neighbours
  function preloadAfter(video) {
    const flavour = FLAVOURS[index];
    if (mode !== 'splash' || video !== videoOf(flavour)) return;
    let done = false;
    const go = () => {
      if (done || mode !== 'splash' || FLAVOURS[index] !== flavour) return;
      done = true;
      // one after the other: the one in the direction of travel gets the whole line first
      preloadVideo(neighbour(index, direction)).then(() => { if (FLAVOURS[index] === flavour && mode === 'splash') preloadVideo(neighbour(index, -direction)); });
    };
    if (video.readyState >= 4) go(); else { video.addEventListener('canplaythrough', go, { once: true }); setTimeout(go, 4000); }
  }
  function playWhenReady(flavour) {
    const video = videoOf(flavour);
    if (video && video.getAttribute('src') && video.readyState < 3) video.addEventListener('canplay', () => { if (FLAVOURS[index] === flavour) syncPlayback(); }, { once: true });
  }
  function rewind(flavour) {
    const video = videoOf(flavour);
    if (video && video.getAttribute('src') && video.currentTime > 0) { try { video.currentTime = 0; } catch (e) { /* not loaded yet */ } }
  }
  function startVideo(flavour) {
    const video = videoOf(flavour);
    if (!video || !video.getAttribute('src')) return;
    rewind(flavour);
    if (visible && !document.hidden) { const attempt = video.play(); if (attempt && attempt.catch) attempt.catch(() => {}); }
    playWhenReady(flavour);
  }
  // the video of the flavour on show (and one that is still fading out) plays while the section is on screen in the splash view, nothing else does
  function syncPlayback() {
    FLAVOURS.forEach((flavour) => {
      const video = videoOf(flavour);
      if (!video || !video.getAttribute('src')) return;
      const shown = flavour === FLAVOURS[index] || (scenes[flavour] && scenes[flavour].classList.contains('was-on'));
      if (!shown) { if (!video.paused) video.pause(); video.classList.remove('is-live'); return; }
      if (mode === 'splash' && !holding && visible && !document.hidden) { if (video.paused) { const attempt = video.play(); if (attempt && attempt.catch) attempt.catch(() => {}); } } else if (!video.paused) video.pause();
    });
  }
  function release(flavour) {
    const video = videoOf(flavour);
    delete videoReady[flavour];
    if (fetching[flavour]) { fetching[flavour].abort(); delete fetching[flavour]; }
    if (!video || !video.getAttribute('src')) return;
    video.pause();
    video.classList.remove('is-live');
    video.removeAttribute('src');
    video.load();                      // lets go of the decoder and the buffered file
    if (video.dataset.blob) { URL.revokeObjectURL(video.dataset.blob); delete video.dataset.blob; }
  }
  const neighbour = (from, step) => FLAVOURS[(from + step + FLAVOURS.length) % FLAVOURS.length];
  // --- the flavour label and the proof thumbnails follow the flavour ---
  function writeMeta(flavour) {
    const n = FLAVOURS.indexOf(flavour);
    [[nameShown, 'om.en_'], [nameSpoken, 'om.'], [jaEl, 'om.ja_'], [tasteEl, 'om.taste_']].forEach(([el, key]) => { el.textContent = label(key + flavour); el.setAttribute('data-i18n', key + flavour); });
    numEl.textContent = `${pad(n + 1)} / ${pad(FLAVOURS.length)}`;
    track.style.setProperty('--n', String(n + 1));
    segs.forEach((seg) => seg.setAttribute('aria-pressed', String(seg.dataset.flavour === flavour)));
  }
  function setMeta(flavour, animate) {
    if (!animate || reduced.matches) { writeMeta(flavour); return; }
    textEl.classList.add('is-out');
    setTimeout(() => {
      writeMeta(flavour);
      textEl.classList.add('is-pre');
      textEl.classList.remove('is-out');
      void textEl.offsetWidth;
      textEl.classList.remove('is-pre');
    }, 220);
  }
  function setProof(flavour) {
    const name = label('om.' + flavour);
    thumbs.forEach((img) => {
      const kind = img.dataset.kind;
      if (kind === 'life') return;
      img.src = proofUrl(kind, flavour);
      img.alt = `${label({ story: 'om.altStory', shop: 'om.altShop', poster: 'om.altPoster' }[kind])} ${name}`;
      img.removeAttribute('data-i18n-alt');
    });
  }
  function markScenes(flavour) {
    FLAVOURS.forEach((f) => {
      const el = scenes[f];
      if (!el) return;
      if (f === flavour) { el.classList.remove('was-on'); el.classList.add('is-on'); } else if (el.classList.contains('is-on')) { el.classList.remove('is-on'); el.classList.add('was-on'); } else el.classList.remove('was-on');
      el.setAttribute('aria-hidden', String(f !== flavour));
    });
  }

  // --- switching inside the splash view ---
  let showToken = 0;
  function show(next, step) {
    const flavour = FLAVOURS[next];
    const token = ++showToken;
    direction = step || direction;
    retheme(() => { root.dataset.flavour = flavour; });
    setMeta(flavour, true);
    setProof(flavour);
    // the new scene fades in now, with its first frame as a picture (or, on a very slow line, a blurred stand-in until that arrives);
    // its video fades in over it as soon as it can play
    sceneReady(flavour);
    markScenes(flavour);
    prepareVideo(flavour);
    startVideo(flavour);
    syncPlayback();
    // the scene left behind keeps playing while it fades; after that only this flavour and its two neighbours keep their files
    setTimeout(() => {
      if (token !== showToken) return;
      FLAVOURS.forEach((f) => scenes[f] && scenes[f].classList.remove('was-on'));
      syncPlayback();
      const keep = [flavour, neighbour(next, 1), neighbour(next, -1)];
      FLAVOURS.forEach((f) => { if (!keep.includes(f)) release(f); });
    }, FADE_MS + 150);
    // if it was already running (switching straight back), 'playing' does not fire again
    const video = videoOf(flavour);
    if (video && !video.paused) preloadAfter(video);
  }
  function go(step) {
    if (mode !== 'splash' || holding || busy) return;
    index = (index + step + FLAVOURS.length) % FLAVOURS.length;
    show(index, step);
  }
  function goTo(flavour) {
    const next = FLAVOURS.indexOf(flavour);
    if (mode !== 'splash' || holding || busy || next < 0 || next === index) return;
    const forward = (next - index + FLAVOURS.length) % FLAVOURS.length <= FLAVOURS.length / 2;
    index = next;
    show(index, forward ? 1 : -1);
  }

  // --- the line-up: getting ready ---
  // Everything the jump draws is fetched and decoded as soon as a bottle is pointed at, focused or lifted by a first tap: the splash plate,
  // the stills it lands on, and both pictures of the bottle (as bitmaps). Nothing is decoded or swapped while it is in the air.
  const bitmaps = {};
  const loaded = (img) => { img.loading = 'eager'; return decoded(img); };
  const bitmapOf = (img) => (window.createImageBitmap ? window.createImageBitmap(img).catch(() => img) : Promise.resolve(img));
  function pictures(i) {
    const flavour = FLAVOURS[i];
    const [land, lip] = landing(flavour);
    const line = picks[i].querySelector('.pk__pimg');
    const key = `${flavour} ${size()} ${line.currentSrc || line.src}`;
    if (!bitmaps[key]) {
      bitmaps[key] = Promise.all([loaded(line), loaded(land), picture(lipShape(flavour)), loaded(lip.querySelector('img'))])
        .then(() => Promise.all([bitmapOf(line), bitmapOf(land)]))
        .then(([a, b]) => ({ line: a, land: b }));
    }
    return bitmaps[key];
  }
  function prepare(i) {
    const flavour = FLAVOURS[i];
    ensureScene(flavour);
    const ready = Promise.all([
      pictures(i),
      sceneReady(flavour).then(() => decoded(scenes[flavour].querySelector('.pk__plate img')))
    ]);
    // only the bottle being pointed at is buffering: pointing at another one stops the last one's download
    if (mode === 'lineup') FLAVOURS.forEach((f) => { if (f !== flavour) release(f); });
    prepareVideo(flavour);
    if (mode === 'lineup' && !still()) warm(i, ready);
    return ready.then(([art]) => art);
  }
  // draw the flying bottle and the splash once, all but invisibly, so the graphics card already holds them when the jump starts
  let warmed = -1;
  function warm(i, ready) {
    warmed = i;
    ready.then(([art]) => {
      if (warmed !== i || mode !== 'lineup' || busy) return;
      markScenes(FLAVOURS[i]);
      const g = geometry(i);
      shape(g);
      draw(art, g, 0.5);
      gsap.set(flyer, { x: g.foot.x, y: g.foot.y, opacity: 0.001, visibility: 'visible' });
      frame.style.opacity = '0.001';
      lips.querySelectorAll('.pk__lip').forEach((lip) => { lip.style.opacity = lip.dataset.flavour === FLAVOURS[i] ? '0.001' : ''; });
    });
  }
  function cool() {
    if (busy || mode !== 'lineup') return;
    warmed = -1;
    flyer.style.visibility = '';
    frame.style.opacity = '';
    lips.querySelectorAll('.pk__lip').forEach((lip) => { lip.style.opacity = ''; });
  }
  function disarm() { picks.forEach((p) => p.classList.remove('is-armed')); }
  function arm(i) {
    disarm();
    picks[i].classList.add('is-armed');
    prepare(i);
  }

  // --- the flying bottle: a canvas in a zero-size carrier. The carrier travels the path; the canvas hops, grows and leans. ---
  const flyer = document.createElement('div');
  flyer.className = 'pk__flyer';
  flyer.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  canvas.className = 'pk__fly';
  flyer.appendChild(canvas);
  stage.appendChild(flyer);
  const pen = canvas.getContext('2d');
  const numberVar = (name) => parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;
  const CUT = { w: 430, h: 1016 };                  // the line-up picture's size, which the canvas is drawn in

  // where the bottle stands, where it lands (both as the foot's position in the stage) and how big it is at each end
  function geometry(i) {
    const pick = picks[i];
    const fx = numberVar('--bpxf');
    const fy = numberVar('--bpyf');
    const box = stage.getBoundingClientRect();
    const plate = frame.getBoundingClientRect();
    const u = plate.width / 2560;
    const width = LANDING.scale * u * CUT.w;
    const land = landing(FLAVOURS[i])[0].getBoundingClientRect();       // not offsetLeft: those are rounded to whole pixels
    return {
      fx, fy, width, height: (width * CUT.h) / CUT.w,
      foot: { x: pick.offsetLeft + fx * pick.offsetWidth, y: pick.offsetTop + fy * pick.offsetHeight },
      landed: { x: plate.left - box.left + LANDING.x * u, y: plate.top - box.top + LANDING.y * u },
      small: pick.offsetWidth / width,
      tall: pick.offsetHeight,
      still: { x: (land.left - plate.left) / u, y: (land.top - plate.top) / u, w: land.width / u, h: land.height / u }    // in plate px
    };
  }
  function shape(g) {
    const pixels = Math.round(Math.min(CUT.w, g.width * (window.devicePixelRatio || 1)));
    const rows = Math.round((pixels * CUT.h) / CUT.w);
    if (canvas.width !== pixels || canvas.height !== rows) { canvas.width = pixels; canvas.height = rows; }
    Object.assign(canvas.style, {
      width: `${g.width}px`, height: `${g.height}px`, left: `${-g.fx * g.width}px`, top: `${-g.fy * g.height}px`,
      transformOrigin: `${g.fx * 100}% ${g.fy * 100}%`
    });
  }
  // mix 0 is the line-up picture, 1 the splash one (laid back upright onto the line-up picture); "lighter" adds the two shares exactly
  function draw(art, g, mix) {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.globalCompositeOperation = 'source-over';
    pen.clearRect(0, 0, canvas.width, canvas.height);
    if (mix < 1) { pen.globalAlpha = 1 - mix; pen.drawImage(art.line, 0, 0, canvas.width, canvas.height); }
    if (mix > 0) {
      const k = canvas.width / CUT.w;
      pen.globalCompositeOperation = 'lighter';
      pen.globalAlpha = mix;
      pen.setTransform(k, 0, 0, k, 0, 0);
      pen.translate(g.fx * CUT.w, g.fy * CUT.h);
      pen.rotate((-LANDING.angle * Math.PI) / 180);
      pen.scale(1 / LANDING.scale, 1 / LANDING.scale);
      pen.translate(-LANDING.x, -LANDING.y);
      pen.drawImage(art.land, g.still.x, g.still.y, g.still.w, g.still.h);
    }
    pen.globalAlpha = 1;
  }

  // The shape of the flight: the foot's curve from the ledge to the crown, arriving straight down. "high" is the height of its two control
  // points; the bottle is a little bigger at the top of the arc than on the ledge and reaches full size only as it comes down.
  function arc(g, from, to, high) {
    const path = [from, { x: from.x + (to.x - from.x) * 0.2, y: high }, { x: to.x, y: high }, to];
    const points = [];
    let length = 0;
    for (let n = 0; n <= 48; n += 1) {
      const t = n / 48; const r = 1 - t;
      const share = [r * r * r, 3 * r * r * t, 3 * r * t * t, t * t * t];
      const at = { x: 0, y: 0 };
      share.forEach((w, k) => { at.x += w * path[k].x; at.y += w * path[k].y; });
      if (n) length += Math.hypot(at.x - points[n - 1].x, at.y - points[n - 1].y);
      at.length = length;
      points.push(at);
    }
    const top = points.reduce((best, p) => (p.y < best.y ? p : best), points[0]);
    const apex = Math.min(0.9, Math.max(0.1, top.length / length));      // how far along the path the highest point is
    const swell = Math.min(1, g.small + 0.04);
    const scale = (p) => (p < apex ? g.small + ((swell - g.small) * p) / apex : swell + ((1 - swell) * (p - apex)) / (1 - apex));
    // the room left above the cap at its closest
    const room = Math.min(...points.map((p) => p.y - g.fy * g.height * scale(p.length / length)));
    return { path, scale, room };
  }
  // as high as the bottle can go with its cap still inside the stage, so that what follows is a real drop
  function flightPath(g, from, to) {
    let low = from.y - g.height; let high = from.y;
    for (let n = 0; n < 14; n += 1) {
      const middle = (low + high) / 2;
      if (arc(g, from, to, middle).room >= 6) high = middle; else low = middle;
    }
    return arc(g, from, to, high);
  }

  // The whole jump, about 0.95 s, on one timeline: a small hop, an arc, then a drop into the crown with a soft landing (growing and
  // leaning on the way) while the bottle's picture and the background change over. "stand" is how the chosen bottle looks in the line-up
  // at the start.
  const others = (i) => picks.filter((p, n) => n !== i);
  const part = (i, name) => picks[i].querySelector(name);
  const GO = 0.08;                           // the arc starts before the hop has finished, so it never stands still between the two
  const FLIGHT = 0.86;
  const LANDED = GO + FLIGHT;
  const DISSOLVE = 0.12;
  const SOLID = 0.44;                        // by now the plate is fully in, and the lip layer can follow
  function buildFlight(i, art, stand) {
    const g = geometry(i);
    shape(g);
    const lip = landing(FLAVOURS[i])[1];
    const from = { x: g.foot.x, y: g.foot.y + stand.y };
    const route = flightPath(g, from, g.landed);
    const way = { p: 0 };                    // how far along the path, on the same ease as the path itself
    const mix = { v: 0 };
    gsap.set(canvas, { y: 0, scale: g.small, rotation: 0 });
    const tl = gsap.timeline();
    tl.set(flyer, { visibility: 'visible', opacity: 1, x: from.x, y: from.y }, 0)
      .set(part(i, '.pk__pimg'), { visibility: 'hidden' }, 0)
      .fromTo(canvas, { y: 0 }, { y: -g.tall * 0.07, duration: 0.2, ease: 'power2.out' }, 0)
      .to(canvas, { y: 0, duration: 0.5, ease: 'sine.inOut' }, 0.2)
      .to(flyer, { motionPath: { path: route.path, type: 'cubic' }, duration: FLIGHT, ease: 'power3.inOut' }, GO)
      .fromTo(way, { p: 0 }, { p: 1, duration: FLIGHT, ease: 'power3.inOut', onUpdate: () => gsap.set(canvas, { scale: route.scale(way.p), rotation: LANDING.angle * way.p }) }, GO)
      // The splash comes in, front lip and all, while the bottle's two pictures change over. The lip's own layer follows once the splash
      // is solid: it is the same picture, so only where a bottle is behind it does anything change. (Two half-faded copies would stack up
      // and show as a box.)
      .fromTo(mix, { v: 0 }, { v: 1, duration: 0.62, ease: 'sine.inOut', onUpdate: () => draw(art, g, mix.v) }, 0.08)
      .fromTo(frame, { opacity: 0 }, { opacity: 1, duration: SOLID - 0.04, ease: 'sine.inOut' }, 0.04)
      .fromTo(lip, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'sine.inOut' }, SOLID)
      .fromTo(wall, { opacity: 1 }, { opacity: 0, duration: SOLID - 0.06, ease: 'sine.inOut' }, 0.04)
      .fromTo(others(i), { opacity: 1, y: 0 }, { opacity: 0, y: 24, duration: 0.34, stagger: 0.06, ease: 'power2.in' }, 0)
      .fromTo(part(i, '.pk__shade'), { opacity: stand.shade }, { opacity: 0, duration: 0.24, ease: 'sine.out' }, 0)
      .fromTo(part(i, '.pk__contact'), { opacity: stand.contact }, { opacity: 0, duration: 0.18, ease: 'sine.out' }, 0)
      .fromTo(part(i, '.pk__wash'), { opacity: stand.wash }, { opacity: 0, duration: 0.3, ease: 'sine.out' }, 0)
      .fromTo(hint, { opacity: 0.62 }, { opacity: 0, duration: 0.2 }, 0)
      .fromTo(meta, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'sine.out' }, 0.55)
      .fromTo(arrows, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'sine.out' }, 0.6);
    draw(art, g, 0);
    return tl;
  }
  // hand everything back to the style sheet
  function settle(i) {
    gsap.set([frame, wall, meta, hint, ...arrows, ...picks, ...picks.map((p, n) => part(n, '.pk__shade')), part(i, '.pk__contact'), part(i, '.pk__wash')], { clearProps: 'opacity,visibility,transform' });
    gsap.set(part(i, '.pk__pimg'), { clearProps: 'visibility' });
    flyer.style.visibility = '';
  }
  // the pictures, or after a short wait the plain <img> elements (a very slow connection: the jump still happens)
  const artFor = (i) => Promise.race([prepare(i), wait(1200).then(() => ({ line: part(i, '.pk__pimg'), land: landing(FLAVOURS[i])[0] }))]);

  const backButton = $('#pk-back');
  function enter(i, viaKey) {
    if (mode !== 'lineup' || busy) return;
    const flavour = FLAVOURS[i];
    const token = ++showToken;
    index = i; direction = 1;
    ensureScene(flavour);
    markScenes(flavour);
    writeMeta(flavour); setProof(flavour);
    if (still()) {
      disarm();
      sceneReady(flavour);
      root.dataset.flavour = flavour;
      setMode('splash');
      loadStills();
      prepareVideo(flavour);
      startVideo(flavour);
      if (viaKey) backButton.focus({ preventScroll: true });
      return;
    }
    busy = true; holding = true; warmed = -1;
    lips.querySelectorAll('.pk__lip').forEach((other) => { other.style.opacity = ''; });    // another bottle may have been warmed
    const [land, lip] = landing(flavour);
    artFor(i).then((art) => {
      if (token !== showToken) { busy = false; holding = false; return; }
      // how the bottle stands right now (lifted, tinted), read before anything changes
      const lifted = getComputedStyle(part(i, '.pk__pimg')).translate.split(' ');
      const stand = {
        y: parseFloat(lifted[1]) || 0,
        shade: +getComputedStyle(part(i, '.pk__shade')).opacity,
        contact: +getComputedStyle(part(i, '.pk__contact')).opacity,
        wash: +getComputedStyle(part(i, '.pk__wash')).opacity
      };
      root.classList.add('is-jumping');
      disarm();
      rewind(flavour);
      root.dataset.flavour = flavour;                // the new colours are under the wall, which fades away
      setMode('fly-in');
      const jump = gsap.timeline({ onComplete: arrived });
      jump.add(buildFlight(i, art, stand), 0)
        // landed: the video, waiting on its first frame (the same picture), dissolves in underneath, and then the flying bottle and the lip
        // dissolve off it. Nothing moves; the two short dissolves only hide the video being a touch softer than the still layers.
        .to(videoOf(flavour), { opacity: 1, duration: DISSOLVE, ease: 'none' }, LANDED)
        .to([flyer, lip], { opacity: 0, duration: DISSOLVE, ease: 'none' }, LANDED + DISSOLVE)
        .add(() => setMode('splash'), LANDED + 2 * DISSOLVE);
      meter.begin();
      function arrived() {
        meter.end('jump');
        settle(i);
        gsap.set([land, lip, videoOf(flavour)], { clearProps: 'opacity' });
        root.classList.remove('is-jumping');
        busy = false; holding = false;
        if (viaKey) backButton.focus({ preventScroll: true });
        if (token !== showToken || mode !== 'splash') return;
        loadStills();
        prepareVideo(flavour);
        startVideo(flavour);
      }
    });
  }

  function leave(viaKey) {
    if (mode !== 'splash' || holding || busy) return;
    const i = index;
    const flavour = FLAVOURS[i];
    const pick = picks[i];
    const token = ++showToken;
    disarm();
    markScenes(flavour);
    FLAVOURS.forEach((f) => scenes[f] && scenes[f].classList.remove('was-on'));
    if (still()) { finishLeave(pick, viaKey); return; }
    busy = true;
    const [land, lip] = landing(flavour);
    artFor(i).then((art) => {
      if (token !== showToken) { busy = false; return; }
      holding = true; syncPlayback();                  // the video stops where it is
      root.classList.add('is-jumping');
      let flight = null;
      const clock = { at: 1 };
      const home = gsap.timeline({ onComplete: arrived });
      // the turning bottle settles into the video's first frame, then the same jump runs backwards: the bottle lifts out of the crown
      // first, and only then do the lip and the plate fade away as it flies home
      home.fromTo([land, lip], { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, 0)
        .add(() => {
          flight = buildFlight(i, art, { y: 0, shade: 1, contact: 1, wash: 0 });
          flight.pause().progress(1);
          setMode('fly-out');
          land.style.opacity = '0';
        }, 0.12)
        .to(clock, { at: 0, duration: LANDED, ease: 'none', onUpdate: () => flight && flight.progress(clock.at) }, 0.13);
      meter.begin();
      function arrived() {
        meter.end('back');
        flight.kill();
        finishLeave(pick, viaKey);
        settle(i);
        gsap.set([land, lip], { clearProps: 'opacity' });
        holding = false; busy = false;
        void root.offsetWidth;                       // the style sheet's values are in place before transitions come back
        root.classList.remove('is-jumping');
      }
    });
  }
  function finishLeave(pick, viaKey) {
    setMode('lineup');
    if (viaKey) pick.focus({ preventScroll: true });
    FLAVOURS.forEach((f) => release(f));
  }

  // --- #debug in the address: frames per second, and how smooth the last jump was ---
  const meter = { begin() {}, end() {} };
  if (window.location.hash === '#debug') {
    const box = document.createElement('div');
    box.className = 'pk-fps';
    document.body.appendChild(box);
    let last = 0; let frames = 0; let since = 0; let fps = 0; let run = null; let report = 'choose a bottle';
    const tick = (now) => {
      if (last) {
        const gap = now - last;
        frames += 1; since += gap;
        if (run) run.gaps.push(gap);
        if (since >= 500) { fps = Math.round((frames * 1000) / since); frames = 0; since = 0; box.textContent = `${fps} fps\n${report}`; }
      }
      last = now;
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
    meter.begin = () => { run = { gaps: [] }; };
    meter.end = (name) => {
      if (!run || !run.gaps.length) return;
      const gaps = run.gaps.slice().sort((a, b) => a - b);
      const usual = gaps[Math.floor(gaps.length / 2)];
      const late = gaps.filter((g) => g > usual * 1.6).length;
      report = `last ${name}: ${gaps.length} frames, usual ${usual.toFixed(1)} ms\nworst ${gaps[gaps.length - 1].toFixed(1)} ms, late frames ${late}`;
      box.textContent = `${fps} fps\n${report}`;
      run = null;
    };
  }

  // --- the large view of a "made from one model" image ---
  let lightbox = null;
  function openLarge(thumb) {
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
    large.src = thumb.getAttribute('src').replace(/\.webp$/, '-lg.webp');
    large.alt = thumb.alt;
    lightbox.setAttribute('aria-label', thumb.alt);
    lightbox.showModal();
  }
  proof.querySelectorAll('.pk__shot').forEach((shot) => shot.addEventListener('click', () => openLarge(shot.querySelector('img'))));

  // --- wiring ---
  let lastPointer = 'mouse';
  lineup.addEventListener('pointerdown', (event) => { lastPointer = event.pointerType || 'mouse'; });
  picks.forEach((pick, i) => {
    // a short pause before fetching, so sweeping the pointer across the row does not fetch all four videos
    let intent = 0;
    pick.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse' && mode === 'lineup') intent = setTimeout(() => prepare(i), 120); });
    pick.addEventListener('pointerleave', () => { clearTimeout(intent); cool(); });
    pick.addEventListener('focus', () => { if (mode === 'lineup') prepare(i); });
    pick.addEventListener('click', (event) => {
      // a touch screen has no hover: the first tap lifts the bottle, the second tap chooses it (a key press always chooses)
      if (event.detail !== 0 && lastPointer !== 'mouse' && !pick.classList.contains('is-armed')) { arm(i); return; }
      enter(i, event.detail === 0);
    });
  });
  document.addEventListener('pointerdown', (event) => { if (!event.target.closest || !event.target.closest('.pk__pick')) { disarm(); cool(); } });
  $('.pk__arrow--prev').addEventListener('click', () => go(-1));
  $('.pk__arrow--next').addEventListener('click', () => go(1));
  backButton.addEventListener('click', (event) => leave(event.detail === 0));
  segs.forEach((seg) => seg.addEventListener('click', () => goTo(seg.dataset.flavour)));

  // swipe on a touch screen switches flavour; vertical movement still scrolls the page
  let swipe = null;
  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || mode !== 'splash' || event.target.closest('button')) return;
    swipe = { x: event.clientX, y: event.clientY };
  });
  stage.addEventListener('pointerup', (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  });
  stage.addEventListener('pointercancel', () => { swipe = null; });

  // left and right keys (and Escape to go back to the line-up), while the section is on screen and nothing is being typed
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Escape') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !visible || mode !== 'splash') return;
    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, select, [contenteditable], model-viewer, video, dialog')) return;
    event.preventDefault();
    if (event.key === 'Escape') leave(true); else go(event.key === 'ArrowRight' ? 1 : -1);
  });

  // --- the line-up rises into place when the section first comes into view ---
  if (!reduced.matches) {
    root.classList.add('pk--pre');
    const rise = () => {
      picks.forEach((pick, i) => {
        const delay = `${i * 80}ms`;
        pick.style.transitionDelay = delay;
        pick.querySelector('.pk__pimg').style.transitionDelay = delay;
      });
      root.classList.add('pk--rise');
      root.classList.remove('pk--pre');
      setTimeout(() => root.classList.remove('pk--rise'), 1200);
      setTimeout(() => picks.forEach((pick) => {
        pick.style.transitionDelay = '';
        pick.querySelector('.pk__pimg').style.transitionDelay = '';
      }), 1200);
    };
    if ('IntersectionObserver' in window) {
      const once = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { once.disconnect(); rise(); } }, { threshold: 0.3 });
      once.observe(stage);
    } else rise();
  }

  // --- the loop only runs while the section is on screen ---
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        visible = entry.intersectionRatio >= 0.35;
        syncPlayback();
      });
    }, { threshold: [0, 0.35] }).observe(stage);
  } else { visible = true; syncPlayback(); }
  document.addEventListener('visibilitychange', syncPlayback);
  // a phone turned sideways (or a window resized across the 460 px line) changes which video and poster belong, so they are asked for again
  const resized = () => {
    FLAVOURS.forEach((f) => { const v = videoOf(f); if (v && v.getAttribute('poster') && v.getAttribute('poster') !== posterUrl(f)) { v.setAttribute('poster', posterUrl(f)); release(f); } });
    if (mode === 'splash') { prepareVideo(FLAVOURS[index]); startVideo(FLAVOURS[index]); }
  };
  if (phone.addEventListener) phone.addEventListener('change', resized);
})();
