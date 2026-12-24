// --- homepage: the PUKU shop mock, the sample shop inside the tablet and the hero's AR button ---
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const label = (key) => window.AuraI18n.t(key);

  // --- the shop page in the collage: thumbnails and flavour pills swap the picture ---
  const shopImage = document.getElementById('shopc-img');
  if (shopImage) {
    const source = shopImage.parentElement.querySelector('source');
    const name = document.getElementById('shopc-flavour');
    const buttons = document.querySelectorAll('.shopc [data-flavour]');
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const flavour = button.dataset.flavour;
        const base = `/assets/3d/puku/puku_hero_${flavour}`;
        source.srcset = `${base}-800.webp 800w, ${base}-1600.webp 1600w`;
        shopImage.src = `${base}-1000.jpg`;
        name.textContent = label(`om.${flavour}`);
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flavour === flavour)));
      });
    });
  }

  // --- the sample shop inside the tablet ---
  // Each sample's pictures and 3D model live in a <template>, so none of it is
  // downloaded until that product page is opened.
  const tablet = document.getElementById('tablet');
  const scroller = document.getElementById('shop-scroll');
  const home = document.getElementById('shop-home');
  const page = document.getElementById('shop-product');
  const back = document.getElementById('shop-back');
  const searchToggle = document.getElementById('shop-search-toggle');
  const searchRow = document.getElementById('shop-search');
  const query = document.getElementById('shop-query');
  let openId = null;
  let homeScroll = 0;

  // Google's <model-viewer> is large, so it is only fetched for the first
  // product page. The models are Draco compressed, which it decodes on its own.
  let viewerScript = null;
  function loadViewerScript() {
    if (viewerScript) return viewerScript;
    viewerScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';
      script.onload = resolve;
      script.onerror = () => { script.remove(); viewerScript = null; reject(); };
      document.head.appendChild(script);
    });
    return viewerScript;
  }

  function buildViewer(box) {
    const model = document.createElement('model-viewer');
    const attributes = {
      src: box.dataset.model,
      poster: box.dataset.poster,
      alt: box.getAttribute('aria-label'),
      'camera-controls': '', 'disable-pan': '', 'touch-action': 'pan-y',
      'interaction-prompt': 'none',
      // Glass and polished metal only look as good as what they reflect, so those samples are lit by
      // their own render studio (data-env). "neutral" suits the painted ones; the bowl keeps its warmer setting.
      'environment-image': box.dataset.env || 'neutral', 'tone-mapping': box.dataset.tone || 'neutral', exposure: box.dataset.exposure || '1',
      'shadow-intensity': box.dataset.shadow || '0.9', 'shadow-softness': '1'
    };
    if (box.dataset.orbit) attributes['camera-orbit'] = box.dataset.orbit;
    // see-through glass needs something behind it: a plain backdrop the colour of the box
    if (box.dataset.backdrop) attributes['skybox-image'] = box.dataset.backdrop;
    if (box.dataset.ar) Object.assign(attributes, { ar: '', 'ar-modes': 'webxr scene-viewer quick-look', 'ar-scale': 'fixed' });
    if (box.dataset.ios) attributes['ios-src'] = box.dataset.ios;
    if (!reducedMotion.matches) Object.assign(attributes, { 'auto-rotate': '', 'auto-rotate-delay': '1200', 'rotation-per-second': '18deg' });
    Object.entries(attributes).forEach(([key, value]) => model.setAttribute(key, value));
    const arButton = box.querySelector('[slot="ar-button"]');
    if (arButton) model.appendChild(arButton);

    const status = document.createElement('p');
    status.className = 'pp__status';
    status.setAttribute('role', 'status');
    status.textContent = label('smp.loading');
    model.addEventListener('load', () => { status.textContent = ''; });
    model.addEventListener('error', () => { status.textContent = label('smp.failed'); });
    box.removeAttribute('aria-label'); // the viewer carries the name now
    box.append(model, status);
    loadViewerScript().catch(() => { status.textContent = label('smp.failed'); });
    return { model, status };
  }

  // --- the gallery beside a product: its 3D view first, then the studio images ---
  // The pictures come from the product's own template (one thumbnail per picture, the small file for
  // the thumbnail and the large one only when it is opened), so the markup stays the single list.
  const pickWidth = (srcset, largest) => {
    const list = srcset.split(',').map((s) => s.trim().split(/\s+/));
    list.sort((a, b) => parseInt(a[1] || '0', 10) - parseInt(b[1] || '0', 10));
    return (largest ? list[list.length - 1] : list[0])[0];
  };
  function resizedPicture(picture, largest) {
    const copy = picture.cloneNode(true);
    copy.querySelectorAll('source').forEach((source) => {
      source.srcset = pickWidth(source.srcset, largest);
      ['sizes', 'width', 'height'].forEach((a) => source.removeAttribute(a));
    });
    const img = copy.querySelector('img');
    ['width', 'height'].forEach((a) => img.removeAttribute(a));
    return copy;
  }

  function buildGallery(box, viewer, title) {
    const media = page.querySelector('.pp__media');
    if (!media) return;
    const heading = media.querySelector('.pp__heading').textContent;
    const items = [{ kind: '3d', alt: `${title}, ${label('smp.view3d')}`, caption: label('smp.hint') }];
    media.querySelectorAll('figure').forEach((figure) => {
      const caption = figure.querySelector('figcaption').textContent;
      const video = figure.querySelector('video');
      const picture = figure.querySelector('picture');
      items.push({
        kind: video ? 'video' : 'image', caption, node: video || picture,
        alt: video ? video.getAttribute('aria-label') : figure.querySelector('img').alt
      });
    });
    media.remove();
    if (items.length < 2) return;

    const gallery = document.createElement('div');
    gallery.className = 'pp__gallery';
    const h = document.createElement('h4');
    h.className = 'pp__heading';
    h.textContent = heading;
    const row = document.createElement('div');
    row.className = 'pp__thumbs';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label('smp.galleryLabel'));
    gallery.append(h, row);

    const hint = page.querySelector('.pp__hint');
    const poster = document.createElement('img');
    poster.src = box.dataset.poster;
    poster.alt = '';
    items.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `pp__thumb pp__thumb--${item.kind}`;
      button.setAttribute('aria-pressed', String(index === 0));
      button.setAttribute('aria-label', item.alt);
      if (item.kind === '3d') {
        item.thumb = poster;
        button.append(poster, Object.assign(document.createElement('span'), { className: 'pp__badge', textContent: '3D' }));
      } else if (item.kind === 'video') {
        const still = document.createElement('img');
        still.src = item.node.getAttribute('poster');
        still.loading = 'lazy'; still.decoding = 'async'; still.alt = '';
        button.append(still, Object.assign(document.createElement('span'), { className: 'pp__badge pp__badge--play' }));
      } else {
        const thumb = resizedPicture(item.node, false);
        const img = thumb.querySelector('img');
        img.loading = 'lazy'; img.decoding = 'async'; img.alt = '';
        button.append(thumb);
        item.lowPicture = thumb;
      }
      button.addEventListener('click', () => show(index));
      item.button = button;
      row.append(button);
    });
    page.querySelector('.pp__stage').after(gallery);

    // the large picture sits in a layer over the 3D view, so the box never changes size
    let current = 0;
    let layer = 0;
    const model = viewer.model;
    function layerFor(item) {
      if (item.shot) return item.shot;
      const shot = document.createElement('div');
      shot.className = 'pp__shot';
      if (item.kind === 'video') {
        item.node.preload = 'metadata';
        item.node.removeAttribute('width'); item.node.removeAttribute('height');
        shot.append(item.node);
      } else {
        // the small file shows at once, the large one fades in over it when it has arrived
        const low = resizedPicture(item.lowPicture, false);
        const high = resizedPicture(item.node, true);
        high.classList.add('pp__high');
        const img = high.querySelector('img');
        img.alt = item.alt; img.decoding = 'async';
        const loaded = () => high.classList.add('is-loaded');
        if (img.complete && img.naturalWidth) loaded(); else img.addEventListener('load', loaded, { once: true });
        low.querySelector('img').alt = '';
        low.classList.add('pp__low');
        shot.append(low, high);
        // a picture close to the box's own shape fills it; a very different one is shown whole
        const fit = () => {
          const l = low.querySelector('img');
          if (!l.naturalWidth) return;
          const ratio = (l.naturalWidth / l.naturalHeight) / (box.clientWidth / box.clientHeight);
          shot.classList.toggle('is-fill', ratio > 0.8 && ratio < 1.25);
        };
        if (low.querySelector('img').complete) fit(); else low.querySelector('img').addEventListener('load', fit, { once: true });
      }
      item.shot = shot;
      box.append(shot);
      return shot;
    }

    function show(index) {
      if (index === current) return;
      const from = items[current];
      current = index;
      const item = items[index];
      items.forEach((it, i) => it.button.setAttribute('aria-pressed', String(i === index)));
      // keep the chosen thumbnail in view without moving the page
      const strip = item.button.parentElement;
      if (strip.scrollWidth > strip.clientWidth + 1) {
        const left = item.button.offsetLeft - (strip.clientWidth - item.button.offsetWidth) / 2;
        strip.scrollTo({ left, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      }
      hint.textContent = item.caption;
      if (from.kind === 'video') from.node.pause();
      const shots = items.filter((it) => it.shot);
      if (item.kind === '3d') {
        if (!reducedMotion.matches) model.setAttribute('auto-rotate', '');
        shots.forEach((it) => { it.shot.classList.remove('is-quiet', 'is-on'); });
        return;
      }
      model.removeAttribute('auto-rotate');
      const shot = layerFor(item);
      shot.classList.remove('is-quiet');
      shot.style.zIndex = String(++layer + 1);
      void shot.offsetWidth;
      shot.classList.add('is-on');
      if (item.kind === 'video' && !reducedMotion.matches) item.node.play().catch(() => {});
      // once the new picture is in, the one beneath it can go without a flicker
      setTimeout(() => {
        items.forEach((it) => {
          if (it.shot && it !== items[current]) { it.shot.classList.add('is-quiet'); it.shot.classList.remove('is-on'); }
        });
      }, 340);
    }

    // arrow keys step through the views, from anywhere on the product page except where they already mean something
    function step(e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (!openId || !gallery.isConnected) return;
      const target = e.target;
      if (target !== document.body && !page.contains(target)) return;
      if (target.closest && target.closest('model-viewer, video, input, select, textarea, .pp__options')) return;
      e.preventDefault();
      const next = (current + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
      show(next);
      items[next].button.focus({ preventScroll: true });
    }
    document.addEventListener('keydown', step);
    gallery.addEventListener('pp:gone', () => document.removeEventListener('keydown', step));
    // a new flavour is a new 3D view: go back to it and use that flavour's picture as its thumbnail
    page.querySelectorAll('.pp__options [data-model]').forEach((button) => {
      button.addEventListener('click', () => { poster.src = button.dataset.poster; show(0); });
    });
  }

  function enter(view) {
    view.classList.remove('is-entering');
    void view.offsetWidth; // restart the animation
    view.classList.add('is-entering');
  }

  // bring the whole tablet onto the screen if part of it is off it
  function showTablet() {
    const box = tablet.getBoundingClientRect();
    if (box.top >= 60 && box.bottom <= window.innerHeight) return;
    tablet.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }

  function closeSearch() {
    searchRow.hidden = true;
    searchToggle.setAttribute('aria-expanded', 'false');
    query.value = '';
    filterCards();
  }

  function openProduct(id, remember) {
    const template = document.getElementById(`tpl-${id}`);
    if (!template || openId === id) return;
    if (!openId) homeScroll = scroller.scrollTop;
    openId = id;
    page.querySelectorAll('.pp__gallery').forEach((g) => g.dispatchEvent(new Event('pp:gone')));
    page.replaceChildren(template.content.cloneNode(true));

    // describe each picture with the product's name and the view
    const title = page.querySelector('.pp__title').textContent;
    page.querySelectorAll('figure img').forEach((img) => {
      img.alt = `${title}, ${img.closest('figure').querySelector('figcaption').textContent}`;
    });

    searchRow.hidden = true;
    searchToggle.setAttribute('aria-expanded', 'false');
    home.hidden = true;
    page.hidden = false;
    back.hidden = false;
    scroller.scrollTop = 0;
    enter(page);
    if (remember) history.pushState({ auraSample: id }, '');

    const box = page.querySelector('.pp__viewer');
    const viewer = box && buildViewer(box);
    const flavours = page.querySelectorAll('.pp__options [data-model]');
    flavours.forEach((button) => {
      button.addEventListener('click', () => {
        flavours.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        viewer.status.textContent = label('smp.loading');
        viewer.model.setAttribute('poster', button.dataset.poster);
        viewer.model.setAttribute('src', button.dataset.model);
        viewer.model.setAttribute('ios-src', button.dataset.ios); // the iPhone AR file follows the flavour
      });
    });

    if (viewer) buildGallery(box, viewer, title);
  }

  function showHome() {
    if (!openId) return;
    const card = home.querySelector(`[data-sample="${openId}"]`);
    const hadFocus = tablet.contains(document.activeElement);
    openId = null;
    page.querySelectorAll('.pp__gallery').forEach((g) => g.dispatchEvent(new Event('pp:gone')));
    page.replaceChildren(); // stops the video and releases the 3D model
    page.hidden = true;
    back.hidden = true;
    home.hidden = false;
    scroller.scrollTop = homeScroll;
    enter(home);
    if (hadFocus && card && !card.closest('li').hidden) card.focus({ preventScroll: true });
  }

  // the Back button and the browser's own back do the same thing
  function goBack() {
    if (history.state && history.state.auraSample) history.back();
    else showHome();
  }

  // --- category tabs and search ---
  const filters = document.querySelectorAll('[data-filter]');
  const cards = document.querySelectorAll('.shop__card');
  let category = 'all';
  function filterCards() {
    const words = query ? query.value.trim().toLowerCase() : '';
    let shown = 0;
    cards.forEach((card) => {
      const match = (category === 'all' || card.dataset.cat === category) &&
        (!words || card.textContent.toLowerCase().includes(words));
      card.hidden = !match;
      if (match) shown += 1;
    });
    const empty = document.getElementById('shop-empty');
    if (empty) empty.hidden = shown > 0;
  }

  if (tablet) {
    filters.forEach((chip) => {
      chip.addEventListener('click', () => {
        category = chip.dataset.filter;
        filters.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        filterCards();
      });
    });

    searchToggle.addEventListener('click', () => {
      if (openId) goBack();
      else if (!searchRow.hidden) { closeSearch(); return; }
      searchRow.hidden = false;
      searchToggle.setAttribute('aria-expanded', 'true');
      query.focus({ preventScroll: true });
    });
    query.addEventListener('input', () => { scroller.scrollTop = 0; filterCards(); });

    home.querySelectorAll('[data-sample]').forEach((button) => {
      button.addEventListener('click', (e) => {
        openProduct(button.dataset.sample, true);
        if (e.detail === 0) back.focus({ preventScroll: true }); // opened from the keyboard
        showTablet();
      });
    });
    back.addEventListener('click', goBack);
    tablet.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (openId) goBack();
      else if (!searchRow.hidden) { closeSearch(); searchToggle.focus({ preventScroll: true }); }
    });
    window.addEventListener('popstate', (e) => {
      if (e.state && e.state.auraSample) openProduct(e.state.auraSample, false);
      else showHome();
    });
  }

  // --- phones: the bowl turning, under the hero ---
  // Nothing is fetched up front: the first frame once it is nearly on screen, then the video, and never before the page
  // itself has loaded. The video has a see-through background, which needs a different file per browser: HEVC for Apple's,
  // VP9 for the rest. Where it may not run (less motion, Data Saver, Low Power Mode) the first frame stands.
  const turn = document.getElementById('hero-turn');
  if (turn && 'IntersectionObserver' in window) {
    const video = turn.querySelector('video');
    const still = turn.querySelector('img');
    const narrow = window.__auraPhoneHero || window.matchMedia('(max-width: 599px)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let near = false, seen = false;
    const run = () => {
      if (!narrow.matches || calm.matches || (navigator.connection && navigator.connection.saveData)) return;
      if (!video.getAttribute('src')) {
        if (!near || document.readyState !== 'complete') return;
        video.muted = true;
        video.addEventListener('playing', () => {
          const show = () => turn.classList.add('is-live');
          if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(show); else show();
        }, { once: true });
        video.src = /^Apple/.test(navigator.vendor) ? video.dataset.hevc : video.dataset.vp9;
      }
      if (seen && !document.hidden) { const attempt = video.play(); if (attempt && attempt.catch) attempt.catch(() => {}); } else video.pause();
    };
    // calls back with whether the bowl is within `screens` screen heights of the window
    const watch = (screens, then) => new IntersectionObserver((entries) => then(entries[entries.length - 1].isIntersecting), { rootMargin: `${Math.round(window.innerHeight * screens)}px 0px` }).observe(turn);
    watch(0.6, (close) => { if (close && narrow.matches && still.dataset.src) { still.src = still.dataset.src; delete still.dataset.src; } });
    watch(0.4, (close) => { if (close) { near = true; run(); } });
    watch(0, (on) => { seen = on; run(); });
    window.addEventListener('load', run, { once: true });
    document.addEventListener('visibilitychange', run);
  }

  // --- the hero's AR button ---
  // iPhones and iPads open the bowl in the camera straight away. Other phones
  // open the bowl's product page, whose viewer starts AR. A computer shows a
  // code to carry on from a phone.
  const arButton = document.getElementById('hero-ar');
  const phoneArButton = document.getElementById('phone-ar'); // the same, under the bowl on a phone
  if (arButton && tablet) {
    const appleAr = document.createElement('a');
    const opensAr = !!(appleAr.relList && appleAr.relList.supports && appleAr.relList.supports('ar'));
    const phone = opensAr || /Android/i.test(navigator.userAgent);
    arButton.classList.toggle('is-phone', phone);
    const codeDialog = document.getElementById('ar-dialog');
    const code = document.getElementById('ar-dialog-code');
    const showCode = () => {
      codeDialog.showModal();
      if (code.firstChild) return;
      const script = document.createElement('script');
      script.src = '/js/qrcode.js';
      script.onload = () => {
        const qr = window.qrcode(0, 'M');
        qr.addData(location.origin + location.pathname + '#sample-bowl');
        qr.make();
        code.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
      };
      document.head.appendChild(script);
    };
    const startAr = () => {
      if (opensAr) {
        appleAr.rel = 'ar';
        appleAr.href = '/assets/3d/bowl.usdz#allowsContentScaling=0'; // real size only
        if (!appleAr.firstChild) appleAr.appendChild(document.createElement('img')); // Safari asks for one
        appleAr.click();
      } else if (phone) {
        openProduct('bowl', true);
        showTablet();
      } else {
        showCode();
      }
    };
    [arButton, phoneArButton].forEach((button) => { if (button) button.addEventListener('click', startAr); });
    codeDialog.addEventListener('click', (e) => { if (e.target === codeDialog) codeDialog.close(); });
  }

  // a scanned code (or a link to one sample) lands on that product page
  const linked = location.hash === '#what-3d-ar' ? 'bowl' : (location.hash.match(/^#sample-(\w+)$/) || [])[1];
  if (tablet && linked && document.getElementById(`tpl-${linked}`)) {
    openProduct(linked, false);
    const land = () => tablet.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (document.readyState === 'complete') land();
    else window.addEventListener('load', () => setTimeout(land, 60), { once: true });
  }
})();
