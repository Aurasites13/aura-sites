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
