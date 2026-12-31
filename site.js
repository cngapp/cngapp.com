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
    }
    var tracked = form.hasAttribute('data-track-calc');
    form.addEventListener('input', function () { run(false); if (tracked) track('calculator_interaction'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); run(true); if (tracked) track('calculator_result');
      var res = d.querySelector('[data-results="' + form.id + '"]');
      if (res && w.innerWidth < 900) res.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
    run(false);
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
    // caché dès qu'un autre bouton « Utiliser CNGAPP » ou le pied de page est à l'écran (jamais deux boutons identiques)
    var watched = $$('main a.btn[href="/"]').filter(function (a) { return !sticky.contains(a); }).concat($$('.foot')), seen = new Set();
    var sio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      sticky.hidden = false; sticky.classList.toggle('show', !seen.size && w.scrollY > 300);
    });
    watched.forEach(function (el) { sio.observe(el); });
  }

  /* Démonstration de JARVIS : réponses écrites à l'avance, rien n'est envoyé ni exécuté */
  var jv = d.querySelector('[data-jarvis]');
  if (jv) {
    var msgs = jv.querySelector('.msgs'), status = jv.querySelector('.status'), orb = d.querySelector('.orb'), busy = false;
    var answers = JSON.parse(jv.getAttribute('data-answers') || '{}');
    var setState = function (s, label) { if (orb) orb.setAttribute('data-state', s); if (status) { status.setAttribute('data-state', s); status.textContent = label; } };
    var add = function (cls, html) { var m = d.createElement('div'); m.className = 'msg ' + cls; m.innerHTML = html; msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight; return m; };
    $$('.cmd', jv).forEach(function (b) {
      b.addEventListener('click', function () {
        if (busy) return; busy = true;
        $$('.cmd', jv).forEach(function (x) { x.disabled = true; });
        var q = b.getAttribute('data-q'), text = answers[q] || '';
        add('me', b.textContent);
        setState('thinking', 'Réflexion…');
        var dots = add('ai', '<span class="typing" aria-label="JARVIS réfléchit"><i></i><i></i><i></i></span>');
        setTimeout(function () {
          dots.remove(); setState('speaking', 'Réponse');
          var m = add('ai', '<span class="who">JARVIS · démonstration fictive</span><span class="txt"></span>'), span = m.querySelector('.txt');
          var finish = function () { span.textContent = text; busy = false; setState('idle', 'Prêt'); $$('.cmd', jv).forEach(function (x) { x.disabled = false; }); msgs.scrollTop = msgs.scrollHeight; };
          if (reduce) return finish();
          var words = text.split(' '), i = 0;
          var tick = setInterval(function () { i++; span.textContent = words.slice(0, i).join(' '); msgs.scrollTop = msgs.scrollHeight; if (i >= words.length) { clearInterval(tick); finish(); } }, 45);
        }, reduce ? 50 : 1100);
      });
    });
  }
})();
