// --- i18n source of truth ---
// window.AURA_I18N.en / .ja map content keys to strings.
// Japanese values are placeholders that mirror English until real
// translations are provided, section by section. Fill in the `ja` object
// below in place, key by key; nothing else in the codebase needs to change.
//
// A handful of keys (the business card prices under `pricing`) hold a
// plain number instead of a string -- the single source of truth for a
// yen amount, so it's never hardcoded as formatted text anywhere else.
// Both the build script (scripts/build.js, server-side) and this file's
// own t()/applyToDom() (js/i18n.js, client-side) format a number through
// AuraFormatYen below before it reaches the page, so the two can never
// drift out of sync with each other.
window.AuraFormatYen = function (n) {
  var s = String(Math.round(Number(n)));
  return '¥' + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};
window.AURA_I18N = {
  en: {
    meta: {
      title: "Aura Sites – Custom Website Design, Built Fast",
      description: "Custom website design without templates. Aura Sites builds fast, handcrafted sites for businesses in Japan and beyond, from single-page launches to full custom builds."
    },
    nav: {
      work: "Work",
      process: "Process",
      forRestaurants: "For restaurants",
      visuals: "3D visuals",
      pricing: "Pricing",
      contact: "Get started",
      langToggleAriaLabel: "Language"
    },
    hero: {
      introCaption: "Aura Sites",
      h1: "Websites that feel <em>handcrafted</em>,<br>at a pace that isn't",
      sub: "Studio-quality design, delivered in days, not months.",
      ctaPrimary: "Start a project",
      ctaSecondary: "See the work",
      scrollCue: "scroll to enter"
    },
    process: {
      heading: "Watch a site come together",
      body: "Every project starts from a blank canvas and takes shape in front of you. No templates, no recycled layouts.",
      tierToggleAriaLabel: "Pricing tier",
      tabLaunch: "Launch",
      tabGrow: "Grow",
      tabStudio: "Studio",
      stepDiscovery: "Discovery call",
      stepFirstLook: "First look",
      stepLive: "Live",
      daysLaunch: ["Day 1", "Day 3", "Day 7"],
      daysGrow: ["Day 1", "Day 5", "Day 10–14"],
      daysStudio: ["Day 1", "Scoped with you", "Scoped with you"]
    },
    work: {
      heading: "Recent work",
      body: "A few examples of how far the same process can stretch, from editorial and warm to clean and functional.",
      jinguTitle: "JINGŪ",
      jinguDesc: "Premium matcha brand, editorial Japanese aesthetic, multi-page.",
      jinguTag1: "Brand",
      jinguTag2: "E-commerce",
      jinguAlt: "Aura Sites custom website design example for the JINGŪ matcha brand, an editorial homepage hero with a bowl of whisked matcha",
      jinguLinkText: "jingumatcha.netlify.app ↗",
      pecTitle: "PEC",
      pecDesc: "Private education concierge for tutoring, IELTS/EIKEN, study abroad.",
      pecTag1: "Education",
      pecTag2: "Concierge",
      pecAlt: "Aura Sites custom website design example for PEC, a private education concierge site for Tokyo families",
      pecLinkText: "View site ↗",
      ljTitle: "Luxury Japan",
      ljDesc: "Bespoke inbound travel concierge. AI/DX tooling and workflow automation for their team.",
      ljTag1: "Travel",
      ljTag2: "AI/DX",
      ljAlt: "Aura Sites custom website design example for Luxury Japan, a homepage hero with a Zen rock garden and a blossoming weeping cherry tree beside a traditional plaster wall",
      ljLinkText: "luxuryjapan.tv ↗",
      asiatisTitle: "Asiatis",
      asiatisDesc: "Certified translation agency, bilingual English and French site with service pages, a blog and a quote flow.",
      asiatisTag1: "Translation",
      asiatisTag2: "Bilingual",
      asiatisAlt: "Aura Sites custom website design example for Asiatis, a bilingual certified translation agency site",
      asiatisLinkText: "asiatis.ca ↗"
    },
    socialProof: {
      stat1Number: "3 to 14",
      stat1Label: "days from kickoff to launch",
      stat2Number: "100%",
      stat2Label: "custom-designed, no templates",
      stat3Number: "3",
      stat3Label: "fixed pricing tiers, no surprises"
    },
    founding: {
      eyebrow: "Founding clients",
      heading: "Be one of our first five.",
      body: "Aura Sites is new, and we're building our portfolio with a small number of founding clients. In return for a short testimonial and permission to feature your project once it's live, you get a special founding rate and direct access to the person building your site.",
      point1Label: "Founding rate",
      point1Body: "Launch at <span class=\"price-with-tax\">¥120,000<span class=\"tax-note\"> (tax included)</span></span>, regular price <span class=\"price-with-tax\">¥180,000<span class=\"tax-note\"> (tax included)</span></span>. Grow at <span class=\"price-with-tax\">¥320,000<span class=\"tax-note\"> (tax included)</span></span>, regular price <span class=\"price-with-tax\">¥480,000<span class=\"tax-note\"> (tax included)</span></span>. Both rates are for our first five projects only.",
      point2Label: "Direct access",
      point2Body: "You work with the founder from first call to launch, with no hand-offs.",
      point3Label: "Featured project",
      point3Body: "With your permission, we showcase your business in our portfolio and on social media.",
      button: "Claim a founding spot",
      note: "Limited to five projects.",
      meishiLine: "First five clients: card design included free",
      quotesHeading: "What founding clients say",
      // Empty until real founding-client testimonials exist. See the
      // comment above #founding-quotes in index.html -- add {text, attr}
      // objects here and the row reveals itself, no other changes needed.
      quotes: []
    },
    pricing: {
      heading: "Pricing",
      body: "Fixed packages, not open-ended quotes, so you know what you're getting before we start.",
      foundingLabel: "Founding rate, first five projects",
      paymentNote: "Project fees are paid in two parts: 50% to start, 50% after you approve the finished site. Optional hosting is billed monthly.",
      // Reused in exactly two places: once below the last pricing block on
      // the pricing page, once under the suggested price on the
      // questionnaire's recommendation screen. Not duplicated as literal
      // text anywhere else.
      taxNote: "All prices shown include consumption tax and are the total you pay.",
      taxIncluded: " (tax included)",
      // Business card (meishi) design prices, in yen. Plain numbers, not
      // formatted strings -- see the AuraFormatYen comment above. Reused
      // by the meishi section and its JSON-LD; the questionnaire doesn't
      // read these (no meishi question yet).
      cardDesign: 15000,
      cardDesignPrint: 19800,
      cardAddonDesign: 8000,
      cardAddonPrint: 11800,
      extraStaff: 3000,
      premiumHandling: 2000,
      reprintHandling: 1500,
      // 3D product visuals, in yen per product. Plain numbers, as above.
      v3dBasic: 25000,
      v3dStandard: 40000,
      v3dPremium: 80000,
      v3dVariant: 5000,
      v3dSub: 15000,
      launch: {
        name: "Launch",
        desc: "A single-page or small brand site, done right.",
        foundingPrice: "¥120,000<span>〜</span>",
        price: "¥180,000<span>〜</span>",
        turnaround: "~3 day turnaround",
        feature1: "Up to 3 pages",
        feature2: "Custom design, no templates",
        feature3: "Mobile-optimized",
        feature4: "1 revision round",
        feature5: "Professional translation included (English + more)",
        feature6: "AI search ready (basic setup)",
        cta: "Get started"
      },
      grow: {
        badge: "Most popular",
        name: "Grow",
        desc: "A full multi-page site for a growing business.",
        foundingPrice: "¥320,000<span>〜</span>",
        price: "¥480,000<span>〜</span>",
        turnaround: "~1–2 week turnaround",
        feature1: "Up to 8 pages",
        feature2: "Custom design, no templates",
        feature3Pre: "CMS",
        feature3Post: "for easy updates",
        feature4: "Copywriting support",
        feature5: "3 revision rounds",
        feature6: "Professional translation included (English + more)",
        feature7: "AI search optimization",
        cta: "Get started"
      },
      studio: {
        name: "Studio",
        desc: "Complex builds, e-commerce, or bespoke interaction.",
        price: "Custom quote",
        turnaround: "Scoped per project",
        feature1: "Unlimited pages",
        feature2: "E-commerce &amp; integrations",
        feature3: "Bespoke interaction &amp; motion",
        feature4: "Dedicated support",
        feature5: "Professional translation included (English + more)",
        feature6: "AI search optimization",
        cta: "Talk to us"
      }
    },
    aiSearch: {
      heading: "Found by tourists, wherever they search",
      body: "Every site we build is set up to appear on Google, and in AI assistants like ChatGPT, Claude and Perplexity.",
      termLabel: "AI search optimization",
      restaurantLink: "See how this works for restaurants in Tokyo"
    },
    aiReport: {
      title: "Monthly AI visibility report",
      note: "Pricing coming soon"
    },
    globalReach: {
      heading: "Speak your customers' language.",
      body: "Your customers speak more than one language, shouldn't your website? Every Aura Sites project includes professional translation, done in partnership with Asiatis, a translation agency with over 25 years of experience across Japanese, English, and beyond. Your site won't just look great, it'll be understood correctly by everyone who visits."
    },
    hosting: {
      title: "Hosting",
      bodyPre: "An optional add-on, independent of your plan. Turn it on now or add it later. You'll also need a domain",
      bodyPost: "pointing at your site.",
      amount: "¥4,000",
      period: "/month"
    },
    tooltips: {
      cms: "A simple dashboard for editing your own text and photos later, no coding needed.",
      cmsAriaLabel: "What's a CMS?",
      hosting: "Where your website actually lives online. Without it, your site can't go live.",
      hostingAriaLabel: "What's hosting?",
      domain: "Your website's address, what people type to find you, like aurasites.com.",
      domainAriaLabel: "What's a domain?",
      aiSearchGeneral: "Setting up your site so that when someone asks an AI like ChatGPT \"Where should I eat in Shibuya?\", your business is more likely to be recommended.",
      aiSearchGeneralAriaLabel: "What's AI search optimization?",
      aiSearchPro: "Includes research into what people actually ask AI assistants, FAQ content written to answer those questions, and bilingual setup so both languages are easy for AI to read and recommend.",
      aiSearchProAriaLabel: "What's included in AI search optimization?"
    },
    faq: {
      heading: "Questions, answered",
      q1: "How fast can you actually turn this around?",
      a1: "Turnaround depends on your tier. Launch sites typically go live within three days, Grow sites within one to two weeks, and Studio builds are scoped individually given how much they can vary.",
      q2: "How many rounds of revisions do I get?",
      a2: "Launch includes one round of revisions, Grow includes three, and Studio is scoped to fit your specific needs. Additional rounds can always be added if required.",
      q3: "What do you need from me to get started?",
      a3: "We begin with a short discovery call to understand your goals for the project. From there, it helps to have your logo, photos, brand colors, existing copy, and access to your domain or hosting account if available. If you don't have these yet, we're happy to help fill in the gaps.",
      q4: "How does payment work?",
      a4: "We split the project fee in two: 50% to start, and the remaining 50% after you've reviewed and approved the finished site. If you cancel before we deliver the first design concept, you receive a full refund. Optional hosting is billed separately each month. Your timeline begins once we've received the deposit and the basic materials we need (text, photos, logo).",
      q5: "What's your refund policy?",
      a5: "If you cancel before we deliver the first concept, you'll receive a full refund, as minimal work will have taken place. Once the First Look is delivered, that design and development time represents completed work, so it becomes non-refundable from that point forward, even if you choose not to continue.",
      q6: "Do you offer the website in other languages?",
      a6: "Yes, this is included in every project, not an extra cost. We partner with Asiatis, a translation agency with over 25 years of experience, to make sure your site reads naturally and accurately for international customers, not just machine-translated.",
      q7: "Can you guarantee my restaurant appears in ChatGPT?",
      a7: "No one can guarantee that, because AI answers change by person and by day. What we do is make your site as easy as possible for AI to find, understand and recommend, and we can show you where you appear each month.",
      q8: "Can I order business cards without a website?",
      a8: "Yes. Cards can be ordered on their own, and are discounted when added to a website plan."
    },
    whyNotTemplate: {
      heading: "Not another template",
      body: "Templates start with someone else's decisions already made. We start with yours, then build backward into a site shaped entirely around your business, not a theme you're renting."
    },
    meishi: {
      heading: "Business Card Design",
      lead: "Bilingual Japanese/English meishi designed to match your website. Order the design only, or let us handle printing and delivery too.",
      highlightTag: "Best value with a website",
      card1Name: "Card design",
      card1Body: "Japanese front, English back / up to 2 revision rounds / print-ready files",
      card2Name: "Design + 100 printed cards",
      card2Body: "Everything above, printed on standard stock and delivered to your home or office",
      card3Name: "Add-on with any website plan",
      card3AddonPrintName: "Add-on with 100 printed cards",
      card3BodyPrefix: "Uses your site's logo, colors and fonts / QR code linking to your site / ",
      card3BodySuffix: " with 100 printed cards",
      extrasHeading: "Extras",
      extra1Prefix: "Additional staff, same design: ",
      extra1Suffix: " per person (100 cards)",
      extra2Prefix: "Premium paper or foil: printing cost + ",
      extra3Prefix: "Reprints: printing cost + ",
      note: "Note: English text is checked by a professional translator."
    },
    footer: {
      visualsLink: "3D product visuals",
      tagline: "Websites that feel handcrafted. At a pace that isn't.",
      copyright: "© 2026 Aura Sites. All rights reserved.",
      privacyLink: "Privacy policy",
      aboutLink: "About",
      restaurantPageLink: "Restaurant websites in Tokyo",
      caseStudyLink: "Case study: Asiatis"
    },
    restaurantPage: {
      pageTitle: "English websites for restaurants in Tokyo | Aura Sites",
      metaDescription: "Aura Sites builds English and bilingual websites for restaurants in Tokyo, so foreign tourists can find you on Google and AI assistants like ChatGPT. Fixed pricing from ¥120,000 (tax included).",
      backLink: "&larr; Back to home",
      breadcrumbHome: "Home",
      breadcrumbCurrent: "Restaurant websites in Tokyo",
      lastUpdated: "Last updated: October 19, 2026",
      title: "English websites for restaurants in Tokyo",
      intro: "Aura Sites is a Tokyo-based web design studio that builds English and bilingual websites for restaurants and small businesses in Japan, so foreign tourists and customers can find you, read your menu, and get in touch, whether they're searching on Google or asking an AI assistant.",
      q1Heading: "Who builds English websites for restaurants in Tokyo?",
      q1Body: "Aura Sites does. We're a small studio founded by Maximilien, working directly with restaurant owners and small businesses across Tokyo and Japan to build custom, handcrafted websites, not templates. Every project includes professional English translation, done in partnership with Asiatis, a translation agency with over 25 years of experience.",
      q2Heading: "Do I need an English website for my restaurant in Japan?",
      q2Body: "If you want foreign tourists and residents to find you, yes. Many visitors search for restaurants in English before they arrive, and an AI assistant asked for a recommendation can only mention your restaurant if it can find and understand information about it online. A Japanese-only site, or no site at all, makes that much harder.",
      q3Heading: "How much does a restaurant website cost in Japan?",
      q3Body: "Aura Sites has three fixed tiers, so there's no open-ended quote. Launch (a single page or small site) is <span class=\"price-with-tax\">¥180,000<span class=\"tax-note\"> (tax included)</span></span>, currently <span class=\"price-with-tax\">¥120,000<span class=\"tax-note\"> (tax included)</span></span> as a founding rate for our first five projects. Grow (a full multi-page site) is <span class=\"price-with-tax\">¥480,000<span class=\"tax-note\"> (tax included)</span></span>, currently <span class=\"price-with-tax\">¥320,000<span class=\"tax-note\"> (tax included)</span></span> as a founding rate. Studio (complex builds, e-commerce, or bespoke work) is scoped and quoted per project. See the full breakdown on the",
      q3LinkText: "pricing section",
      q3End: ".",
      q4Heading: "How can my restaurant attract foreign tourists online?",
      q4Body: "Start with a site that actually answers what a visitor needs: your menu, hours, location, and whether you take reservations, in English as well as Japanese. From there, the same site needs to be easy for search engines and AI assistants to read, which is what AI search optimization (included from the Launch tier up) is for.",
      q5Heading: "How do I get my restaurant recommended by ChatGPT?",
      q5Body: "No one can guarantee a specific AI recommendation, because AI answers change by person and by day. What actually helps is making your site easy for AI to find, understand, and quote: clear English text (not just a photo of your menu), a current address and hours, and answers to the questions people actually ask. That's the basis of AI search optimization.",
      ctaHeading: "See pricing and get started",
      ctaBody: "Fixed packages for Launch, Grow and Studio, with AI search optimization included from Launch up.",
      ctaButton: "See pricing"
    },
    aboutPage: {
      pageTitle: "About | Aura Sites",
      backLink: "&larr; Back to home",
      breadcrumbHome: "Home",
      breadcrumbCurrent: "About",
      lastUpdated: "Last updated: October 19, 2026",
      title: "About Aura Sites",
      photoTodo: "TODO: add a founder photo here",
      intro: "Aura Sites is run by Maximilien, a web designer and developer based in Tokyo, working in English, Japanese and French.",
      whyHeading: "Why Aura Sites exists",
      whyBody: "Most small businesses in Japan, restaurants especially, are stuck choosing between an expensive agency, a generic template builder, or no real website at all. Aura Sites exists to build the middle option: a custom, handcrafted site, delivered fast, at a fixed price, with professional translation and AI search optimization included rather than sold as a confusing extra.",
      approachHeading: "How we work",
      approachBody: "Every project starts from a blank canvas, not a template, and goes through the same process regardless of tier: a discovery call, a first look at the design, then a short path to launch. Translation is handled by Asiatis, a translation agency with over 25 years of experience, not machine translation.",
      basedHeading: "Based in Tokyo",
      basedBody: "Aura Sites is based in Tokyo and works with businesses across Japan, in person where useful and remotely everywhere else."
    },
    caseStudyAsiatis: {
      pageTitle: "Case study: Asiatis | Aura Sites",
      backLink: "&larr; Back to home",
      breadcrumbHome: "Home",
      breadcrumbCurrent: "Case study: Asiatis",
      lastUpdated: "Last updated: October 19, 2026",
      title: "Case study: Asiatis",
      intro: "Asiatis is a certified translation agency. Aura Sites built their bilingual English and French website, including service pages, a blog and a quote request flow.",
      whoHeading: "Who it was for",
      whoBody: "Asiatis is a certified translation agency serving businesses, law firms and institutions, with services including certified translation prepared to IRCC requirements.",
      whatHeading: "What was built",
      whatBody: "A full bilingual site in English and French, with dedicated service pages, a blog, and a quote request flow for new clients. The site visit is available at",
      whatLinkText: "asiatis.ca",
      whatEnd: ".",
      resultsHeading: "Results",
      resultsTodo: "TODO: add real results once available (for example, quote requests or search visibility, with the client's permission to share them)."
    },
    privacy: {
      pageTitle: "Privacy policy | Aura Sites",
      backLink: "&larr; Back to home",
      title: "Privacy policy",
      effectiveDate: "Effective date: September 16, 2026",
      intro: "Aura Sites (\"we\", \"us\", \"our\") respects your privacy. This policy explains what information we collect through this website, why we collect it, and how it's handled.",
      collectHeading: "Information we collect",
      collectQuestionnaireIntro: "When you fill out our project questionnaire, we collect:",
      collectQuestionnaire1: "Your name and email address",
      collectQuestionnaire2: "Your business name and a description of your business",
      collectQuestionnaire3: "Answers about your project's scope, complexity, and design preferences",
      collectQuestionnaire4: "Files you choose to upload, such as a logo or photos",
      collectQuestionnaire5: "Optionally, a domain name and hosting preference",
      collectBookingIntro: "When you book a discovery call through our scheduling tool, we collect:",
      collectBooking1: "Your name and email address",
      collectBooking2: "The date and time of your booking",
      collectPaymentNote: "We do not collect payment information through this website. Any billing details are handled separately, directly with you.",
      useHeading: "How we use your information",
      useIntro: "We use the information above only to:",
      use1: "Respond to your inquiry and evaluate your project",
      use2: "Schedule and conduct a discovery call with you",
      use3: "Deliver the web design services you've engaged us for, if we move forward together",
      useNoSale: "We do not sell your information, and we do not use it for advertising.",
      thirdPartyHeading: "Third-party services",
      thirdPartyIntro: "We rely on a small number of trusted service providers to run this site and deliver our services. Your information may be processed by:",
      thirdParty1: "Netlify, our website host, which stores and delivers questionnaire submissions to us",
      thirdParty2: "Cal.com, our scheduling tool, which manages bookings for discovery calls",
      thirdParty3: "Google, via Cal.com's calendar integration, to create calendar events and generate video call links",
      thirdPartyOutro: "These providers may store or process data outside Japan. We only work with providers that maintain reasonable data protection standards, and we do not share your information with any other third party without your consent, except where required by law.",
      cookiesHeading: "Cookies and local storage",
      cookiesBody: "This site uses limited local browser storage for functional purposes only, such as remembering your language preference (English or Japanese) and whether you've already seen certain page animations. We do not currently use tracking cookies or third-party analytics that identify individual visitors. If this changes in the future, we will update this policy accordingly.",
      retentionHeading: "Data retention",
      retentionBody: "We retain your information for as long as necessary to respond to your inquiry or, if we work together, for the duration of our engagement and a reasonable period afterward for record-keeping purposes. You can request deletion of your information at any time, as described below.",
      rightsHeading: "Your rights",
      rightsBody: "You may request access to, correction of, or deletion of your personal information by contacting us at <a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a>. We will respond within a reasonable timeframe.",
      changesHeading: "Changes to this policy",
      changesBody: "We may update this policy from time to time. The effective date above reflects the most recent version.",
      contactHeading: "Contact",
      contactBody: "Questions about this policy can be sent to <a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a>."
    },
    v3dHome: {
      heading: "Show your product from every angle.",
      body: "A few photos become a digital twin of your product: studio images, 360° video and lifestyle shots.",
      button: "See how it works",
      moreLink: "We also make 3D product visuals →",
      videoLabel: "Sample turntable video: a ceramic bowl turning through 360 degrees"
    },
    video: {
      play: "Play video",
      pause: "Pause video"
    },
    v3d: {
      pageTitle: "3D product visuals: studio images, 360° video and AR | Aura Sites",
      metaDescription: "From a few photos of your product, Aura Sites makes a 3D model, studio images and a rotating video for your website and social media. From ¥25,000 (tax included) per product.",
      breadcrumbHome: "Home",
      breadcrumbCurrent: "3D product visuals",
      eyebrow: "3D product visuals",
      h1: "Your product, in 3D.",
      sub: "Studio-quality images, a 360° video and an interactive 3D view for your website, without a photo shoot.",
      ctaPrimary: "Start with one product",
      ctaSecondary: "See plans",
      dragHint: "Drag to rotate",
      sample: "Sample: a handmade ceramic bowl",
      arButton: "View in your room",
      modelAlt: "A handmade ceramic bowl with a tan and dark brown glaze",
      posterAlt: "A handmade ceramic bowl with a tan and dark brown glaze",
      explain: {
        whyLabel: "Why it helps: ",
        model: {
          title: "3D model",
          what: "A digital copy of your product that can be turned, lit and photographed again and again. Everything else is made from it.",
          why: "Add new images later without a new photo shoot."
        },
        images: {
          what: "Clean pictures of your product on a plain background, the kind used on online shop pages and marketplaces.",
          why: "Ready for your online shop, menus, flyers and ads, all with the same look."
        },
        video: {
          what: "A short video that turns your product all the way around.",
          why: "Customers can see every side before they buy."
        },
        ar: {
          title: "Interactive 3D with AR",
          what: "Visitors drag to turn the product on your website. On a phone, they can place it on their own table.",
          why: "They can judge size and look before ordering."
        },
        lifestyle: {
          what: "Your product in a styled setting, such as on a table or in a room.",
          why: "Shows how it looks in real life, for social media and ads."
        },
        colours: {
          title: "Colour variants",
          what: "The same product shown in other colours or glazes.",
          why: "Show every option without producing each one."
        }
      },
      twinHeading: "From your photos to a digital twin\u2060",
      twinIntro: "We build a 3D model from phone photos, then compare it with the real product until the colours match.",
      twinAriaLabel: "What's a digital twin?",
      twinTooltip: "An exact 3D copy of your real product. Once it exists, new images and videos need no photo shoot.",
      processAlt: "From phone photos to the finished render: your photos, the 3D mesh, the shape and the final render",
      proofAlt: "Four angles of the real bowl in photos on the left, and the 3D render at the same angles on the right",
      proofCaption: "Left: photos of the real bowl. Right: the 3D render at the same angles. We check the colours side by side.",
      comparePhoto: "Photo",
      compareRender: "3D render",
      compareAlt1: "Angle 1 of 4: photo of the real bowl next to the 3D render",
      compareAlt2: "Angle 2 of 4: photo of the real bowl next to the 3D render",
      compareAlt3: "Angle 3 of 4: photo of the real bowl next to the 3D render",
      compareAlt4: "Angle 4 of 4: photo of the real bowl next to the 3D render",
      galleryHeading: "Studio images",
      galleryLabel: "Studio images of the sample bowl",
      altFront: "The sample bowl from a three-quarter angle",
      altInside: "The sample bowl tilted to show the inside",
      altTop: "The sample bowl from directly above",
      altSide: "The sample bowl from the side",
      video360Heading: "360° product video",
      video360Label: "Sample 360° video: the ceramic bowl turning all the way around",
      scenesHeading: "Lifestyle images",
      scenePlasterAlt: "The sample bowl on a white plinth against a white panelled wall in soft window light",
      sceneDeckAlt: "The sample bowl on a weathered wood table in the sun, with leaf shadows",
      sceneTileAlt: "The sample bowl on a light oak counter in front of a white tile wall",
      behindAlt: "The Blender working file: the bowl's 3D model, its material nodes and the texture made from photos",
      behindCaption: "This is the real working file. We adjust the shape, the glaze and the lighting by hand in Blender.",
      variantOriginal: "Original",
      variantCeladon: "Celadon",
      variantIndigo: "Indigo",
      variantWhite: "White",
      altVariantOriginal: "The sample bowl in its original glaze",
      altVariantCeladon: "The sample bowl in a celadon glaze (example colour version)",
      altVariantIndigo: "The sample bowl in an indigo glaze (example colour version)",
      altVariantWhite: "The sample bowl in a white glaze (example colour version)",
      variantsCaption: "Example colour versions, made from the same 3D model.",
      howHeading: "How it works",
      step1Title: "Send photos",
      step1: "Send us 4 to 5 photos of your product, or the product itself.",
      step2Title: "Approve the shape",
      step2: "We build the 3D model and you approve the shape.",
      step3Title: "Refine",
      step3: "We refine colours, materials and details.",
      step4Title: "Receive your files",
      step4: "You receive images, video and the 3D view, ready to use.",
      plansHeading: "Plans",
      plansBody: "Priced per product.",
      perProduct: "per product",
      recommended: "Recommended",
      basicName: "Basic",
      basicF1: "3D model",
      basicF2: "4 studio images on a clean background",
      standardName: "Standard",
      standardF1: "Everything in Basic",
      standardF2: "360° product video",
      standardF3: "Interactive 3D view with AR on your website",
      premiumName: "Premium",
      premiumF1: "Everything in Standard",
      premiumF2: "3 to 4 lifestyle scenes",
      premiumF3: "Colour variants",
      arTooltip: "AR (augmented reality) shows the product at its real size in your own room, through your phone camera.",
      arAriaLabel: "What's AR?",
      planCta: "Get started",
      addonsHeading: "Add-ons",
      addon1Pre: "Extra colour or glaze variant: ",
      addon2: "Shiny, glass or metal products and detailed labels: +50%",
      addon2Tax: " (calculated on the tax-included price)",
      addon3Pre: "Monthly visual subscription: ",
      addon3Post: " a month",
      addon3Detail: "New seasonal images every month from your existing 3D models",
      worksNote: "Works best with ceramics, packaging, cosmetics, tea and food products, and other everyday objects.",
      faq: {
        q1: "Do I need to send the product?",
        a1: "No, 4 to 5 clear photos are often enough. For complex shapes we may ask for the product.",
        q2: "How long does it take?",
        a2: "Usually 5 to 10 business days per product.",
        q3: "Can I use the images anywhere?",
        a3: "Yes, on your website, online shops, social media and print.",
        q4: "Can I add the 3D view to a website you didn't build?",
        a4: "Yes, we provide the files and the code snippet.",
        q5: "What if the 3D shape isn't right?",
        a5: "You approve the shape before we create the final images."
      },
      ctaHeading: "Start with one product",
      ctaButton: "Get started",
      lastUpdated: "Last updated: December 15, 2026"
    },
    quiz: {
      modalAriaLabel: "Start a project",
      closeAriaLabel: "Close",
      phaseBasics: "Basics",
      phaseScope: "Scope",
      phaseStyleTimeline: "Style",
      phaseRecommendation: "Recommendation",
      visuals: {
        fromPre: "from ",
        fromPost: "",
        descriptionQuestion: "Which product should we start with?",
        descriptionPlaceholder: "e.g. A handmade ceramic bowl in three glazes",
        recQuestion: "Here's a quick recap",
        tierName: "3D product visuals",
        turnaround: "Usually 5 to 10 business days per product",
        blurb: "We'll ask for 4 to 5 clear photos of your product. For complex shapes we may ask for the product itself.",
        photosSubtext: "Got photos of your product? Add 4 to 5 now, or send them later."
      },
      common: {
        back: "Back",
        next: "Next",
        yes: "Yes",
        no: "No",
        notSure: "Not sure"
      },
      businessName: {
        question: "What's your business called?",
        placeholder: "e.g. Aura Sites",
        skipToBooking: "Already know what you need? Skip straight to booking a call"
      },
      description: {
        question: "Describe it in one line",
        placeholder: "e.g. A cozy neighborhood bakery specializing in sourdough"
      },
      email: {
        question: "What's the best email to reach you at?",
        placeholder: "you@example.com"
      },
      hasLogo: {
        question: "Do you have a logo already?"
      },
      size: {
        question: "Roughly how big is this?",
        one: "One page",
        few: "A few pages (3 to 5)",
        full: "A full site (6+, maybe a blog)"
      },
      pagesChecklist: {
        question: "Which pages do you think you'll need?",
        home: "Home",
        about: "About",
        services: "Services",
        pricing: "Pricing",
        testimonials: "Testimonials",
        contact: "Contact",
        blog: "Blog",
        faq: "FAQ"
      },
      complexity: {
        question: "Do you need online payments, bookings, or user logins?"
      },
      complexityDetail: {
        question: "Tell us a bit about that",
        placeholder: "e.g. Stripe checkout for 3 products, or a booking calendar"
      },
      vibe: {
        question: "Pick the vibe you're going for (choose as many as fit)",
        clean: "Clean &amp; minimal",
        warm: "Warm &amp; friendly",
        bold: "Bold &amp; modern",
        corporate: "Professional &amp; corporate",
        other: "Something else",
        otherPlaceholder: "e.g. Minimal but playful, with a hand-drawn feel"
      },
      recommendation: {
        question: "Here's what we'd suggest",
        questionConfirm: "Great choice, here's a quick recap",
        namePlaceholder: "Your name",
        consent: "By submitting, you agree to our <a href=\"/privacy\" target=\"_blank\" rel=\"noopener\">privacy policy</a>.",
        submit: "Submit",
        blurbComplex: "Payments, bookings, or logins need some custom scoping, so Studio is the right fit.",
        blurbStudio: "A full site like this benefits from Studio’s flexibility and unlimited pages.",
        blurbLaunch: "A focused one-page site is exactly what Launch is built for.",
        blurbGrow: "A multi-page site with room to grow fits the Grow tier well."
      },
      followUp: "If you have not heard back within 2 business days, write to us at <a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a>.",
      upload: {
        hint: "Up to 5 photos. We make them smaller before sending.",
        tooMany: "You chose {count} files. Please choose up to 5. None of them are attached yet.",
        tooLarge: "These files are {size} MB together, and we can receive up to 7.5 MB. Please choose fewer photos, or email them to <a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a>.",
        preparing: "Preparing photos…",
        sending: "Sending…",
        sendFailed: "Your inquiry did not send. Please try again, or write to us at <a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a>.",
        extrasFailed: "Your files and details did not send, but your inquiry did arrive. Please try again, or email them to <a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a>."
      },
      postSubmit: {
        question: "You're in",
        logoDesignQuestion: "Would you like us to design one for you?",
        subtext: "Got any photos handy? Drop them now to speed things up, or skip and we'll sort it when we talk.",
        dropzoneLabel: "Drag &amp; drop files here, or click to choose",
        noPhotosLabel: "Don't have photos yet?",
        stockOption: "Use stock photos",
        aiOption: "Use AI-generated",
        domainPlaceholder: "Domain name, if you have one (optional)",
        hostingQuestion: "Interested in hosting?",
        skipBtn: "Skip for now",
        finishBtn: "Finish"
      },
      thanks: {
        headingTemplate: "Thanks, {name}! Let's find a time to talk.",
        continueBtn: "Continue"
      },
      booking: {
        heading: "Let's talk it through",
        subtext: "Book a quick discovery call, no obligation.",
        confirmedHeading: "You're all set",
        confirmedSubtext: "Check your email for the confirmation and calendar invite.",
        skipBtn: "Skip for now, I'll book later",
        doneBtn: "Done"
      }
    }
  },

  ja: {
    meta: {
      title: "オーラサイト｜高品質でスピーディーなホームページ制作",
      description: "テンプレートを使わないオリジナルのホームページ制作。オーラサイトは日本国内外の事業者向けに、スピーディーで高品質なウェブサイトを制作します。"
    },
    nav: {
      work: "実績",
      process: "制作の流れ",
      forRestaurants: "飲食店の方へ",
      visuals: "3D制作",
      pricing: "料金",
      contact: "はじめる",
      langToggleAriaLabel: "言語"
    },
    hero: {
      introCaption: "Aura Sites",
      h1: "手仕事のような<br><em>丁寧さ</em>を、<br>驚くほどの速さで",
      sub: "スタジオ品質のデザインを、数ヶ月ではなく数日で。",
      ctaPrimary: "プロジェクトを始める",
      ctaSecondary: "実績を見る",
      scrollCue: "スクロールして進む"
    },
    process: {
      heading: "サイトが形になっていく様子を",
      body: "どのプロジェクトも、白紙の状態からあなたの目の前で形になっていきます。テンプレートも、使い回しのレイアウトもありません。",
      tierToggleAriaLabel: "料金プラン",
      tabLaunch: "Launch",
      tabGrow: "Grow",
      tabStudio: "Studio",
      stepDiscovery: "ヒアリング",
      stepFirstLook: "初稿デザイン",
      stepLive: "公開",
      daysLaunch: ["1日目", "3日目", "7日目"],
      daysGrow: ["1日目", "5日目", "10〜14日目"],
      daysStudio: ["1日目", "ご相談の上決定", "ご相談の上決定"]
    },
    work: {
      heading: "最近の実績",
      body: "同じプロセスがどれほど幅広い表現に対応できるか、いくつかの実例でご紹介します。編集的で温かみのあるものから、クリーンで機能的なものまで。",
      jinguTitle: "JINGŪ",
      jinguDesc: "高級抹茶ブランド。和の美意識を活かしたエディトリアルデザイン、複数ページ構成。",
      jinguTag1: "ブランド",
      jinguTag2: "EC",
      jinguAlt: "オーラサイトによるホームページ制作事例、JINGŪ（抹茶ブランド）。点てた抹茶が入った茶碗を写した、エディトリアルなトップページのヒーロー画像。",
      jinguLinkText: "jingumatcha.netlify.app ↗",
      pecTitle: "PEC",
      pecDesc: "家庭教師、IELTS・英検対策、留学まで対応する、プライベート教育コンシェルジュ。",
      pecTag1: "教育",
      pecTag2: "コンシェルジュ",
      pecAlt: "オーラサイトによるホームページ制作事例、PEC（東京のご家庭向けプライベート教育コンシェルジュ）。トップページのヒーロー画像。",
      pecLinkText: "サイトを見る ↗",
      ljTitle: "Luxury Japan",
      ljDesc: "オーダーメイドのインバウンド旅行コンシェルジュ。チーム向けにAI/DXツールと業務自動化を構築。",
      ljTag1: "旅行",
      ljTag2: "AI/DX",
      ljAlt: "オーラサイトによるホームページ制作事例、Luxury Japan。しだれ桜と伝統的な土塀を配した、枯山水の庭園を写したトップページのヒーロー画像。",
      ljLinkText: "luxuryjapan.tv ↗",
      asiatisTitle: "Asiatis",
      asiatisDesc: "認定翻訳会社のサイト。英語とフランス語の2言語対応で、サービス紹介ページ、ブログ、見積りの流れを備えています。",
      asiatisTag1: "翻訳",
      asiatisTag2: "2言語",
      asiatisAlt: "オーラサイトによるホームページ制作事例、Asiatis（英語とフランス語に対応する認定翻訳会社）のトップページのヒーロー画像。",
      asiatisLinkText: "asiatis.ca ↗"
    },
    socialProof: {
      stat1Number: "3〜14",
      stat1Label: "キックオフから公開までの日数",
      stat2Number: "100%",
      stat2Label: "テンプレートを使わない完全オーダーメイド",
      stat3Number: "3",
      stat3Label: "追加費用のない、明確な3つの料金プラン"
    },
    founding: {
      eyebrow: "モニター募集",
      heading: "最初の5件、<wbr>モニター価格で<wbr>ご提供します。",
      body: "Aura Sitesは立ち上げ間もないスタジオです。実績づくりのため、少数のモニターのお客様を募集しています。モニター価格でのご提供に加え、制作を担当する代表が最初から最後まで直接対応します。その代わりに、公開後の短い感想（お客様の声）と、制作事例としての掲載許可をお願いしています。",
      point1Label: "モニター価格",
      point1Body: "Launchプランは<span class=\"price-with-tax\">¥120,000<span class=\"tax-note\">（税込）</span></span>、通常価格<span class=\"price-with-tax\">¥180,000<span class=\"tax-note\">（税込）</span></span>。Growプランは<span class=\"price-with-tax\">¥320,000<span class=\"tax-note\">（税込）</span></span>、通常価格<span class=\"price-with-tax\">¥480,000<span class=\"tax-note\">（税込）</span></span>。どちらも先着5件限定です。",
      point2Label: "代表が直接対応",
      point2Body: "最初のご相談から公開まで、担当者の引き継ぎはありません。",
      point3Label: "制作事例として掲載",
      point3Body: "ご了承いただければ、ポートフォリオやSNSで貴店・貴社をご紹介します。",
      button: "モニターに申し込む",
      note: "募集は先着5件までです。",
      meishiLine: "先着5社限定：名刺デザイン無料",
      quotesHeading: "モニターのお客様の声",
      quotes: []
    },
    pricing: {
      heading: "料金",
      body: "料金は固定パッケージ制。青天井の見積もりではないので、始める前に内容をしっかりご確認いただけます。",
      foundingLabel: "モニター価格・先着5件",
      paymentNote: "制作費は2回に分けて、着手時に50％、完成後のご承認をいただいてから残り50％をお支払いいただきます。ホスティング（任意）は別途月額です。",
      taxNote: "表示価格はすべて税込のお支払い総額です。",
      taxIncluded: "（税込）",
      cardDesign: 15000,
      cardDesignPrint: 19800,
      cardAddonDesign: 8000,
      cardAddonPrint: 11800,
      extraStaff: 3000,
      premiumHandling: 2000,
      reprintHandling: 1500,
      // 3D product visuals, in yen per product. Plain numbers, as above.
      v3dBasic: 25000,
      v3dStandard: 40000,
      v3dPremium: 80000,
      v3dVariant: 5000,
      v3dSub: 15000,
      launch: {
        name: "Launch",
        desc: "1ページ、または小規模なブランドサイトを、確かな品質で。",
        foundingPrice: "¥120,000<span>〜</span>",
        price: "¥180,000<span>〜</span>",
        turnaround: "約3日で納品",
        feature1: "最大3ページ",
        feature2: "テンプレートを使わないオーダーメイドデザイン",
        feature3: "モバイル最適化",
        feature4: "修正1回",
        feature5: "プロによる翻訳込み（英語ほか対応）",
        feature6: "AI検索対策（基本）",
        cta: "はじめる"
      },
      grow: {
        badge: "人気No.1",
        name: "Grow",
        desc: "成長するビジネスのための、本格的な複数ページサイト。",
        foundingPrice: "¥320,000<span>〜</span>",
        price: "¥480,000<span>〜</span>",
        turnaround: "約1〜2週間で納品",
        feature1: "最大8ページ",
        feature2: "テンプレートを使わないオーダーメイドデザイン",
        feature3Pre: "CMS",
        feature3Post: "で簡単に更新",
        feature4: "コピーライティングサポート",
        feature5: "修正3回",
        feature6: "プロによる翻訳込み（英語ほか対応）",
        feature7: "AI検索対策（本格）",
        cta: "はじめる"
      },
      studio: {
        name: "Studio",
        desc: "複雑な構築、ECサイト、オーダーメイドのインタラクションまで。",
        price: "個別見積もり",
        turnaround: "案件ごとに個別対応",
        feature1: "ページ数無制限",
        feature2: "ECサイト・外部連携",
        feature3: "オーダーメイドのインタラクション・モーション",
        feature4: "専任サポート",
        feature5: "プロによる翻訳込み（英語ほか対応）",
        feature6: "AI検索対策（本格）",
        cta: "ご相談ください"
      }
    },
    aiSearch: {
      heading: "観光客に、<wbr>見つけてもらえる<wbr>サイトに",
      body: "Google検索はもちろん、ChatGPTなどのAI検索でも紹介されやすいサイトを制作します。",
      termLabel: "AI検索対策",
      restaurantLink: "飲食店向けの詳しい内容を見る"
    },
    aiReport: {
      title: "月次AI検索レポート",
      note: "価格は近日公開"
    },
    globalReach: {
      heading: "お客様の言葉で、話そう。",
      body: "お客様は、いくつもの言語を話します。あなたのサイトは、それに応えられていますか？Aura Sitesのすべてのプロジェクトには、プロフェッショナルな翻訳が含まれています。日本語・英語をはじめ25年以上の実績を持つ翻訳会社、Asiatisとの提携によるものです。見た目が美しいだけでなく、訪れるすべての方に正しく伝わるサイトをお届けします。"
    },
    hosting: {
      title: "ホスティング",
      bodyPre: "プランとは別のオプションアイテムです。今すぐでも後からでも有効にできます。サイトを公開するには、ドメイン",
      bodyPost: "を指定する必要もあります。",
      amount: "月額¥4,000",
      period: ""
    },
    tooltips: {
      cms: "コーディング不要で、あとから自分でテキストや写真を編集できるシンプルな管理画面です。",
      cmsAriaLabel: "CMSとは？",
      hosting: "あなたのウェブサイトが実際に置かれている場所のことです。これがないと、サイトを公開できません。",
      hostingAriaLabel: "ホスティングとは？",
      domain: "ウェブサイトの住所のようなものです。aurasites.comのように、人々があなたを見つけるために入力するものです。",
      domainAriaLabel: "ドメインとは？",
      aiSearchGeneral: "ChatGPTなどのAIに『渋谷でおすすめのレストランは？』と聞かれたとき、あなたのお店が紹介されやすくなるようにサイトを整えることです。",
      aiSearchGeneralAriaLabel: "AI検索対策とは？",
      aiSearchPro: "AIに実際に聞かれそうな質問の調査、その質問に答えるFAQ文章の作成、AIが読み取りやすい日英バイリンガル対応を含みます。",
      aiSearchProAriaLabel: "AI検索対策（本格）には何が含まれますか？"
    },
    faq: {
      heading: "よくあるご質問",
      q1: "実際のところ、どのくらいのスピードで対応できますか？",
      a1: "納期はプランによって異なります。Launchサイトは通常3日以内に公開、Growサイトは1〜2週間以内に公開となります。Studioのビルドは案件ごとに幅が大きいため、個別にご相談のうえ決定します。",
      q2: "修正は何回までお願いできますか？",
      a2: "Launchプランには修正1回、Growプランには修正3回が含まれています。Studioは案件の内容に応じて個別に設定します。必要であれば、追加の修正回数をご用意することも可能です。",
      q3: "始めるにあたって、何を用意すればいいですか？",
      a3: "まずは短いヒアリングを行い、ご要望を伺うところから始めます。そのうえで、ロゴ、写真、ブランドカラー、既存のテキスト、可能であればドメインやホスティングアカウントへのアクセス情報などがあるとスムーズです。まだお持ちでない場合も、私たちがサポートしますのでご安心ください。",
      q4: "お支払いはどのようになりますか？",
      a4: "制作費は2回に分けてお支払いいただきます。制作開始時に50％、完成したサイトをご確認・ご承認いただいた後に残りの50％です。最初のデザイン案をお渡しする前にキャンセルされた場合は、全額を返金いたします。ホスティング（任意）は、別途月額でのお支払いです。ご入金と、必要な素材（文章・写真・ロゴ）を確認できた時点から、制作期間が始まります。",
      q5: "返金についてのポリシーを教えてください。",
      a5: "最初のデザイン案(初稿デザイン)をお渡しする前にキャンセルされた場合、作業はほとんど発生していないため、全額返金いたします。初稿デザインの提出後は、それまでのデザイン・開発にかかった時間を完了した業務とみなすため、以降キャンセルされた場合でも返金の対象外となります。",
      q6: "他の言語にも対応してもらえますか？",
      a6: "はい、追加費用なしですべてのプロジェクトに含まれています。25年以上の実績を持つ翻訳会社Asiatisと提携し、機械翻訳ではない、海外のお客様にも自然かつ正確に伝わるサイトに仕上げます。",
      q7: "自分のお店がChatGPTに表示されることを保証してもらえますか？",
      a7: "それを保証できる人はいません。AIの回答は、聞く人や日によって変わるからです。私たちができるのは、AIがあなたのサイトをできるだけ見つけやすく、理解しやすく、紹介しやすい状態に整えることです。毎月、どのように紹介されているかをお見せすることもできます。",
      q8: "名刺だけの依頼もできますか？",
      a8: "はい。サイト制作なしでもご依頼いただけます。サイトと同時にご依頼いただくと、割引価格でお作りします。"
    },
    whyNotTemplate: {
      heading: "テンプレートは、使わない",
      body: "テンプレートは、すでに他人の判断で組み立てられています。私たちはあなたの意思から出発し、借り物のテーマではなく、あなたのビジネスのためだけに設計されたサイトを、逆算しながら形にしていきます。"
    },
    meishi: {
      heading: "名刺デザイン",
      lead: "Webサイトと統一したデザインで、日英バイリンガルの名刺をお作りします。デザインのみ、または印刷・お届けまでまとめてご依頼いただけます。",
      highlightTag: "サイトと一緒がお得",
      card1Name: "名刺デザイン",
      card1Body: "表面日本語・裏面英語のデザイン／修正2回まで／入稿用データ一式",
      card2Name: "デザイン＋印刷100枚",
      card2Body: "上記に加え、標準用紙で印刷し、ご自宅またはオフィスへお届けします",
      card3Name: "サイト制作と同時にご依頼",
      card3AddonPrintName: "サイト制作と同時にご依頼（印刷100枚込み）",
      card3BodyPrefix: "サイトのロゴ・配色・フォントを使用／サイトへのQRコード付き／印刷100枚込みは",
      card3BodySuffix: "",
      extrasHeading: "オプション",
      extra1Prefix: "追加スタッフ分（同じデザイン）：100枚・1名につき",
      extra1Suffix: "",
      extra2Prefix: "高級紙・箔押しなど：印刷実費＋",
      extra3Prefix: "増刷：印刷実費＋",
      note: "注記：英語表記はプロの翻訳者が確認します。"
    },
    footer: {
      visualsLink: "3D商品ビジュアル",
      tagline: "手仕事のような丁寧さを、驚くほどの速さで届けるウェブサイト。",
      copyright: "© 2026 Aura Sites. 無断複写・転載を禁じます。",
      privacyLink: "プライバシーポリシー",
      aboutLink: "Aura Sitesについて",
      restaurantPageLink: "東京の飲食店向け英語ホームページ制作",
      caseStudyLink: "制作事例：Asiatis"
    },
    restaurantPage: {
      pageTitle: "東京の飲食店向け 英語ホームページ制作 | Aura Sites",
      metaDescription: "Aura Sitesは、東京の飲食店向けに英語・バイリンガルサイトを制作します。GoogleでもChatGPTなどのAI検索でも見つけてもらえるサイトを、¥120,000（税込）からの固定価格で。",
      backLink: "&larr; ホームに戻る",
      breadcrumbHome: "ホーム",
      breadcrumbCurrent: "東京の飲食店向け英語ホームページ制作",
      lastUpdated: "最終更新日：2026年10月19日",
      title: "東京の飲食店向け 英語ホームページ制作",
      intro: "Aura Sitesは、東京を拠点に、日本国内の飲食店・小規模事業者向けに英語・バイリンガルサイトを制作するウェブデザインスタジオです。外国人観光客やお客様が、Google検索でもAIアシスタントに尋ねた場合でも、あなたのお店を見つけ、メニューを読み、連絡を取れるようにします。",
      q1Heading: "東京で飲食店の英語ホームページを制作しているのは？",
      q1Body: "Aura Sitesです。創業者Maximilienが運営する小さなスタジオで、東京をはじめ日本各地の飲食店・小規模事業者と直接やり取りしながら、テンプレートではないオーダーメイドのサイトを制作しています。すべてのプロジェクトには、25年以上の実績を持つ翻訳会社Asiatisによるプロの英語翻訳が含まれます。",
      q2Heading: "日本の飲食店に英語ホームページは必要ですか？",
      q2Body: "外国人観光客や在住者に見つけてもらいたいなら、必要です。多くの旅行者は来日前に英語でレストランを検索します。また、AIアシスタントがおすすめを聞かれたとき、オンライン上で情報を見つけて理解できなければ、あなたのお店を紹介することはできません。日本語のみのサイト、またはサイト自体がない場合、それがずっと難しくなります。",
      q3Heading: "飲食店のホームページ制作の費用は？",
      q3Body: "Aura Sitesには3つの固定プランがあり、青天井の見積もりはありません。Launch（1ページまたは小規模サイト）は通常<span class=\"price-with-tax\">¥180,000<span class=\"tax-note\">（税込）</span></span>、現在は先着5件限定のモニター価格で<span class=\"price-with-tax\">¥120,000<span class=\"tax-note\">（税込）</span></span>です。Grow（本格的な複数ページサイト）は通常<span class=\"price-with-tax\">¥480,000<span class=\"tax-note\">（税込）</span></span>、現在はモニター価格で<span class=\"price-with-tax\">¥320,000<span class=\"tax-note\">（税込）</span></span>です。Studio（複雑な構築、ECサイト、オーダーメイドのインタラクション）は案件ごとの個別見積もりです。詳しい内訳は",
      q3LinkText: "料金セクション",
      q3End: "。",
      q4Heading: "外国人観光客を集客するには？",
      q4Body: "まずは、訪れる人が実際に必要とする情報、メニュー、営業時間、場所、予約の可否などに、日本語だけでなく英語でもきちんと答えられるサイトを用意することから始まります。そのうえで、同じサイトが検索エンジンやAIアシスタントにも読み取りやすい状態になっている必要があります。これがAI検索対策（Launchプラン以上に含まれます）の役割です。",
      q5Heading: "自分のお店がChatGPTにおすすめされるには？",
      q5Body: "特定のAIによるおすすめを保証できる人はいません。AIの回答は、聞く人や日によって変わるからです。実際に役立つのは、AIがあなたのサイトを見つけやすく、理解しやすく、引用しやすい状態にすることです。メニューを写真だけでなく明確な英語のテキストで示す、最新の住所・営業時間を記載する、お客様が実際に尋ねる質問に答える、といった対応です。これがAI検索対策の基本です。",
      ctaHeading: "料金を見て、はじめる",
      ctaBody: "Launch・Grow・Studioの固定パッケージ。Launchプラン以上でAI検索対策が含まれます。",
      ctaButton: "料金を見る"
    },
    aboutPage: {
      pageTitle: "Aura Sitesについて | Aura Sites",
      backLink: "&larr; ホームに戻る",
      breadcrumbHome: "ホーム",
      breadcrumbCurrent: "Aura Sitesについて",
      lastUpdated: "最終更新日：2026年10月19日",
      title: "Aura Sitesについて",
      photoTodo: "TODO：創業者の写真をここに追加",
      intro: "Aura Sitesは、東京を拠点に、英語・日本語・フランス語で活動するウェブデザイナー兼開発者のMaximilienが運営しています。",
      whyHeading: "Aura Sitesが生まれた理由",
      whyBody: "日本の多くの小規模事業者、特に飲食店は、高額な制作会社か、汎用的なテンプレートビルダーか、あるいはまともなウェブサイトを持たないかという選択を迫られています。Aura Sitesは、その中間の選択肢を提供するために生まれました。オーダーメイドのサイトを、スピーディーに、固定価格で、プロの翻訳とAI検索対策を分かりにくい追加オプションとしてではなく、最初から含めてお届けします。",
      approachHeading: "制作の進め方",
      approachBody: "どのプロジェクトも、テンプレートではなく白紙の状態から始まり、プランに関わらず同じプロセスを踏みます。ヒアリング、デザイン初稿の確認、そして短期間での公開です。翻訳は機械翻訳ではなく、25年以上の実績を持つ翻訳会社Asiatisが担当します。",
      basedHeading: "拠点は東京",
      basedBody: "Aura Sitesは東京を拠点に、日本各地の事業者と対応しています。可能な場合は対面で、それ以外はリモートで対応します。"
    },
    caseStudyAsiatis: {
      pageTitle: "制作事例：Asiatis | Aura Sites",
      backLink: "&larr; ホームに戻る",
      breadcrumbHome: "ホーム",
      breadcrumbCurrent: "制作事例：Asiatis",
      lastUpdated: "最終更新日：2026年10月19日",
      title: "制作事例：Asiatis",
      intro: "Asiatisは認定翻訳会社です。Aura Sitesは、サービス紹介ページ、ブログ、見積り依頼の流れを備えた、英語・フランス語によるバイリンガルサイトを制作しました。",
      whoHeading: "どのようなお客様か",
      whoBody: "Asiatisは、企業、法律事務所、各種機関向けにサービスを提供する認定翻訳会社で、IRCC（カナダ移民局）の要件に対応した認定翻訳なども手がけています。",
      whatHeading: "制作した内容",
      whatBody: "英語・フランス語によるフルバイリンガルサイトで、サービス紹介ページ、ブログ、新規のお客様向けの見積り依頼フローを備えています。サイトは",
      whatLinkText: "asiatis.ca",
      whatEnd: "。",
      resultsHeading: "成果",
      resultsTodo: "TODO：具体的な成果（見積り依頼数や検索での見え方など）が確認でき、かつお客様の許可が得られ次第、ここに追加します。"
    },
    privacy: {
      pageTitle: "プライバシーポリシー | Aura Sites",
      backLink: "&larr; ホームに戻る",
      title: "プライバシーポリシー",
      effectiveDate: "施行日：2026年9月16日",
      intro: "Aura Sites（以下「当社」といいます）は、お客様のプライバシーを尊重します。本ポリシーでは、当社が本ウェブサイトを通じて収集する情報の内容、収集する理由、およびその取り扱い方法について説明します。",
      collectHeading: "収集する情報",
      collectQuestionnaireIntro: "プロジェクトに関する質問フォームにご記入いただく際、当社は以下の情報を収集します。",
      collectQuestionnaire1: "お名前およびメールアドレス",
      collectQuestionnaire2: "屋号・事業者名および事業内容の説明",
      collectQuestionnaire3: "プロジェクトの規模、複雑さ、デザインの好みに関する回答",
      collectQuestionnaire4: "ロゴや写真など、お客様が任意でアップロードするファイル",
      collectQuestionnaire5: "（任意）ドメイン名およびホスティングに関するご希望",
      collectBookingIntro: "予約ツールを通じてディスカバリーコールをご予約いただく際、当社は以下の情報を収集します。",
      collectBooking1: "お名前およびメールアドレス",
      collectBooking2: "ご予約の日時",
      collectPaymentNote: "当社は本ウェブサイトを通じて決済情報を収集することはありません。請求に関する詳細は、お客様と直接、別途対応いたします。",
      useHeading: "情報の利用目的",
      useIntro: "上記の情報は、以下の目的にのみ利用します。",
      use1: "お問い合わせへの対応およびプロジェクト内容の検討",
      use2: "ディスカバリーコールの日程調整および実施",
      use3: "ご契約いただいた場合における、Webデザインサービスの提供",
      useNoSale: "当社はお客様の情報を第三者に販売することはなく、広告目的で利用することもありません。",
      thirdPartyHeading: "第三者サービスの利用",
      thirdPartyIntro: "当社は、本ウェブサイトの運営およびサービス提供のため、信頼できる少数のサービス提供者を利用しています。お客様の情報は、以下により処理される場合があります。",
      thirdParty1: "Netlify（当社ウェブサイトのホスティングサービス。質問フォームの送信内容を保存し、当社に届けます）",
      thirdParty2: "Cal.com（当社の予約管理ツール。ディスカバリーコールの予約を管理します）",
      thirdParty3: "Google（Cal.comのカレンダー連携機能を通じて、カレンダーへの予定登録およびビデオ通話リンクの生成に利用されます）",
      thirdPartyOutro: "これらのサービス提供者は、日本国外でお客様の情報を保存・処理する場合があります。当社は、適切なデータ保護基準を満たす提供者とのみ連携しており、法令で義務付けられている場合を除き、お客様の同意なく第三者に情報を提供することはありません。",
      cookiesHeading: "Cookieおよびローカルストレージについて",
      cookiesBody: "本ウェブサイトでは、言語設定（日本語または英語）の記憶や、一部のページ演出を既に閲覧済みかどうかの判定など、機能上必要な範囲でのみブラウザのローカルストレージを使用しています。個人を特定するトラッキングCookieや第三者による解析ツールは現在使用しておりません。今後変更が生じた場合は、本ポリシーを改定してお知らせします。",
      retentionHeading: "情報の保存期間",
      retentionBody: "お客様の情報は、お問い合わせへの対応に必要な期間、またはご契約いただいた場合はその契約期間および記録保持のための合理的な期間、保存します。お客様はいつでも、下記の方法によりご自身の情報の削除をご請求いただけます。",
      rightsHeading: "お客様の権利",
      rightsBody: "お客様は、<a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a> までご連絡いただくことで、ご自身の個人情報へのアクセス、訂正、削除を請求することができます。当社は合理的な期間内に対応いたします。",
      changesHeading: "本ポリシーの変更",
      changesBody: "当社は、本ポリシーを随時更新することがあります。上記の施行日は、最新版の発行日を示しています。",
      contactHeading: "お問い合わせ",
      contactBody: "本ポリシーに関するご質問は、<a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a> までお送りください。"
    },
    v3dHome: {
      heading: "どの角度からも、<wbr>商品の魅力を。",
      body: "写真数枚から、<wbr>商品の<wbr>デジタルツインを。<wbr>スタジオ画像、<wbr>360°動画、<wbr>使用シーンの<wbr>画像まで。",
      button: "詳しく見る",
      moreLink: "商品の<wbr>3Dビジュアルも<wbr>お作りします →",
      videoLabel: "制作サンプルの回転動画：陶器の器が360度回ります"
    },
    video: {
      play: "動画を再生",
      pause: "動画を一時停止"
    },
    v3d: {
      pageTitle: "商品の3Dビジュアル制作｜スタジオ画像・360°動画・AR｜Aura Sites",
      metaDescription: "商品の写真4〜5枚から、3Dモデル、スタジオ画像、回転する商品動画をお作りします。ホームページやネットショップ、SNSに。1商品¥25,000（税込）から。",
      breadcrumbHome: "ホーム",
      breadcrumbCurrent: "商品の3Dビジュアル",
      eyebrow: "3Dビジュアル制作",
      h1: "あなたの商品を、<br>3Dで。",
      sub: "スタジオ品質の<wbr>画像と<wbr>360°動画、<wbr>ホームページで<wbr>自由に<wbr>回して<wbr>見られる<wbr>3Dビュー。<wbr>撮影の<wbr>手配は<wbr>必要ありません。",
      ctaPrimary: "まずは1商品から",
      ctaSecondary: "料金を見る",
      dragHint: "ドラッグで回転できます",
      sample: "制作サンプル：<wbr>手づくりの<wbr>陶器の<wbr>器",
      arButton: "お部屋に置いてみる",
      modelAlt: "黄土色と焦げ茶の釉薬がかかった、手づくりの陶器の器",
      posterAlt: "黄土色と焦げ茶の釉薬がかかった、手づくりの陶器の器",
      explain: {
        whyLabel: "役立つ点：",
        model: {
          title: "3Dモデル",
          what: "商品を<wbr>デジタルで<wbr>再現した<wbr>データです。<wbr>回したり、<wbr>光を<wbr>変えて<wbr>撮り直したり<wbr>でき、<wbr>ほかの<wbr>すべての<wbr>元に<wbr>なります。",
          why: "新しい<wbr>撮影を<wbr>しなくても、<wbr>あとから<wbr>画像を<wbr>追加できます。"
        },
        images: {
          what: "無地の<wbr>背景で<wbr>商品だけを<wbr>見せる<wbr>画像です。<wbr>ネットショップや<wbr>通販サイトの<wbr>商品ページで<wbr>よく<wbr>使われる<wbr>形式です。",
          why: "ネットショップ、<wbr>メニュー、<wbr>チラシ、<wbr>広告まで、<wbr>同じ<wbr>雰囲気で<wbr>そろえられます。"
        },
        video: {
          what: "商品を<wbr>ぐるっと<wbr>一周見せる<wbr>短い<wbr>動画です。",
          why: "買う前に、<wbr>あらゆる<wbr>角度から<wbr>確認してもらえます。"
        },
        ar: {
          title: "3D表示とAR",
          what: "ホームページ上で<wbr>商品を<wbr>ドラッグして<wbr>回せます。<wbr>スマートフォンでは、<wbr>自分の<wbr>テーブルの<wbr>上に<wbr>商品を<wbr>置いたように<wbr>表示できます。",
          why: "サイズ感や<wbr>雰囲気を、<wbr>注文前に<wbr>確かめてもらえます。"
        },
        lifestyle: {
          what: "テーブルや<wbr>部屋など、<wbr>実際の<wbr>使用シーンに<wbr>商品を<wbr>置いた<wbr>画像です。",
          why: "使っている<wbr>イメージを、<wbr>SNSや<wbr>広告で<wbr>伝えられます。"
        },
        colours: {
          title: "カラーバリエーション",
          what: "同じ<wbr>商品を、<wbr>色や<wbr>釉薬を<wbr>変えて<wbr>見せる<wbr>画像です。",
          why: "一つずつ<wbr>作らなくても、<wbr>選べる<wbr>種類を<wbr>すべて<wbr>見せられます。"
        }
      },
      twinHeading: "写真から、<wbr>デジタルツインへ\u2060",
      twinIntro: "スマホで<wbr>撮った<wbr>写真から<wbr>3Dモデルを<wbr>作り、<wbr>実物と<wbr>見比べながら<wbr>色を<wbr>合わせます。",
      twinAriaLabel: "デジタルツインとは？",
      twinTooltip: "実物の商品をそっくり再現した3Dモデルのことです。一度作れば、撮影なしで新しい画像や動画を作れます。",
      processAlt: "スマホで撮った写真から完成レンダーまでの4つの段階：写真、3Dメッシュ、形状、完成レンダー",
      proofAlt: "左は実物の器を撮った写真4点、右は同じ角度の3Dレンダー",
      proofCaption: "左が<wbr>実物の<wbr>写真、<wbr>右が<wbr>3Dレンダー。<wbr>同じ<wbr>角度で<wbr>並べて、<wbr>色を<wbr>確かめています。",
      comparePhoto: "実物の写真",
      compareRender: "3Dレンダー",
      compareAlt1: "4つの角度のうち1つ目：実物の器の写真と、隣に並べた3Dレンダー",
      compareAlt2: "4つの角度のうち2つ目：実物の器の写真と、隣に並べた3Dレンダー",
      compareAlt3: "4つの角度のうち3つ目：実物の器の写真と、隣に並べた3Dレンダー",
      compareAlt4: "4つの角度のうち4つ目：実物の器の写真と、隣に並べた3Dレンダー",
      galleryHeading: "スタジオ画像",
      galleryLabel: "制作サンプルのスタジオ画像（器）",
      altFront: "斜め前から見た器",
      altInside: "内側が見えるように傾けた器",
      altTop: "真上から見た器",
      altSide: "真横から見た器",
      video360Heading: "360°商品動画",
      video360Label: "制作サンプルの360°動画：陶器の器がぐるっと一周します",
      scenesHeading: "使用シーンの画像",
      scenePlasterAlt: "やわらかな窓の光が差す、白い羽目板の壁と白い台の上に置かれた器",
      sceneDeckAlt: "木漏れ日が落ちる、使い込まれた木のテーブルの上の器",
      sceneTileAlt: "白いタイル壁の前の、明るいオーク材のカウンターに置かれた器",
      behindAlt: "Blenderの制作画面。陶器の器の3Dモデル、質感のノード、写真から作ったテクスチャ",
      behindCaption: "実際の<wbr>制作画面です。<wbr>3Dソフト（Blender）で、<wbr>形・<wbr>釉薬の質感・<wbr>光を<wbr>一つずつ<wbr>調整しています。",
      variantOriginal: "実物",
      variantCeladon: "青磁",
      variantIndigo: "藍",
      variantWhite: "白",
      altVariantOriginal: "実物の釉薬の、サンプルの器",
      altVariantCeladon: "青磁の釉薬をかけた器（色違いのイメージ）",
      altVariantIndigo: "藍色の釉薬をかけた器（色違いのイメージ）",
      altVariantWhite: "白い釉薬をかけた器（色違いのイメージ）",
      variantsCaption: "同じ<wbr>3Dモデルから<wbr>作った、<wbr>色違いの<wbr>イメージです。",
      howHeading: "ご依頼の流れ",
      step1Title: "写真を送る",
      step1: "商品の<wbr>写真を<wbr>4\u2060〜\u20605枚、<wbr>または<wbr>商品そのものを<wbr>お送りください。",
      step2Title: "形を確認する",
      step2: "3Dモデルを<wbr>お作りし、<wbr>形を<wbr>ご確認<wbr>いただきます。",
      step3Title: "細部を整える",
      step3: "色や<wbr>質感、<wbr>細かな<wbr>部分を<wbr>丁寧に<wbr>仕上げます。",
      step4Title: "受け取る",
      step4: "画像、<wbr>動画、<wbr>3Dビューを、<wbr>すぐに<wbr>使える形で<wbr>お渡しします。",
      plansHeading: "料金プラン",
      plansBody: "1商品あたりの料金です。",
      perProduct: "1商品あたり",
      recommended: "おすすめ",
      basicName: "Basic",
      basicF1: "3Dモデル",
      basicF2: "すっきりした<wbr>背景の<wbr>スタジオ画像4点",
      standardName: "Standard",
      standardF1: "Basicの内容すべて",
      standardF2: "360°の商品動画",
      standardF3: "ホームページで<wbr>使える<wbr>3Dビュー<wbr>（AR対応）",
      premiumName: "Premium",
      premiumF1: "Standardの内容すべて",
      premiumF2: "使用シーンの<wbr>イメージ画像<wbr>3\u2060〜\u20604点",
      premiumF3: "色違いの<wbr>バリエーション",
      arTooltip: "AR（拡張現実）を使うと、スマートフォンのカメラ越しに、商品を実物大でお部屋に置いて確かめられます。",
      arAriaLabel: "ARとは？",
      planCta: "はじめる",
      addonsHeading: "オプション",
      addon1Pre: "色・釉薬の<wbr>追加バリエーション：",
      addon2: "光沢・ガラス・<wbr>金属素材の<wbr>商品や、<wbr>細かな<wbr>ラベルのある<wbr>商品：+50%",
      addon2Tax: "（税込価格に<wbr>対して<wbr>加算します）",
      addon3Pre: "月額ビジュアルプラン：月",
      addon3Post: "",
      addon3Detail: "制作済みの<wbr>3Dモデルから、<wbr>季節に<wbr>合わせた<wbr>新しい<wbr>画像を<wbr>毎月<wbr>お届けします。",
      worksNote: "陶器、<wbr>パッケージ商品、<wbr>化粧品、<wbr>お茶や<wbr>食品、<wbr>そのほか<wbr>日用品との<wbr>相性が<wbr>特に<wbr>良い<wbr>サービスです。",
      faq: {
        q1: "商品を<wbr>送る<wbr>必要は<wbr>ありますか？",
        a1: "いいえ。<wbr>はっきり<wbr>写った<wbr>写真が<wbr>4\u2060〜\u20605枚あれば、<wbr>足りることが<wbr>ほとんどです。<wbr>形が<wbr>複雑な<wbr>場合は、<wbr>商品を<wbr>お預かりすることがあります。",
        q2: "どのくらいの<wbr>期間が<wbr>かかりますか？",
        a2: "1商品あたり、<wbr>通常<wbr>5\u2060〜\u206010営業日です。",
        q3: "画像は<wbr>どこでも<wbr>使えますか？",
        a3: "はい。<wbr>ホームページ、<wbr>ネットショップ、<wbr>SNS、<wbr>印刷物に<wbr>お使いいただけます。",
        q4: "他社が<wbr>制作した<wbr>ホームページにも、<wbr>3Dビューを<wbr>追加できますか？",
        a4: "はい。<wbr>必要な<wbr>ファイルと、<wbr>貼り付けて<wbr>使える<wbr>コードを<wbr>お渡しします。",
        q5: "3Dの形が<wbr>イメージと<wbr>違う場合は<wbr>どうなりますか？",
        a5: "最終的な<wbr>画像を<wbr>制作する前に、<wbr>形を<wbr>ご確認・<wbr>ご承認いただきます。"
      },
      ctaHeading: "まずは、1商品から。",
      ctaButton: "はじめる",
      lastUpdated: "最終更新日：2026年12月15日"
    },
    quiz: {
      modalAriaLabel: "プロジェクトを始める",
      closeAriaLabel: "閉じる",
      phaseBasics: "基本情報",
      phaseScope: "規模",
      phaseStyleTimeline: "スタイル",
      phaseRecommendation: "ご提案",
      visuals: {
        fromPre: "",
        fromPost: "〜",
        descriptionQuestion: "最初に制作したい商品を教えてください",
        descriptionPlaceholder: "例：手づくりの陶器の器（釉薬3色）",
        recQuestion: "内容をご確認ください",
        tierName: "商品の3Dビジュアル",
        turnaround: "1商品あたり、通常5〜10営業日",
        blurb: "はっきり写った商品の写真を4〜5枚お願いします。形が複雑な場合は、商品をお預かりすることがあります。",
        photosSubtext: "商品の写真はお手元にありますか？4〜5枚を今アップロードするか、後ほどお送りください。"
      },
      common: {
        back: "戻る",
        next: "次へ",
        yes: "はい",
        no: "いいえ",
        notSure: "未定"
      },
      businessName: {
        question: "屋号やビジネス名を教えてください。",
        placeholder: "例：Aura Sites",
        skipToBooking: "すでにご要望がお決まりの方は、質問をスキップして通話を予約できます"
      },
      description: {
        question: "ひとことで説明してください",
        placeholder: "例：こだわりのサワードウを扱う、街の小さなベーカリー"
      },
      email: {
        question: "ご連絡先のメールアドレスを教えてください",
        placeholder: "you@example.com"
      },
      hasLogo: {
        question: "すでにロゴをお持ちですか？"
      },
      size: {
        question: "だいたいどのくらいの規模ですか？",
        one: "1ページ",
        few: "数ページ（3〜5ページ）",
        full: "本格的なサイト（6ページ以上、ブログを含む場合も）"
      },
      pagesChecklist: {
        question: "必要になりそうなページを教えてください。",
        home: "ホーム",
        about: "会社紹介",
        services: "サービス",
        pricing: "料金",
        testimonials: "お客様の声",
        contact: "お問い合わせ",
        blog: "ブログ",
        faq: "よくある質問"
      },
      complexity: {
        question: "オンライン決済、予約機能、会員ログインなどは必要ですか？"
      },
      complexityDetail: {
        question: "詳しく教えてください",
        placeholder: "例：Stripeを使った商品3点の決済、予約カレンダーなど"
      },
      vibe: {
        question: "目指す雰囲気を選んでください（複数選択可）",
        clean: "クリーン＆ミニマル",
        warm: "温かみ＆親しみやすさ",
        bold: "大胆＆モダン",
        corporate: "フォーマル＆コーポレート",
        other: "その他",
        otherPlaceholder: "例：ミニマルだけど遊び心のある、手描き風の雰囲気"
      },
      recommendation: {
        question: "こちらのプランをご提案します",
        questionConfirm: "いい選択ですね。内容を確認しましょう",
        namePlaceholder: "お名前",
        consent: "送信すると、<a href=\"/privacy\" target=\"_blank\" rel=\"noopener\">プライバシーポリシー</a>に同意したものとみなされます。",
        submit: "送信",
        blurbComplex: "決済・予約・ログイン機能には個別の設計が必要なため、Studioプランが最適です。",
        blurbStudio: "このような本格的なサイトには、ページ数無制限で柔軟に対応できるStudioプランが向いています。",
        blurbLaunch: "1ページに絞ったサイトには、Launchプランがぴったりです。",
        blurbGrow: "成長の余地がある複数ページのサイトには、Growプランがよく合います。"
      },
      followUp: "2営業日以内に<wbr>返信がない場合は、<wbr><a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a> まで<wbr>ご連絡ください。",
      upload: {
        hint: "写真は<wbr>5枚まで。<wbr>送信前に<wbr>自動で<wbr>軽くします。",
        tooMany: "{count}件が<wbr>選ばれています。<wbr>5件までに<wbr>してください。<wbr>まだ<wbr>添付されて<wbr>いません。",
        tooLarge: "ファイルの<wbr>合計が<wbr>{size}MBです。<wbr>受け取れるのは<wbr>7.5MBまでです。<wbr>写真を<wbr>減らすか、<wbr><a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a> へ<wbr>メールで<wbr>お送りください。",
        preparing: "写真を準備中…",
        sending: "送信中…",
        sendFailed: "お問い合わせを<wbr>送信<wbr>できませんでした。<wbr>もう一度<wbr>お試し<wbr>いただくか、<wbr><a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a> まで<wbr>ご連絡ください。",
        extrasFailed: "ファイルと<wbr>追加情報を<wbr>送信<wbr>できませんでしたが、<wbr>お問い合わせは<wbr>届いています。<wbr>もう一度<wbr>お試し<wbr>いただくか、<wbr><a href=\"mailto:aurasitesstudio@gmail.com\">aurasitesstudio@gmail.com</a> へ<wbr>メールで<wbr>お送りください。"
      },
      postSubmit: {
        question: "受付が完了しました",
        logoDesignQuestion: "ロゴのデザインもご依頼になりますか？",
        subtext: "写真の準備はできていますか？今アップロードしていただくとスムーズです。まだの場合はスキップしていただいても、後ほどご相談の際に整理できます。",
        dropzoneLabel: "ここにファイルをドラッグ＆ドロップ、またはクリックして選択",
        noPhotosLabel: "まだ写真がない場合は？",
        stockOption: "ストック写真を使う",
        aiOption: "AI生成画像を使う",
        domainPlaceholder: "ドメイン名（お持ちの場合、任意）",
        hostingQuestion: "ホスティングにご興味はありますか？",
        skipBtn: "今はスキップ",
        finishBtn: "完了"
      },
      thanks: {
        headingTemplate: "{name}様、ありがとうございます！日程を決めましょう。",
        continueBtn: "次へ"
      },
      booking: {
        heading: "詳しくお話ししましょう",
        subtext: "気軽なディスカバリーコールを予約しましょう。参加は任意です。",
        confirmedHeading: "予約が完了しました",
        confirmedSubtext: "確認メールとカレンダー招待をご確認ください。",
        skipBtn: "今はスキップして、後で予約する",
        doneBtn: "完了"
      }
    }
  }
};
