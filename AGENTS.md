# Aura Sites — project context

Aura Sites is a 3D product studio in Tokyo: exact 3D models of real products, and the images, videos and AR made from them. Website design is the second service, on its own page (/websites). AI is a tool behind the scenes, never the sales pitch.

## Site structure (since December 2026)
- `/` is the front door: one line saying what we do, then two sides to click. Product images (a film of the PUKU bottle turning among a poster, a story and a shop page, on soft pink #F9E1DE; the film's rim fades into the panel, so both must keep the same pink) and AR at home (a phone showing the sauna in a garden).
- `/product-images` holds the PUKU showcase, "From 3D model to finished ad" (js/look-tabs.js: the MIZUHA cream jar as a turning film, a campaign picture and three ads), "Turn it yourself" (js/turn.js), the steps and the quote form.
  - PUKU showcase (js/puku-showcase.js, no library): four bottles on a shelf. A click makes the bottle jump, its juice moves (one canvas, frames in puku_juice_*), and it lands exactly on the bottle in the flavour's large picture. The `PICTURE` table holds where that bottle stands in each picture (in a 2560 x 1440 frame) and how far it leans: a new picture needs new numbers. Under it, a story, shop page, poster and lifestyle picture per flavour (puku_use_*).
  - "Turn it yourself": live 3D models with Google's model-viewer, in assets/3d/turn. Files are `nobi-<flavour>`, `puku-<flavour>` and `jar`: .glb for the page and Android, .usdz for iPhone AR, .png for the wall behind (see-through glass needs a real backdrop), and studio.hdr for the light. The soft shadow is part of the .glb. The product sways until someone drags it.
- `/ar-experience` explains AR: the sauna in the evening forest, three "how it works" phones, the 360 view inside the sauna (js/step-inside.js), four examples (sauna, sofa, lamp, print), each with a button (js/ar-open.js): a phone opens it in AR, a computer opens a window with the 3D model to turn and a QR code for the phone, and the quote form.
- `/ar/tomoshi` is the stand-alone AR page of the sauna, opened by the QR code. `/ar/try?item=sofa|lamp|print` does the same for the other three, and `item=jar`, `item=puku-<flavour>` and `item=nobi-<flavour>` for the products in "Turn it yourself". Sizes are real and locked.
- `/questions` holds every question and answer, grouped by service. The texts are `v3d.faq` and `arPage.q1` to `a5`.
- `/websites` opens with the orb and holds the website service, portfolio, packages and business cards. It is linked from the footers, not from the main menu.
- `/restaurant-websites-tokyo` stays live for search and direct outreach, linked from /websites and the footers, never from the main menu.
- `/3d` redirects to `/`.

## Visual language
- Page background: a very dark teal-navy field with one soft, slightly curving band of light left of center (about #1D323E at its brightest), fading to near-black (#06090D) on the right, like light falling down a dark curtain. It is one fixed CSS layer (`body::before` in css/style.css) that matches the view from inside the hero orb. Keep sections transparent so it shows through; cards use a translucent dark fill (`--surface`).
- Palette: electric cyan (#4DE8FF), deep blue (#1F8FE8), warm white text (#EAF6FF), muted gray-blue for secondary text (#93A8B7, light enough to pass WCAG AA on the brightest part of the band). TRON Legacy-inspired: dark void, glowing cyan lines, minimal competing colors.
- Typography: Space Grotesk for headings/display, Inter for body text.
- Motion: smooth, Apple-level polish. Eased transitions, no jank. Restraint over spectacle — quick and quiet animations, not showy.
- Portfolio case-study mockups each get their own distinct palette (to show design range) while the site chrome around them stays in the core brand palette.

## Pricing
- No prices anywhere on the site, in js/i18n-strings.js, in structured data or in llms.txt. This repository is public, so do not write prices here either.
- 3D is quoted on the number of products, the material and shape, and what is needed from them. Websites are quoted per project.
- The questionnaire asks 3D clients how many products they have.

## Copy rules
- Never use em dashes ("—") anywhere in generated copy.
- Sentence case, plain everyday language over corporate jargon.
- Unfamiliar terms (domain, hosting, CMS) get a short one-sentence explanation via a ⓘ-tap affordance, not a permanent paragraph.

- Never tell visitors that PUKU or nobi (the protein bag) is a brand we invented, and never present them as clients. The sauna, sofa and lamp are labelled as our own designs, made as examples.
- Do not name other designers or brands as inspiration.

## Design philosophy
- Ergonomics first: minimize taps/friction, prefer smart defaults and skippable steps over mandatory ones.
- Everything has to look premium and real: real 3D models, real light, no flat or toy-like illustrations. Say plainly what we offer.
- One signature "wow" moment is memorable; several competing ones feel like showing off. Don't stack multiple big scroll-hijacked moments on one page.
- Portfolio only features real or in-progress work (JINGU, Luxury Japan, PEC) with honest status labels (e.g. "In progress" instead of a live link when not yet launched).
