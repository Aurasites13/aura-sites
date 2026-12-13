// Netlify Forms "submission-created" event function.
//
// Netlify invokes a function with exactly this filename automatically after
// every form submission on the site (this is Netlify's documented naming
// convention, not a name we chose; renaming this file stops it from firing).
// It does not change how the questionnaire submits in js/quiz.js, it only
// reacts to the submission Netlify already received and sends a nicely
// designed HTML email via Resend (https://resend.com) instead of relying on
// Netlify's own plain-text notification email.
//
// Before this works in production, set these in Netlify's dashboard under
// Site settings -> Environment variables:
//   RESEND_API_KEY   Your Resend API key (Resend dashboard -> API Keys)
//   TO_EMAIL         The address that should receive new inquiries
//   FROM_EMAIL       Optional. Defaults to onboarding@resend.dev (Resend's
//                    shared testing address, commonly spam-filtered). In
//                    production this is set to "Aura Sites
//                    <notifications@aurasites.studio>", a domain verified
//                    (DKIM + SPF) in Resend.

const https = require('https');

// Posts to Resend using Node's built-in https module rather than the global
// fetch() -- Netlify's function runtime version isn't something this repo
// controls, and older Node runtimes don't have fetch defined at all, which
// would throw immediately and get swallowed by the catch block below,
// silently producing "no email, no error visible" exactly like a real
// delivery failure would. https.request has been available in every Node
// version Netlify could plausibly be running, so this removes that variable
// entirely regardless of which runtime the function executes under.
function postToResend(apiKey, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = https.request(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        }
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, body: raw }));
      }
    );
    req.on('error', reject);
    req.setTimeout(8000, () => req.destroy(new Error('Resend did not answer within 8 seconds')));
    req.write(payload);
    req.end();
  });
}

// Fields shown in the email body, in display order. `enum: true` fields get
// light formatting (hyphens to spaces, capitalized) since their values are
// fixed option-card choices like "few" or "notsure"; everything else is shown
// exactly as submitted since it's free text the visitor typed themselves.
// Netlify takes one file per field, so the questionnaire numbers them.
const LOGO_KEYS = [1, 2, 3, 4, 5].map((n) => `logo-${n}`);
const PHOTO_KEYS = [1, 2, 3, 4, 5].map((n) => `photo-${n}`);

const FIELD_DEFS = [
  { key: 'business-name', label: 'Business name' },
  { key: 'program', label: 'Program', enum: true },
  { key: 'description', label: 'One-line description' },
  { key: 'has-logo', label: 'Has a logo already', enum: true },
  { key: 'size', label: 'Scope', enum: true },
  { key: 'pages', label: 'Pages needed' },
  { key: 'complexity', label: 'Needs payments, bookings, or logins', enum: true },
  { key: 'complexity-detail', label: 'Complexity details' },
  { key: 'vibe', label: 'Vibe', enum: true },
  { key: 'vibe-other', label: 'Vibe, in their own words' },
  { key: 'recommended-tier', label: 'Recommended tier', enum: true },
  { key: 'logo-design-request', label: 'Wants a logo designed', enum: true },
  { key: 'logo-files', label: 'Logo files uploaded', fileKeys: LOGO_KEYS },
  { key: 'photo-choice', label: 'Photo choice', enum: true },
  { key: 'files', label: 'Photo files uploaded', fileKeys: PHOTO_KEYS },
  { key: 'domain', label: 'Domain' },
  { key: 'hosting-interest', label: 'Interested in hosting', enum: true }
];

// Fields that only ever exist on the post-submit "extras" stage (the logo/
// photo upload step happens after Submit, so an "initial" submission can
// never carry them). The extras follow-up email only shows this subset
// instead of repeating everything already sent in the initial email.
const POST_SUBMIT_KEYS = new Set([
  'has-logo', 'logo-design-request', 'logo-files', 'photo-choice', 'files', 'domain', 'hosting-interest'
]);

function hasFileValue(value) {
  if (!value) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim() !== '';
  return true;
}

// The files in this submission that actually reached Netlify.
function filesIn(data, keys) {
  return keys.map((k) => data[k]).filter(hasFileValue);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Known option-card values, matching the questionnaire's own English labels
// (js/i18n-strings.js) so the email reads naturally instead of showing raw
// values like "notsure" or "corporate". Anything not in this map falls back to a
// simple hyphen-to-space, capitalized rendering.
const VALUE_LABELS = {
  yes: 'Yes',
  no: 'No',
  notsure: 'Not sure',
  one: 'One page',
  few: 'A few pages (3 to 5)',
  full: 'A full site (6+, maybe a blog)',
  clean: 'Clean & minimal',
  warm: 'Warm & friendly',
  bold: 'Bold & modern',
  corporate: 'Professional & corporate',
  launch: 'Launch',
  grow: 'Grow',
  studio: 'Studio',
  stock: 'Use stock photos',
  ai: 'Use AI-generated',
  founding: 'Founding client',
  '3d-visuals': '3D product visuals',
  '3d-basic': '3D product visuals: Basic',
  '3d-standard': '3D product visuals: Standard',
  '3d-premium': '3D product visuals: Premium'
};

function humanizeEnum(value) {
  const key = String(value).toLowerCase();
  if (VALUE_LABELS[key]) return VALUE_LABELS[key];
  return String(value)
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function fieldRowHtml(label, value, opts = {}) {
  const content = opts.raw ? value : escapeHtml(value);
  return `
    <tr>
      <td style="padding:10px 0; border-bottom:1px solid rgba(255,255,255,0.06);">
        <div style="font-family:Helvetica,Arial,sans-serif; font-size:11px; text-transform:uppercase; letter-spacing:0.05em; color:#6E8291; margin-bottom:3px;">${escapeHtml(label)}</div>
        <div style="font-family:Helvetica,Arial,sans-serif; font-size:15px; line-height:1.5; color:#EAF6FF;">${content}</div>
      </td>
    </tr>`;
}

// Netlify's own default notification email resolves a file field straight to
// its stored-file URL as a plain string (confirmed against a real submission:
// same field, same file, shown correctly there). This function's webhook
// payload apparently doesn't always hand us that same plain string though -
// that's what was producing the literal "[object Object]" text, so this
// handles a string, a { url, filename } style object, or an array of either
// (for the `multiple` file inputs), and falls back to the raw JSON instead of
// a useless "[object Object]" for any shape not accounted for here.
function fileLinksHtml(value) {
  const files = Array.isArray(value) ? value : [value];
  return files
    .map((f) => {
      if (typeof f === 'string') {
        let label = f;
        try { label = decodeURIComponent(f.split('/').pop()); } catch (e) { /* keep raw */ }
        return `<a href="${escapeHtml(f)}" style="color:#4DE8FF; text-decoration:none;">${escapeHtml(label)}</a>`;
      }
      if (f && typeof f === 'object') {
        const url = f.url || f.Url || f.link || f.path;
        if (url) {
          const label = f.filename || f.name || url;
          return `<a href="${escapeHtml(url)}" style="color:#4DE8FF; text-decoration:none;">${escapeHtml(label)}</a>`;
        }
        return escapeHtml(JSON.stringify(f));
      }
      return escapeHtml(String(f));
    })
    .join('<br>');
}

function buildEmailHtml(data, opts = {}) {
  const name = data.name || '(no name given)';
  const email = data.email || '';
  const isFollowUp = opts.followUp === true;
  const heading = isFollowUp ? 'Files added to inquiry' : 'New project inquiry';
  const stageBadgeColor = isFollowUp ? '#4DE8FF' : '#FF9F45';
  const stageBadgeText = isFollowUp
    ? 'Post-submit extras (already emailed once for this inquiry)'
    : 'Initial submission';

  // The follow-up only shows the fields that are new at this stage (logo/
  // photo uploads, domain, hosting interest) instead of repeating everything
  // already sent in the initial email.
  const fieldDefs = isFollowUp ? FIELD_DEFS.filter((f) => POST_SUBMIT_KEYS.has(f.key)) : FIELD_DEFS;

  let rows = fieldDefs
    .map((f) => {
      if (f.fileKeys) {
        const files = filesIn(data, f.fileKeys);
        return files.length ? fieldRowHtml(`${f.label} (${files.length})`, fileLinksHtml(files), { raw: true }) : '';
      }
      if (!data[f.key] || String(data[f.key]).trim() === '') return '';
      return fieldRowHtml(f.label, f.enum ? humanizeEnum(data[f.key]) : data[f.key]);
    })
    .join('');

  // The browser says how many files it sent; say so if fewer arrived.
  const attached = Number(data['file-count']) || 0;
  const arrived = filesIn(data, [...LOGO_KEYS, ...PHOTO_KEYS]).length;
  if (isFollowUp && arrived < attached) {
    rows = fieldRowHtml('Check: files missing',
      `The customer attached ${attached} but only ${arrived} arrived. Ask them to email the rest.`) + rows;
  }

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0; padding:0; background-color:#05060A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#05060A; padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background-color:#000000; border:1px solid rgba(77,232,255,0.25); border-radius:14px;">
          <tr>
            <td style="padding:32px 32px 20px; border-bottom:1px solid rgba(77,232,255,0.15);">
              <div style="font-family:Georgia,serif; font-size:12px; letter-spacing:0.1em; text-transform:uppercase; color:#4DE8FF; margin-bottom:10px;">Aura Sites</div>
              <div style="font-family:Helvetica,Arial,sans-serif; font-size:22px; font-weight:700; color:#EAF6FF; margin-bottom:12px;">${escapeHtml(heading)}</div>
              <span style="display:inline-block; font-family:Helvetica,Arial,sans-serif; font-size:11px; font-weight:600; letter-spacing:0.03em; color:#05060A; background-color:${stageBadgeColor}; padding:4px 10px; border-radius:100px;">${stageBadgeText}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 32px 4px;">
              <div style="font-family:Helvetica,Arial,sans-serif; font-size:11px; text-transform:uppercase; letter-spacing:0.05em; color:#6E8291; margin-bottom:4px;">From</div>
              <div style="font-family:Helvetica,Arial,sans-serif; font-size:19px; font-weight:600; color:#EAF6FF; margin-bottom:4px;">${escapeHtml(name)}</div>
              ${email ? `<div style="font-family:Helvetica,Arial,sans-serif; font-size:15px;"><a href="mailto:${escapeHtml(email)}" style="color:#4DE8FF; text-decoration:none;">${escapeHtml(email)}</a></div>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${rows}
              </table>
            </td>
          </tr>
        </table>
        <div style="max-width:560px; margin:20px auto 0; font-family:Helvetica,Arial,sans-serif; color:#6E8291; font-size:12px; text-align:center;">
          Sent automatically from the Aura Sites questionnaire.
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Only a plainly well-formed address becomes Reply-To: Resend rejects the whole
// email if this field is malformed.
const REPLY_TO_PATTERN = /^[A-Za-z0-9_%+'-]+(\.[A-Za-z0-9_%+'-]+)*@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;

// A failed email must show up in Netlify's function log: one searchable line
// and an error status. The inquiry itself stays under Forms in Netlify.
function notSent(statusCode, reason, payload) {
  const ref = payload ? `form ${payload.form_name || '?'}, submission ${payload.id || '?'}` : 'unreadable submission';
  console.error(`submission-created: EMAIL NOT SENT (${ref}): ${reason}`);
  return { statusCode, body: `Email not sent: ${reason}` };
}

exports.handler = async (event) => {
  let payload;
  try {
    ({ payload } = JSON.parse(event.body || '{}'));
    const data = (payload && payload.data) || {};

    // Extra spam guard: Netlify's own honeypot check normally filters these
    // out before this function even runs, but skip sending just in case.
    if (data['bot-field']) {
      return { statusCode: 200, body: 'Skipped (honeypot triggered)' };
    }

    // This function fires on every form submission on the whole site, for
    // both the project-inquiry and project-inquiry-lead forms alike, and for
    // all three submission stages the questionnaire ever sends:
    //   partial  - right after the email step; never emailed, just a
    //              contactable record in case the visitor abandons early.
    //   initial  - fired on Submit. Always emailed: this is the one
    //              guaranteed notification for every completed inquiry.
    //   extras   - fired from the post-submit step's Finish button, which is
    //              the *only* stage that can ever carry the logo/photo
    //              uploads (those steps happen after Submit, so "initial"
    //              can never contain them). Only emailed when it actually
    //              carries files, as a short follow-up -- most inquiries
    //              still produce exactly one email; only the ones with
    //              uploads produce a second, clearly-labeled one.
    const stage = data['submission-stage'];
    if (stage === 'partial') {
      return { statusCode: 200, body: 'Skipped (stage: partial)' };
    }
    const isExtrasFollowUp = stage === 'extras';
    if (isExtrasFollowUp && !Number(data['file-count']) && !filesIn(data, [...LOGO_KEYS, ...PHOTO_KEYS]).length) {
      return { statusCode: 200, body: 'Skipped (stage: extras, no files attached)' };
    }

    const apiKey = process.env.RESEND_API_KEY;
    const toEmail = process.env.TO_EMAIL;
    const fromEmail = process.env.FROM_EMAIL || 'Aura Sites <onboarding@resend.dev>';

    if (!apiKey || !toEmail) {
      return notSent(500, 'missing RESEND_API_KEY or TO_EMAIL environment variable', payload);
    }

    const subjectName = data.name || data.email || 'a new lead';
    const subjectPrefix = isExtrasFollowUp ? 'Files added to inquiry' : 'New project inquiry';
    // Questionnaires opened on the /3d page send program "3d-visuals".
    const subjectTag = data.program === '3d-visuals' ? '[3D] ' : '';
    const message = {
      from: fromEmail,
      to: [toEmail],
      subject: `${subjectTag}${subjectPrefix}: ${subjectName}`,
      html: buildEmailHtml(data, { followUp: isExtrasFollowUp })
    };
    const replyTo = String(data.email || '').trim();
    if (REPLY_TO_PATTERN.test(replyTo)) message.reply_to = replyTo;
    const res = await postToResend(apiKey, message);

    if (res.status < 200 || res.status >= 300) {
      return notSent(502, `Resend API error ${res.status} ${res.body}`, payload);
    }

    console.log('submission-created: email sent', res.status, res.body);
    return { statusCode: 200, body: 'Email sent' };
  } catch (err) {
    return notSent(500, (err && err.message) || String(err), payload);
  }
};
