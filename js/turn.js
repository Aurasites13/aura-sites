// --- "Turn it yourself": one stage, three products, each a live 3D model ---
// Google's <model-viewer> and the first model are fetched only when the section is one screen away.
(function () {
  const stage = document.getElementById('turn-stage');
  if (!stage) return;
  const view = document.getElementById('turn-view');
  const status = document.getElementById('turn-status');
  const hint = document.getElementById('turn-hint');
  const name = document.getElementById('turn-name');
  const tabs = [...document.querySelectorAll('.turn__tabs [role="tab"]')];
  const sets = [...stage.querySelectorAll('.turn__set')];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const t = (key) => window.AuraI18n.t('turn.' + key);
  const lang = document.documentElement.lang === 'ja' ? 'ja' : 'en';
  const DIR = '/assets/3d/turn/';
  // how each product stands: the side it shows first, how far away the camera is, the point it looks at (metres)
  const PRODUCTS = {
    nobi: { alt: 'altNobi', orbit: '0deg 82deg', far: 0.88, near: 0.42, tall: 1.09, at: '0m 0.142m 0m', low: '0m 0.122m 0m', first: 'ichigo' },
    puku: { alt: 'altPuku', orbit: '-6deg 82deg', far: 0.56, near: 0.24, tall: 0.74, at: '0m 0.093m 0m', low: '0m 0.078m 0m', first: 'yuzu' },
    jar: { alt: 'altJar', orbit: '-12deg 76deg', far: 0.27, near: 0.15, tall: 0.33, at: '0m 0.030m 0m' }
  };
  // the colour of the wall, shown while a model is on its way
  const WALL = { jar: '#E3E9E0', 'puku-yuzu': '#F4DD97', 'puku-ume': '#F8CDC9', 'puku-kyoho': '#CEC2E8', 'puku-muscat': '#D4E6B2', 'nobi-ichigo': '#F9CDCD', 'nobi-cacao': '#E0C9B7', 'nobi-vanilla': '#E6DAC0', 'nobi-peach': '#FAD3BC', 'nobi-yuzu': '#F6DFA8', 'nobi-matcha': '#D3DFB4', 'nobi-ramune': '#C2E3EF', 'nobi-blueberry': '#C9C6E6' };
  const flavour = { nobi: 'ichigo', puku: 'yuzu' };
  let product = 'nobi';
  let model = null;   // the viewer being shown
  let coming = null;  // the viewer still loading
  let awake = false;

  const item = () => (flavour[product] ? `${product}-${flavour[product]}` : product);

  let library = null;
  function viewerReady() {
    if (window.customElements && customElements.get('model-viewer')) return Promise.resolve();
    library = library || new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';
      script.onload = resolve;
      script.onerror = () => { script.remove(); library = null; reject(new Error('model-viewer did not load')); };
      document.head.appendChild(script);
    });
    return library;
  }

  // until the visitor takes hold of it, the product sways from side to side, so the light plays over it and its front stays in view
  let touched = false, started = 0, swaying = false, seen = false;
  function sway(now) {
    if (touched || calm.matches || !seen || !model) { swaying = false; return; }
    started = started || now;
    const s = (now - started) / 1000;
    model.resetTurntableRotation(-0.52 * Math.sin(s * 0.55) * Math.min(1, s / 2));
    requestAnimationFrame(sway);
  }
  new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    if (seen && !swaying && model) { swaying = true; requestAnimationFrame(sway); }
  }).observe(stage);

  // a new viewer fades in over the old one, so the stage is never empty; the camera stays where the visitor left it
  function show(sameProduct) {
    const id = item();
    const p = PRODUCTS[product];
    const phone = stage.clientWidth < 600; // there the flavours sit under the product, so it stands a little higher
    const away = phone ? p.tall : p.far;
    stage.style.backgroundColor = WALL[id];
    if (!awake) return;
    if (coming) coming.remove();
    const next = document.createElement('model-viewer');
    coming = next;
    let orbit = `${p.orbit} ${away}m`;
    if (sameProduct && model && model.getCameraOrbit) { const o = model.getCameraOrbit(); orbit = `${o.theta}rad ${o.phi}rad ${o.radius}m`; }
    const set = {
      src: `${DIR}${id}.glb`, alt: t(p.alt), 'skybox-image': `${DIR}${id}.png`, 'environment-image': `${DIR}studio.hdr`,
      'tone-mapping': 'neutral', exposure: '1', 'shadow-intensity': '0', // the soft shadow is part of the model
      'camera-controls': '', 'disable-pan': '', 'touch-action': 'pan-y', 'interaction-prompt': 'none',
      'camera-orbit': orbit, 'camera-target': (phone && p.low) || p.at, 'field-of-view': '24deg',
      'min-camera-orbit': `auto 30deg ${p.near}m`, 'max-camera-orbit': `auto 90deg ${away * 1.15}m`, 'min-field-of-view': '24deg', 'max-field-of-view': '24deg'
    };
    Object.keys(set).forEach((key) => next.setAttribute(key, set[key]));
    next.addEventListener('load', () => {
      if (coming !== next) return;
      status.textContent = '';
      const old = model;
      model = next;
      coming = null;
      if (window.customElements.get('model-viewer')) customElements.get('model-viewer').minimumRenderScale = 0.7; // never softer than this
      if (!sameProduct) { touched = false; started = 0; }
      requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add('is-on')));
      if (!swaying) { swaying = true; requestAnimationFrame(sway); }
      if (old) setTimeout(() => old.remove(), 600); // gives its graphics memory back
    });
    next.addEventListener('error', () => { if (coming === next) { next.remove(); coming = null; status.textContent = t('failed'); } });
    next.addEventListener('camera-change', (e) => { if (e.detail && e.detail.source === 'user-interaction') { hint.classList.add('is-off'); touched = true; } });
    if (!model) status.textContent = t('loading');
    view.appendChild(next);
    viewerReady().catch(() => { if (coming === next) { next.remove(); coming = null; } status.textContent = t('failed'); });
  }

  function choose(tab, focus) {
    if (focus) tab.focus();
    if (tab.dataset.product === product) { if (!model && !coming) show(false); return; }
    product = tab.dataset.product;
    tabs.forEach((b) => { const on = b === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    stage.setAttribute('aria-labelledby', tab.id);
    sets.forEach((s) => { s.hidden = s.dataset.set !== product; });
    name.innerHTML = flavour[product] ? t('f_' + flavour[product]) : '';
    show(false);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => choose(tab));
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      choose(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
  sets.forEach((set) => {
    const dots = [...set.querySelectorAll('button')];
    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        if (flavour[product] === dot.dataset.flavour) return;
        flavour[product] = dot.dataset.flavour;
        dots.forEach((d) => d.setAttribute('aria-pressed', String(d === dot)));
        name.innerHTML = t('f_' + dot.dataset.flavour);
        show(true);
      });
      dot.addEventListener('pointerenter', (e) => { // a mouse on a colour already fetches it
        if (e.pointerType === 'mouse' && awake && !dot.early) { dot.early = true; fetch(`${DIR}${set.dataset.set}-${dot.dataset.flavour}.glb`).catch(() => {}); }
      });
    });
  });

  const wake = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    wake.disconnect();
    awake = true;
    show(false);
  }, { rootMargin: '100% 0px' });
  wake.observe(stage);

  // --- "See it in your room": iPhones open the camera, other phones the AR page, a computer shows a code to scan ---
  const dialog = document.getElementById('turn-dialog');
  const code = document.getElementById('turn-code');
  let qrLibrary = null;
  function qrReady() {
    if (window.qrcode) return Promise.resolve();
    qrLibrary = qrLibrary || new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/js/qrcode.js';
      script.onload = resolve;
      script.onerror = () => { qrLibrary = null; reject(new Error('qrcode.js did not load')); };
      document.head.appendChild(script);
    });
    return qrLibrary;
  }
  document.getElementById('turn-ar').addEventListener('click', async () => {
    const page = `/ar/try/?item=${item()}&lang=${lang}`;
    const link = document.createElement('a');
    if (link.relList && link.relList.supports && link.relList.supports('ar')) {
      link.rel = 'ar';
      link.href = `${DIR}${item()}.usdz#allowsContentScaling=0`; // real size only
      link.appendChild(document.createElement('img')); // Safari asks for one
      link.click();
      return;
    }
    if (/Android/i.test(navigator.userAgent)) { location.href = page; return; }
    code.textContent = '';
    dialog.showModal();
    try { await qrReady(); } catch (e) { location.href = page; return; }
    const qr = window.qrcode(0, 'M');
    qr.addData(location.origin + page);
    qr.make();
    code.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
})();
