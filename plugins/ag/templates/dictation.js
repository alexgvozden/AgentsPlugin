/*
  dictation.js - speak into any text field of a page, with the browser's own speech recognition.

  A microphone shows in the text field you are in (textarea, or an input for text, search, email, web address or
  phone); press it or Alt+M to start and to stop. Words show as you speak, at the cursor, and the field gets normal
  "input" events, so the page saves them as if they were typed. It goes on while you scroll or look at a picture, and
  stops when you go to another field, press a Copy button or leave the page.

  Works in Chrome, Edge and Safari; elsewhere no microphone shows. The browser asks for the microphone, and turns speech
  into text itself (Chrome and Edge may send the sound to their own speech service).

  A field, or anything around it, marked [data-nodictate] has no microphone. window.DICTATE_LANG sets the language
  (default: the browser's, when it is the page's language too, else the page's).

  One file for all pages: scripts/dictation.mjs puts it into a page, review-page.ps1 does the same without node.
*/
(function () {
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (window.__dictate || !Rec) return;
  window.__dictate = 1;
  var D = document;
  var FIELD = 'textarea,input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel]';
  // Phones repeat a phrase in continuous mode: there each phrase is a run of its own.
  var PHONE = /Android|iPhone|iPad/i.test(navigator.userAgent);
  var SAY = {
    'not-allowed': 'The microphone is blocked. Allow it for this page next to the address, then try again.',
    'service-not-allowed': 'This browser has speech recognition turned off.',
    'audio-capture': 'No microphone found.',
    network: "The browser couldn't reach its speech service.",
    'language-not-supported': "The browser can't recognize this language.",
  };
  var css = D.createElement('style');
  css.textContent =
    '.dct{position:fixed;z-index:2147483000;width:26px;height:26px;margin:0;padding:0;display:flex;align-items:center;justify-content:center;border:1px solid #d1d5db;border-radius:50%;background:#fff;color:#374151;cursor:pointer;box-shadow:0 1px 2px rgba(16,24,40,.12)}' +
    '.dct[hidden],.dct-tip[hidden]{display:none}' +
    '.dct:hover{border-color:#6b7280;color:#111827}.dct:focus-visible{outline:2px solid #2563eb;outline-offset:1px}' +
    '.dct svg{width:15px;height:15px;display:block}' +
    '.dct.on{background:#dc2626;border-color:#dc2626;color:#fff;animation:dct 1.6s ease-out infinite}' +
    '@keyframes dct{from{box-shadow:0 0 0 0 rgba(220,38,38,.45)}to{box-shadow:0 0 0 10px rgba(220,38,38,0)}}' +
    '.dct-tip{position:fixed;z-index:2147483000;max-width:260px;padding:6px 10px;border-radius:8px;background:#111827;color:#fff;font:13px/1.4 system-ui,"Segoe UI",sans-serif;text-align:left}' +
    '@media (prefers-reduced-motion:reduce){.dct.on{animation:none}}@media print{.dct,.dct-tip{display:none!important}}';
  D.head.appendChild(css);

  var btn = D.createElement('button');
  btn.type = 'button';
  btn.className = 'dct';
  btn.hidden = true;
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4"/></svg>';
  var tip = D.createElement('div');
  tip.className = 'dct-tip';
  tip.hidden = true;
  tip.setAttribute('role', 'status');

  var field = null; // where the microphone shows
  var rec = null; // the run going on
  var on = false;
  var heard = false; // this run gave words
  var before = ''; // the text around the dictated words
  var after = '';
  var from = 0; // the first result that isn't in `before` yet
  var last = 0; // how many results there were
  var mine = false; // the input event is ours
  var tipTimer;

  function usable(el) {
    return !!(el && el.matches && el.matches(FIELD) && !el.readOnly && !el.disabled && !el.closest('[data-nodictate]'));
  }
  function language() {
    var page = D.documentElement.lang || '';
    var own = navigator.language || '';
    return window.DICTATE_LANG || (!page || own.slice(0, 2) === page.slice(0, 2) ? own : page === 'en' ? 'en-US' : page);
  }
  function place() {
    if (!field) return;
    if (!field.isConnected) {
      stop();
      show(null);
      return;
    }
    var r = field.getBoundingClientRect();
    var seen = r.width > 0 && r.bottom > 0 && r.top < innerHeight;
    btn.style.visibility = seen ? '' : 'hidden';
    btn.style.left = r.right - 26 - 6 + 'px';
    // In the middle of one line; at the top of a taller field, clear of its resize corner.
    btn.style.top = (r.height < 48 ? r.top + (r.height - 26) / 2 : r.top + 6) + 'px';
    if (!tip.hidden) {
      tip.style.left = Math.max(8, Math.min(r.right - tip.offsetWidth, innerWidth - tip.offsetWidth - 8)) + 'px';
      tip.style.top = (r.bottom + tip.offsetHeight + 8 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - tip.offsetHeight - 6)) + 'px';
    }
  }
  function show(el) {
    field = el;
    btn.hidden = !el;
    if (!el) return;
    // A dialog lies above everything outside it.
    var home = el.closest('dialog[open]') || D.body;
    if (btn.parentNode !== home) {
      home.appendChild(btn);
      home.appendChild(tip);
    }
    if (parseFloat(getComputedStyle(el).paddingRight) < 38) el.style.paddingRight = '38px';
    paint();
    place();
  }
  function paint() {
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Stop dictating (Alt+M)' : 'Dictate (Alt+M)';
    btn.setAttribute('aria-label', btn.title);
  }
  function say(text) {
    clearTimeout(tipTimer);
    tip.textContent = text || '';
    tip.hidden = !text;
    place();
    if (text) tipTimer = setTimeout(function () { say(''); }, 6000);
  }
  function write(el, text, caret) {
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, text);
    try { el.setSelectionRange(caret, caret); } catch (e) { /* an email field has no cursor to set */ }
    mine = true;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    mine = false;
    place();
  }
  /** The dictated words go in at the cursor, or in place of what is selected. */
  function mark() {
    var v = field.value;
    var a = field.selectionStart;
    var b = field.selectionEnd;
    if (a == null) a = b = v.length;
    before = v.slice(0, a);
    after = v.slice(b);
  }
  function put(words) {
    var t = words.replace(/\s+/g, ' ').trim();
    if (!t) return;
    if (/(^|[.!?]\s*|\n\s*)$/.test(before) && field.type !== 'email' && field.type !== 'url') t = t[0].toUpperCase() + t.slice(1);
    if (before && !/\s$/.test(before)) t = ' ' + t;
    write(field, before + t + (after && !/^[\s.,!?;:)]/.test(after) ? ' ' : '') + after, before.length + t.length);
  }
  function run() {
    var me = (rec = new Rec());
    var error = '';
    heard = false;
    from = last = 0;
    me.lang = language();
    me.continuous = !PHONE;
    me.interimResults = true;
    me.onresult = function (e) {
      if (rec !== me || !field) return;
      var words = '';
      for (var i = from; i < e.results.length; i++) words += ' ' + e.results[i][0].transcript;
      last = e.results.length;
      heard = true;
      put(words);
    };
    me.onerror = function (e) { error = e.error; };
    me.onend = function () {
      if (rec !== me) return;
      rec = null;
      // A browser ends a run by itself after a while: go on, unless nobody spoke or something is wrong.
      if (on && heard && (!error || error === 'no-speech')) {
        mark();
        run();
        return;
      }
      on = false;
      paint();
      if (SAY[error]) say(SAY[error]);
      if (D.activeElement !== field && D.activeElement !== btn) show(null);
    };
    try { me.start(); } catch (e) { rec = null; on = false; paint(); }
  }
  function start() {
    say('');
    mark();
    on = true;
    paint();
    run();
  }
  function stop() {
    if (!on) return;
    on = false;
    paint();
    // Ends with the last words; they still come in.
    if (rec) try { rec.stop(); } catch (e) { /* ended already */ }
  }
  /** Another field: the words of the last run stay as they are. */
  function leave() {
    on = false;
    var was = rec;
    rec = null;
    if (was) try { was.abort(); } catch (e) { /* ended already */ }
  }
  function toggle() {
    if (on) stop();
    else if (field) {
      if (D.activeElement !== field) field.focus();
      if (rec) leave();
      start();
    }
  }

  // The field keeps the focus when the microphone is pressed.
  btn.addEventListener('pointerdown', function (e) { e.preventDefault(); });
  btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
  btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggle(); });
  D.addEventListener('focusin', function (e) {
    if (e.target === btn || e.target === field || !usable(e.target)) return;
    leave();
    say('');
    show(e.target);
  });
  D.addEventListener('focusout', function (e) {
    if (e.target === field && e.relatedTarget !== btn && !on && !rec) setTimeout(function () { if (!on && D.activeElement !== field && D.activeElement !== btn) show(null); }, 150);
  });
  D.addEventListener('input', function (e) {
    if (mine || e.target !== field) return;
    // Typed while speaking: go on from the cursor, and leave the phrase before it as it is.
    if (on) { mark(); from = last; }
    place();
  });
  D.addEventListener('keydown', function (e) {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyM' && field) { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape' && on) stop();
  });
  D.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (on && b && b !== btn && /copy|copied/i.test(b.textContent)) stop();
  }, true);
  D.addEventListener('visibilitychange', function () { if (D.hidden) stop(); });
  addEventListener('scroll', place, { capture: true, passive: true });
  addEventListener('resize', place);
  if (usable(D.activeElement)) show(D.activeElement);
})();
