// --- "Turn it yourself": the protein bag as a live 3D model, and the ad made from it beside it ---
// Google's <model-viewer> and the first model are fetched only when the section is one screen away.
(function () {
  const stage = document.getElementById('turn-stage');
  if (!stage) return;
  const view = document.getElementById('turn-view');
  const status = document.getElementById('turn-status');
  const hint = document.getElementById('turn-hint');
  const name = document.getElementById('turn-name');
  const ad = document.getElementById('turn-ad');
  const dots = [...document.querySelectorAll('.turn__set button')];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const t = (key) => window.AuraI18n.t('turn.' + key);
  const DIR = '/assets/3d/turn/';
  // how the bag stands: the side it shows first, how far away the camera may be, the point it looks at (metres)
  const VIEW = { orbit: '0deg 82deg', far: 0.99, near: 0.42, at: '0m 0.130m 0m' };
  // the colour of the wall, shown while a model is on its way
  const WALL = { ichigo: '#F9CDCD', cacao: '#E0C9B7', vanilla: '#E6DAC0', matcha: '#D3DFB4' };
  let flavour = 'ichigo';
  let model = null;   // the viewer being shown
  let coming = null;  // the viewer still loading
  let awake = false;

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
  function show() {
    const id = `nobi-${flavour}`;
    stage.style.backgroundColor = WALL[flavour];
    if (!awake) return;
    if (coming) coming.remove();
    const next = document.createElement('model-viewer');
    coming = next;
    let orbit = `${VIEW.orbit} ${VIEW.far}m`;
    if (model && model.getCameraOrbit) { const o = model.getCameraOrbit(); orbit = `${o.theta}rad ${o.phi}rad ${o.radius}m`; }
    const set = {
      src: `${DIR}${id}.glb`, alt: t('altNobi'), 'skybox-image': `${DIR}${id}.png`, 'environment-image': `${DIR}studio.hdr`,
      'tone-mapping': 'neutral', exposure: '1', 'shadow-intensity': '0', // the soft shadow is part of the model
      'camera-controls': '', 'disable-pan': '', 'touch-action': 'pan-y', 'interaction-prompt': 'none',
      'camera-orbit': orbit, 'camera-target': VIEW.at, 'field-of-view': '24deg',
      'min-camera-orbit': `auto 30deg ${VIEW.near}m`, 'max-camera-orbit': `auto 90deg ${VIEW.far * 1.15}m`, 'min-field-of-view': '24deg', 'max-field-of-view': '24deg'
    };
    Object.keys(set).forEach((key) => next.setAttribute(key, set[key]));
    next.addEventListener('load', () => {
      if (coming !== next) return;
      status.textContent = '';
      const old = model;
      model = next;
      coming = null;
      if (window.customElements.get('model-viewer')) customElements.get('model-viewer').minimumRenderScale = 0.7; // never softer than this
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

  // the ad of the new flavour fades in over the old one
  function showAd() {
    const next = new Image();
    next.width = 1350; next.height = 900;
    next.alt = ad.querySelector('img').alt;
    next.src = `${DIR}ad-${flavour}.webp`;
    const wanted = flavour;
    (next.decode ? next.decode() : Promise.resolve()).then(() => {
      if (wanted !== flavour) return;
      ad.appendChild(next);
      setTimeout(() => { while (ad.children.length > 1 && ad.lastElementChild === next) ad.firstElementChild.remove(); }, 600);
    }).catch(() => {});
  }

  dots.forEach((dot) => {
    const pick = dot.dataset.flavour;
    dot.addEventListener('click', () => {
      if (flavour === pick) { if (!model && !coming) show(); return; }
      flavour = pick;
      dots.forEach((d) => d.setAttribute('aria-pressed', String(d === dot)));
      name.innerHTML = t('f_' + pick);
      show();
      showAd();
    });
    dot.addEventListener('pointerenter', (e) => { // a mouse on a colour already fetches it
      if (e.pointerType !== 'mouse' || !awake || dot.early) return;
      dot.early = true;
      fetch(`${DIR}nobi-${pick}.glb`).catch(() => {});
      new Image().src = `${DIR}ad-${pick}.webp`;
    });
  });

  const wake = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    wake.disconnect();
    awake = true;
    show();
  }, { rootMargin: '100% 0px' });
  wake.observe(stage);
})();
