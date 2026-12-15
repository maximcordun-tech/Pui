/* Pui Corjeuți: the page's own script (not part of the kit).
   - typing: [data-tw] text is written letter by letter when it reaches the screen ([data-tw="load"] on load)
   - live: open / closed now in Chisinau time; the sign-up line of each weight with the days left
   - order form -> the farm's Google Form; review form; chat with typed answers */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TZ = 'Europe/Chisinau';

  /* ---------------------------------------------------------------- typing */
  /* "ink" writing: every letter is its own span that starts see-through and soft, and settles sharp when the
     pen reaches it. The letters keep their places from the start, so nothing moves while it is written. */
  function prepare(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) if (n.data.trim()) nodes.push(n);
    var chars = [];
    nodes.forEach(function (t) {
      var frag = document.createElement('span'); frag.className = 'tw-run';
      t.data.split(/(\s+)/).forEach(function (w) {
        if (!w) return;
        if (/^\s+$/.test(w)) { var sp = document.createElement('span'); sp.className = 'ch'; sp.textContent = w; frag.appendChild(sp); chars.push(sp); return; }
        var word = document.createElement('span'); word.className = 'tw-word';
        Array.from(w).forEach(function (c) { var s = document.createElement('span'); s.className = 'ch'; s.textContent = c; word.appendChild(s); chars.push(s); });
        frag.appendChild(word);
      });
      t.parentNode.replaceChild(frag, t);
    });
    el._tw = chars;
  }
  /* one writer: texts on screen are written one after another, in page order, never all at once.
     A menu click jumps: what was still queued is shown at once and the chosen section is written again, faster. */
  var queue = [], busy = false, gen = 0;
  /* the writer follows the reader: scroll speed (px per second, smoothed) sets how fast the text is written.
     A slow reader gets the calm pace, a fast one up to ~8x, and the texts still waiting are fewer to wait on */
  var vel = 0, lastY = window.scrollY, lastT = performance.now();
  window.addEventListener('scroll', function () {
    var t = performance.now(), dt = Math.max(16, t - lastT), v = Math.abs(window.scrollY - lastY) / dt * 1000;
    vel = vel * 0.6 + v * 0.4; lastY = window.scrollY; lastT = t;
  }, { passive: true });
  setInterval(function () { if (performance.now() - lastT > 150) vel *= 0.9; }, 100);
  function boost() { return Math.min(8, 1 + vel / 450) * (queue.length > 3 ? 1.5 : 1); }
  /* the writer keeps up with the reader: up to six texts are written at once (the next one starts a beat
     after the one before), and a text the reader has already scrolled past is shown whole at once */
  var active = 0, lastStart = 0;
  function passed(el) { var r = el.getBoundingClientRect(); return r.bottom < 60; }
  function enqueue(el) {
    if (el._twQ || el._twDone) return; el._twQ = true; queue.push(el);
    queue.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    next();
  }
  function next() {
    while (queue.length && active < 6) {
      var el = queue.shift();
      if (passed(el)) { show(el); continue; }
      var wait = Math.max(0, lastStart + 140 - performance.now()); lastStart = performance.now() + wait;
      active++; busy = true;
      (function (el, my) {
        setTimeout(function () {
          if (my !== gen && !el._fast) { show(el); active = Math.max(0, active - 1); next(); return; }
          type(el, function () { active = Math.max(0, active - 1); if (!active && !queue.length) busy = false; next(); });
        }, wait);
      })(el, gen);
    }
  }
  /* scrolling on: what was left behind (still waiting or half written) is finished at once */
  window.addEventListener('scroll', function () {
    queue = queue.filter(function (el) { if (passed(el)) { show(el); return false; } return true; });
    document.querySelectorAll('[data-tw]').forEach(function (el) { if (el._twRun && passed(el)) el._twFlush = true; });
    next();
  }, { passive: true });
  function show(el) { (el._tw || []).forEach(function (c) { c.classList.add('on'); }); el._twDone = true; el._twQ = false; }
  /* blank at once (no fade-out to watch): the transition is off while the letters are cleared */
  function blank(el) { el.classList.add('tw-instant'); (el._tw || []).forEach(function (c) { c.classList.remove('on'); }); void el.offsetWidth; el.classList.remove('tw-instant'); el._twDone = false; el._twQ = false; }
  function type(el, done) {
    if (el._twDone) { done(); return; } el._twDone = true;
    var my = gen, chars = el._tw, i = 0; el._twRun = true; el._twFlush = false;
    var big = el.matches('h1,h2'), fast = el._fast;
    /* a flowing wave, no cursor: headings ~28 letters a second, text ~60; the menu jump and a fast scroll speed it up */
    var speed = fast ? (big ? 12 : 7) : (big ? 26 : 12), chunk = fast ? (big ? 2 : 4) : 1;
    (function step() {
      if (my !== gen) { el._twRun = false; if (!el._fast) show(el); return; }
      if (el._twFlush) { for (; i < chars.length; i++) chars[i].classList.add('on'); }
      if (i >= chars.length) {
        el._fast = false; el._twRun = false;
        setTimeout(done, fast ? 20 : 40); return;
      }
      var b = boost(), k = Math.max(1, Math.round(chunk * Math.max(1, b / 1.6)));
      for (var n = 0; n < k && i < chars.length; n++, i++) chars[i].classList.add('on');
      setTimeout(step, Math.max(6, speed / Math.min(b, 2.2)));
    })();
  }
  var tws = document.querySelectorAll('[data-tw]');
  if (!reduce && 'IntersectionObserver' in window) {
    tws.forEach(prepare);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); enqueue(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    tws.forEach(function (el) { io.observe(el); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a) return;
      var u = new URL(a.href, location.href);
      if (u.pathname !== location.pathname || !u.hash) return;
      var sec = document.getElementById(decodeURIComponent(u.hash.slice(1)));
      if (!sec) return;
      gen++; queue.forEach(show); queue = []; busy = false; active = 0; lastStart = 0;
      var els = sec.querySelectorAll('[data-tw]');
      els.forEach(function (el) { io.unobserve(el); blank(el); el._fast = true; });
      setTimeout(function () { els.forEach(enqueue); }, 450);
      sec.querySelectorAll('.rise3d, .swing3d, .slidein').forEach(function (el, i) {
        el.style.transition = 'none'; el.classList.add('is-off'); void el.offsetWidth; el.style.transition = '';
        setTimeout(function () { el.classList.remove('is-off'); }, 450 + i * 140);
      });
    });
  }

  /* ---------------------------------------------------------------- live: open now */
  function nowParts() {
    var o = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (p) { o[p.type] = +p.value; });
    return o;
  }
  function liveOpen() {
    var t = nowParts(), m = t.hour * 60 + t.minute, open = m >= 420 && m < 1140, text;
    if (open) {
      var left = 1140 - m, h = Math.floor(left / 60), mm = left % 60;
      text = 'Deschis acum, până la 19:00 (încă ' + (h ? h + ' h ' : '') + mm + ' min)';
    } else {
      text = 'Închis acum. Deschidem ' + (m >= 1140 ? 'mâine' : 'azi') + ' la 7:00';
    }
    document.querySelectorAll('[data-live-open]').forEach(function (el) {
      el.dataset.state = open ? 'open' : 'closed';
      el.querySelector('[data-live-open-text]').textContent = text;
    });
  }
  if (document.querySelector('[data-live-open]')) { liveOpen(); setInterval(liveOpen, 30000); }

  /* ---------------------------------------------------------------- live: sign-ups by month */
  var MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  function signups() {
    var t = nowParts(), today = Date.UTC(t.year, t.month - 1, t.day);
    document.querySelectorAll('[data-signup]').forEach(function (el) {
      var start = +el.dataset.signup;
      if (t.month >= start && t.month <= 10) {
        el.dataset.open = '1';
        el.textContent = 'Înscrierile sunt deschise acum, până în octombrie.';
      } else {
        var y = t.month < start ? t.year : t.year + 1;
        var days = Math.round((Date.UTC(y, start - 1, 1) - today) / 864e5);
        el.dataset.open = '0';
        el.textContent = 'Înscrierile se deschid pe 1 ' + MONTHS[start - 1] + ', peste ' + (days === 1 ? 'o zi.' : days + (days % 100 < 20 ? ' zile.' : ' de zile.'));
      }
    });
  }
  signups();

  /* ---------------------------------------------------------------- order */
  if (document.getElementById('order')) (function () {
  var PRICE = { '500–600g': 46, '1kg': 50, '2kg+': 100 };
  var form = document.getElementById('order');
  var q = document.getElementById('o-q'), dIn = document.getElementById('o-d'), total = document.querySelector('[data-total]');
  var done = document.querySelector('[data-order-done]'), status = document.querySelector('[data-order-status]');
  function weight() { var r = form.querySelector('input[name=w]:checked'); return r ? r.value : ''; }
  function calc() {
    var n = parseInt(q.value, 10), w = weight();
    if (!n || n < 1 || !w) { total.hidden = true; return; }
    var s = n * PRICE[w];
    total.textContent = 'Total: ' + s + ' lei' + (w === '2kg+' ? ', avans ' + Math.round(s * 10) / 100 + ' lei' : '');
    total.hidden = false;
  }
  form.addEventListener('input', calc); form.addEventListener('change', calc);
  function pad(x) { return String(x).padStart(2, '0'); }
  (function dates() {
    var t = nowParts(), start, end;
    if (t.month >= 3 && t.month <= 10) { start = t.year + '-' + pad(t.month) + '-' + pad(t.day); end = t.year + '-10-31'; }
    else { var Y = t.month > 10 ? t.year + 1 : t.year; start = Y + '-03-01'; end = Y + '-10-31'; }
    dIn.min = start; dIn.max = end;
  })();
  (function pick() {
    var w = new URLSearchParams(location.search).get('w');
    var r = w && Array.prototype.find.call(form.querySelectorAll('input[name=w]'), function (x) { return x.value === w; });
    if (r) { r.checked = true; calc(); }
  })();
  function okPhone(s) {
    s = String(s).trim(); if (/[^\d\s+()\-.]/.test(s)) return false;
    var d = s.replace(/\D/g, '');
    if (/^\s*(\+|00)/.test(s)) { if (d.indexOf('00') === 0) d = d.slice(2); return d.length === 11 && d.indexOf('373') === 0; }
    if (d.indexOf('373') === 0 && d.length === 11) return true;
    return d.length === 9 && d.charAt(0) === '0';
  }
  function setErr(id, bad, field) {
    var e = document.getElementById(id); e.hidden = !bad;
    if (field) field.setAttribute('aria-invalid', bad ? 'true' : 'false');
    return bad;
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var w = weight(), n = parseInt(q.value, 10), nm = document.getElementById('o-n'), tel = document.getElementById('o-t'), loc = document.getElementById('o-l');
    var bad = [
      setErr('o-w-err', !w) && form.querySelector('input[name=w]'),
      setErr('o-q-err', !n || n < 1, q) && q,
      setErr('o-d-err', !dIn.value || dIn.value < dIn.min || dIn.value > dIn.max, dIn) && dIn,
      setErr('o-n-err', !nm.value.trim(), nm) && nm,
      setErr('o-t-err', !okPhone(tel.value), tel) && tel,
      setErr('o-l-err', !loc.value.trim(), loc) && loc
    ].filter(Boolean);
    if (bad.length) { status.textContent = bad.length === 1 ? 'Un câmp de completat.' : bad.length + ' câmpuri de completat.'; bad[0].focus(); return; }
    var p = dIn.value.split('-'), dt = p[2] + '.' + p[1] + '.' + p[0], sum = n * PRICE[w];
    var btn = form.querySelector('[type=submit]'); btn.disabled = true; status.textContent = 'Se trimite…';
    var body = new URLSearchParams();
    body.append('entry.541428418', nm.value.trim());
    body.append('entry.761923636', tel.value.trim());
    body.append('entry.1313018834', loc.value.trim());
    body.append('entry.1536322433', w);
    body.append('entry.1492684964', String(n));
    body.append('entry.525062109', dt);
    fetch('https://docs.google.com/forms/d/e/1FAIpQLSeLNkzlvHEj5VMUZwdmYEZM8ym0iiio1dLeukFqw2c7WhkxTQ/formResponse', { method: 'POST', mode: 'no-cors', body: body })
      .then(function () {
        document.querySelector('[data-order-summary]').textContent = nm.value.trim() + ': ' + n + ' pui de ' + w + ', ' + sum + ' lei, pe ' + dt + '. Telefon ' + tel.value.trim() + ', ' + loc.value.trim() + '.';
        var av = document.querySelector('[data-order-avans]');
        av.hidden = w !== '2kg+'; av.textContent = 'Avans de plătit: ' + Math.round(sum * 10) / 100 + ' lei (10%).';
        form.hidden = true; done.hidden = false; status.textContent = '';
      })
      .catch(function () { status.textContent = 'Comanda nu s-a trimis: verificați internetul și încercați din nou, sau sunați la 069 132 335.'; })
      .finally(function () { btn.disabled = false; });
  });
  document.querySelector('[data-order-again]').addEventListener('click', function () {
    q.value = ''; dIn.value = ''; total.hidden = true; done.hidden = true; form.hidden = false; q.focus();
  });

  })();

  /* ---------------------------------------------------------------- review */
  var rf = document.getElementById('review');
  if (rf) rf.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = document.getElementById('r-t');
    if (setErr('r-t-err', !t.value.trim(), t)) { t.focus(); return; }
    rf.querySelector('[data-review-status]').textContent = 'Mulțumim pentru recenzie!';
    rf.reset();
  });

  /* ---------------------------------------------------------------- chat */
  var FAQ = [
    { q: 'Cât costă puii?', k: ['pret', 'cost', 'lei', 'tarif'], a: 'Prețuri pentru puii Hubbard vii:\n• 500–600g: 46 lei bucata\n• 1kg: 50 lei bucata\n• 2kg+: 100 lei bucata\n\nDe exemplu, 10 pui de 1kg costă 500 lei. Pentru 2kg+ se plătește un avans de 10%.' },
    { q: 'Ce program aveți?', k: ['program', 'orar', 'ora', 'deschis', 'cand pot veni'], a: 'Vânzările sunt de la 7:00 la 19:00, în zilele stabilite (nu în fiecare zi), din martie până în octombrie. După comandă vă sunăm noi ca să vă spunem când să veniți.' },
    { q: 'Unde vă aflați?', k: ['unde', 'locatie', 'adresa', 'harta', 'drum', 'corjeuti'], a: 'Ferma e în Corjeuți, raionul Briceni.\nHarta: https://www.google.com/maps?q=48.193331,27.046609\n\nDacă nu găsiți drumul, sunați la 069 132 335.' },
    { q: 'Când mă pot înscrie?', k: ['inscri', 'sezon', 'martie', 'mai', 'anul nou', 'limitat'], a: 'Puii sunt limitați, înscrieți-vă din timp:\n• 500–600g: după Anul Nou\n• 1kg: din martie\n• 2kg+: din mai\n\nPuii se ridică din martie până în octombrie.' },
    { q: 'Trebuie avans?', k: ['avans', 'procent', 'inainte'], a: 'Avans doar pentru 2kg+: 10% din cost. Pentru 10 pui de 2kg+ (1000 lei), avansul e 100 lei. La 500–600g și 1kg plătiți totul la ridicare.' },
    { q: 'Cum se plătește?', k: ['plat', 'card', 'numerar', 'cash'], a: 'În lei, cu numerar, sau cu cardul.' },
    { q: 'Sunt vaccinați?', k: ['vaccin', 'boli', 'sanatos', 'bolnav'], a: 'Da. Toți puii sunt vaccinați cu toate vaccinurile, conform vârstei, înainte să fie vânduți.' },
    { q: 'Ce să iau cu mine?', k: ['aduc', 'iau cu mine', 'cutie', 'sac', 'transport', 'lad'], a: 'Luați ceva în care să puneți puii: o cutie, o ladă sau un sac.' },
    { q: 'Cum fac mâncarea?', k: ['mancare', 'hrana', 'reteta', 'porumb', 'furaj', 'hranesc'], a: 'Rețeta pentru 100 kg:\n• Porumb 58 kg\n• Grâu 15 kg\n• Șrot de soia 15 kg\n• Macuc 6 kg\n• Făină de pește 2 kg\n• Premix 2 kg\n• Meluză 2 kg\n\nPentru 50 kg, luați jumătate din fiecare.' },
    { q: 'Cum comand?', k: ['comand', 'rezerv', 'cumpar', 'vreau'], a: 'Completați formularul „Comandă pui” de pe pagină sau sunați la administrator: 069 132 335.' },
    { q: 'Telefoane', k: ['telefon', 'contact', 'numar', 'suna', 'viber', 'whatsapp'], a: 'Administrator: 069 132 335\nSuport: 069 045 002\nSuport: 069 026 436\nFix: 0247 57 166' }
  ];
  var FALLBACK = 'Nu știu răspunsul la această întrebare. Sunați la administrator, 069 132 335, și vă răspundem cu drag.';
  var panel = document.getElementById('chat'), log = panel.querySelector('[data-chat-log]'), chips = panel.querySelector('[data-chat-chips]'), cform = panel.querySelector('[data-chat-form]'), cin = cform.querySelector('input'), opener = null, started = false;
  function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function answer(q) {
    var f = ' ' + fold(q) + ' ', best = null, bs = 0;
    FAQ.forEach(function (e) { var s = 0; e.k.forEach(function (k) { if (f.indexOf(k) !== -1) s += k.length; }); if (s > bs) { bs = s; best = e; } });
    return best ? best.a : FALLBACK;
  }
  function bubble(who) { var m = document.createElement('div'); m.className = 'msg ' + who; log.appendChild(m); return m; }
  function fill(m, text) {
    String(text).split(/(https?:\/\/\S+)/).forEach(function (part) {
      if (/^https?:\/\//.test(part)) { var a = document.createElement('a'); a.href = part; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Vezi pe hartă'; m.appendChild(a); }
      else m.appendChild(document.createTextNode(part));
    });
  }
  function botSay(text) {
    var m = bubble('bot');
    if (reduce) { fill(m, text); log.scrollTop = log.scrollHeight; return; }
    var parts = String(text).split(/(https?:\/\/\S+)/), pi = 0, ci = 0, node = null;
    (function step() {
      if (pi >= parts.length) return;
      var part = parts[pi];
      if (/^https?:\/\//.test(part)) { fill(m, part); pi++; node = null; }
      else {
        if (!node) { node = document.createTextNode(''); m.appendChild(node); }
        var k = Math.min(3, part.length - ci); node.data += part.substr(ci, k); ci += k;
        if (ci >= part.length) { pi++; ci = 0; node = null; }
      }
      log.scrollTop = log.scrollHeight; setTimeout(step, 18);
    })();
  }
  function ask(q) {
    q = String(q || '').trim(); if (!q) return;
    fill(bubble('me'), q); log.scrollTop = log.scrollHeight;
    var dots = bubble('bot typing'); dots.setAttribute('aria-label', 'Se gândește');
    dots.innerHTML = '<i></i><i></i><i></i>'; log.scrollTop = log.scrollHeight;
    setTimeout(function () { dots.remove(); botSay(answer(q)); }, 2000);
  }
  FAQ.forEach(function (e) { var b = document.createElement('button'); b.type = 'button'; b.textContent = e.q; b.onclick = function () { ask(e.q); }; chips.appendChild(b); });
  function setExp(v) { document.querySelectorAll('[data-chat-open]').forEach(function (b) { b.setAttribute('aria-expanded', v); }); }
  function open() { panel.hidden = false; panel.classList.remove('is-opening'); void panel.offsetWidth; panel.classList.add('is-opening'); setExp('true'); if (!started) { started = true; botSay('Bună ziua! Alegeți o întrebare de mai jos sau scrieți-o pe a dumneavoastră.'); } cin.focus(); }
  function close() { panel.hidden = true; setExp('false'); if (opener) opener.focus(); }
  document.querySelectorAll('[data-chat-open]').forEach(function (b) { b.addEventListener('click', function () { opener = b; panel.hidden ? open() : close(); }); });
  panel.querySelector('[data-chat-close]').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  cform.addEventListener('submit', function (e) { e.preventDefault(); ask(cin.value); cin.value = ''; });
  /* ---------------------------------------------------------------- 3D entrances */
  var offs = document.querySelectorAll('.rise3d, .swing3d, .slidein');
  if (!reduce && 'IntersectionObserver' in window) {
    offs.forEach(function (el) { el.classList.add('is-off'); });
    var io3 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io3.unobserve(e.target);
        var i = Array.prototype.indexOf.call(e.target.parentNode.children, e.target);
        setTimeout(function () { e.target.classList.remove('is-off'); }, i * 140);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    offs.forEach(function (el) { io3.observe(el); });
  }

  /* ---------------------------------------------------------------- smooth page change */
  /* a move to another page of the site is marked, so the home page skips its intro when you come back */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && /\.html(\?|#|$)/.test(a.getAttribute('href') || '') && !a.target) { try { sessionStorage.setItem('pc-inside', '1'); } catch (x) {} }
  }, true);
  if (!reduce && !('onpagereveal' in window)) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
      var u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$/.test(u.pathname)) return;
      try { sessionStorage.setItem('pc-inside', '1'); } catch (x) {}
      e.preventDefault(); document.body.classList.add('is-leaving');
      setTimeout(function () { location.href = a.href; }, 260);
    });
    window.addEventListener('pageshow', function () { document.body.classList.remove('is-leaving'); });
  }
})();
