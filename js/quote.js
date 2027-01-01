// --- the 3D quote form on the home page ---
// Sends one submission to the same Netlify form ("project-inquiry") and email
// function as the website questionnaire, with the photos included.
(function () {
  const form = document.getElementById('quote-form');
  if (!form) return;
  const t = (key) => window.AuraI18n.t(key);
  const error = document.getElementById('qf-error');
  const submit = document.getElementById('qf-submit');
  const done = document.getElementById('qf-done');
  const photoInput = document.getElementById('qf-photos');
  const photoList = document.getElementById('qf-files');
  let photos = [];
  let pick = 0;
  let preparing = false;
  let sending = false;

  function showError(message) {
    error.innerHTML = message;
    error.hidden = !message;
  }

  function photoProblem(chosenCount) {
    if (chosenCount > MAX_FILES) return t('quiz.upload.tooMany').replace('{count}', chosenCount);
    const total = photos.reduce((sum, f) => sum + f.size, 0);
    return total > UPLOAD_MAX_BYTES ? t('qf.tooLarge').replace('{size}', (total / 1e6).toFixed(1)) : '';
  }

  function refresh() {
    submit.disabled = preparing || sending;
    submit.textContent = t(sending ? 'quiz.upload.sending' : preparing ? 'quiz.upload.preparing' : 'qf.submit');
  }

  photoInput.addEventListener('change', async () => {
    const chosen = Array.from(photoInput.files);
    const mine = ++pick;
    photos = [];
    photoList.textContent = '';
    showError('');
    preparing = chosen.length > 0 && chosen.length <= MAX_FILES;
    refresh();
    if (chosen.length > MAX_FILES) { photoInput.value = ''; showError(photoProblem(chosen.length)); return; }
    const ready = [];
    for (const file of chosen) ready.push(await shrinkPhoto(file));
    if (mine !== pick) return; // chosen again meanwhile
    photos = ready;
    preparing = false;
    photoList.textContent = photos.map((f) => f.name).join(', ');
    showError(photoProblem(photos.length));
    refresh();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const fields = form.elements;
    const company = fields['business-name'].value.trim();
    const contact = fields['contact-name'].value.trim();
    const email = fields.email.value.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    fields['business-name'].setAttribute('aria-invalid', String(!company));
    fields['contact-name'].setAttribute('aria-invalid', String(!contact));
    fields.email.setAttribute('aria-invalid', String(!emailValid));
    if (!company || !contact || !emailValid) {
      showError(t('qf.required'));
      (!company ? fields['business-name'] : !contact ? fields['contact-name'] : fields.email).focus();
      return;
    }
    const problem = photoProblem(photos.length);
    if (problem) { showError(problem); return; }

    showError('');
    sending = true;
    refresh();
    const sent = await submitToNetlify('project-inquiry', {
      'submission-stage': 'initial',
      'program': '3d-visuals',
      'recommended-tier': '3d-visuals',
      'bot-field': fields['bot-field'].value,
      'business-name': company,
      'name': contact,
      'email': email,
      'description': fields.description.value.trim(),
      'product-category': fields['product-category'].value,
      'product-count': (form.querySelector('input[name="product-count"]:checked') || {}).value || '',
      'not-made-yet': fields['not-made-yet'].checked ? 'yes' : '',
      'needs': Array.from(form.querySelectorAll('input[name="needs"]:checked'), (i) => i.value).join(', '),
      ...numberedFields('photo', photos),
      'file-count': photos.length ? String(photos.length) : ''
    }, photos.length ? 45000 : 20000);
    sending = false;
    refresh();
    if (!sent) { showError(t('quiz.upload.sendFailed')); return; }
    form.hidden = true;
    done.hidden = false;
    done.focus();
  });

  // "Show us your idea" (the section about products that are not made yet) ticks the box on the way down
  document.querySelectorAll('[data-quote-unmade]').forEach((link) => link.addEventListener('click', () => {
    form.elements['not-made-yet'].checked = true;
  }));

  // --- optional discovery call (Cal.com), loaded only when asked for ---
  function loadCal() {
    (function (C, A, L) {
      const p = function (a, ar) { a.q.push(ar); };
      const d = C.document;
      C.Cal = C.Cal || function () {
        const cal = C.Cal;
        const ar = arguments;
        if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement('script')).src = A; cal.loaded = true; }
        if (ar[0] === L) {
          const api = function () { p(api, arguments); };
          const namespace = ar[1];
          api.q = api.q || [];
          if (typeof namespace === 'string') { cal.ns[namespace] = cal.ns[namespace] || api; p(cal.ns[namespace], ar); p(cal, ['initNamespace', namespace]); }
          else p(cal, ar);
          return;
        }
        p(cal, ar);
      };
    })(window, 'https://app.cal.com/embed/embed.js', 'init');
    Cal('init', 'discovery-call', { origin: 'https://cal.com' });
  }

  const calBox = document.getElementById('qf-cal');
  let calShown = false;
  document.querySelectorAll('.js-book-call').forEach((button) => {
    button.addEventListener('click', () => {
      calBox.hidden = false;
      if (!calShown) {
        calShown = true;
        loadCal();
        Cal.ns['discovery-call']('inline', {
          elementOrSelector: '#qf-cal',
          config: { layout: 'month_view', theme: 'dark', name: form.elements['contact-name'].value.trim(), email: form.elements.email.value },
          calLink: 'maximilien-cat-ljsq1g/discovery-call'
        });
      }
      calBox.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  });
})();
