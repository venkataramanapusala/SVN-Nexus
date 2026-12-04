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
  const hero = $('.hero');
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

  /* ---------- Floating chat button: hide while the contact section is on screen ---------- */
  const fab = $('.chat-fab');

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

  /* ---------- Reveal on scroll + hero score rings ---------- */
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

  if (fab && cta && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      fab.classList.toggle('is-hidden', entry.isIntersecting);
    }, { threshold: 0.2 }).observe(cta);
  }

  /* ---------- Service CTAs pre-select the project type ---------- */
  const form = $('#contactForm');
  const projectSelect = $('#projectType');
  $$('[data-project-type]').forEach((link) => {
    link.addEventListener('click', () => {
      if (!projectSelect) return;
      projectSelect.value = link.dataset.projectType;
      clearFieldError(projectSelect);
      // Move focus into the form after the smooth scroll so users can start typing.
      setTimeout(() => { const n = $('#name'); if (n) n.focus({ preventScroll: true }); }, reduceMotion ? 0 : 600);
    });
  });

  /* ==========================================================================
     Contact form: validation + delivery
     ========================================================================== */
  if (!form) return;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const statusEl = $('#formStatus');
  const submitBtn = $('[type="submit"]', form);
  const submitLabel = submitBtn ? $('.btn-label', submitBtn) : null;
  const defaultLabel = submitLabel ? submitLabel.textContent : '';

  const rules = {
    name:        (v) => (v.trim().length >= 2 ? '' : 'Please tell us your name.'),
    email:       (v) => (EMAIL_RE.test(v.trim()) ? '' : 'Please enter a valid email so we can reply.'),
    projectType: (v) => (v ? '' : 'Please choose the option closest to your project.'),
    message:     (v) => (v.trim().length >= 10 ? '' : 'A sentence or two is plenty: what should the site achieve?'),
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
    }
  }
  function clearFieldError(field) { setFieldError(field, ''); }

  function validateField(field) {
    const rule = rules[field.name];
    if (!rule) return true;
    const msg = rule(field.value);
    setFieldError(field, msg);
    return !msg;
  }

  Object.keys(rules).forEach((name) => {
    const field = form.elements[name];
    if (!field) return;
    field.addEventListener('blur', () => { if (field.value) validateField(field); });
    field.addEventListener('input', () => { if (field.getAttribute('aria-invalid') === 'true') validateField(field); });
    field.addEventListener('change', () => { if (field.getAttribute('aria-invalid') === 'true') validateField(field); });
  });

  function setStatus(type, msg) {
    if (!statusEl) return;
    statusEl.className = `form-status${type ? ` is-${type}` : ''}`;
    statusEl.textContent = msg;
  }

  function setBusy(busy) {
    if (!submitBtn) return;
    submitBtn.setAttribute('aria-busy', String(busy));
    submitBtn.disabled = busy;
    if (submitLabel) submitLabel.textContent = busy ? 'Sending…' : defaultLabel;
  }

  function collect() {
    const data = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      projectType: projectSelect ? projectSelect.options[projectSelect.selectedIndex].text : '',
      message: form.elements.message.value.trim(),
      page: window.location.href,
    };
    return data;
  }

  // Fallback when no form endpoint is configured: open the visitor's email app pre-filled.
  function sendViaMailto(data) {
    const to = (form.getAttribute('action') || '').replace(/^mailto:/i, '') || 'svnnexussolutions@gmail.com';
    const subject = `New project enquiry: ${data.projectType} (${data.name})`;
    const body = [
      `Name: ${data.name}`,
      `Email: ${data.email}`,
      `Project type: ${data.projectType}`,
      '',
      data.message,
    ].join('\n');
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('', '');

    const fields = Object.keys(rules).map((n) => form.elements[n]).filter(Boolean);
    const invalid = fields.filter((f) => !validateField(f));
    if (invalid.length) {
      invalid[0].focus();
      setStatus('error', 'Please fix the highlighted field' + (invalid.length > 1 ? 's' : '') + ' and try again.');
      return;
    }

    // Honeypot: silently accept and drop bot submissions.
    if (form.elements.company_website && form.elements.company_website.value) {
      form.reset();
      setStatus('success', "Thanks! We'll be in touch within one business day.");
      return;
    }

    const data = collect();
    const endpoint = (form.dataset.endpoint || '').trim();

    if (!endpoint) {
      sendViaMailto(data);
      setStatus('success', "Your email app should open with your message ready to send. Prefer chat? Use the WhatsApp button.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      form.reset();
      setStatus('success', "Thanks! Your enquiry is in. We'll reply within one business day with next steps.");
      if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { project_type: data.projectType });
    } catch (err) {
      setStatus('error', 'Something went wrong sending your message. Please email svnnexussolutions@gmail.com or message us on WhatsApp.');
    } finally {
      setBusy(false);
    }
  });
})();
