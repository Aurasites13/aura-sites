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

  // The gallery is a swipeable row on narrow screens; only then does it need
  // to be a keyboard stop (so the arrow keys can scroll it).
  const gallery = document.querySelector('.v3-gallery__grid');
  if (gallery) {
    const syncTabStop = () => {
      if (gallery.scrollWidth > gallery.clientWidth + 1) gallery.tabIndex = 0;
      else gallery.removeAttribute('tabindex');
    };
    window.addEventListener('resize', syncTabStop);
    syncTabStop();
  }

  // The model turns slowly by itself unless reduced motion is asked for.
  const viewer = document.getElementById('mug-viewer');
  if (viewer) {
    const syncRotation = () => {
      viewer.toggleAttribute('auto-rotate', !reducedMotion.matches);
    };
    viewer.setAttribute('auto-rotate-delay', '1200');
    viewer.setAttribute('rotation-per-second', '18deg');
    reducedMotion.addEventListener('change', syncRotation);
    syncRotation();
  }
})();
