# Aura Sites — project context

Aura Sites is a 3D product studio in Tokyo: exact 3D models of real products, and the images, videos and AR made from them. Website design is the second service, on its own page (/websites). AI is a tool behind the scenes, never the sales pitch.

## Site structure (since December 2026)
- `/` is the front door: one line saying what we do, then two sides to click. Product images (a film of the PUKU bottle turning among a poster, a story and a shop page, on soft pink #F9E1DE; the film's rim fades into the panel, so both must keep the same pink) and AR at home (a phone showing the sauna in a garden).
- Homepage, AR side (js/ar-scenes.js): every 4 seconds the whole picture, place and phone, slides to the next one: sauna, lamp, framed print, sofa. The four dots under the button (or a swipe) choose one, and then it stays there. Only the sauna is in the page; the others load after it. Each scene is one blurred empty place (assets/3d/ar/`room-<name>-1400.webp`) and one phone picture (`phone-<name>-en|ja.webp`), all with the phone in exactly the same position. These pictures are used on the homepage only. With reduced motion nothing moves by itself and the dots change the picture without a slide.
- `/product-images` holds the PUKU showcase, "From 3D model to finished ad" (js/look-tabs.js: the MIZUHA cream jar as a turning film, a campaign picture and three ads), "Turn it yourself" (js/turn.js), the steps and the quote form.
  - PUKU showcase (js/puku-showcase.js, no library): four bottles on a shelf, nothing under them. A click makes the bottle jump, its juice moves (one canvas, frames in puku_juice_*), and it lands in its flavour's scene: a film of the bottle turning with its story, poster, lifestyle picture and shop page floating behind (assets/3d/puku/film, `<flavour>-wide|tall-en|ja`). A still of the first frame is shown first and the film starts from it. `WIDE` and `TALL` in the script hold where the bottle stands in that first frame and where the cards are; a card opens large (puku_use_*).
  - "Turn it yourself" (js/turn.js): the nobi protein bag as a live 3D model (Google's model-viewer) beside the ad made from it, in four flavours. Files in assets/3d/turn: `nobi-<flavour>.glb`, `.png` for the wall behind the model, `ad-<flavour>.webp`, and studio.hdr for the light. The soft shadow is part of the .glb. The bag sways until someone drags it. No AR for these.
- `/ar-experience` explains AR: the sauna in the evening forest, three "how it works" phones, the 360 view inside the sauna (js/step-inside.js), four examples (sauna, sofa, lamp, print), each with a button (js/ar-open.js): a phone opens it in AR, a computer opens a window with the 3D model to turn and a QR code for the phone, and the quote form.
- `/ar/tomoshi` is the stand-alone AR page of the sauna, opened by the QR code. `/ar/try?item=sofa|lamp|print` does the same for the other three.
- `/questions` holds every question and answer, grouped by service. The texts are `v3d.faq` and `arPage.q1` to `a5`.
- `/websites` opens with the orb and holds the website service, portfolio, packages and business cards. Its "Recent work" is a turning row of the sites (js/work-show.js). It is in the main menu, after AR at home, and in the footers. The homepage does not promote it.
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
- Portfolio only features real or in-progress work (Menya Nishikawa, JINGU, PEC, Luxury Japan, Asiatis; PEC is marked "In progress" with no link) with honest status labels (e.g. "In progress" instead of a live link when not yet launched).
