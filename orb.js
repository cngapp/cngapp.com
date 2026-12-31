/* CNGOrb : l'orbe signature de CNGAPP (sphère de verre, filaments de lumière émeraude, particules).
   WebGL quand c'est possible, sinon repli CSS (classe absente « orb-gl » : le dégradé de site.css reste affiché).
   États : idle (respiration lente), listening (halo qui se contracte et s'étend), thinking (particules en orbite,
   lumière plus forte), speaking (pulsations, suivent setLevel() quand un vrai son est joué).
   Règle : l'appelant ne met « thinking » que pendant une vraie opération.
   Rendu seulement quand l'orbe est à l'écran et l'onglet visible ; image fixe si l'utilisateur réduit les animations.
   Utilisation : <div class="orb" data-orb data-orb-state="idle" data-orb-scale=".3" data-orb-dust="1" data-orb-speed="1"></div>
   puis el._orb.setState('listening') / el._orb.setLevel(0.8). */
(function () {
  'use strict';
  var w = window, d = document;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = w.matchMedia && w.matchMedia('(pointer: fine)').matches;
  var STATES = {
    idle: { energy: 0.5, speed: 0.32, halo: 0, orbit: 0.3, pulse: 0 },
    listening: { energy: 0.68, speed: 0.5, halo: 1, orbit: 0.45, pulse: 0 },
    thinking: { energy: 0.95, speed: 0.95, halo: 0.25, orbit: 1, pulse: 0 },
    speaking: { energy: 0.82, speed: 0.55, halo: 0.15, orbit: 0.5, pulse: 1 },
  };

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uTime,uEnergy,uHalo,uOrbit,uPulse,uLevel,uScale,uDust,uSteps;uniform vec2 uMouse;',
    'mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}',
    'mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}',
    'float hash(float n){return fract(sin(n)*43758.5453);}',
    // filaments : deux familles de nappes ondulées, très fines, qui donnent des rubans de lumière
    'float ribbons(vec3 q,float t){',
    ' float f1=q.y+.34*sin(q.x*3.1+t*.9)+.22*sin(q.z*2.4-t*.7)+.12*sin((q.x+q.z)*5.+t*1.3);',
    ' float f2=q.x*.8-q.z*.6+.3*sin(q.y*3.6-t*1.1)+.18*sin(q.z*4.2+t*.8);',
    ' float f3=q.z+.4*sin(q.y*2.7+t*.6)+.2*sin(q.x*4.4-t*1.2);',
    ' return exp(-abs(f1)*30.)*.9+exp(-abs(f2)*38.)*.55+exp(-abs(f3)*46.)*.35;}',
    'void main(){',
    ' vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);',
    ' float t=uTime,px=1.5/min(uRes.x,uRes.y);',
    ' float R=uScale*(1.+.016*sin(t*1.1)+uPulse*.035*uLevel);',
    ' float dd=length(p);',
    ' vec3 green=vec3(.125,.851,.604),mint=vec3(.212,.961,.682);',
    ' vec3 L=normalize(vec3(-.45+uMouse.x*.55,.55+uMouse.y*.45,.8));',
    ' vec3 col=vec3(0.);float a=0.;',
    ' if(dd<R+px){',
    '  float r=min(dd,R),zf=sqrt(max(R*R-r*r,0.));',
    '  vec3 n=vec3(p,zf)/R;',
    '  mat3 M=rotY(t*.22+uMouse.x*.35)*rotX(.4+.12*sin(t*.31)-uMouse.y*.25);',
    '  float acc=0.;',
    '  for(int i=0;i<22;i++){if(float(i)>=uSteps)break;float s=(float(i)+.5)/uSteps;vec3 q=M*(vec3(p,mix(zf,-zf,s))/R);acc+=ribbons(q,t);}',
    '  acc=acc/uSteps*(.85+uEnergy*1.5);',
    '  float depth=1.-r/R;',
    '  vec3 inner=vec3(.012,.07,.075)*(.55+depth*.6);',
    '  vec3 glow=mix(green,mint,clamp(acc*1.6,0.,1.))*acc*2.6+vec3(.92,1.,.96)*pow(acc,2.2)*1.6;',
    '  float fres=pow(1.-n.z,3.);',
    '  vec3 H=normalize(L+vec3(0.,0.,1.));float spec=pow(max(dot(n,H),0.),80.);',
    '  vec2 hp=p/R-vec2(-.36,.44);float win=smoothstep(.24,.0,length(hp*vec2(1.,1.7)))*.28;',
    '  float bottom=smoothstep(.2,-.9,n.y)*fres*.5;',
    '  col=inner+glow+green*fres*(.45+uEnergy*.55)+mint*bottom*.5+vec3(.86,1.,.95)*(spec*.85+win);',
    '  a=.9+fres*.1;',
    '  float aa=smoothstep(R+px,R-px,dd);col*=aa;a*=aa;',
    ' }',
    ' float e=max(dd-R,0.);',
    ' float halo=exp(-e/(R*.2))*(.18+.32*uEnergy)+exp(-e/(R*.7))*.08;',
    ' float rr=R*(1.13+.045*sin(t*3.));',
    ' float ring=exp(-pow((dd-rr)/(R*.012),2.))*uHalo*.7;',
    ' for(int k=0;k<3;k++){float ph=fract(t*.55+float(k)/3.);float rk=R*(1.02+ph*.75);ring+=exp(-pow((dd-rk)/(R*.011),2.))*(1.-ph)*uPulse*(.25+uLevel*.75);}',
    ' float part=0.;',
    ' for(int i=0;i<28;i++){float fi=float(i);',
    '  float ang=t*(.25+hash(fi)*.5)*(.35+uOrbit*1.8)+fi*2.399;',
    '  float rad=R*(1.17+hash(fi+7.)*.6),inc=(hash(fi+3.)-.5)*1.7;',
    '  vec3 q=vec3(cos(ang)*rad,sin(ang)*rad*sin(inc)*.55+(hash(fi+11.)-.5)*R*.35,sin(ang)*rad*cos(inc));',
    '  float hid=(q.z<0.&&length(q.xy)<R)?0.:1.;',
    '  float sz=R*(.009+hash(fi+5.)*.011)*(.75+.5*(q.z/rad*.5+.5));',
    '  float vis=clamp((uOrbit-fi/28.*.92)*8.,0.,1.);',
    '  vec2 dv=p-q.xy;part+=exp(-dot(dv,dv)/(sz*sz))*hid*vis*(.55+.45*sin(t*2.+fi));}',
    ' vec2 g=p*9.+vec2(0.,t*.03);vec2 id=floor(g);vec2 f=fract(g)-.5;float h=hash(id.x*57.+id.y*131.);',
    ' vec2 off=vec2(hash(h*7.1),hash(h*13.3))-.5;vec2 df=f-off*.8;',
    ' float dust=exp(-dot(df,df)*1100.)*step(.72,h)*(.45+.55*sin(t*1.3+h*40.))*uDust*smoothstep(R*1.15,R*1.7,dd);',
    ' float vig=smoothstep(.5,.3,dd);',
    ' vec3 c2=(green*halo+mint*ring+vec3(.85,1.,.93)*part+mint*dust*.7)*vig;',
    ' float a2=clamp(max(max(c2.r,c2.g),c2.b),0.,1.);c2=min(c2,vec3(a2));',
    ' col=min(col,vec3(a));',
    ' gl_FragColor=vec4(col+c2*(1.-a),a+a2*(1.-a));',
    '}',
  ].join('\n');

  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { var log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(log || 'shader'); }
    return s;
  }

  function CNGOrb(el, opts) {
    opts = opts || {};
    this.el = el;
    this.scale = Number(opts.scale || el.getAttribute('data-orb-scale') || 0.3);
    this.dust = Number(opts.dust != null ? opts.dust : el.getAttribute('data-orb-dust') || 0);
    this.speedMul = Number(opts.speed || el.getAttribute('data-orb-speed') || 1);
    this.state = opts.state || el.getAttribute('data-orb-state') || 'idle';
    this.cur = Object.assign({}, STATES[this.state] || STATES.idle);
    this.level = 0; this.levelTarget = 0; this.kick = 0; this.touching = false;
    this.mouse = [0, 0]; this.mouseTarget = [0, 0];
    this.time = 7 + Math.random() * 20; this.last = 0; this.visible = false; this.running = false;
    this.maxDpr = Math.min(w.devicePixelRatio || 1, Number(el.getAttribute('data-orb-dpr') || 1.75));
    this.steps = 20; this.frames = 0; this.slow = 0;
    // téléphones et tablettes : moins de pixels et de détail d'emblée (le GPU est plus modeste)
    if (!finePointer) { this.maxDpr = Math.min(this.maxDpr, 1.25); this.steps = 14; }
    this.dpr = this.maxDpr;
    this.ok = this.init();
    el.setAttribute('data-orb-ready', this.ok ? 'gl' : 'css');
    this.bindTouch(); ORBS.push(this);
  }

  CNGOrb.prototype.init = function () {
    var el = this.el, self = this;
    if (!w.WebGLRenderingContext) return false;
    var c = d.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
    var gl;
    try { gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' }) || c.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (!gl) return false;
    // sans vraie carte graphique (rendu logiciel), l'orbe ralentirait la page : on garde le repli CSS
    try {
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      var rname = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      if (/swiftshader|llvmpipe|software|basic render/i.test(rname) && !/[?&]orbe=force/.test(location.search)) { this.why = 'logiciel'; return false; }
    } catch (e) { /* on continue */ }
    try {
      var pr = gl.createProgram();
      gl.attachShader(pr, compile(gl, gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(pr);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.u = {};
      ['uRes', 'uTime', 'uEnergy', 'uHalo', 'uOrbit', 'uPulse', 'uLevel', 'uScale', 'uDust', 'uSteps', 'uMouse'].forEach(function (n) { self.u[n] = gl.getUniformLocation(pr, n); });
    } catch (e) { return false; }
    this.gl = gl; this.canvas = c;
    c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.fail(); });
    el.appendChild(c);
    this.resize();
    if ('ResizeObserver' in w) { this.ro = new ResizeObserver(function () { self.resize(); if (!self.running) self.draw(0); }); this.ro.observe(el); }
    if ('IntersectionObserver' in w) {
      this.io = new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; self.update(); }, { rootMargin: '80px' });
      this.io.observe(el);
    } else { this.visible = true; }
    this.onVis = function () { self.update(); }; d.addEventListener('visibilitychange', this.onVis);
    if (finePointer && !reduce) {
      this.onMove = function (e) {
        var r = el.getBoundingClientRect(); if (!r.width) return;
        self.mouseTarget[0] = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9)));
        self.mouseTarget[1] = Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height / 2)) / (r.height * 0.9)));
      };
      w.addEventListener('pointermove', this.onMove, { passive: true });
    }
    this.draw(0);
    c.classList.add('on');
    this.update();
    return true;
  };

  CNGOrb.prototype.bindTouch = function () {
    var self = this, el = this.el;
    function pos(e) {
      var r = el.getBoundingClientRect();
      self.mouseTarget[0] = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.35)));
      self.mouseTarget[1] = Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height / 2)) / (r.height * 0.35)));
    }
    el.addEventListener('pointerdown', function (e) {
      self.touching = true; self.before = self.state; pos(e); el.classList.add('touch');
      if (self.state === 'idle') self.setState('listening');
      el.dispatchEvent(new CustomEvent('orbtouch', { bubbles: true, detail: { down: true } }));
    });
    el.addEventListener('pointermove', function (e) { if (self.touching || e.pointerType === 'mouse') pos(e); });
    function up() {
      if (!self.touching) return; self.touching = false; el.classList.remove('touch');
      if (self.state === 'listening' && self.before === 'idle') self.setState('idle');
      self.cur.halo = 1.3; self.cur.energy = Math.min(1.2, self.cur.energy + 0.4); self.kick = Math.min(1, self.kick + 0.6);
      if (!finePointer) { self.mouseTarget[0] = 0; self.mouseTarget[1] = 0; }
      el.dispatchEvent(new CustomEvent('orbtouch', { bubbles: true, detail: { down: false } }));
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  };

  CNGOrb.prototype.fail = function () {
    this.stop(); this.ok = false; this.el.setAttribute('data-orb-ready', 'css');
    if (this.io) this.io.disconnect(); if (this.ro) this.ro.disconnect();
    if (this.onMove) w.removeEventListener('pointermove', this.onMove);
    if (this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    this.canvas = null; this.gl = null;
  };

  CNGOrb.prototype.resize = function () {
    if (!this.canvas || !this.gl) return;
    var r = this.el.getBoundingClientRect(), W = Math.max(1, Math.round(r.width * this.dpr)), H = Math.max(1, Math.round(r.height * this.dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; this.gl.viewport(0, 0, W, H); }
  };

  CNGOrb.prototype.update = function () {
    var should = this.ok && this.visible && !d.hidden && !reduce;
    if (should && !this.running) { this.running = true; this.last = 0; var self = this; this.raf = w.requestAnimationFrame(function f(ts) { self.frame(ts); if (self.running) self.raf = w.requestAnimationFrame(f); }); }
    else if (!should && this.running) this.stop();
    if (reduce && this.ok) this.draw(0);
  };
  CNGOrb.prototype.stop = function () { this.running = false; if (this.raf) w.cancelAnimationFrame(this.raf); };

  CNGOrb.prototype.frame = function (ts) {
    var raw = this.last ? (ts - this.last) / 1000 : 0.016, dt = Math.min(0.05, raw); this.last = ts;
    // qualité adaptative : si les images arrivent lentement, on baisse la résolution puis le détail
    if (this.frames < 600) {
      this.frames++;
      if (this.frames > 10) {
        // inutilisable (moins de 10 images/s pendant 8 images d'affilée) : repli CSS tout de suite
        this.verySlow = raw > 0.1 ? (this.verySlow || 0) + 1 : 0;
        if (this.verySlow >= 8) { this.why = 'lent'; this.fail(); return; }
        // moins de 22 images/s : on allège (30 images/s, plafond du mode économie d'énergie, reste normal)
        if (raw > 0.045) this.slow++; else if (this.slow > 0) this.slow--;
      }
      if (this.slow > 24) {
        this.slow = 0;
        if (this.dpr > 1) { this.dpr = Math.max(1, this.dpr * 0.75); this.resize(); }
        else if (this.steps > 12) this.steps = 12;
      }
    }
    var tg = STATES[this.state] || STATES.idle, k = 1 - Math.pow(0.02, dt);
    for (var key in tg) this.cur[key] += (tg[key] - this.cur[key]) * k;
    // élan donné par le défilement (retombe en une seconde environ)
    this.kick *= Math.pow(0.12, dt);
    this.level += (this.levelTarget - this.level) * (1 - Math.pow(0.0005, dt)); this.levelTarget *= Math.pow(0.08, dt);
    this.mouse[0] += (this.mouseTarget[0] - this.mouse[0]) * k * 0.6; this.mouse[1] += (this.mouseTarget[1] - this.mouse[1]) * k * 0.6;
    this.time += dt * (0.6 + this.cur.speed * 1.4 + this.kick * 2.2) * this.speedMul;
    this.draw(dt);
  };

  CNGOrb.prototype.draw = function () {
    var gl = this.gl, u = this.u, c = this.cur; if (!gl) return;
    if (reduce) { var s = STATES[this.state] || STATES.idle; for (var key in s) c[key] = s[key]; }
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uEnergy, Math.min(1.2, c.energy + this.kick * 0.35)); gl.uniform1f(u.uHalo, c.halo);
    gl.uniform1f(u.uOrbit, c.orbit); gl.uniform1f(u.uPulse, c.pulse); gl.uniform1f(u.uLevel, this.level);
    gl.uniform1f(u.uScale, this.scale); gl.uniform1f(u.uDust, this.dust); gl.uniform1f(u.uSteps, this.steps);
    gl.uniform2f(u.uMouse, this.mouse[0], this.mouse[1]);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  CNGOrb.prototype.setState = function (s) {
    if (!STATES[s]) return; this.state = s; this.el.setAttribute('data-orb-state', s);
    if (reduce) this.draw(0);
  };
  /** Niveau sonore réel (0 à 1), par exemple à chaque mot lu par la synthèse vocale. Retombe tout seul. */
  CNGOrb.prototype.setLevel = function (v) { this.levelTarget = Math.max(this.levelTarget, Math.max(0, Math.min(1, v))); };
  CNGOrb.prototype.destroy = function () {
    this.stop(); if (this.io) this.io.disconnect(); if (this.ro) this.ro.disconnect();
    d.removeEventListener('visibilitychange', this.onVis); if (this.onMove) w.removeEventListener('pointermove', this.onMove);
    if (this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  };

  // défilement : un seul écouteur, qui donne de l'élan aux orbes en train de tourner
  var ORBS = [], lastY = w.scrollY || 0;
  w.addEventListener('scroll', function () {
    var y = w.scrollY || 0, dy = Math.abs(y - lastY); lastY = y;
    ORBS.forEach(function (o) { if (o.running) o.kick = Math.min(1, o.kick + dy / 1400); });
  }, { passive: true });

  w.CNGOrb = CNGOrb;
  function mountAll() {
    Array.prototype.forEach.call(d.querySelectorAll('[data-orb]'), function (el) { if (!el._orb) el._orb = new CNGOrb(el); });
  }
  // le repli CSS s'affiche tout de suite ; le WebGL prend le relais une fois la page chargée et le navigateur au calme
  function later() { if (w.requestIdleCallback) w.requestIdleCallback(mountAll, { timeout: 1500 }); else setTimeout(mountAll, 300); }
  if (d.readyState === 'complete') later(); else w.addEventListener('load', later);
})();
