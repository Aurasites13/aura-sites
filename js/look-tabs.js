// --- "From 3D model to finished ad": three tabs, one picture at a time; the film only plays while it is seen ---
(function () {
  const tabs = [...document.querySelectorAll('.look__tabs [role="tab"]')];
  const film = document.getElementById('look-film');
  if (!tabs.length) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let seen = false;
  function play() {
    if (seen && !film.closest('[hidden]') && !calm.matches) film.play().catch(() => {});
    else film.pause();
  }
  function choose(tab, focus) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    play();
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
  new IntersectionObserver((entries) => { seen = entries[entries.length - 1].isIntersecting; play(); }, { threshold: 0.25 }).observe(film.closest('.look__stage'));
  calm.addEventListener('change', play);
})();
