/* ==========================================================================
   SVN Nexus — Site behaviour (vanilla JS, no dependencies)
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Footer year & "now booking" quarter ---------- */
  const now = new Date();
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(now.getFullYear());

  const nextQ = $('[data-next-quarter]');
  if (nextQ) {
    const q = Math.floor(now.getMonth() / 3) + 1;          // current quarter 1–4
    const nq = q === 4 ? 1 : q + 1;
    const ny = q === 4 ? now.getFullYear() + 1 : now.getFullYear();
    nextQ.textContent = `Q${nq} ${ny}`;
  }

  /* ---------- Header: switch to light style once past the dark hero ---------- */
  const header = $('.site-header');
  const hero = $('.hero, .page-hero');
  const cta = $('.cta-section');

  const updateHeader = () => {
    if (!header) return;
    const h = header.offsetHeight;
    const y = window.scrollY;
    const overDark = (el) => {
      if (!el) return false;
      const top = el.offsetTop - h;
      return y >= top && y < top + el.offsetHeight;
    };
    const onDark = (hero && y < hero.offsetTop + hero.offsetHeight - h) || overDark(cta);
    header.classList.toggle('is-light', !onDark);
  };

  /* ---------- Mobile menu ---------- */
  const toggle = $('#menuToggle');
  const nav = $('#primaryNav');

  const setMenu = (open) => {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('is-open', open);
    if (open) header.classList.add('is-light'); else updateHeader();
  };

  if (toggle && nav) {
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setMenu(false);
        toggle.focus();
      }
    });
    document.addEventListener('click', (e) => {
      if (nav.classList.contains('is-open') && !nav.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
    });
    window.matchMedia('(min-width: 900px)').addEventListener('change', (mq) => { if (mq.matches) setMenu(false); });
  }

  /* ---------- Active nav link (scroll spy) ---------- */
  const navLinks = $$('.primary-nav a[href^="#"]:not(.btn)');
  const sections = navLinks.map((a) => $(a.getAttribute('href'))).filter(Boolean);

  const updateActive = () => {
    const mark = window.scrollY + window.innerHeight * 0.35;
    let current = null;
    sections.forEach((s) => { if (s.offsetTop <= mark) current = s; });
    navLinks.forEach((a) => {
      const active = current && a.getAttribute('href') === `#${current.id}`;
      if (active) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  };

  /* ---------- Floating chat button and phone bar: hide where the page already offers the same ---------- */
  const bar = $('#quickBar');

  /* ---------- Throttled scroll handler ---------- */
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      updateHeader();
      updateActive();
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateHeader();
  updateActive();

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$('.reveal');
  // Stagger siblings inside the same grid.
  revealEls.forEach((el) => {
    const siblings = $$(':scope > .reveal', el.parentElement);
    el.style.setProperty('--i', String(siblings.indexOf(el)));
  });

  const heroVisual = $('.hero-visual');

  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
    if (heroVisual) io.observe(heroVisual);
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
    if (heroVisual) heroVisual.classList.add('is-in');
  }

  if (bar && 'IntersectionObserver' in window) {
    const covered = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) covered.add(e.target); else covered.delete(e.target); });
      bar.classList.toggle('is-hidden', covered.size > 0);
    }, { threshold: 0.2 });
    [cta, $('.trial-go'), $('.audit-form'), $('.page-actions')].forEach((el) => { if (el) io.observe(el); });
  }

  /* ==========================================================================
     Lead tracking (does nothing until ga4Id is set in site-config.json)
     ========================================================================== */
  const track = (name, params) => { if (typeof window.gtag === 'function') window.gtag('event', name, params); };

  // Where this visit came from, kept for the tab only and sent along with an enquiry.
  const source = (() => {
    try {
      const saved = sessionStorage.getItem('svn.source');
      if (saved) return JSON.parse(saved);
      const q = new URLSearchParams(window.location.search);
      const external = document.referrer && new URL(document.referrer).host !== window.location.host;
      const s = {
        landingPage: window.location.pathname,
        cameFrom: external ? document.referrer : 'direct',
        campaign: ['utm_source', 'utm_medium', 'utm_campaign'].map((k) => q.get(k)).filter(Boolean).join(' / '),
      };
      sessionStorage.setItem('svn.source', JSON.stringify(s));
      return s;
    } catch (e) { return {}; }
  })();

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const place = a.dataset.cta || 'link';
    if (a.hasAttribute('data-trial')) track('trial_click', { place });
    else if (a.href.startsWith('https://wa.me/')) track('whatsapp_click', { place });
    else if (a.protocol === 'tel:') track('call_click', { place });
    else if (a.protocol === 'mailto:') track('email_click', { place });
    else if (a.classList.contains('btn')) track('cta_click', { place });
  });

  /* ---------- Links that pre-select the project type and package ---------- */
  const projectSelect = $('#projectType');
  $$('[data-project-type]').forEach((link) => {
    link.addEventListener('click', () => {
      if (!projectSelect) return;
      projectSelect.value = link.dataset.projectType;
      setFieldError(projectSelect, '');
      const message = $('#message');
      if (link.dataset.package && message && (!message.value.trim() || message.dataset.auto)) {
        message.value = `I'd like a quote for the ${link.dataset.package} package.`;
        message.dataset.auto = '1';
      }
      // Move focus into the form after the smooth scroll so users can start typing.
      setTimeout(() => { const n = $('#name'); if (n) n.focus({ preventScroll: true }); }, reduceMotion ? 0 : 600);
    });
  });
  const messageBox = $('#message');
  if (messageBox) messageBox.addEventListener('input', () => { delete messageBox.dataset.auto; });

  /* ==========================================================================
     Lead forms: validation + delivery
     With a Web3Forms key the enquiry is emailed. Without one, or when sending
     fails, WhatsApp opens with the enquiry written out, so no lead is lost.
     ========================================================================== */
  const TEXT = {
    en: {
      name: 'Please tell us your name.',
      contact: 'Enter a mobile number with 10 digits, or an email address.',
      website: 'Enter your website address, like yourwebsite.com.',
      projectType: 'Choose the option closest to your project.',
      fix: 'Please check the highlighted fields.',
      sending: 'Sending…',
      sent: "Thanks, we have it. We'll reply within one business day.",
      handoff: 'WhatsApp is opening with your details. Press send there to reach us.',
      failed: "That didn't go through. Send the same details on WhatsApp instead:",
      open: 'Open WhatsApp',
    },
    te: {
      name: 'దయచేసి మీ పేరు చెప్పండి.',
      contact: '10 అంకెల మొబైల్ నంబర్ లేదా ఈమెయిల్ ఇవ్వండి.',
      projectType: 'మీకు దగ్గరగా ఉన్నది ఎంచుకోండి.',
      fix: 'గుర్తించిన వివరాలను సరిచూడండి.',
      sending: 'పంపుతోంది…',
      sent: 'ధన్యవాదాలు, మీ వివరాలు అందాయి. ఒక పని దినంలోపు సమాధానం ఇస్తాము.',
      handoff: 'మీ వివరాలతో WhatsApp తెరుచుకుంటోంది. అక్కడ Send నొక్కండి.',
      failed: 'పంపడం కుదరలేదు. అవే వివరాలను WhatsApp లో పంపండి:',
      open: 'WhatsApp తెరవండి',
    },
    hi: {
      name: 'कृपया अपना नाम बताइए।',
      contact: '10 अंकों का मोबाइल नंबर या ईमेल लिखिए।',
      projectType: 'अपनी ज़रूरत के सबसे करीब विकल्प चुनिए।',
      fix: 'कृपया चिह्नित जानकारी जाँचें।',
      sending: 'भेजा जा रहा है…',
      sent: 'धन्यवाद, आपकी जानकारी मिल गई। हम एक कामकाजी दिन के अंदर जवाब देंगे।',
      handoff: 'आपकी जानकारी के साथ WhatsApp खुल रहा है। वहाँ Send दबाइए।',
      failed: 'भेजा नहीं जा सका। यही जानकारी WhatsApp पर भेजिए:',
      open: 'WhatsApp खोलें',
    },
  };
  const text = { ...TEXT.en, ...TEXT[document.documentElement.lang.slice(0, 2)] };

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const isPhone = (v) => /^[+\d\s().-]+$/.test(v) && /^\d{10,15}$/.test(v.replace(/\D/g, ''));
  const rules = {
    name: (v) => v.length >= 2,
    contact: (v) => EMAIL_RE.test(v) || isPhone(v),
    website: (v) => /^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(v),
    projectType: (v) => Boolean(v),
  };

  function setFieldError(field, msg) {
    const wrap = field.closest('.field');
    const err = $(`#${field.id}-error`);
    if (wrap) wrap.classList.toggle('has-error', Boolean(msg));
    if (err) err.textContent = msg;
    if (msg) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', `${field.id}-error`);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  }
  function validateField(field) {
    const ok = rules[field.name](field.value.trim());
    setFieldError(field, ok ? '' : text[field.name]);
    return ok;
  }

  $$('form[data-lead]').forEach((form) => {
    const kind = form.dataset.lead;
    const statusEl = $('.form-status', form);
    const submitBtn = $('[type="submit"]', form);
    const submitLabel = $('.btn-label', submitBtn);
    const defaultLabel = submitLabel.textContent;
    const fields = Object.keys(rules).map((n) => form.elements[n]).filter((f) => f && f.id);

    fields.forEach((field) => {
      field.addEventListener('blur', () => { if (field.value) validateField(field); });
      for (const type of ['input', 'change']) field.addEventListener(type, () => { if (field.getAttribute('aria-invalid') === 'true') validateField(field); });
    });

    const setStatus = (type, msg, link) => {
      statusEl.className = `form-status${type ? ` is-${type}` : ''}`;
      statusEl.replaceChildren(msg);
      if (link) statusEl.append(' ', Object.assign(document.createElement('a'), { href: link, target: '_blank', rel: 'noopener', textContent: text.open }));
    };
    const setBusy = (busy) => {
      submitBtn.setAttribute('aria-busy', String(busy));
      submitBtn.disabled = busy;
      submitLabel.textContent = busy ? text.sending : defaultLabel;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      setStatus('', '');

      const invalid = fields.filter((f) => !validateField(f));
      if (invalid.length) {
        invalid[0].focus();
        setStatus('error', text.fix);
        return;
      }
      // Honeypot: silently accept and drop bot submissions.
      if (form.elements.company_website.value) { form.reset(); setStatus('success', text.sent); return; }

      const val = (n) => (form.elements[n] && form.elements[n].id ? form.elements[n].value.trim() : '');
      const project = projectSelect && form.contains(projectSelect) ? projectSelect.options[projectSelect.selectedIndex].text : '';
      const details = { Name: val('name'), Contact: val('contact'), Website: val('website'), Project: project, Message: val('message') };
      for (const k of Object.keys(details)) if (!details[k]) delete details[k];

      const intro = kind === 'enquiry' ? 'Hi SVN Nexus, I have an enquiry.' : 'Hi SVN Nexus, please check my website for free.';
      const waLink = `https://wa.me/${form.dataset.whatsapp}?text=${encodeURIComponent([intro, '', ...Object.entries(details).map(([k, v]) => `${k}: ${v}`)].join('\n'))}`;

      if (!form.dataset.key) {
        window.open(waLink, '_blank', 'noopener');
        setStatus('success', text.handoff, waLink);
        track('lead_to_whatsapp', { form: kind });
        return;
      }

      setBusy(true);
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: form.dataset.key,
            subject: `New ${kind}: ${details.Name || details.Website}`,
            from_name: 'svnnexus.com',
            ...(EMAIL_RE.test(details.Contact) && { replyto: details.Contact }),
            ...details,
            Page: window.location.pathname,
            'Landing page': source.landingPage || '',
            'Came from': source.cameFrom || '',
            Campaign: source.campaign || '',
          }),
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.success) throw new Error(`HTTP ${res.status}`);
        form.reset();
        setStatus('success', text.sent);
        track('generate_lead', { form: kind, project_type: project });
      } catch (err) {
        setStatus('error', text.failed, waLink);
        track('lead_failed', { form: kind });
      } finally {
        setBusy(false);
      }
    });
  });
})();
