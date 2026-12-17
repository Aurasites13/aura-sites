// --- 3D product visuals: silent loop videos, the gallery row and the viewer ---
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const label = (key) => window.AuraI18n.t(key);

  // Videos load nothing until they are near the screen, play only while they
  // are on it, and stay on their poster when reduced motion is asked for
  // (the button still lets anyone start or stop them).
  document.querySelectorAll('.v3-video').forEach((box) => {
    const video = box.querySelector('video');
    const toggle = box.querySelector('.v3-video__toggle');
    let wanted = !reducedMotion.matches;
    let onScreen = false;
    let loaded = false;

    function load() {
      if (loaded) return;
      loaded = true;
      video.querySelectorAll('source').forEach((s) => { s.src = s.dataset.src; });
      video.load();
    }
    function sync() {
      if (wanted && onScreen) {
        load();
        const playing = video.play();
        if (playing) playing.catch(() => {}); // blocked autoplay: the poster stays
      } else {
        video.pause();
      }
    }
    function showState() {
      const playing = !video.paused;
      toggle.classList.toggle('is-playing', playing);
      toggle.setAttribute('aria-label', label(playing ? 'video.pause' : 'video.play'));
    }

    video.muted = true;
    video.addEventListener('play', showState);
    video.addEventListener('pause', showState);
    toggle.addEventListener('click', () => {
      wanted = video.paused;
      onScreen = true;
      sync();
    });
    reducedMotion.addEventListener('change', () => { wanted = !reducedMotion.matches; sync(); });
    showState();

    if (!('IntersectionObserver' in window)) {
      video.poster = video.dataset.poster;
      onScreen = true;
      sync();
      return;
    }
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      video.poster = video.dataset.poster;
      near.disconnect();
    }, { rootMargin: '600px 0px' });
    near.observe(box);
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    }, { threshold: 0.25 }).observe(box);
  });

  // The gallery and the process strip are swipeable rows on narrow screens;
  // only then do they need to be a keyboard stop (so the arrow keys can scroll).
  const rows = document.querySelectorAll('.v3-gallery__grid, .v3-process__scroll');
  if (rows.length) {
    const syncTabStops = () => {
      rows.forEach((row) => {
        if (row.scrollWidth > row.clientWidth + 1) row.tabIndex = 0;
        else row.removeAttribute('tabindex');
      });
    };
    window.addEventListener('resize', syncTabStops);
    syncTabStops();
  }

  // The AR buttons: under the bowl in the hero, and on the sample shop page.
  // iPhones and iPads open the bowl in the camera straight away. On other phones
  // the viewer on the shop page starts AR, so the hero's button leads there. A
  // computer shows a code to carry on from a phone.
  const arButton = document.getElementById('hero-ar');
  const shopButton = document.getElementById('shop-ar');
  if (arButton && shopButton) {
    const appleAr = document.createElement('a');
    const opensAr = !!(appleAr.relList && appleAr.relList.supports && appleAr.relList.supports('ar'));
    const phone = opensAr || /Android/i.test(navigator.userAgent);
    arButton.classList.toggle('is-phone', phone);
    const startAr = (e) => {
      const model = document.getElementById('product-viewer');
      if (opensAr) {
        appleAr.rel = 'ar';
        appleAr.href = '/assets/3d/bowl.usdz#allowsContentScaling=0'; // real size only
        if (!appleAr.firstChild) appleAr.appendChild(document.createElement('img')); // Safari asks for one
        appleAr.click();
      } else if (phone && e.currentTarget === arButton) {
        document.getElementById('what-3d-ar').scrollIntoView({ block: 'start' });
      } else if (phone && model.canActivateAR) {
        model.activateAR();
      } else if (phone) {
        if (!model.loaded) return; // still arriving, so it cannot tell yet
        shopButton.querySelector('span').textContent = label('v3d.noAr');
        shopButton.disabled = true;
      } else {
        showCode();
      }
    };
    arButton.addEventListener('click', startAr);
    shopButton.addEventListener('click', startAr);
    const dialog = document.getElementById('ar-dialog');
    const code = document.getElementById('ar-dialog-code');
    const showCode = () => {
      dialog.showModal();
      if (code.firstChild) return;
      const script = document.createElement('script');
      script.src = '/js/qrcode.js';
      script.onload = () => {
        const qr = window.qrcode(0, 'M');
        qr.addData(location.origin + location.pathname + '#what-3d-ar');
        qr.make();
        code.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
      };
      document.head.appendChild(script);
    };
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }

  // The model turns slowly by itself unless reduced motion is asked for.
  const viewer = document.getElementById('product-viewer');
  if (viewer) {
    const syncRotation = () => {
      viewer.toggleAttribute('auto-rotate', !reducedMotion.matches);
    };
    viewer.setAttribute('auto-rotate-delay', '1200');
    viewer.setAttribute('rotation-per-second', '18deg');
    reducedMotion.addEventListener('change', syncRotation);
    syncRotation();

    // Google's <model-viewer>, for the drag-to-turn view with AR. It is large,
    // so it is only fetched once its section is getting close; started with the
    // page, it made the first scroll stutter on phones. The bowl is compressed
    // with Draco, which the viewer decodes on its own (it fetches the decoder
    // from Google's host). Models compressed with meshopt would need
    // self.ModelViewerElement.meshoptDecoderLocation set first.
    const loadViewer = () => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';
      document.head.appendChild(script);
    };
    if ('IntersectionObserver' in window) {
      const close = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        close.disconnect();
        loadViewer();
      }, { rootMargin: '1500px 0px' });
      close.observe(viewer);
    } else loadViewer();
  }
})();
