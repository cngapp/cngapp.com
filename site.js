/* Pages publiques de cngapp.com : animations et interactions (le contenu reste lisible sans ce fichier). */
(function () {
  var d = document, w = window;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };

  /* Compteurs anonymes de la page de présentation : un total par jour et par événement, sans cookie ni identifiant,
     sans aucun contenu saisi. Rien n'est envoyé si le navigateur demande à ne pas être suivi. */
  var sent = {};
  var noTrack = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || w.doNotTrack === '1';
  function track(e) {
    if (noTrack || !d.body.hasAttribute('data-track') || sent[e]) return;
    sent[e] = 1;
    var body = JSON.stringify({ e: e });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/evenement', new Blob([body], { type: 'application/json' }))) return; } catch (x) { /* rien */ }
    try { fetch('/api/evenement', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true }).catch(function () {}); } catch (x) { /* rien */ }
  }
  track('page_view_decouvrir');
  d.addEventListener('click', function (ev) { var el = ev.target.closest && ev.target.closest('[data-ev]'); if (el) track(el.getAttribute('data-ev')); });
  $$('video[data-ev-play]').forEach(function (v) { v.addEventListener('play', function () { track(v.getAttribute('data-ev-play')); }); });

  /* En-tête : ombre au défilement, barre de lecture des guides, menu mobile refermé après un clic */
  var top = d.querySelector('.top'), bar = d.querySelector('.progress'), art = d.querySelector('.prose');
  function onScroll() {
    if (top) top.classList.toggle('scrolled', w.scrollY > 8);
    if (bar && art) {
      var r = art.getBoundingClientRect(), h = r.height - w.innerHeight;
      bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, h > 0 ? -r.top / h : 1)) + ')';
    }
  }
  w.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  $$('.menu nav a').forEach(function (a) { a.addEventListener('click', function () { a.closest('details').open = false; }); });
  d.addEventListener('click', function (e) { $$('.menu[open]').forEach(function (m) { if (!m.contains(e.target)) m.open = false; }); });

  /* Apparitions au défilement */
  var revealed = $$('[data-reveal]');
  if (reduce || !('IntersectionObserver' in w)) revealed.forEach(function (e) { e.classList.add('shown'); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('shown'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealed.forEach(function (e) { io.observe(e); });
  }

  /* Montants : centimes entiers pour des calculs exacts */
  var eur = function (c) { return (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }); };
  var pct = function (x) { return x.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %'; };

  /* Compteurs animés (data-count en centimes, ou data-int) */
  function countUp(el) {
    var isInt = el.hasAttribute('data-int'), end = Number(el.getAttribute(isInt ? 'data-int' : 'data-count'));
    var show = function (v) { el.textContent = isInt ? Math.round(v).toLocaleString('fr-FR') : eur(Math.round(v)); };
    if (reduce) return show(end);
    var t0 = null, dur = 1400, wait = Number(el.getAttribute('data-count-delay') || 0);
    function step(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / dur); show(end * (1 - Math.pow(1 - k, 3))); if (k < 1) w.requestAnimationFrame(step); }
    setTimeout(function () { w.requestAnimationFrame(step); }, wait);
  }
  var counters = $$('[data-count],[data-int]');
  if ('IntersectionObserver' in w && !reduce) {
    var cio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } }); }, { threshold: 0.4 });
    counters.forEach(function (c) { cio.observe(c); });
  } else counters.forEach(countUp);

  /* Onglets accessibles (flèches du clavier) */
  $$('[data-tabs]').forEach(function (box) {
    var tabs = $$('[role="tab"]', box), panels = tabs.map(function (t) { return d.getElementById(t.getAttribute('aria-controls')); });
    function select(i, focus) {
      tabs.forEach(function (t, k) {
        var on = k === i; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        if (panels[k]) { if (on) panels[k].removeAttribute('hidden'); else panels[k].setAttribute('hidden', ''); }
      });
      if (focus) { tabs[i].focus(); tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
      var cap = box.getAttribute('data-caption') && d.getElementById(box.getAttribute('data-caption'));
      if (cap && tabs[i].getAttribute('data-cap')) {
        var parts = tabs[i].getAttribute('data-cap').split('|');
        cap.innerHTML = '<h3>' + parts[0] + '</h3><p>' + parts[1] + '</p>';
      }
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i, false); });
      t.addEventListener('keydown', function (e) {
        var k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (k) { e.preventDefault(); select((i + k + tabs.length) % tabs.length, true); }
        if (e.key === 'Home') { e.preventDefault(); select(0, true); } if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
      });
    });
    box._tabs = { select: select, count: tabs.length, current: function () { return tabs.findIndex(function (t) { return t.getAttribute('aria-selected') === 'true'; }); } };
    var start = 0, pref = box.getAttribute('data-auto');
    if (pref === 'device') {
      var ua = navigator.userAgent || '';
      start = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in d) ? 0 : /Android/.test(ua) ? 1 : 2;
    }
    select(start, false);
  });

  /* Accordéons animés (questions fréquentes) */
  $$('.acc details').forEach(function (det) {
    var sum = det.querySelector('summary'), body = det.querySelector('.ans');
    if (!sum || !body || reduce || !body.animate) return;
    sum.addEventListener('click', function (e) {
      e.preventDefault();
      if (det.open) {
        var a = body.animate([{ height: body.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'ease' });
        a.onfinish = function () { det.open = false; };
      } else {
        det.open = true;
        body.animate([{ height: '0px', opacity: 0 }, { height: body.offsetHeight + 'px', opacity: 1 }], { duration: 300, easing: 'ease' });
      }
    });
  });

  /* Simulateur et calculateur de bénéfice : mêmes formules que l'appli (bénéfice = encaissé − coût d'achat − frais ;
     marge = bénéfice ÷ encaissé ; rentabilité = bénéfice ÷ coût d'achat), en centimes pour des résultats exacts */
  $$('[data-calc]').forEach(function (form) {
    var get = function (n) { return form.querySelector('[name="' + n + '"]'); };
    var out = function (n) { return d.querySelector('[data-out="' + n + '"][data-for="' + form.id + '"]'); };
    var link = d.querySelector('[data-calc-link="' + form.id + '"]');
    var q = new URLSearchParams(w.location.search);
    var okv = function (v) { return v !== null && /^\d{1,6}([.,]\d{1,2})?$/.test(v); };
    ['vente', 'achat', 'emb', 'autres', 'frais'].forEach(function (n) { var v = q.get(n), el = get(n); if (el && okv(v)) el.value = v.replace('.', ','); });
    if (!get('frais') && get('emb') && okv(q.get('frais')) && !q.get('emb')) get('emb').value = q.get('frais').replace('.', ',');
    function cents(n) {
      var el = get(n); if (!el) return 0;
      var raw = (el.value || '').replace(/\s/g, '').replace(',', '.');
      if (raw === '') { el.removeAttribute('aria-invalid'); return 0; }
      var ok = /^\d{0,6}(\.\d{0,2})?$/.test(raw) && raw !== '.';
      el.setAttribute('aria-invalid', ok ? 'false' : 'true');
      return ok ? Math.round(parseFloat(raw) * 100) : 0;
    }
    function set(n, txt) { var o = out(n); if (o) o.textContent = txt; }
    function width(n, pc) { var o = out(n); if (o) o.style.width = pc + '%'; }
    function run(animate) {
      var v = cents('vente'), a = cents('achat'), f = cents('emb') + cents('autres') + cents('frais');
      var cost = a + f, b = v - cost, m = v > 0 ? b / v * 100 : null, roi = a > 0 ? b / a * 100 : null;
      set('ca', eur(v)); set('cout', eur(cost)); set('frais', eur(f)); set('achat', eur(a));
      set('marge', m === null ? '—' : pct(m)); set('roi', roi === null ? '—' : pct(roi));
      var main = out('benef');
      if (main) {
        var prev = main._v === undefined ? b : main._v; main._v = b; tween(main, prev, b, function (c) { return (c > 0 ? '+' : '') + eur(c); });
        main.classList.toggle('neg', b < 0); main.classList.toggle('pos', b >= 0);
        if (animate && !reduce) { main.classList.remove('pulse'); void main.offsetWidth; main.classList.add('pulse'); }
      }
      var pa = v > 0 ? Math.min(100, a / v * 100) : 0, pf = v > 0 ? Math.min(100 - pa, f / v * 100) : 0;
      width('seg-achat', pa); width('seg-frais', pf); width('seg-benef', b > 0 ? Math.max(0, 100 - pa - pf) : 0);
      var fill = out('bar'); if (fill) fill.style.width = (m === null ? 0 : Math.max(0, Math.min(100, m))) + '%';
      var hint = out('hint'); if (hint) hint.textContent = v > 0 ? (b >= 0 ? 'Sur ' + eur(v) + ' encaissés, tu gardes ' + eur(b) + '.' : 'Cette vente te fait perdre ' + eur(-b) + '.') : 'Entre au moins le prix de vente.';
      if (link) {
        var p = new URLSearchParams();
        [['vente', v], ['achat', a], ['emb', f]].forEach(function (x) { if (x[1]) p.set(x[0], (x[1] / 100).toFixed(2)); });
        link.href = link.getAttribute('data-base') + (p.toString() ? '?' + p.toString() : '');
      }
      set('seuil', eur(cost));
      var ev; try { ev = new CustomEvent('calc', { detail: { v: v, a: a, f: f, cost: cost, b: b, m: m, animate: animate } }); } catch (x) { ev = null; }
      if (ev) form.dispatchEvent(ev);
    }
    var tracked = form.hasAttribute('data-track-calc');
    form.addEventListener('input', function () { run(false); if (tracked) track('calculator_interaction'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); run(true); if (tracked) track('calculator_result');
      var res = d.querySelector('[data-results="' + form.id + '"]');
      if (res && w.innerWidth < 900) res.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
    run(false);
    form._run = run;
  });

  /* Avis publiés (relus avant publication) : s'il y en a, les 3 derniers remplacent l'invitation */
  var proof = d.querySelector('[data-reviews]');
  if (proof && w.fetch) {
    fetch('/api/avis/publics').then(function (r) { return r.json(); }).then(function (j) {
      var list = (j && j.avis) || []; if (!list.length) return;
      var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      proof.querySelector('.reviews').innerHTML = list.slice(0, 3).map(function (r) {
        var n = Math.max(1, Math.min(5, Math.round(Number(r.note) || 0)));
        return '<figure class="card review"><div class="stars" aria-label="' + n + ' sur 5">' + '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n) + '</div><blockquote>' + esc(r.texte).replace(/\n/g, '<br>') + '</blockquote><figcaption>' + esc(r.nom) + ' · ' + new Date(r.cree).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) + '</figcaption></figure>';
      }).join('');
      proof.classList.add('has-reviews');
    }).catch(function () { /* l'invitation reste affichée */ });
  }

  /* Nombre qui défile jusqu'à sa nouvelle valeur (centimes) */
  function tween(el, from, to, fmt) {
    if (reduce || from === to) { el.textContent = fmt(to); return; }
    var t0 = null, dur = 450;
    w.requestAnimationFrame(function step(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) w.requestAnimationFrame(step); });
  }
  var signed = function (c) { return (c > 0 ? '+' : '') + eur(c); };

  /* Héros cinématique : lumière qui suit le curseur, téléphone incliné, parallaxe et rapprochement au défilement */
  var hero = d.querySelector('[data-hero]');
  if (hero && !reduce) {
    var tilt = hero.querySelector('[data-tilt]'), orbH = hero.querySelector('.orb-hero'), rib = hero.querySelector('.ribbons');
    var fine = w.matchMedia('(pointer: fine)').matches, wide = w.matchMedia('(min-width: 960px)');
    var cur = { x: 0, y: 0 }, queued = false;
    function paint() {
      queued = false;
      var big = wide.matches, r = hero.getBoundingClientRect();
      // sur téléphone : pas d'effet lié au défilement (moins de calcul, cibles tactiles immobiles)
      var p = big ? Math.max(0, Math.min(1, -r.top / (r.height * 0.9))) : 0;
      if (tilt) {
        tilt.style.setProperty('--ry', ((big ? -10 : -8) * (1 - p * 0.9) + cur.x * 7).toFixed(2) + 'deg');
        tilt.style.setProperty('--rx', (4 * (1 - p) - cur.y * 5).toFixed(2) + 'deg');
        tilt.style.setProperty('--sc', (1 + (big ? p * 0.08 : 0)).toFixed(3));
        tilt.style.setProperty('--gx', (70 - cur.x * 40 - p * 30).toFixed(1) + '%');
      }
      if (big && orbH) orbH.style.setProperty('--oy', (p * 90).toFixed(1) + 'px');
      if (big && rib) rib.style.setProperty('--rby', (p * -60).toFixed(1) + 'px');
    }
    function queue() { if (!queued) { queued = true; w.requestAnimationFrame(paint); } }
    if (fine) {
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        // le téléphone reste immobile quand on vise ses points (sinon la cible glisse sous le curseur)
        if (!(tilt && tilt.contains(e.target))) { cur.x = (e.clientX - r.left) / r.width * 2 - 1; cur.y = (e.clientY - r.top) / r.height * 2 - 1; }
        hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        hero.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
        queue();
      }, { passive: true });
      hero.addEventListener('pointerleave', function () { cur.x = 0; cur.y = 0; queue(); });
    }
    var heroOn = true;
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { heroOn = es[0].isIntersecting; }).observe(hero);
    w.addEventListener('scroll', function () { if (heroOn) queue(); }, { passive: true });
    paint();
  }

  /* Récit au défilement : la scène qui passe au milieu de l'écran pilote le téléphone épinglé.
     Le téléphone montre une vraie vidéo de l'appli (mode exemple) dont l'image suit le défilement ;
     les annotations n'apparaissent que sur l'écran tenu en fin de scène (identique à la capture). Repli : les captures. */
  var story = d.querySelector('[data-story]');
  if (story) {
    var scenes = $$('.scene', story), p3d = story.querySelector('[data-p3d]'), order = scenes.map(function (s) { return s.getAttribute('data-scene'); });
    var vid2 = story.querySelector('video.scrub'), times = {}, vidOK = false, wantT = 0, shownT = -1, storyIn = false, lastP = -1;
    try { times = JSON.parse(vid2.getAttribute('data-times') || '{}'); } catch (x) { times = {}; }
    var POSE = [[-12, 4, 1], [9, 2, 1.03], [-7, 5, 1.05], [11, 3, 1.02], [-10, 2, 1.03], [7, 4, 1.04]], active = null, annsOn = null;
    var HOLD = 0.55; // part de la scène consacrée au mouvement ; le reste montre l'écran tenu
    function setActive(id) {
      if (id === active) return; active = id; var i = order.indexOf(id);
      scenes.forEach(function (s) { s.classList.toggle('on', s.getAttribute('data-scene') === id); });
      $$('[data-shot]', story).forEach(function (e) { e.hidden = e.getAttribute('data-shot') !== id; });
      $$('[data-rail]', story).forEach(function (e) { if (e.getAttribute('data-rail') === id) e.setAttribute('aria-current', 'step'); else e.removeAttribute('aria-current'); });
      if (p3d && !reduce && POSE[i]) { p3d.style.setProperty('--ry', POSE[i][0] + 'deg'); p3d.style.setProperty('--rx', POSE[i][1] + 'deg'); p3d.style.setProperty('--sc', POSE[i][2]); }
    }
    function setAnns(id) {
      if (id === annsOn) return; annsOn = id;
      $$('[data-anns]', story).forEach(function (e) { if (e.getAttribute('data-anns') === id) e.setAttribute('data-on', ''); else e.removeAttribute('data-on'); });
    }
    function frame2() {
      // sur mobile, le texte se lit sous le téléphone épinglé : la ligne de lecture est plus bas
      var mid = w.innerHeight * (w.innerWidth < 960 ? 0.78 : 0.5), cur = null, prog = 0;
      for (var i = 0; i < scenes.length; i++) {
        var r = scenes[i].getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) { cur = scenes[i]; prog = (mid - r.top) / r.height; break; }
        if (i === 0 && r.top > mid) { cur = scenes[0]; prog = 0; }
        if (i === scenes.length - 1 && r.bottom <= mid) { cur = scenes[i]; prog = 1; }
      }
      if (!cur) return;
      var id = cur.getAttribute('data-scene'); setActive(id);
      var held = prog >= HOLD || !vidOK;
      setAnns(held ? id : null);
      var tm = times[id];
      if (vidOK && tm) wantT = prog < HOLD ? tm[0] + (tm[1] - tm[0]) * (prog / HOLD) : tm[1] + (tm[2] - tm[1]) * ((prog - HOLD) / (1 - HOLD)) * 0.9;
      // légère rotation continue pendant la scène (ordinateur)
      if (p3d && !reduce && w.innerWidth >= 960) p3d.style.setProperty('--dy', ((prog - 0.5) * 10).toFixed(2) + 'deg');
    }
    var sq = false;
    function qs() { if (!sq) { sq = true; w.requestAnimationFrame(function () { sq = false; frame2(); }); } }
    w.addEventListener('scroll', function () { if (storyIn) qs(); }, { passive: true });
    w.addEventListener('resize', qs);
    // la vidéo suit la cible en douceur, sans empiler les recherches
    var looping = false;
    function seekLoop() {
      if (looping) return; looping = true;
      (function tick() {
        if (!storyIn || !vidOK) { looping = false; return; }
        if (!vid2.seeking) {
          shownT = shownT < 0 ? wantT : shownT + (wantT - shownT) * 0.35;
          if (Math.abs(vid2.currentTime - shownT) > 0.03) { try { vid2.currentTime = Math.max(0, Math.min(vid2.duration - 0.05, shownT)); } catch (x) { /* rien */ } }
        }
        w.requestAnimationFrame(tick);
      })();
    }
    function loadVideo() {
      if (vid2._asked) return; vid2._asked = true;
      var conn = navigator.connection; if (reduce || (conn && conn.saveData)) return; // captures fixes seulement
      vid2.preload = 'auto'; vid2.src = vid2.getAttribute('data-src');
      vid2.addEventListener('loadeddata', function () {
        // iPhone : une lecture muette puis pause autorise ensuite le positionnement image par image
        var pr = vid2.play(); var stop = function () { vid2.pause(); vidOK = true; story.classList.add('has-video'); frame2(); seekLoop(); };
        if (pr && pr.then) pr.then(stop).catch(stop); else stop();
      }, { once: true });
      vid2.addEventListener('error', function () { vidOK = false; story.classList.remove('has-video'); }, { once: true });
    }
    if ('IntersectionObserver' in w) {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) loadVideo(); }, { rootMargin: '100% 0px 100% 0px' }).observe(story);
      new IntersectionObserver(function (es) { storyIn = es[0].isIntersecting; if (storyIn) { qs(); if (vidOK) seekLoop(); } }).observe(story);
    } else { storyIn = true; }
    setActive(order[0]); setAnns(order[0]); frame2();
  }

  /* Transitions en profondeur : chaque section arrive de loin (inclinée, plus petite) et recule en sortant.
     Seulement transform et opacity (rapides) ; rien n'est bloqué, le défilement reste celui du navigateur. */
  var secs = $$('main > .sec');
  if (secs.length && !reduce && 'IntersectionObserver' in w) {
    var live = new Set(), dq = false, wideD = w.matchMedia('(min-width: 860px)');
    secs.forEach(function (sec) {
      var seam = d.createElement('span'); seam.className = 'seam'; seam.setAttribute('aria-hidden', 'true'); sec.insertBefore(seam, sec.firstChild);
      sec._wrap = sec.querySelector(':scope > .wrap'); sec._seam = seam;
    });
    function depth() {
      dq = false;
      var vh = w.innerHeight, big = wideD.matches;
      live.forEach(function (sec) {
        var r = sec.getBoundingClientRect(), wr = sec._wrap; if (!wr) return;
        var inn = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.7))), out = Math.max(0, Math.min(1, (vh * 0.42 - r.bottom) / (vh * 0.42)));
        var e = 1 - Math.pow(1 - inn, 3);
        if (e >= 1 && out <= 0) { if (wr._on) { wr.style.transform = ''; wr.style.opacity = ''; wr._on = false; } }
        else {
          var ty = (1 - e) * (big ? 70 : 34) + out * (big ? 60 : 30), sc = (0.93 + 0.07 * e) * (1 - out * 0.06), rx = big ? (1 - e) * 8 : 0;
          wr.style.transform = 'perspective(1400px) translate3d(0,' + ty.toFixed(1) + 'px,0) rotateX(' + rx.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
          wr.style.opacity = (Math.min(1, 0.25 + 0.75 * e) * (1 - out * 0.8)).toFixed(3); wr._on = true;
        }
        sec._seam.style.transform = 'translateX(-50%) scaleX(' + e.toFixed(3) + ')'; sec._seam.style.opacity = (e * (1 - out)).toFixed(3);
      });
    }
    function qd() { if (!dq) { dq = true; w.requestAnimationFrame(depth); } }
    var dio = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) live.add(en.target); else { live.delete(en.target); } }); qd(); }, { rootMargin: '10% 0px 10% 0px' });
    secs.forEach(function (sec) { dio.observe(sec); });
    w.addEventListener('scroll', qd, { passive: true }); w.addEventListener('resize', qd);
  }

  /* Points à toucher sur la capture : explication de chaque chiffre */
  $$('[data-hotspots]').forEach(function (box) {
    var tip = box.querySelector('.hot-tip'), hots = $$('.hot', box);
    var stageEl = box.closest('[data-stage]');
    function close() { hots.forEach(function (h) { h.setAttribute('aria-expanded', 'false'); h.classList.remove('on'); }); tip.hidden = true; if (stageEl) stageEl.classList.remove('tip-open'); }
    hots.forEach(function (h) {
      h.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = h.getAttribute('aria-expanded') === 'true'; close(); if (open) return;
        var parts = h.getAttribute('data-tip').split('|'), y = parseFloat(h.style.getPropertyValue('--y'));
        tip.innerHTML = '<b>' + parts[0] + '</b>' + parts[1];
        tip.style.top = y < 55 ? 'calc(' + y + '% + 24px)' : ''; tip.style.bottom = y < 55 ? '' : 'calc(' + (100 - y) + '% + 24px)';
        tip.hidden = false; h.setAttribute('aria-expanded', 'true'); h.classList.add('on'); if (stageEl) stageEl.classList.add('tip-open');
      });
    });
    d.addEventListener('click', function (e) { if (!box.contains(e.target)) close(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  });

  /* Bascule « solde Vinted / vrai bénéfice » (montré une fois tout seul quand la carte apparaît) */
  $$('[data-flip]').forEach(function (card) {
    var sw = card.querySelector('.switch'), vals = $$('[data-va]', card), touched = false;
    function set(on) {
      sw.setAttribute('aria-checked', on ? 'true' : 'false'); card.classList.toggle('on', on);
      vals.forEach(function (b) { var a = +b.getAttribute('data-va'), v = +b.getAttribute('data-vb'); tween(b, on ? a : v, on ? v : a, signed); });
    }
    sw.addEventListener('click', function () { touched = true; set(sw.getAttribute('aria-checked') !== 'true'); });
    if (!reduce && 'IntersectionObserver' in w) {
      var fio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { fio.disconnect(); setTimeout(function () { if (!touched) set(true); }, 1300); } }, { threshold: 0.6 });
      fio.observe(card);
    }
  });

  /* Jauge de marge (demi-cercle) */
  function setGauge(id, m) {
    var g = d.querySelector('[data-gauge="' + id + '"]'); if (!g) return;
    var arc = g.querySelector('.g-v'), v = m === null ? 0 : Math.max(0, Math.min(100, m));
    arc.style.strokeDasharray = v.toFixed(1) + ' 100';
    g.setAttribute('data-level', m === null ? 'none' : m < 0 ? 'neg' : m < 25 ? 'low' : 'ok');
  }
  /* Graphique « bénéfice selon le prix de vente » : droite prix − coût, seuil de rentabilité, point du prix choisi */
  function profitChart(svg, v, cost) {
    var W = 320, H = 120, L = 8, R = 312, X = Math.ceil(Math.max(v * 1.6, cost * 2, 1000) / 1000) * 1000;
    var lo = -cost, hi = X - cost, sx = function (c) { return L + c / X * (R - L); }, sy = function (c) { return 96 - (c - lo) / (hi - lo || 1) * 84; };
    var zy = sy(0).toFixed(1), bx = sx(cost).toFixed(1), f = function (n) { return n.toFixed(1); };
    svg.innerHTML = '<line class="pc-zero" x1="' + L + '" x2="' + R + '" y1="' + zy + '" y2="' + zy + '"/>' +
      '<polygon class="pc-neg" points="' + f(sx(0)) + ',' + f(sy(lo)) + ' ' + bx + ',' + zy + ' ' + f(sx(0)) + ',' + zy + '"/>' +
      '<polygon class="pc-pos" points="' + bx + ',' + zy + ' ' + f(sx(X)) + ',' + f(sy(hi)) + ' ' + f(sx(X)) + ',' + zy + '"/>' +
      '<line class="pc-line" x1="' + f(sx(0)) + '" y1="' + f(sy(lo)) + '" x2="' + f(sx(X)) + '" y2="' + f(sy(hi)) + '"/>' +
      '<line class="pc-be" x1="' + bx + '" x2="' + bx + '" y1="10" y2="100"/>' +
      '<text class="pc-t" x="' + Math.min(R - 60, Math.max(L, sx(cost) + 4)).toFixed(1) + '" y="18">seuil ' + eur(cost) + '</text>' +
      '<circle class="pc-dot" cx="' + f(sx(Math.min(v, X))) + '" cy="' + f(sy(Math.min(v, X) - cost)) + '" r="5"/>' +
      '<text class="pc-t" x="' + L + '" y="116">0 €</text><text class="pc-t" x="' + R + '" y="116" text-anchor="end">' + eur(X) + '</text>';
  }
  /* Curseurs synchronisés avec les champs, et retour visuel sur le résultat */
  function paintRange(r) { var mn = Number(r.min), mx = Number(r.max); r.style.setProperty('--p', ((Number(r.value) - mn) / (mx - mn) * 100).toFixed(1) + '%'); }
  $$('input[type=range]').forEach(function (r) { paintRange(r); r.addEventListener('input', function () { paintRange(r); }); });
  $$('form[data-calc]').forEach(function (form) {
    var syncs = $$('input[type=range][data-sync]', form);
    syncs.forEach(function (r) {
      var inp = form.querySelector('[name="' + r.getAttribute('data-sync') + '"]');
      r.addEventListener('input', function () { inp.value = Number(r.value).toFixed(2).replace('.', ',').replace(/,00$/, ''); inp.removeAttribute('aria-invalid'); });
    });
    var res = d.querySelector('[data-results="' + form.id + '"]'), svg = d.querySelector('[data-chart="' + form.id + '"]');
    form.addEventListener('calc', function (e) {
      var x = e.detail;
      syncs.forEach(function (r) {
        if (d.activeElement === r) return;
        var inp = form.querySelector('[name="' + r.getAttribute('data-sync') + '"]'), n = parseFloat((inp.value || '').replace(/\s/g, '').replace(',', '.'));
        if (!isNaN(n)) { r.value = Math.min(Number(r.max), Math.max(Number(r.min), n)); paintRange(r); }
      });
      setGauge(form.id, x.m);
      if (svg) profitChart(svg, x.v, x.cost);
      if (res) {
        res.classList.toggle('loss', x.b < 0);
        if (!reduce) { res.classList.remove('flash'); void res.offsetWidth; res.classList.add('flash'); }
      }
    });
    if (form._run) form._run(false);
  });

  /* Exemples du simulateur */
  $$('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.closest('form'), v = b.getAttribute('data-preset').split('|');
      ['vente', 'achat', 'frais'].forEach(function (n, i) { var el = f.querySelector('[name="' + n + '"]'); if (el) el.value = v[i]; });
      f.dispatchEvent(new Event('submit', { cancelable: true }));
    });
  });

  /* Simulateur « Mon mois » : moyennes du mois, en centimes */
  $$('[data-month]').forEach(function (form) {
    var o = function (n) { return d.querySelector('[data-out="' + n + '"]'); }, last = null;
    function val(n) { var el = form.querySelector('[name="' + n + '"]'); return Number(el.value); }
    function run(user) {
      $$('input[type=range]', form).forEach(function (r) { var out = form.querySelector('[data-rng="' + r.name + '"]'); if (out) out.textContent = (r.step.indexOf('.') >= 0 ? Number(r.value).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : r.value) + r.getAttribute('data-unit'); });
      var n = Math.round(val('n')), prix = Math.round(val('prix') * 100), cout = Math.round(val('cout') * 100), frais = Math.round(val('frais') * 100), dep = Math.round(val('dep') * 100);
      var ca = n * prix, costs = n * (cout + frais) + dep, b = ca - costs, m = ca > 0 ? b / ca * 100 : null;
      var main = o('m-benef'); tween(main, last === null ? b : last, b, signed); last = b;
      main.classList.toggle('neg', b < 0); main.classList.toggle('pos', b >= 0);
      o('m-ca').textContent = eur(ca); o('m-cout').textContent = eur(costs); o('m-marge').textContent = m === null ? '—' : pct(m); o('m-an').textContent = eur(b * 12);
      var m2 = o('m-marge2'); if (m2) m2.textContent = m === null ? '—' : pct(m); setGauge('simm', m);
      var resM = d.querySelector('[data-results="simm"]'); if (resM) { resM.classList.toggle('loss', b < 0); if (user && !reduce) { resM.classList.remove('flash'); void resM.offsetWidth; resM.classList.add('flash'); } }
      o('m-hint').textContent = b >= 0 ? 'Avec ' + n + ' vente' + (n > 1 ? 's' : '') + ' à ' + eur(prix) + ' en moyenne, il te reste ' + eur(b) + ' ce mois-ci.' : 'À ce rythme, le mois te coûte ' + eur(-b) + '.';
      if (user) { track('calculator_interaction'); }
    }
    form.addEventListener('input', function () { run(true); });
    form.addEventListener('change', function () { track('calculator_result'); });
    run(false);
  });

  /* Chapitres de la vidéo : aller à une étape, étape en cours surlignée */
  var vid = d.getElementById('parcours');
  if (vid) {
    var chaps = $$('.chap');
    chaps.forEach(function (c) {
      c.addEventListener('click', function () {
        var t = Number(c.getAttribute('data-t'));
        // vidéo pas encore chargée (preload="none") : on se place une fois sa durée connue
        if (vid.readyState >= 1) vid.currentTime = t; else vid.addEventListener('loadedmetadata', function () { vid.currentTime = t; }, { once: true });
        var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {});
        if (w.innerWidth < 860) vid.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      });
    });
    vid.addEventListener('timeupdate', function () {
      var t = vid.currentTime, cur = -1;
      chaps.forEach(function (c, i) { if (t >= Number(c.getAttribute('data-t')) - 0.2) cur = i; });
      chaps.forEach(function (c, i) { if (i === cur) c.setAttribute('aria-current', 'step'); else c.removeAttribute('aria-current'); });
    });
  }

  /* Carrousel des bénéfices : flèches, glisser sur la capture, défilement automatique (avec pause) */
  $$('[data-carousel]').forEach(function (box) {
    var api = box._tabs; if (!api) return;
    var playBtn = box.querySelector('[data-car="play"]'), prog = box.querySelector('.car-prog i'), timer = null, auto = !reduce, DUR = 5500;
    var row = box.querySelector('.tabs');
    function go(k) {
      var i = (api.current() + k + api.count) % api.count; api.select(i, false);
      var t = $$('[role="tab"]', box)[i];
      if (row && t && row.scrollWidth > row.clientWidth) row.scrollTo({ left: t.offsetLeft - row.offsetLeft - 20, behavior: reduce ? 'auto' : 'smooth' });
      restart();
    }
    function restart() {
      clearTimeout(timer); if (prog) { prog.style.transition = 'none'; prog.style.width = '0%'; }
      if (!auto) return;
      w.requestAnimationFrame(function () { if (prog) { prog.style.transition = 'width ' + DUR + 'ms linear'; prog.style.width = '100%'; } });
      timer = setTimeout(function () { go(1); }, DUR);
    }
    function stop() { auto = false; clearTimeout(timer); if (prog) { prog.style.transition = 'none'; prog.style.width = '0%'; } if (playBtn) { playBtn.setAttribute('aria-pressed', 'true'); playBtn.setAttribute('aria-label', 'Reprendre le défilement'); playBtn.textContent = '▶'; } }
    box.querySelector('[data-car="prev"]').addEventListener('click', function () { stop(); go(-1); });
    box.querySelector('[data-car="next"]').addEventListener('click', function () { stop(); go(1); });
    if (playBtn) playBtn.addEventListener('click', function () { if (auto) stop(); else { auto = true; playBtn.setAttribute('aria-pressed', 'false'); playBtn.setAttribute('aria-label', 'Mettre en pause le défilement'); playBtn.textContent = '❚❚'; restart(); } });
    if (reduce && playBtn) stop();
    $$('[role="tab"]', box).forEach(function (t) { t.addEventListener('click', stop); });
    box.addEventListener('focusin', function (e) { if (e.target.getAttribute('role') === 'tab') stop(); });
    var phone = box.querySelector('.phone'), x0 = null;
    if (phone) {
      phone.addEventListener('dragstart', function (e) { e.preventDefault(); });
      phone.addEventListener('pointercancel', function () { x0 = null; });
      phone.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
      phone.addEventListener('pointerup', function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) { stop(); go(dx < 0 ? 1 : -1); track('click_feature'); } });
      phone.style.touchAction = 'pan-y';
    }
    if ('IntersectionObserver' in w) {
      var cio2 = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { if (auto) restart(); } else clearTimeout(timer); }, { threshold: 0.4 });
      cio2.observe(box);
    }
  });

  /* Bouton fixe sur mobile : visible quand les boutons du haut et du bas ne le sont pas */
  var sticky = d.querySelector('[data-sticky]');
  if (sticky && 'IntersectionObserver' in w) {
    // Caché : quand un autre bouton « Utiliser CNGAPP » ou le pied de page est à l'écran (jamais deux boutons identiques),
    // pendant une saisie, et dès qu'il recouvrirait un élément sur lequel on peut agir (bouton, champ, curseur, vidéo…).
    var watched = $$('main a.btn[href="/"]').filter(function (a) { return !sticky.contains(a); }).concat($$('.foot')), seen = new Set();
    // éléments sur lesquels on agit, et résultats clés qu'il ne doit jamais masquer
    var INTER = 'a[href],button,input,select,textarea,video,summary,[role="tab"],[role="switch"],.hot,.chap,.sim-out,.flip,.x-chat';
    var covered = false, typing = false, calm = 0, probeQ = false, storyStage = d.querySelector('.story-stage'), storyScenes = d.querySelector('.story-scenes');
    function decide() {
      var band = storyStage && w.innerWidth < 960 && (function () { var r = storyStage.getBoundingClientRect(); return r.top < 70 && storyScenes.getBoundingClientRect().bottom > w.innerHeight * 0.6; })();
      var want = !seen.size && w.scrollY > 300 && !typing && !covered && !band;
      sticky.hidden = false; sticky.classList.toggle('show', want);
      sticky.setAttribute('data-why', want ? '' : seen.size ? 'cta' : typing ? 'saisie' : covered ? 'element' : band ? 'recit' : 'haut');
    }
    function probe() {
      probeQ = false;
      // saisie terminée si le champ actif est sorti de l'écran
      if (typing && d.activeElement) { var ar = d.activeElement.getBoundingClientRect(); if (ar.bottom < 0 || ar.top > w.innerHeight) typing = false; }
      // zone occupée par le bouton une fois affiché (bas de l'écran), testée en plusieurs points
      var H = w.innerHeight, W = w.innerWidth, hit = false;
      [H - 14, H - 38, H - 66].forEach(function (y) {
        [0.12, 0.3, 0.5, 0.7, 0.88].forEach(function (fx) {
          if (hit) return;
          var list = d.elementsFromPoint ? d.elementsFromPoint(W * fx, y) : [];
          for (var i = 0; i < list.length; i++) {
            var el = list[i]; if (sticky.contains(el)) continue;
            if (el.closest && el.closest(INTER)) hit = true;
            break;
          }
        });
      });
      if (hit) { covered = true; clearTimeout(calm); calm = 0; decide(); }
      else if (covered) { if (!calm) calm = setTimeout(function () { calm = 0; covered = false; decide(); }, 220); }
      else decide();
    }
    function queueProbe() { if (!probeQ) { probeQ = true; w.requestAnimationFrame(probe); } }
    var sio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      queueProbe();
    });
    watched.forEach(function (el) { sio.observe(el); });
    w.addEventListener('scroll', queueProbe, { passive: true });
    w.addEventListener('resize', queueProbe);
    d.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('input,select,textarea')) { typing = true; decide(); } });
    d.addEventListener('focusout', function () { typing = false; queueProbe(); });
    d.addEventListener('pointerdown', function (e) { if (e.target.matches && e.target.matches('input[type=range]')) { typing = true; decide(); } }, true);
    d.addEventListener('pointerup', function () { if (typing && !(d.activeElement && d.activeElement.matches('input:not([type=range]),select,textarea'))) { typing = false; queueProbe(); } }, true);
    queueProbe();
  }

  /* Démonstration de JARVIS : réponses écrites à l'avance, rien n'est envoyé.
     L'orbe écoute quand on choisit une question (ou quand on la touche), réfléchit seulement pendant une vraie opération
     (le chargement de la réponse depuis /assistant-demo.json, la préparation de la voix), « parle » pendant l'affichage
     de la réponse ou la vraie lecture à voix haute. */
  var jv = d.querySelector('[data-jarvis]');
  if (jv) {
    var msgs = jv.querySelector('.msgs'), orbEl = d.querySelector('.orb-asst'), lab = d.querySelector('[data-orb-label]'), busy = false;
    var answers = JSON.parse(jv.getAttribute('data-answers') || '{}'), synth = w.speechSynthesis && w.SpeechSynthesisUtterance ? w.speechSynthesis : null;
    var LABELS = { idle: 'En veille', listening: 'À l’écoute', thinking: 'Réflexion : chargement de la réponse', voice: 'Réflexion : préparation de la voix', speaking: 'Réponse écrite à l’avance', reading: 'Lecture par la voix de ton appareil' };
    function state(s) {
      var orbS = s === 'reading' ? 'speaking' : s === 'voice' ? 'thinking' : s;
      if (orbEl) { orbEl.setAttribute('data-orb-state', orbS); if (orbEl._orb) orbEl._orb.setState(orbS); }
      if (lab) { lab.setAttribute('data-state', s); lab.querySelector('span').textContent = LABELS[s]; }
    }
    function pulse(v) { if (orbEl && orbEl._orb) orbEl._orb.setLevel(v); }
    function add(cls, html) { var m = d.createElement('div'); m.className = 'msg ' + cls; m.innerHTML = html; msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight; return m; }
    var cmds = $$('.cmd', jv);
    if (orbEl) orbEl.addEventListener('orbtouch', function (e) { if (!busy && lab) state(e.detail.down ? 'listening' : 'idle'); });
    cmds.forEach(function (b) {
      b.addEventListener('pointerenter', function () { if (!busy) state('listening'); });
      b.addEventListener('focus', function () { if (!busy) state('listening'); });
      b.addEventListener('pointerleave', function () { if (!busy) state('idle'); });
      b.addEventListener('blur', function () { if (!busy) state('idle'); });
      b.addEventListener('click', function () {
        if (busy) return; busy = true; if (synth) synth.cancel();
        cmds.forEach(function (x) { x.disabled = true; });
        var key = b.getAttribute('data-q'), text = answers[key] || '';
        add('me', b.textContent);
        var m = add('ai', '<span class="who">JARVIS · démonstration fictive</span><span class="txt"></span>'), span = m.querySelector('.txt');
        var finish = function () {
          span.textContent = text; busy = false; state('idle'); cmds.forEach(function (x) { x.disabled = false; });
          if (synth) {
            var btn = d.createElement('button'); btn.type = 'button'; btn.className = 'listen'; btn.textContent = 'Écouter';
            btn.addEventListener('click', function () {
              if (btn.getAttribute('aria-pressed') === 'true') { synth.cancel(); return; }
              synth.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = 1.02; state('voice');
              u.onstart = function () { btn.setAttribute('aria-pressed', 'true'); btn.textContent = 'Arrêter'; state('reading'); };
              u.onboundary = function () { pulse(0.55 + Math.random() * 0.45); };
              u.onend = u.onerror = function () { btn.setAttribute('aria-pressed', 'false'); btn.textContent = 'Écouter'; state('idle'); };
              synth.speak(u);
            });
            m.appendChild(btn);
          }
          msgs.scrollTop = msgs.scrollHeight;
        };
        function reveal() {
          if (reduce) return finish();
          state('speaking');
          var words = text.split(' '), i = 0;
          var tick = setInterval(function () { i++; span.textContent = words.slice(0, i).join(' '); pulse(0.35 + Math.random() * 0.35); msgs.scrollTop = msgs.scrollHeight; if (i >= words.length) { clearInterval(tick); finish(); } }, 42);
        }
        // vraie opération : la réponse est chargée depuis le site ; l'orbe « réfléchit » exactement pendant ce temps
        state('thinking');
        fetch('/assistant-demo.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
          if (j && j.reponses && j.reponses[key]) text = j.reponses[key];
        }).catch(function () { /* réponse déjà présente dans la page */ }).then(reveal);
      });
    });
  }

  /* Boutons magnétiques (ordinateur seulement) : le bouton suit légèrement le curseur */
  if (!reduce && w.matchMedia('(pointer: fine)').matches) {
    $$('main .btn:not(.sm)').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        btn.style.setProperty('--tx', (dx * 8).toFixed(1) + 'px'); btn.style.setProperty('--ty', (dy * 6).toFixed(1) + 'px');
      });
      btn.addEventListener('pointerleave', function () { btn.style.setProperty('--tx', '0px'); btn.style.setProperty('--ty', '0px'); });
    });
  }
})();
