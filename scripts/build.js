#!/usr/bin/env node
// --- Static per-language page generator ---
//
// What this does: reads the page templates in templates/*.html (written
// once, in the same data-i18n style the site has always used) and the
// single source of truth in js/i18n-strings.js, and writes out one fully
// static HTML file per page per language:
//   - Japanese at the repo root (index.html, privacy.html, about.html, ...)
//   - English under en/ (en/index.html, en/privacy.html, ...)
// Every data-i18n/-content/-placeholder/-alt/-aria-label/-tooltip binding
// is resolved to real text at build time, so a crawler reading the raw
// HTML of either version sees that language's real content, not a
// client-side toggle. The output is plain static files -- nothing here
// needs a server, so it still deploys on Netlify exactly like before.
//
// How to run it, whenever template or i18n content changes:
//   node scripts/build.js
//
// It has no npm dependencies (plain Node, no package.json needed).

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATES_DIR = path.join(ROOT, 'templates');
const SITE_ORIGIN = 'https://aurasites.studio';

// --- load the i18n dictionary the same way the browser does ---
const sandbox = { window: {} };
const i18nSrc = fs.readFileSync(path.join(ROOT, 'js', 'i18n-strings.js'), 'utf8');
// eslint-disable-next-line no-new-func
new Function('window', i18nSrc)(sandbox.window);
const AURA_I18N = sandbox.window.AURA_I18N;

// --- page registry: one entry per page, both languages generated from it ---
// changefreq/priority mirror this same site's own prior sitemap.xml values;
// carried here so the sitemap can be generated from this one registry too.
const PAGES = [
  { slug: '', templateFile: 'index.html', breadcrumbKey: null, changefreq: 'weekly', priority: '1.0' },
  { slug: 'privacy', templateFile: 'privacy.html', breadcrumbKey: null, changefreq: 'yearly', priority: '0.2' },
  { slug: 'about', templateFile: 'about.html', breadcrumbKey: 'aboutPage.breadcrumbCurrent', changefreq: 'monthly', priority: '0.7' },
  { slug: '3d', templateFile: '3d.html', breadcrumbKey: 'v3d.breadcrumbCurrent', changefreq: 'monthly', priority: '0.9' },
  { slug: 'restaurant-websites-tokyo', templateFile: 'restaurant-websites-tokyo.html', breadcrumbKey: 'restaurantPage.breadcrumbCurrent', changefreq: 'monthly', priority: '0.9' },
  { slug: 'case-study-asiatis', templateFile: 'case-study-asiatis.html', breadcrumbKey: 'caseStudyAsiatis.breadcrumbCurrent', changefreq: 'monthly', priority: '0.6' }
];

// --- i18n lookup, mirroring js/i18n.js's own fallback chain ---
function getPath(obj, keyPath) {
  return keyPath.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
}
function translate(lang, key) {
  const dict = AURA_I18N[lang] || AURA_I18N.en;
  let v = getPath(dict, key);
  if (v === undefined) v = getPath(AURA_I18N.en, key);
  if (v === undefined) v = key;
  // A handful of pricing keys (the meishi prices) are stored as plain
  // numbers, not formatted strings -- see the AuraFormatYen comment in
  // js/i18n-strings.js. Format here so the single numeric source of
  // truth reaches the page the same way whether it's resolved at build
  // time (here) or at runtime (js/i18n.js's own t()).
  if (typeof v === 'number') v = sandbox.window.AuraFormatYen(v);
  return v;
}
// Raw (unformatted) lookup for JSON-LD, which wants the bare number for
// an Offer's price, not the ¥-formatted display string.
function rawValue(lang, key) {
  const dict = AURA_I18N[lang] || AURA_I18N.en;
  let v = getPath(dict, key);
  if (v === undefined) v = getPath(AURA_I18N.en, key);
  return v;
}
function stripHtml(s) {
  return String(s).replace(/<[^>]*>/g, '');
}

// --- URL helpers ---
// Absolute URL for a page in a given language (used in canonical, hreflang,
// JSON-LD). Japanese lives at the root, English under /en/.
function absoluteUrl(slug, lang) {
  if (slug === '') return lang === 'en' ? `${SITE_ORIGIN}/en/` : `${SITE_ORIGIN}/`;
  const prefix = lang === 'en' ? '/en' : '';
  return `${SITE_ORIGIN}${prefix}/${slug}.html`;
}
// Root-relative URL for internal links (extensionless, matching this
// site's existing Netlify pretty-URL convention, e.g. /privacy).
function relativeUrl(slug, lang) {
  const prefix = lang === 'en' ? '/en' : '';
  if (slug === '') return lang === 'en' ? '/en/' : '/';
  return `${prefix}/${slug}`;
}
function outputPath(slug, lang) {
  const dir = lang === 'en' ? path.join(ROOT, 'en') : ROOT;
  const filename = slug === '' ? 'index.html' : `${slug}.html`;
  return path.join(dir, filename);
}

// --- JSON-LD builders (generated fresh per language from the same i18n
// data the visible page uses, rather than text-patching hardcoded JSON) ---
function wrapJsonLd(obj) {
  return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2).replace(/<wbr>|\u2060/g, '')}\n</script>`;
}
function buildProfessionalServiceJsonLd(lang) {
  return wrapJsonLd({
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: 'Aura Sites',
    url: absoluteUrl('', lang),
    logo: `${SITE_ORIGIN}/assets/logo/aura-sites-icon.svg`,
    description: translate(lang, 'meta.description'),
    inLanguage: lang,
    areaServed: [
      { '@type': 'City', name: 'Tokyo' },
      { '@type': 'Country', name: 'Japan' }
    ],
    availableLanguage: ['en', 'ja', 'fr'],
    // sameAs intentionally omitted (TODO: add once real Instagram/LinkedIn/
    // Google Business Profile URLs exist -- placeholder strings here would
    // make the schema invalid).
    founder: { '@type': 'Person', name: 'Maximilien' }
  });
}
function buildServiceJsonLd(lang) {
  const tierOffer = (tier, price) => {
    const offer = {
      '@type': 'Offer',
      name: translate(lang, `pricing.${tier}.name`),
      description: stripHtml(translate(lang, `pricing.${tier}.desc`))
    };
    if (price) {
      offer.price = price;
      offer.priceCurrency = 'JPY';
      // Additive alongside the price/priceCurrency shorthand above, not a
      // replacement for it -- the listed price already includes
      // consumption tax and is the final total (see pricing.taxNote on
      // the page itself).
      offer.priceSpecification = {
        '@type': 'PriceSpecification',
        price,
        priceCurrency: 'JPY',
        valueAddedTaxIncluded: true
      };
    }
    return offer;
  };
  return wrapJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Service',
    serviceType: 'Custom website design',
    provider: { '@type': 'ProfessionalService', name: 'Aura Sites' },
    areaServed: 'JP',
    inLanguage: lang,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Aura Sites pricing',
      itemListElement: [
        tierOffer('launch', '180000'),
        tierOffer('grow', '480000'),
        tierOffer('studio', null)
      ]
    }
  });
}
// Business card (meishi) design, modeled as its own Service rather than
// folded into the website OfferCatalog above, since it's a distinct
// service a client can buy with or without a website. The three
// per-unit surcharges (extra staff, premium paper, reprints) describe
// modifiers on an order rather than standalone purchasable offers, so
// they're left out of structured data and only appear in the visible
// copy. No @id fields, matching the rest of this file's JSON-LD.
function buildCardDesignJsonLd(lang) {
  const cardOffer = (priceKey, nameKey) => {
    const price = String(rawValue(lang, `pricing.${priceKey}`));
    return {
      '@type': 'Offer',
      name: translate(lang, nameKey),
      price,
      priceCurrency: 'JPY',
      // See the matching comment in buildServiceJsonLd's tierOffer.
      priceSpecification: {
        '@type': 'PriceSpecification',
        price,
        priceCurrency: 'JPY',
        valueAddedTaxIncluded: true
      }
    };
  };
  return wrapJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Service',
    serviceType: translate(lang, 'meishi.heading'),
    provider: { '@type': 'ProfessionalService', name: 'Aura Sites' },
    areaServed: 'JP',
    inLanguage: lang,
    description: stripHtml(translate(lang, 'meishi.lead')),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: translate(lang, 'meishi.heading'),
      itemListElement: [
        cardOffer('cardDesign', 'meishi.card1Name'),
        cardOffer('cardDesignPrint', 'meishi.card2Name'),
        cardOffer('cardAddonDesign', 'meishi.card3Name'),
        cardOffer('cardAddonPrint', 'meishi.card3AddonPrintName')
      ]
    }
  });
}
// 3D product visuals (/3d): one Service with its three plans, each one yen
// price per product, from the same numbers the page shows. Add-ons
// modify an order, so they stay in the visible copy only (as with meishi).
function buildVisualsJsonLd(lang) {
  const yen = (key) => rawValue(lang, `pricing.${key}`);
  const features = (...keys) => keys.map(k => translate(lang, `v3d.${k}`)).join(', ');
  const plan = (name, key, description) => ({
    '@type': 'Offer',
    name: translate(lang, `v3d.${name}`),
    description,
    price: yen(`v3d${key}`),
    priceCurrency: 'JPY',
    priceSpecification: {
      '@type': 'PriceSpecification',
      price: yen(`v3d${key}`),
      priceCurrency: 'JPY',
      valueAddedTaxIncluded: true
    }
  });
  return wrapJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: translate(lang, 'v3d.breadcrumbCurrent'),
    serviceType: '3D product visualization',
    url: absoluteUrl('3d', lang),
    image: `${SITE_ORIGIN}/assets/3d/og-bowl.jpg`,
    description: translate(lang, 'v3d.metaDescription'),
    provider: { '@type': 'ProfessionalService', name: 'Aura Sites', url: absoluteUrl('', lang) },
    areaServed: 'JP',
    inLanguage: lang,
    offers: {
      '@type': 'AggregateOffer',
      lowPrice: yen('v3dBasic'),
      highPrice: yen('v3dPremium'),
      priceCurrency: 'JPY',
      offerCount: 3,
      priceSpecification: {
        '@type': 'PriceSpecification',
        minPrice: yen('v3dBasic'),
        maxPrice: yen('v3dPremium'),
        priceCurrency: 'JPY',
        valueAddedTaxIncluded: true
      }
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: translate(lang, 'v3d.plansHeading'),
      itemListElement: [
        plan('basicName', 'Basic', features('basicF1', 'basicF2')),
        plan('standardName', 'Standard', features('standardF1', 'standardF2', 'standardF3')),
        plan('premiumName', 'Premium', features('premiumF1', 'premiumF2', 'premiumF3'))
      ]
    }
  });
}
function buildFaqJsonLd(lang, section) {
  const faq = rawValue(lang, section || 'faq') || {};
  const mainEntity = [];
  for (let i = 1; faq['q' + i]; i++) {
    mainEntity.push({
      '@type': 'Question',
      name: faq['q' + i],
      acceptedAnswer: { '@type': 'Answer', text: faq['a' + i] }
    });
  }
  return wrapJsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity });
}
function buildBreadcrumbJsonLd(lang, slug, breadcrumbKey) {
  const homeName = lang === 'ja' ? 'ホーム' : 'Home';
  return wrapJsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    inLanguage: lang,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: homeName, item: absoluteUrl('', lang) },
      { '@type': 'ListItem', position: 2, name: translate(lang, breadcrumbKey), item: absoluteUrl(slug, lang) }
    ]
  });
}

// --- language toggle: a real link to the other language's URL, not a
// button that swaps text client-side ---
function buildLangToggle(slug, lang) {
  const jaUrl = relativeUrl(slug, 'ja');
  const enUrl = relativeUrl(slug, 'en');
  const jaEl = lang === 'ja'
    ? '<span class="lang-btn active" aria-current="page">JP</span>'
    : `<a href="${jaUrl}" class="lang-btn">JP</a>`;
  const enEl = lang === 'en'
    ? '<span class="lang-btn active" aria-current="page">EN</span>'
    : `<a href="${enUrl}" class="lang-btn">EN</a>`;
  return `<div class="lang-toggle" role="group" aria-label="Language" data-i18n-aria-label="nav.langToggleAriaLabel">\n`
    + `    ${enEl}\n    <span class="lang-sep">/</span>\n    ${jaEl}\n  </div>`;
}

// --- canonical + hreflang block ---
function buildSeoHead(slug, lang) {
  const selfUrl = absoluteUrl(slug, lang);
  const jaUrl = absoluteUrl(slug, 'ja');
  const enUrl = absoluteUrl(slug, 'en');
  return [
    `<link rel="canonical" href="${selfUrl}">`,
    `<link rel="alternate" hreflang="ja" href="${jaUrl}">`,
    `<link rel="alternate" hreflang="en" href="${enUrl}">`,
    `<link rel="alternate" hreflang="x-default" href="${jaUrl}">`
  ].join('\n');
}

// --- data-i18n content substitution, tag-depth aware so a data-i18n
// element that itself contains a same-named nested tag (e.g. the price
// spans, <span data-i18n="...">¥120,000<span>〜</span></span>) resolves
// against its real matching close tag instead of the first one found ---
function findMatchingClose(html, searchStart, tagName) {
  const openRe = new RegExp(`<${tagName}(?=[\\s>])`, 'gi');
  const closeRe = new RegExp(`</${tagName}>`, 'gi');
  let depth = 1;
  let pos = searchStart;
  while (depth > 0) {
    openRe.lastIndex = pos;
    closeRe.lastIndex = pos;
    const nextOpen = openRe.exec(html);
    const nextClose = closeRe.exec(html);
    if (!nextClose) throw new Error(`No matching </${tagName}> found`);
    if (nextOpen && nextOpen.index < nextClose.index) {
      depth++;
      pos = nextOpen.index + nextOpen[0].length;
    } else {
      depth--;
      if (depth === 0) return nextClose.index;
      pos = nextClose.index + nextClose[0].length;
    }
  }
  return -1;
}
function replaceDataI18nContent(html, lang) {
  const openTagRe = /<([a-zA-Z0-9]+)(?:\s[^<>]*?)?\sdata-i18n="([a-zA-Z0-9_.]+)"[^<>]*>/g;
  let result = '';
  let lastIndex = 0;
  let match;
  while ((match = openTagRe.exec(html)) !== null) {
    const [full, tagName, key] = match;
    const openTagEnd = match.index + full.length;
    const closeIdx = findMatchingClose(html, openTagEnd, tagName);
    const value = translate(lang, key);
    result += html.slice(lastIndex, openTagEnd);
    result += value;
    result += `</${tagName}>`;
    lastIndex = closeIdx + tagName.length + 3; // length of "</tagName>"
    openTagRe.lastIndex = lastIndex;
  }
  result += html.slice(lastIndex);
  return result;
}

// --- attribute-only i18n bindings (data-i18n-X paired with a real
// attribute that appears just before it in the same tag) ---
const ATTR_PAIRS = [
  ['content', 'content'],
  ['placeholder', 'placeholder'],
  ['alt', 'alt'],
  ['aria-label', 'aria-label'],
  ['tooltip', 'data-tooltip']
];
function replaceAttrI18n(html, lang, i18nAttr, realAttr) {
  const re = new RegExp(
    `(<[a-zA-Z0-9]+[^<>]*?\\s${realAttr}=")[^"]*("[^<>]*?\\sdata-i18n-${i18nAttr}="([a-zA-Z0-9_.]+)"[^<>]*>)`,
    'g'
  );
  return html.replace(re, (m, pre, post, key) => {
    const value = String(translate(lang, key)).replace(/"/g, '&quot;');
    return `${pre}${value}${post}`;
  });
}

// --- build one page in one language ---
function buildPage(page, lang) {
  let html = fs.readFileSync(path.join(TEMPLATES_DIR, page.templateFile), 'utf8');

  // 0. shared pieces (the questionnaire is on the home page and /3d), put in
  // first so everything below treats them like the rest of the template
  html = html.replace(/<!--__QUIZ_(FORMS|MODAL|SCRIPTS)__-->/g, (m, part) =>
    fs.readFileSync(path.join(TEMPLATES_DIR, 'partials', `quiz-${part.toLowerCase()}.html`), 'utf8').replace(/\n$/, ''));

  // 1. lang attribute
  html = html.replace('__LANG__', lang);

  // 2. prefix this template's own internal PAGE links for English, before
  // any generated placeholder content (which already has correct URLs) is
  // inserted -- so the blind prefix below can never touch those. Excludes
  // /css/, /js/, /assets/: those are shared static files, not per-language
  // pages, and must resolve the same way from both root and en/ (the build
  // output's en/ pages are nested one level deeper on disk, but these are
  // root-relative URLs, which the browser resolves the same regardless of
  // nesting -- so they must NOT also get the /en prefix).
  if (lang === 'en') {
    html = html.replace(/href="\/(?!css\/|js\/|assets\/)/g, 'href="/en/');
  }

  // 3. SEO head (canonical + hreflang) and the literal __SELF_URL__ token
  // used in og:url
  html = html.replace('<!--__SEO_HEAD__-->', buildSeoHead(page.slug, lang));
  html = html.split('__SELF_URL__').join(absoluteUrl(page.slug, lang));

  // 4. JSON-LD blocks (only the ones each template actually has a
  // placeholder for)
  html = html.replace('<!--__JSONLD_PROFESSIONAL_SERVICE__-->', () => buildProfessionalServiceJsonLd(lang));
  html = html.replace('<!--__JSONLD_SERVICE__-->', () => buildServiceJsonLd(lang));
  html = html.replace('<!--__JSONLD_CARD_SERVICE__-->', () => buildCardDesignJsonLd(lang));
  html = html.replace('<!--__JSONLD_FAQ__-->', () => buildFaqJsonLd(lang));
  html = html.replace('<!--__JSONLD_VISUALS_SERVICE__-->', () => buildVisualsJsonLd(lang));
  html = html.replace('<!--__JSONLD_VISUALS_FAQ__-->', () => buildFaqJsonLd(lang, 'v3d.faq'));
  if (page.breadcrumbKey) {
    html = html.replace('<!--__JSONLD_BREADCRUMB__-->', () => buildBreadcrumbJsonLd(lang, page.slug, page.breadcrumbKey));
  }

  // 5. language toggle (real cross-language link, not a JS switch)
  html = html.replace('<!--__LANG_TOGGLE__-->', () => buildLangToggle(page.slug, lang));

  // 6. all data-i18n content, then attribute, bindings
  html = replaceDataI18nContent(html, lang);
  for (const [i18nAttr, realAttr] of ATTR_PAIRS) {
    html = replaceAttrI18n(html, lang, i18nAttr, realAttr);
  }

  // 7. the one i18n string that embeds its own internal link (the quiz's
  // privacy-policy consent line) -- everything else was already prefixed
  // in step 2, but this text only exists from this point on, once step 6
  // has pulled it in from js/i18n-strings.js.
  if (lang === 'en') {
    html = html.split('href="/privacy"').join('href="/en/privacy"');
  }

  const outPath = outputPath(page.slug, lang);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  return outPath;
}

// --- sitemap.xml: one <url> per page per language, each carrying
// xhtml:link alternates to its sibling and to x-default (always ja), so
// the two language versions are listed as a reciprocal pair rather than
// one URL standing in for both (now that they're genuinely separate
// static pages, not one URL behind a client-side toggle) ---
function buildSitemapEntry(page, lang, today) {
  const selfUrl = absoluteUrl(page.slug, lang);
  const jaUrl = absoluteUrl(page.slug, 'ja');
  const enUrl = absoluteUrl(page.slug, 'en');
  return [
    '  <url>',
    `    <loc>${selfUrl}</loc>`,
    `    <xhtml:link rel="alternate" hreflang="ja" href="${jaUrl}"/>`,
    `    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}"/>`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${jaUrl}"/>`,
    `    <lastmod>${today}</lastmod>`,
    `    <changefreq>${page.changefreq}</changefreq>`,
    `    <priority>${page.priority}</priority>`,
    '  </url>'
  ].join('\n');
}
function buildSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const entries = [];
  for (const page of PAGES) {
    entries.push(buildSitemapEntry(page, 'ja', today));
    entries.push(buildSitemapEntry(page, 'en', today));
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!--',
    '  Generated by scripts/build.js from the same PAGES registry used to',
    '  build the HTML, so it can never list a page that does not exist or',
    '  miss one that does. lastmod is set to the date this file was last',
    '  generated; rerun the build after any content change to refresh it.',
    '',
    '  Each page now has two real, separate URLs (ja at the root, en under',
    '  /en/), so each gets its own url entry with reciprocal xhtml:link',
    '  alternates to its sibling and to x-default (always the ja version).',
    '-->',
    '<urlset xmlns="https://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    entries.join('\n'),
    '</urlset>',
    ''
  ].join('\n');
  const outPath = path.join(ROOT, 'sitemap.xml');
  fs.writeFileSync(outPath, xml, 'utf8');
  return outPath;
}

// --- publish folder: only what's listed here reaches the live site ---
// Netlify serves dist/ and nothing else (see netlify.toml), so notes,
// scripts, templates and other working files in the repo can't be fetched.
// A new kind of site file has to be added here to go live.
const DIST = path.join(ROOT, 'dist');
const PUBLIC_FILES = [
  '404.html', 'robots.txt', 'llms.txt', 'sitemap.xml',
  'assets/favicon.svg', 'assets/favicon-180.png', 'assets/og-image.jpg'
];
const PUBLIC_FOLDERS = [
  { dir: 'css', types: ['.css'] },
  { dir: 'js', types: ['.js'] },
  { dir: 'assets/logo', types: ['.svg'] },
  { dir: 'assets/work', types: ['.jpg', '.webp'] },
  // not assets/3d/source/: the full-size originals are never uploaded
  { dir: 'assets/3d', types: ['.jpg', '.webp', '.mp4', '.webm', '.glb'] }
];
function publish(pagePaths) {
  const files = pagePaths.map(p => path.relative(ROOT, p)).concat(PUBLIC_FILES);
  for (const { dir, types } of PUBLIC_FOLDERS) {
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      if (types.includes(path.extname(name))) files.push(`${dir}/${name}`);
    }
  }
  fs.rmSync(DIST, { recursive: true, force: true });
  for (const file of new Set(files)) {
    fs.mkdirSync(path.dirname(path.join(DIST, file)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, file), path.join(DIST, file));
  }

  // Fail the build (the previous deploy stays live) rather than publish a
  // page pointing at a stylesheet, script or image that was left out.
  const missing = [];
  for (const page of pagePaths) {
    const html = fs.readFileSync(page, 'utf8');
    // any root-relative file path after a quote, space or comma, so lists such
    // as srcset and attributes such as data-src and data-poster count too
    const refs = html.matchAll(/(?<=["\s,])\/((?:assets|css|js)\/[^"'\s,?#()<>]+\.(?:css|js|svg|png|jpe?g|webp|mp4|webm|glb))/g);
    for (const [, ref] of refs) {
      if (!fs.existsSync(path.join(DIST, ref))) missing.push(`${path.relative(ROOT, page)} -> /${ref}`);
    }
  }
  if (missing.length) throw new Error('Referenced but not published:\n  ' + missing.join('\n  '));
  return new Set(files).size;
}

function main() {
  const written = [];
  for (const page of PAGES) {
    written.push(buildPage(page, 'ja'));
    written.push(buildPage(page, 'en'));
  }
  const pages = written.slice();
  written.push(buildSitemap());
  const published = publish(pages);
  console.log(`Published ${published} files to dist/`);
  console.log(`Built ${written.length} files:`);
  written.forEach(p => console.log('  ' + path.relative(ROOT, p)));
}

main();
