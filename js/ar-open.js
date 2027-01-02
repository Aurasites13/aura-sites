// --- AR buttons: iPhones open the object in the camera, other phones go to its AR page,
// a computer shows the 3D model itself, to turn and zoom, with a QR code for the phone beside it ---
(function () {
  const dialog = document.getElementById('ar-dialog');
  if (!dialog) return;
  const lang = document.documentElement.lang === 'ja' ? 'ja' : 'en';
  const THINGS = {
    sauna: { n: 1, page: '/ar/tomoshi/?', file: '/ar/tomoshi/tomoshi-sauna', where: 'garden', orbit: '-16deg 80deg 122%', light: 0.9, stage: 'radial-gradient(90% 80% at 50% 42%, #F1ECE4, #D3CABD)' },
    sofa: { n: 2, page: '/ar/try/?item=sofa&', file: '/ar/sofa/curved-sofa', where: 'room', orbit: '-24deg 72deg 92%', light: 1, stage: 'radial-gradient(90% 80% at 50% 42%, #F3EEE7, #D8CFC2)' },
    lamp: { n: 3, page: '/ar/try/?item=lamp&', file: '/ar/lamp/paper-lamp', where: 'room', orbit: '-45deg 82deg 124%', light: 1, dark: true, stage: 'radial-gradient(60% 70% at 50% 45%, #4A3F34, #1B1816)' },
    print: { n: 4, page: '/ar/try/?item=print&', file: '/ar/print/framed-print', where: 'wall', orbit: '-22deg 86deg 110%', light: 1, wall: true, stage: 'linear-gradient(100deg, #EFE9E0, #D9D0C4)' }
  };
  const stage = document.getElementById('ar-stage');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const code = document.getElementById('ar-code');
  const t = (key) => window.AuraI18n.t('tryar.' + key);

  let library = null;
  function qrReady() {
    if (window.qrcode) return Promise.resolve();
    library = library || new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/js/qrcode.js';
      script.onload = resolve;
      script.onerror = () => { library = null; reject(new Error('qrcode.js did not load')); };
      document.head.appendChild(script);
    });
    return library;
  }

  // --- the 3D model on the computer: Google's <model-viewer>, fetched when a mouse first reaches a button ---
  const hint = stage.querySelector('p');
  let viewer = null;
  function viewerReady() {
    if (window.customElements && customElements.get('model-viewer')) return Promise.resolve();
    viewer = viewer || new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';
      script.onload = resolve;
      script.onerror = () => { script.remove(); viewer = null; reject(new Error('model-viewer did not load')); };
      document.head.appendChild(script);
    });
    return viewer;
  }
  function showModel(thing) {
    clearModel();
    stage.style.background = thing.stage;
    stage.toggleAttribute('data-dark', Boolean(thing.dark));
    const model = document.createElement('model-viewer');
    const set = {
      src: thing.file + '.glb', alt: t('name' + thing.n).replace(/<[^>]+>/g, ''), 'camera-controls': '', 'camera-orbit': thing.orbit,
      exposure: thing.light, 'shadow-intensity': thing.wall ? 0 : 1, 'shadow-softness': 0.9, 'interaction-prompt': 'none', 'touch-action': 'none',
      'min-camera-orbit': thing.wall ? '-70deg 50deg 45%' : 'auto 20deg 35%', 'max-camera-orbit': thing.wall ? '70deg 120deg 150%' : 'auto 92deg 150%'
    };
    Object.keys(set).forEach((key) => model.setAttribute(key, set[key]));
    if (!calm.matches) { // it glides once to its best side, then waits for the visitor
      const [turn, tilt, away] = thing.orbit.split(' ');
      model.setAttribute('camera-orbit', `${parseFloat(turn) + (thing.wall ? -30 : 55)}deg ${tilt} ${away}`);
      model.setAttribute('interpolation-decay', '260');
      model.addEventListener('load', () => { model.setAttribute('camera-orbit', thing.orbit); setTimeout(() => model.setAttribute('interpolation-decay', '60'), 2600); }, { once: true });
    }
    const failed = () => { hint.innerHTML = t('failed'); };
    model.addEventListener('error', failed);
    stage.prepend(model);
    viewerReady().catch(failed);
  }
  function clearModel() {
    const old = stage.querySelector('model-viewer');
    if (old) old.remove();
  }
  dialog.addEventListener('close', clearModel); // frees the graphics memory

  async function open(thing) {
    const page = `${thing.page}lang=${lang}`;
    const link = document.createElement('a');
    if (link.relList && link.relList.supports && link.relList.supports('ar')) {
      link.rel = 'ar';
      link.href = thing.file + '.usdz#allowsContentScaling=0'; // real size only
      link.appendChild(document.createElement('img')); // Safari asks for one
      link.click();
      return;
    }
    if (/Android/i.test(navigator.userAgent)) { location.href = page; return; }
    const write = (id, key) => { document.getElementById(id).innerHTML = t(key); };
    write('ar-dialog-title', 'name' + thing.n);
    write('ar-dialog-size', 'size' + thing.n);
    write('ar-dialog-where', thing.where);
    write('ar-dialog-text', 'body' + thing.n);
    hint.innerHTML = t('turn');
    showModel(thing);
    code.textContent = '';
    dialog.showModal();
    try { await qrReady(); } catch (e) { location.href = page; return; }
    const qr = window.qrcode(0, 'M');
    qr.addData(location.origin + page);
    qr.make();
    code.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  }
  document.querySelectorAll('[data-try]').forEach((button) => {
    const thing = THINGS[button.dataset.try];
    button.addEventListener('click', () => open(thing));
    button.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      viewerReady().catch(() => {});
      if (!thing.early) { thing.early = true; fetch(thing.file + '.glb').catch(() => {}); }
    });
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
})();
