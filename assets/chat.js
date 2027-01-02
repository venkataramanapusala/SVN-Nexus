/* Chat assistant widget. The markup is pages/_chat.html, the answers come from /api/chat. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const panel = $('chat');
  const launcher = $('chatOpen');
  if (!panel || !launcher) return;

  // The conversation lasts as long as the tab, also across pages.
  const KEY = 'svn.chat';
  let saved = { session: null, log: [], preview: false };
  try { saved = { ...saved, ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch (e) { /* storage is blocked */ }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* storage is blocked */ } };

  // chat.mode "preview" in site-config.json: shown only after opening the site with ?chat=preview
  if (panel.dataset.preview === 'true') {
    if (new URLSearchParams(location.search).get('chat') === 'preview') { saved.preview = true; save(); }
    if (!saved.preview) return;
  }

  const log = $('chatLog');
  const starters = $('chatStarters');
  const lead = $('chatLead');
  const ask = $('chatAsk');
  const input = $('chatInput');
  const phone = window.matchMedia('(max-width: 767px)');
  const track = (name, params) => { if (typeof window.gtag === 'function') window.gtag('event', name, params); };

  const ERRORS = {
    rate_limited: "You've asked a lot of questions in a short time, so I need a break. Our team can take it from here.",
    conversation_full: "We've covered a lot here. The best next step is a chat with our team.",
    other: "Sorry, I couldn't answer that just now. Try again in a moment, or leave your details and our team will reply.",
  };

  const scrollDown = (el) => { log.scrollTop = el ? el.offsetTop - 12 : log.scrollHeight; };

  function add({ who, text, link }) {
    const p = document.createElement('p');
    p.className = `chat-msg is-${who}`;
    p.textContent = text;
    log.append(p);
    if (link) {
      const a = Object.assign(document.createElement('a'), { className: 'chat-link', href: link.href, textContent: link.label });
      if (!link.href.startsWith('/')) Object.assign(a, { target: '_blank', rel: 'noopener' });
      a.dataset.cta = 'chat';
      a.addEventListener('click', () => { if (phone.matches) close(); });
      log.append(a);
    }
    return p;
  }

  function showLead() {
    lead.hidden = false;
    log.append(lead); // always under the latest reply
    const asked = saved.log.filter((m) => m.who === 'you').slice(-5).map((m) => `- ${m.text}`);
    $('chatMessage').value = asked.length ? `I asked in the chat:\n${asked.join('\n')}`.slice(0, 1200) : '';
  }

  /* ---------- Open and close ---------- */
  function open() {
    panel.hidden = false;
    document.documentElement.classList.add('chat-open');
    launcher.setAttribute('aria-expanded', 'true');
    fit();
    scrollDown();
    input.focus({ preventScroll: true });
    track('chat_open');
  }
  function close() {
    panel.hidden = true;
    document.documentElement.classList.remove('chat-open');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus({ preventScroll: true });
  }
  // Phones: stay above the on-screen keyboard.
  const vv = window.visualViewport;
  function fit() {
    if (!vv) return;
    panel.style.setProperty('--chat-h', `${vv.height}px`);
    panel.style.setProperty('--chat-top', `${vv.offsetTop}px`);
  }
  if (vv) for (const type of ['resize', 'scroll']) vv.addEventListener(type, () => { if (!panel.hidden) fit(); });

  launcher.addEventListener('click', open);
  $('chatClose').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) close(); });
  $('chatHuman').addEventListener('click', () => { showLead(); scrollDown(lead); $('chatName').focus({ preventScroll: true }); });

  /* ---------- Ask ---------- */
  let waiting = false;
  async function send(message) {
    if (waiting || !message) return;
    waiting = true;
    ask.classList.add('is-busy');
    starters.hidden = true;
    saved.log.push({ who: 'you', text: message });
    save();
    add({ who: 'you', text: message });
    const typing = add({ who: 'bot', text: '' });
    typing.classList.add('is-typing');
    typing.append(...[1, 2, 3].map(() => document.createElement('i')));
    typing.setAttribute('aria-label', 'Writing a reply');
    scrollDown();

    let reply;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session: saved.session, message }),
        signal: AbortSignal.timeout(70000),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok) {
        saved.session = out.session;
        reply = { who: 'bot', text: out.reply, link: out.link, lead: out.contact };
        track('chat_question', { scope: out.scope });
      } else {
        if (out.error === 'conversation_full') saved.session = null; // the next question starts afresh
        reply = { who: 'bot', text: ERRORS[out.error] || ERRORS.other, lead: true };
      }
    } catch (e) {
      reply = { who: 'bot', text: ERRORS.other, lead: true };
    }
    typing.remove();
    const p = add(reply);
    saved.log.push(reply);
    saved.log = saved.log.slice(-60);
    save();
    if (reply.lead) showLead();
    scrollDown(p);
    waiting = false;
    ask.classList.remove('is-busy');
  }

  const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 120)}px`; };
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask.requestSubmit(); }
  });
  ask.addEventListener('submit', (e) => {
    e.preventDefault();
    const message = input.value.trim();
    if (waiting || !message) return;
    input.value = '';
    grow();
    send(message);
  });
  starters.addEventListener('click', (e) => { if (e.target.closest('button')) send(e.target.textContent); });

  /* ---------- Start ---------- */
  for (const m of saved.log) add(m);
  if (saved.log.length) {
    starters.hidden = true;
    if (saved.log[saved.log.length - 1].lead) showLead();
  }
  launcher.hidden = false;
  document.documentElement.classList.add('has-chat');
})();
