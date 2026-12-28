// --- AR buttons: iPhones open the object in the camera, other phones go to its AR page, a computer shows a QR code ---
(function () {
  const dialog = document.getElementById('ar-dialog');
  if (!dialog) return;
  const lang = document.documentElement.lang === 'ja' ? 'ja' : 'en';
  const THINGS = {
    sauna: { page: '/ar/tomoshi/?', file: '/ar/tomoshi/tomoshi-sauna.usdz', title: 'garden', text: 'body1' },
    sofa: { page: '/ar/try/?item=sofa&', file: '/ar/sofa/curved-sofa.usdz', title: 'room', text: 'body2' },
    lamp: { page: '/ar/try/?item=lamp&', file: '/ar/lamp/paper-lamp.usdz', title: 'room', text: 'body3' },
    print: { page: '/ar/try/?item=print&', file: '/ar/print/framed-print.usdz', title: 'wall', text: 'body4' }
  };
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

  async function open(thing) {
    const page = `${thing.page}lang=${lang}`;
    const link = document.createElement('a');
    if (link.relList && link.relList.supports && link.relList.supports('ar')) {
      link.rel = 'ar';
      link.href = thing.file + '#allowsContentScaling=0'; // real size only
      link.appendChild(document.createElement('img')); // Safari asks for one
      link.click();
      return;
    }
    if (/Android/i.test(navigator.userAgent)) { location.href = page; return; }
    document.getElementById('ar-dialog-title').innerHTML = t(thing.title);
    document.getElementById('ar-dialog-text').innerHTML = t(thing.text);
    code.textContent = '';
    dialog.showModal();
    try { await qrReady(); } catch (e) { location.href = page; return; }
    const qr = window.qrcode(0, 'M');
    qr.addData(location.origin + page);
    qr.make();
    code.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  }
  document.querySelectorAll('[data-try]').forEach((button) => button.addEventListener('click', () => open(THINGS[button.dataset.try])));
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
})();
