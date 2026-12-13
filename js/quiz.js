// --- Smart branching questionnaire ---
const t = (key) => window.AuraI18n.t(key);

// --- Netlify Forms submission ---
// Posts to one of the two static forms declared in index.html. The
// "initial" stage (fired on Submit) goes to "project-inquiry", the form
// with email notifications turned on, since it's the one real completed
// inquiry. The "partial" and "extras" stages are an abandonment safety net
// rather than a new inquiry, so they go to "project-inquiry-lead" instead --
// same field list, notifications off -- which is what keeps a completed
// questionnaire down to a single notification email instead of three.
// Always sent as multipart/form-data (via FormData) rather than urlencoded,
// since the logo/photo fields carry actual File objects and Netlify Forms
// requires multipart for any submission that includes a file upload; plain
// text fields are just as happy to travel this way, so one encoding covers
// both stages. The Content-Type header is left for the browser to set, since
// it must include the multipart boundary fetch/FormData generates.
// Resolves to true only when Netlify accepted the submission, so a failed send
// can be shown to the visitor instead of a success screen. Outside Netlify
// hosting (e.g. a local preview) the endpoint doesn't exist and this is false.
function submitToNetlify(formName, fields, timeoutMs = 20000) {
  const formData = new FormData();
  formData.append('form-name', formName);
  Object.entries(fields).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach(v => formData.append(key, v));
    } else {
      formData.append(key, value);
    }
  });
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  return fetch('/', { method: 'POST', body: formData, signal: abort.signal })
    .then((res) => {
      if (!res.ok) console.warn('Netlify Forms submission refused:', res.status);
      return res.ok;
    })
    .catch((err) => {
      console.warn('Netlify Forms submission failed:', err);
      return false;
    })
    .finally(() => clearTimeout(timer));
}

// --- uploads ---
// Netlify takes one file per field and refuses requests over 8 MB. Each file
// therefore gets its own field (photo-1, logo-1, ...), photos are shrunk in
// the browser first, and anything over the limit is reported, never dropped.
const MAX_FILES = 5;                          // per upload box
const PHOTO_MAX_EDGE = 1600;                  // px, long side
const PHOTO_MIN_BYTES = 300 * 1000;
const PHOTO_MAX_BYTES = 500 * 1000;
const UPLOAD_MAX_BYTES = 7.5 * 1000 * 1000;   // leaves room for the answers

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable image')); };
    img.src = url;
  });
}

// A JPEG no larger than 1600px, aiming for 300 to 500 KB. A file the browser can't read
// as an image (a PDF, or HEIC outside Safari) is returned unchanged, so it
// still gets sent and still counts toward the limit.
async function shrinkPhoto(file) {
  if (!file.type.startsWith('image/')) return file;
  try {
    const img = await loadImage(file);
    if (!img.naturalWidth || !img.naturalHeight) return file;
    let edge = PHOTO_MAX_EDGE;
    let blob = null;
    for (;;) {
      const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.78, 0.7, 0.62]) {
        blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (!blob || blob.size <= PHOTO_MAX_BYTES) break;
      }
      if (!blob || blob.size <= PHOTO_MAX_BYTES || edge <= 1000) {
        // Well under the target: spend a little more on quality.
        if (blob && blob.size < PHOTO_MIN_BYTES) {
          const finer = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.93));
          if (finer && finer.size <= PHOTO_MAX_BYTES) blob = finer;
        }
        break;
      }
      edge = Math.round(edge * 0.85);
    }
    if (!blob) return file;
    return new File([blob], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' });
  } catch (e) {
    return file;
  }
}

function numberedFields(prefix, files) {
  return Object.fromEntries((files || []).map((file, i) => [`${prefix}-${i + 1}`, file]));
}

function buildFormFields() {
  const fileCount = (quiz.answers.logoFiles || []).length + (quiz.answers.photoFiles || []).length;
  return {
    'business-name': quiz.answers.businessName || '',
    'program': quiz.answers.program || '',
    'description': quiz.answers.description || '',
    'has-logo': quiz.answers.hasLogo || '',
    'size': quiz.answers.size || '',
    'pages': (quiz.answers.pages || []).join(', '),
    'complexity': quiz.answers.complexity || '',
    'complexity-detail': quiz.answers.complexityDetail || '',
    'vibe': (quiz.answers.vibes || []).join(', '),
    'vibe-other': (quiz.answers.vibes || []).includes('other') ? quiz.answers.vibeOther || '' : '',
    'recommended-tier': quiz.answers.recommendedTier || '',
    'name': quiz.answers.name || '',
    'email': quiz.answers.email || '',
    'logo-design-request': quiz.answers.logoDesignRequest || '',
    ...numberedFields('logo', quiz.answers.logoFiles),
    'photo-choice': quiz.answers.photoChoice || '',
    ...numberedFields('photo', quiz.answers.photoFiles),
    'file-count': fileCount ? String(fileCount) : '',
    'domain': quiz.answers.domain || '',
    'hosting-interest': quiz.answers.hostingInterest || ''
  };
}

// Opened from the 3D product visuals page (<body data-service="3d">), the
// questionnaire is shorter: the website questions (size, features, style,
// logo, domain, hosting) are skipped and the recap shows the 3D price.
const is3d = (a) => a.service === '3d';
const PLAN_KEYS = { basic: 'Basic', standard: 'Standard', premium: 'Premium' };

// When quiz.answers.preselectedTier is set (entered via a specific pricing
// card's button rather than a generic "get started" entry point), the tier
// is already known, so the whole Scope phase (page count, complexity) is
// skipped -- there's nothing left for it to determine.
const STEP_DEFS = [
  { id: 'business-name', phaseKey: 'quiz.phaseBasics' },
  { id: 'description', phaseKey: 'quiz.phaseBasics' },
  { id: 'email', phaseKey: 'quiz.phaseBasics' },
  { id: 'size', phaseKey: 'quiz.phaseScope', when: a => !a.preselectedTier && !is3d(a) },
  { id: 'pages-checklist', phaseKey: 'quiz.phaseScope', when: a => !a.preselectedTier && !is3d(a) && a.size === 'notsure' },
  { id: 'complexity', phaseKey: 'quiz.phaseScope', when: a => !a.preselectedTier && !is3d(a) },
  { id: 'complexity-detail', phaseKey: 'quiz.phaseScope', when: a => !a.preselectedTier && !is3d(a) && a.complexity === 'yes' },
  { id: 'vibe', phaseKey: 'quiz.phaseStyleTimeline', when: a => !is3d(a) },
  { id: 'recommendation', phaseKey: 'quiz.phaseRecommendation' }
];

// Launch and Grow carry a founding rate alongside the regular price (see the
// pricing cards in index.html); Studio never has one. Both this screen and
// the pricing cards read the exact same pricing.* keys from js/i18n-strings.js
// via t(), so the two can't drift apart -- this just adds the founding-rate
// fields the pricing cards already use to the same lookup.
function getTierInfo(tier) {
  const hasFoundingRate = tier === 'launch' || tier === 'grow';
  return {
    name: t(`pricing.${tier}.name`),
    price: t(`pricing.${tier}.price`),
    turnaround: t(`pricing.${tier}.turnaround`),
    foundingPrice: hasFoundingRate ? t(`pricing.${tier}.foundingPrice`) : null,
    foundingLabel: hasFoundingRate ? t('pricing.foundingLabel') : null
  };
}

const quiz = {
  answers: {},
  currentStepId: STEP_DEFS[0].id
};

const overlay = document.getElementById('quiz-overlay');
const modal = document.getElementById('quiz-modal');
const progressFill = document.getElementById('quiz-progress-fill');
const phaseLabel = document.getElementById('quiz-phase');
const stepEls = document.querySelectorAll('.quiz-step');

function getActiveSteps() {
  return STEP_DEFS.filter(s => !s.when || s.when(quiz.answers));
}

function renderStep(id) {
  stepEls.forEach(el => el.classList.toggle('active', el.dataset.step === id));
  const def = STEP_DEFS.find(s => s.id === id);
  const active = getActiveSteps();
  const idx = active.findIndex(s => s.id === id);
  if (def) phaseLabel.textContent = t(def.phaseKey);
  if (id === 'description') {
    const forProduct = is3d(quiz.answers);
    const node = document.querySelector('.quiz-step[data-step="description"]');
    node.querySelector('.quiz-question').textContent =
      t(forProduct ? 'quiz.visuals.descriptionQuestion' : 'quiz.description.question');
    node.querySelector('.quiz-input').placeholder =
      t(forProduct ? 'quiz.visuals.descriptionPlaceholder' : 'quiz.description.placeholder');
  }
  if (idx >= 0) progressFill.style.width = `${((idx + 1) / active.length) * 100}%`;
  const first = active[0];
  const stepEl = document.querySelector(`.quiz-step[data-step="${id}"] .quiz-input`);
  if (stepEl) setTimeout(() => stepEl.focus(), 350);
}

function goToStep(id) {
  quiz.currentStepId = id;
  renderStep(id);
}

function goNext() {
  const active = getActiveSteps();
  const idx = active.findIndex(s => s.id === quiz.currentStepId);
  if (idx < active.length - 1) goToStep(active[idx + 1].id);
}

function goBack() {
  const active = getActiveSteps();
  const idx = active.findIndex(s => s.id === quiz.currentStepId);
  if (idx > 0) goToStep(active[idx - 1].id);
}

// --- open / close ---
// Basic modal focus management: the rest of the page is made inert (so
// background content can't be tabbed to or read by a screen reader while
// the overlay is up), Tab is trapped inside the modal, and focus returns to
// whatever opened the quiz once it closes.
let lastFocusedBeforeOpen = null;

function setBackgroundInert(isInert) {
  Array.from(document.body.children).forEach(el => {
    if (el !== overlay) el.inert = isInert;
  });
}

function trapFocus(e) {
  if (e.key !== 'Tab') return;
  const focusable = Array.from(modal.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter(el => el.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

// `tier` is set when opened from a specific pricing card's button (Launch,
// Grow, or Studio), rather than a generic entry point like the nav link,
// which doesn't know a tier yet. `program` marks the entry point itself
// (currently only "founding", from the founding-clients button) so the
// inquiry email can show who applied through it; every other entry point
// leaves it unset.
function openQuiz(tier, program, plan) {
  lastFocusedBeforeOpen = document.activeElement;
  setBackgroundInert(true);
  document.addEventListener('keydown', trapFocus);
  quiz.answers = {};
  if (tier) quiz.answers.preselectedTier = tier;
  if (program) quiz.answers.program = program;
  if (document.body.dataset.service === '3d') {
    quiz.answers.service = '3d';
    quiz.answers.program = '3d-visuals';
    if (PLAN_KEYS[plan]) quiz.answers.plan = plan;
  }
  const forProduct = is3d(quiz.answers);
  document.querySelectorAll('.quiz-web-only').forEach(el => { el.hidden = forProduct; });
  document.getElementById('quiz-photos-subtext').textContent =
    t(forProduct ? 'quiz.visuals.photosSubtext' : 'quiz.postSubmit.subtext');
  quiz.currentStepId = STEP_DEFS[0].id;
  document.querySelectorAll('.quiz-input').forEach(el => { el.value = ''; el.style.borderColor = ''; });
  document.querySelectorAll('.option-card.selected').forEach(el => el.classList.remove('selected'));
  document.querySelectorAll('.option-card[aria-pressed]').forEach(el => el.setAttribute('aria-pressed', 'false'));
  document.querySelectorAll('.quiz-options.error').forEach(el => el.classList.remove('error'));
  document.getElementById('quiz-vibe-other-input').hidden = true;
  document.querySelectorAll('#quiz-pages-checklist input').forEach(el => { el.checked = false; });
  document.querySelectorAll('#quiz-pages-checklist .check-card').forEach(el => el.classList.remove('checked'));
  document.getElementById('dropzone-files').innerHTML = '';
  document.getElementById('quiz-no-photos').style.display = '';
  document.getElementById('logo-dropzone-files').innerHTML = '';
  resetSending();
  document.getElementById('quiz-logo-dropzone').hidden = true;
  document.getElementById('quiz-logo-design-block').hidden = true;
  document.getElementById('quiz-booking-heading').hidden = false;
  document.getElementById('quiz-booking-subtext').hidden = false;
  document.getElementById('quiz-booking-confirmed-heading').hidden = true;
  document.getElementById('quiz-booking-confirmed-subtext').hidden = true;
  document.getElementById('quiz-skip-booking').hidden = false;
  document.getElementById('quiz-booking-done').hidden = true;
  calEmbedInitialized = false;
  document.getElementById('quiz-cal-embed').innerHTML = '';
  renderStep(quiz.currentStepId);
  overlay.classList.add('open');
  requestAnimationFrame(() => overlay.classList.add('show'));
  document.body.style.overflow = 'hidden';
}

function closeQuiz() {
  overlay.classList.remove('show');
  document.body.style.overflow = '';
  setTimeout(() => overlay.classList.remove('open'), 300);
  document.removeEventListener('keydown', trapFocus);
  setBackgroundInert(false);
  if (lastFocusedBeforeOpen && document.body.contains(lastFocusedBeforeOpen)) {
    lastFocusedBeforeOpen.focus();
  }
  lastFocusedBeforeOpen = null;
}

document.querySelectorAll('.js-open-quiz').forEach(el => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    openQuiz(el.dataset.tier, el.dataset.program, el.dataset.plan);
  });
});

document.getElementById('quiz-close').addEventListener('click', closeQuiz);

// First-screen shortcut for visitors who don't want the guided questions at
// all: jump straight to the booking step, skipping every phase and the
// post-submit extras step. Cal's own booker form collects name/email itself,
// so no contact info is lost even though our own fields are bypassed.
document.getElementById('quiz-skip-to-booking').addEventListener('click', () => goToStep('booking'));
overlay.addEventListener('click', (e) => {
  if (e.target === overlay) closeQuiz();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overlay.classList.contains('open')) closeQuiz();
});

// --- text input steps ---
// Enter advances a step the same way clicking its primary button would,
// for every single-line field (including quiz-name and quiz-domain, which
// have no data-field since they're read directly by id rather than via
// quiz.answers). Textareas are excluded so Enter keeps its normal job of
// inserting a newline instead of submitting the step.
document.querySelectorAll('.quiz-input').forEach(input => {
  if (input.tagName === 'TEXTAREA') return;
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    input.closest('.quiz-step').querySelector('.quiz-nav .btn.primary')?.click();
  });
});

document.querySelectorAll('.quiz-step .quiz-next').forEach(btn => {
  btn.addEventListener('click', () => {
    const step = btn.closest('.quiz-step');
    const input = step.querySelector('.quiz-input[data-field]');

    if (step.dataset.step === 'email') {
      const email = input.value.trim();
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      input.style.borderColor = emailValid ? '' : 'rgba(255,120,120,0.6)';
      if (!emailValid) return;
      quiz.answers.email = email;
      // Captured as soon as Phase 1 is done, so an inquiry with just a
      // business name, description, and email on file isn't lost entirely
      // if the visitor abandons the questionnaire before ever hitting Submit.
      submitToNetlify('project-inquiry-lead', { 'submission-stage': 'partial', ...buildFormFields() });
      goNext();
      return;
    }

    if (step.dataset.step === 'vibe') {
      const group = step.querySelector('.quiz-options[data-field="vibes"]');
      if (!quiz.answers.vibes || !quiz.answers.vibes.length) {
        group.classList.add('error');
        return;
      }
      group.classList.remove('error');
    }

    if (input) quiz.answers[input.dataset.field] = input.value.trim();
    if (step.dataset.step === 'pages-checklist') {
      quiz.answers.pages = Array.from(step.querySelectorAll('input:checked')).map(el => el.value);
    }
    goNext();
  });
});

document.querySelectorAll('.quiz-step .quiz-back').forEach(btn => {
  btn.addEventListener('click', goBack);
});

// --- option cards: single-select auto-advances; multi-select (data-multi,
// currently just vibe) toggles selection and waits for Next instead ---
document.querySelectorAll('.quiz-options[data-field]').forEach(group => {
  const field = group.dataset.field;
  const isMulti = group.dataset.multi === 'true';
  group.querySelectorAll('.option-card').forEach(card => {
    card.addEventListener('click', () => {
      if (isMulti) {
        const selected = card.classList.toggle('selected');
        card.setAttribute('aria-pressed', String(selected));
        quiz.answers[field] = Array.from(group.querySelectorAll('.option-card.selected')).map(c => c.dataset.value);
        group.classList.remove('error');
        if (card.dataset.value === 'other') {
          document.getElementById('quiz-vibe-other-input').hidden = !selected;
        }
        return;
      }
      group.querySelectorAll('.option-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      quiz.answers[field] = card.dataset.value;
      if (group.closest('.quiz-step').dataset.step === 'post-submit') return;
      setTimeout(goNext, 320);
    });
  });
});

// --- pages checklist ---
document.querySelectorAll('#quiz-pages-checklist .check-card input').forEach(cb => {
  cb.addEventListener('change', () => {
    cb.closest('.check-card').classList.toggle('checked', cb.checked);
  });
});

// --- recommendation ---
function blurbKeyForTier(tier) {
  if (tier === 'studio') return 'quiz.recommendation.blurbStudio';
  if (tier === 'launch') return 'quiz.recommendation.blurbLaunch';
  return 'quiz.recommendation.blurbGrow';
}

function computeRecommendation() {
  const a = quiz.answers;
  let pageCount;
  if (a.size === 'one') pageCount = 1;
  else if (a.size === 'few') pageCount = 4;
  else if (a.size === 'full') pageCount = 7;
  else pageCount = (a.pages && a.pages.length) || 4;

  const complex = a.complexity === 'yes';
  let tier;
  if (complex || pageCount >= 6) tier = 'studio';
  else if (pageCount === 1) tier = 'launch';
  else tier = 'grow';

  const blurbKey = complex ? 'quiz.recommendation.blurbComplex' : blurbKeyForTier(tier);
  return { tier, blurb: t(blurbKey) };
}

// The recommendation step doubles as a confirmation screen when the tier was
// already chosen (a specific pricing card's button), rather than computed
// from Scope-phase answers that were never asked in that path.
function renderVisualsRecap() {
  const plan = PLAN_KEYS[quiz.answers.plan];
  quiz.answers.recommendedTier = plan ? `3d-${quiz.answers.plan}` : '3d-visuals';
  document.getElementById('quiz-recommend-question').textContent = t('quiz.visuals.recQuestion');
  document.getElementById('recommend-tier').textContent =
    plan ? `${t('quiz.visuals.tierName')} · ${plan}` : t('quiz.visuals.tierName');
  const price = plan
    ? t(`pricing.v3d${plan}`)
    : `${t('quiz.visuals.fromPre')}${t('pricing.v3dBasic')}${t('quiz.visuals.fromPost')}`;
  document.getElementById('recommend-price').innerHTML =
    `<div class="price-group"><span>${price}</span><span class="tax-note">${t('pricing.taxIncluded')}</span></div>`;
  document.getElementById('recommend-founding-label').hidden = true;
  document.getElementById('recommend-turnaround').textContent = t('quiz.visuals.turnaround');
  document.getElementById('recommend-blurb').textContent = t('quiz.visuals.blurb');
}

function renderRecommendation() {
  if (is3d(quiz.answers)) { renderVisualsRecap(); return; }
  const preselected = quiz.answers.preselectedTier;
  const { tier, blurb } = preselected
    ? { tier: preselected, blurb: t(blurbKeyForTier(preselected)) }
    : computeRecommendation();
  const info = getTierInfo(tier);
  quiz.answers.recommendedTier = tier;
  document.getElementById('quiz-recommend-question').textContent =
    t(preselected ? 'quiz.recommendation.questionConfirm' : 'quiz.recommendation.question');
  document.getElementById('recommend-tier').textContent = info.name;
  const priceEl = document.getElementById('recommend-price');
  const foundingLabelEl = document.getElementById('recommend-founding-label');
  if (info.foundingPrice) {
    const note = `<span class="tax-note">${t('pricing.taxIncluded')}</span>`;
    priceEl.innerHTML = `<div class="price-group"><span class="price-founding">${info.foundingPrice}</span>${note}</div>` +
      `<div class="price-group"><span class="price-regular">${info.price}</span>${note}</div>`;
    foundingLabelEl.textContent = info.foundingLabel;
    foundingLabelEl.hidden = false;
  } else {
    priceEl.innerHTML = info.price;
    foundingLabelEl.hidden = true;
  }
  document.getElementById('recommend-turnaround').textContent = info.turnaround;
  document.getElementById('recommend-blurb').textContent = blurb;
}

// recompute the recommendation right as that step becomes visible
const recommendationStepEl = document.querySelector('.quiz-step[data-step="recommendation"]');
const stepObserver = new MutationObserver(() => {
  if (recommendationStepEl.classList.contains('active')) renderRecommendation();
});
stepObserver.observe(recommendationStepEl, { attributes: true, attributeFilter: ['class'] });

// keep the recommendation and thanks heading in sync with the active language
let lastFirstName = '';
window.AuraI18n.onChange(() => {
  if (recommendationStepEl.classList.contains('active')) renderRecommendation();
  if (lastFirstName) {
    document.getElementById('quiz-thanks-heading').textContent =
      t('quiz.thanks.headingTemplate').replace('{name}', lastFirstName);
  }
});

const submitBtn = document.getElementById('quiz-submit');
const finishBtn = document.getElementById('quiz-finish-extras');
const skipBtn = document.getElementById('quiz-skip-extras');
let sendingExtras = false;

function showError(id, html) {
  const el = document.getElementById(id);
  el.innerHTML = html;
  el.hidden = !html;
}

submitBtn.addEventListener('click', async () => {
  const nameInput = document.getElementById('quiz-name');
  const name = nameInput.value.trim();

  nameInput.style.borderColor = name ? '' : 'rgba(255,120,120,0.6)';
  if (!name || submitBtn.disabled) return;

  quiz.answers.name = name;
  const answers = quiz.answers;

  // email was already captured (and validated) at the end of Phase 1; this
  // submission just carries the fuller answer set now that Phase 4 is done.
  // Captured now so the lead isn't lost even if the visitor closes the modal
  // before reaching (or instead of completing) the optional extras step.
  showError('quiz-submit-error', '');
  submitBtn.disabled = true;
  submitBtn.textContent = t('quiz.upload.sending');
  const sent = await submitToNetlify('project-inquiry', { 'submission-stage': 'initial', ...buildFormFields() });
  if (answers !== quiz.answers) return; // the questionnaire was reopened meanwhile
  submitBtn.disabled = false;
  submitBtn.textContent = t('quiz.recommendation.submit');
  if (!sent) {
    showError('quiz-submit-error', t('quiz.upload.sendFailed'));
    return;
  }

  lastFirstName = name.split(' ')[0];
  const heading = document.getElementById('quiz-thanks-heading');
  heading.textContent = t('quiz.thanks.headingTemplate').replace('{name}', lastFirstName);
  goToStep('post-submit');
});

// --- post-submit optional extras ---

// Reusable dropzone wiring: click-to-choose, drag/drop, and rendering the
// list of chosen filenames. Used for both the logo upload and the photos
// upload, which are otherwise independent (different trigger, different
// answer field).
function setupDropzone(dropzoneEl, fileInputEl, onFilesChosen) {
  function handleFiles(files) {
    if (!files || !files.length) return;
    const chosen = Array.from(files);
    fileInputEl.value = ''; // so choosing the same files again still registers
    onFilesChosen(chosen);
  }
  dropzoneEl.addEventListener('click', () => fileInputEl.click());
  // The dropzone is a div with role="button" (drag-and-drop needs a plain
  // element, not a real <button>, to avoid native button drag behavior), so
  // Enter/Space activation has to be wired up by hand to keep it reachable
  // from the keyboard.
  dropzoneEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    fileInputEl.click();
  });
  fileInputEl.addEventListener('change', () => handleFiles(fileInputEl.files));
  ['dragover', 'dragenter'].forEach(evt => {
    dropzoneEl.addEventListener(evt, (e) => { e.preventDefault(); dropzoneEl.classList.add('dragover'); });
  });
  ['dragleave', 'drop'].forEach(evt => {
    dropzoneEl.addEventListener(evt, (e) => { e.preventDefault(); dropzoneEl.classList.remove('dragover'); });
  });
  dropzoneEl.addEventListener('drop', (e) => handleFiles(e.dataTransfer.files));
}

const noPhotos = document.getElementById('quiz-no-photos');
const uploadBoxes = [
  { zone: 'quiz-logo-dropzone', input: 'quiz-logo-file-input', list: 'logo-dropzone-files', answer: 'logoFiles', prepare: (f) => f },
  { zone: 'quiz-dropzone', input: 'quiz-file-input', list: 'dropzone-files', answer: 'photoFiles', prepare: shrinkPhoto }
];

const megabytes = (bytes) => (bytes / 1e6).toFixed(1);
const readableSize = (bytes) => bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${megabytes(bytes)} MB`;

// What stops the chosen files from being sent, as a message ('' if nothing).
function uploadProblem() {
  const crowded = uploadBoxes.find((box) => box.tooMany);
  if (crowded) return t('quiz.upload.tooMany').replace('{count}', crowded.tooMany);
  const total = uploadBoxes.reduce((sum, box) => sum + (quiz.answers[box.answer] || []).reduce((n, f) => n + f.size, 0), 0);
  return total > UPLOAD_MAX_BYTES ? t('quiz.upload.tooLarge').replace('{size}', megabytes(total)) : '';
}

function refreshUploads() {
  const preparing = uploadBoxes.some((box) => box.preparing);
  finishBtn.disabled = preparing || sendingExtras;
  skipBtn.disabled = sendingExtras;
  finishBtn.textContent = t(sendingExtras ? 'quiz.upload.sending' : preparing ? 'quiz.upload.preparing' : 'quiz.postSubmit.finishBtn');
  showError('quiz-upload-error', uploadProblem());
}

async function chooseFiles(box, files) {
  const answers = quiz.answers;
  const pick = box.pick = (box.pick || 0) + 1;
  const list = document.getElementById(box.list);
  list.innerHTML = '';
  answers[box.answer] = [];
  box.tooMany = files.length > MAX_FILES ? files.length : 0;
  box.preparing = !box.tooMany;
  showError('quiz-extras-error', '');
  refreshUploads();
  if (box.tooMany) return;
  const ready = [];
  for (const file of files) ready.push(await box.prepare(file));
  if (pick !== box.pick || answers !== quiz.answers) return; // chosen again meanwhile
  box.preparing = false;
  answers[box.answer] = ready;
  ready.forEach((f) => {
    const tag = document.createElement('span');
    tag.textContent = `${f.name} · ${readableSize(f.size)}`;
    list.appendChild(tag);
  });
  if (box.answer === 'photoFiles') noPhotos.style.display = 'none';
  refreshUploads();
}

function resetSending() {
  sendingExtras = false;
  uploadBoxes.forEach((box) => { box.pick = (box.pick || 0) + 1; box.tooMany = 0; box.preparing = false; });
  submitBtn.disabled = false;
  submitBtn.textContent = t('quiz.recommendation.submit');
  showError('quiz-submit-error', '');
  showError('quiz-extras-error', '');
  refreshUploads();
}

uploadBoxes.forEach((box) => {
  setupDropzone(document.getElementById(box.zone), document.getElementById(box.input), (files) => chooseFiles(box, files));
});

// "Do you have a logo already?" (post-submit): reveal the upload immediately
// on Yes, or the design-request follow-up on No.
const logoDropzoneEl = document.getElementById('quiz-logo-dropzone');
const logoDesignBlockEl = document.getElementById('quiz-logo-design-block');
document.querySelectorAll('#post-submit-logo-options .option-card').forEach(card => {
  card.addEventListener('click', () => {
    const hasLogo = card.dataset.value === 'yes';
    logoDropzoneEl.hidden = !hasLogo;
    logoDesignBlockEl.hidden = hasLogo;
  });
});

function captureDomainField() {
  const domain = document.getElementById('quiz-domain').value.trim();
  if (domain) quiz.answers.domain = domain;
}

async function finishExtras() {
  if (finishBtn.disabled) return;
  if (uploadProblem()) {
    refreshUploads();
    document.getElementById('quiz-upload-error').scrollIntoView({ block: 'center' });
    return;
  }
  captureDomainField();
  const answers = quiz.answers;
  // A second, fuller submission, only when the visitor actually completed this
  // step (not skipped) since skipping adds no new information over the
  // initial submission already sent when they hit Submit.
  showError('quiz-extras-error', '');
  sendingExtras = true;
  refreshUploads();
  const sent = await submitToNetlify('project-inquiry-lead', { 'submission-stage': 'extras', ...buildFormFields() }, 45000);
  if (answers !== quiz.answers) return;
  sendingExtras = false;
  refreshUploads();
  if (!sent) {
    showError('quiz-extras-error', t('quiz.upload.extrasFailed'));
    return;
  }
  goToStep('thanks');
}

function skipExtras() {
  goToStep('thanks');
}

finishBtn.addEventListener('click', finishExtras);
skipBtn.addEventListener('click', skipExtras);
document.getElementById('quiz-thanks-continue').addEventListener('click', () => goToStep('booking'));

// --- final step: book a discovery call (Cal.com inline embed) ---

// The embed step is display:none until active, and Cal's inline embed needs
// a visible container to size itself into, so it's initialized lazily on
// first activation rather than eagerly on page load. Reset (see openQuiz)
// whenever the modal reopens, so a visitor who reaches the booking step more
// than once in the same page load -- e.g. once via the skip-to-booking
// shortcut with no name/email yet, then again later after completing the
// full flow -- gets a fresh embed with whatever's actually known by then,
// rather than being stuck with the first attempt's (possibly blank) prefill.
let calEmbedInitialized = false;

// Swap the booking step into its post-booking state: hide the "book later"
// escape hatch (no longer relevant once a call is on the calendar) and
// replace the heading/subtext with a brief confirmation, matching the
// pattern used elsewhere in the quiz of two static, i18n-bound blocks with
// only one visible at a time rather than mutating text at runtime.
function onBookingSuccessful() {
  document.getElementById('quiz-booking-heading').hidden = true;
  document.getElementById('quiz-booking-subtext').hidden = true;
  document.getElementById('quiz-booking-confirmed-heading').hidden = false;
  document.getElementById('quiz-booking-confirmed-subtext').hidden = false;
  document.getElementById('quiz-skip-booking').hidden = true;
  document.getElementById('quiz-booking-done').hidden = false;
}

function initCalEmbed() {
  if (calEmbedInitialized || typeof Cal !== 'function') return;
  calEmbedInitialized = true;
  Cal.ns['discovery-call']('inline', {
    elementOrSelector: '#quiz-cal-embed',
    // name/email prefill the booker form with what the Recommendation step
    // already collected, so the client isn't asked for the same info twice.
    config: {
      layout: 'month_view',
      theme: 'dark',
      name: quiz.answers.name || '',
      email: quiz.answers.email || ''
    },
    calLink: 'maximilien-cat-ljsq1g/discovery-call'
  });
  Cal.ns['discovery-call']('on', {
    action: 'bookingSuccessful',
    callback: onBookingSuccessful
  });
}

const bookingStepEl = document.querySelector('.quiz-step[data-step="booking"]');
const bookingObserver = new MutationObserver(() => {
  if (bookingStepEl.classList.contains('active')) initCalEmbed();
});
bookingObserver.observe(bookingStepEl, { attributes: true, attributeFilter: ['class'] });

document.getElementById('quiz-skip-booking').addEventListener('click', closeQuiz);
document.getElementById('quiz-booking-done').addEventListener('click', closeQuiz);
