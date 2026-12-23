// --- home page: the before/after slider, the label tabs and the "one product" button ---
(function () {
  // the slider. A mouse drags from the first press; a finger only once it moves sideways,
  // so a vertical swipe over the picture still scrolls the page. Arrow keys use the range input.
  const stage = document.getElementById('cmp-stage');
  const range = document.getElementById('cmp-range');
  if (stage && range) {
    const show = (percent) => {
      const p = Math.min(100, Math.max(0, percent));
      stage.style.setProperty('--cut', p + '%');
      range.value = Math.round(p);
    };
    const toPointer = (e) => {
      const box = stage.getBoundingClientRect();
      show(((e.clientX - box.left) / box.width) * 100);
    };
    let press = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: e.pointerType === 'mouse' };
      if (press.dragging) { e.preventDefault(); stage.setPointerCapture(e.pointerId); toPointer(e); }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id) return;
      if (!press.dragging) {
        const dx = Math.abs(e.clientX - press.x);
        if (dx < 6 || dx < Math.abs(e.clientY - press.y)) return;
        press.dragging = true;
        stage.setPointerCapture(e.pointerId);
      }
      toPointer(e);
    });
    stage.addEventListener('pointerup', (e) => {
      // a tap moves the divider there
      if (press && e.pointerId === press.id && !press.dragging && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) toPointer(e);
      press = null;
    });
    stage.addEventListener('pointercancel', () => { press = null; });
    range.addEventListener('input', () => show(Number(range.value)));
    range.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
      if (!step) return;
      e.preventDefault();
      show(Number(range.value) + step);
    });
  }

  const tabs = Array.from(document.querySelectorAll('.mkt__tabs [role="tab"]'));
  const panel = document.getElementById('mkt-stage');
  const select = (tab, focus) => {
    tabs.forEach((other) => {
      const on = other === tab;
      other.setAttribute('aria-selected', String(on));
      other.tabIndex = on ? 0 : -1;
      const shot = document.getElementById('mkt-shot-' + other.dataset.market);
      shot.classList.toggle('is-on', on);
      shot.setAttribute('aria-hidden', String(!on));
    });
    panel.setAttribute('aria-labelledby', tab.id);
    if (focus) tab.focus();
  };
  if (tabs.length && panel) {
    select(tabs[0]);
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (e) => {
        const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        select(tabs[(to + tabs.length) % tabs.length], true);
      });
    });
  }

  // "start with one product": the quote form opens with that answer already given
  document.querySelectorAll('[data-quote-count]').forEach((link) => link.addEventListener('click', () => {
    const choice = document.querySelector('#quote-form input[name="product-count"][value="' + link.dataset.quoteCount + '"]');
    if (choice) choice.checked = true;
  }));
})();
