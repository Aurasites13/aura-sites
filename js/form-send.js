// --- shared by the website questionnaire (js/quiz.js) and the 3D quote form (js/quote.js) ---

// --- Netlify Forms submission ---
// Posts to one of the two static forms in templates/partials/quiz-forms.html. The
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
