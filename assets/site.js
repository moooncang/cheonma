/* 천마신교에 납치당했다. 소개 사이트 2판 — 글과 목록은 data.js, 여기는 움직임만 */
(function () {
  'use strict';
  const D = window.CM;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const IMG = 'assets/img/';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const narrow = matchMedia('(max-width:900px)');
  const portraitVideo = '(max-width:600px) and (orientation:portrait)';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const CODES = Object.keys(D.chars);
  const pad2 = n => String(n).padStart(2, '0');
  const split = s => [...s].map((c, i) => c === ' ' ? ' ' : `<span class="ch" style="--i:${i}">${c}</span>`).join('');
  const hd = (o, v, noP) => `<div class="hd${v ? ' hd-' + v : ''}"><span class="hd-seal" aria-hidden="true">${o.wm}</span><h2>${split(o.h)}</h2><i class="hd-cut"></i>${!noP && typeof o.p === 'string' ? `<p>${o.p}</p>` : ''}</div>`;
  const wm = (o, v) => `<div class="wm${v ? ' wm-' + v : ''}" aria-hidden="true">${o.wm}</div>`;
  const face = c => `${IMG}av/${c}.webp`;

  /* ── 소리: 효과음은 합성, 음악은 영상의 가야금 곡 ── */
  const Sound = (() => {
    let ctx, master, nbuf, bgm, armed = false, sfx = true, mus = true, ducked = false;
    try { sfx = localStorage.getItem('cm-sfx') !== '0'; mus = localStorage.getItem('cm-mus') !== '0'; } catch (e) { }
    function ac() {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        ctx = new C(); master = ctx.createGain(); master.gain.value = .5; master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(f, d, type, g, f2, at) {
      const t = ctx.currentTime + (at || 0), o = ctx.createOscillator(), v = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .008); v.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(v); v.connect(master); o.start(t); o.stop(t + d + .05);
    }
    function noise(d, g, f1, f2, at) {
      const t = ctx.currentTime + (at || 0);
      if (!nbuf) { nbuf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate); const a = nbuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
      s.buffer = nbuf; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(f1, t);
      if (f2 && f2 !== f1) f.frequency.exponentialRampToValueAtTime(f2, t + d);
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + d * .2); v.gain.exponentialRampToValueAtTime(.0001, t + d);
      s.connect(f); f.connect(v); v.connect(master); s.start(t); s.stop(t + d + .05);
    }
    const lib = {
      tick() { tone(2100, .03, 'sine', .03); },
      tap() { tone(640, .09, 'triangle', .09, 320); noise(.06, .05, 3200); },
      whoosh() { noise(.55, .22, 280, 2600); },
      slash() { noise(.26, .3, 5200, 900); tone(3200, .2, 'sine', .04, 700); },
      gong() { [98, 147.5, 196.4, 294].forEach((f, i) => tone(f, 3.4 - i * .6, 'sine', .26 / (i + 1))); noise(.3, .22, 160); },
      thud() { tone(120, .4, 'sine', .5, 40); noise(.14, .25, 120); },
      type() { tone(900 + Math.random() * 500, .02, 'triangle', .018); },
      pluck() { const f = [293.7, 329.6, 392, 440, 587.3][Math.floor(Math.random() * 5)]; tone(f, 1.1, 'triangle', .15); tone(f * 2, .5, 'sine', .05); },
      heart() { tone(58, .2, 'sine', .5, 40); tone(52, .24, 'sine', .4, 36, .26); }
    };
    function music() {
      if (!bgm) { bgm = new Audio('assets/audio/bgm.m4a'); bgm.loop = true; bgm.volume = .5; }
      if (armed && mus && !ducked) bgm.play().catch(() => { }); else bgm.pause();
    }
    return {
      play(n) { if (!armed || !sfx || !ac()) return; try { lib[n](); } catch (e) { } },
      arm() { if (armed) return; armed = true; if (sfx) ac(); music(); },
      get(k) { return k === 'sfx' ? sfx : mus; },
      set(k, v) { if (k === 'sfx') sfx = v; else mus = v; try { localStorage.setItem('cm-' + k, v ? '1' : '0'); } catch (e) { } if (armed) music(); },
      duck(v) { ducked = v; if (armed) music(); }
    };
  })();

  /* ── 화면 위 불티와 누를 때 번쩍이는 칼자국 ── */
  const Fx = (() => {
    const c = $('#fx'), x = c.getContext('2d');
    let W = 0, H = 0, dpr = 1, on = false, last = 0;
    const em = [], sl = [], sp = [];
    function size() { dpr = Math.min(devicePixelRatio || 1, narrow.matches ? 1.5 : 2); W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function ember(init) { return { x: Math.random() * W, y: init ? Math.random() * H : H + 10, r: .6 + Math.random() * 1.7, vy: .18 + Math.random() * .55, vx: (Math.random() - .5) * .25, a: .2 + Math.random() * .5, ph: Math.random() * 6.3, g: Math.random() < .28 }; }
    function loop(t) {
      if (!on) return;
      requestAnimationFrame(loop);
      if (document.hidden || (narrow.matches && !sl.length && !sp.length && t - last < 30)) return;
      const dt = Math.min(40, t - last || 16) / 16; last = t;
      x.clearRect(0, 0, W, H);
      x.globalCompositeOperation = 'lighter';
      for (const e of em) {
        e.y -= e.vy * dt; e.x += (e.vx + Math.sin(t / 900 + e.ph) * .18) * dt;
        if (e.y < -10) Object.assign(e, ember(false));
        const a = e.a * (.6 + .4 * Math.sin(t / 300 + e.ph));
        x.fillStyle = e.g ? `rgba(240,196,120,${a})` : `rgba(255,70,60,${a})`;
        x.beginPath(); x.arc(e.x, e.y, e.r, 0, 6.3); x.fill();
        x.fillStyle = e.g ? `rgba(240,196,120,${a * .18})` : `rgba(255,60,50,${a * .18})`;
        x.beginPath(); x.arc(e.x, e.y, e.r * 3.4, 0, 6.3); x.fill();
      }
      for (let i = sl.length - 1; i >= 0; i--) {
        const s = sl[i]; s.t += .055 * dt; if (s.t >= 1) { sl.splice(i, 1); continue; }
        const k = Math.min(1, s.t * 3), f = 1 - s.t, L = s.len;
        const hx = Math.cos(s.a), hy = Math.sin(s.a);
        const x0 = s.x - hx * L * .5, y0 = s.y - hy * L * .5, x1 = x0 + hx * L * k, y1 = y0 + hy * L * k;
        const g = x.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, 'rgba(255,60,50,0)'); g.addColorStop(.5, `rgba(255,235,225,${f})`); g.addColorStop(1, 'rgba(255,60,50,0)');
        x.strokeStyle = g; x.lineCap = 'round';
        x.lineWidth = 7 * f; x.globalAlpha = .35; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
        x.lineWidth = 2.2 * f; x.globalAlpha = 1; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      }
      for (let i = sp.length - 1; i >= 0; i--) {
        const p = sp[i]; p.l -= .03 * dt; if (p.l <= 0) { sp.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += .22 * dt; p.vx *= .98;
        x.fillStyle = p.g ? `rgba(245,205,130,${p.l})` : `rgba(255,90,70,${p.l})`;
        x.beginPath(); x.arc(p.x, p.y, 1.6 * p.l + .4, 0, 6.3); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
    }
    return {
      start() {
        if (on || RM) return; on = true; size(); addEventListener('resize', size);
        const n = innerWidth < 900 ? 22 : 48; for (let i = 0; i < n; i++) em.push(ember(true));
        requestAnimationFrame(loop);
      },
      slash(px, py, big) {
        if (!on) return;
        sl.push({ x: px, y: py, a: -.5 + (Math.random() - .5) * .9, len: big ? 520 : 150 + Math.random() * 90, t: 0 });
        const n = big ? 26 : 9;
        for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 1.5 + Math.random() * (big ? 8 : 4.5); sp.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, l: .7 + Math.random() * .5, g: Math.random() < .4 }); }
      }
    };
  })();

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); }
  function flash(shake) {
    const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    if (shake && !RM) { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 600); }
  }

  /* ── 위쪽 줄 · 소리 단추 ── */
  function setMenu(open) {
    document.body.classList.toggle('menu', open);
    $('.top-menu').setAttribute('aria-expanded', String(open));
    $('main').inert = open;
    $('#foot').inert = open;
  }
  function buildTop() {
    $('#top').innerHTML = `<a class="top-name" href="#hero"><i></i>${D.title}</a>
      <nav class="top-nav">${D.nav.map(n => `<a href="#${n[0]}">${n[1]}</a>`).join('')}</nav>
      <button class="top-menu" type="button" aria-label="${D.menu}"><i></i><i></i></button>
      <a class="top-cta" data-crack href="${D.crack}">${D.hero.play}</a>`;
    const menu = $('.top-menu');
    $('.top-nav').id = 'sections';
    menu.setAttribute('aria-controls', 'sections');
    menu.setAttribute('aria-expanded', 'false');
    menu.addEventListener('click', () => setMenu(!document.body.classList.contains('menu')));
    $('#top').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    matchMedia('(max-width:1280px)').addEventListener('change', () => setMenu(false));
    const s = $('#snd');
    s.innerHTML = ['sfx', 'music'].map(k => `<button type="button" data-k="${k}" aria-label="${D.sound[k]}"><span class="eq"><i></i><i></i><i></i></span><span class="sound-label">${D.sound[k]}</span><span></span></button>`).join('');
    const paint = () => $$('button', s).forEach(b => { const k = b.dataset.k, v = Sound.get(k === 'sfx' ? 'sfx' : 'mus'); b.classList.toggle('on', v); b.lastChild.textContent = `${D.sound[k]} ${v ? D.sound.on : D.sound.off}`; b.setAttribute('aria-pressed', v); });
    s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k === 'sfx' ? 'sfx' : 'mus'; Sound.set(k, !Sound.get(k)); paint(); });
    paint();
  }

  /* ── 메인 ── */
  function buildHero() {
    const H = D.hero;
    const chip = c => { const ch = D.chars[c]; return `<button class="rchip" type="button" data-c="${c}" style="--c:${ch.color}"><img src="${face(c)}" alt="" width="46" height="46"><span><b>${ch.name}</b><span>${ch.role}</span></span></button>`; };
    const chips = CODES.map(chip).join('');
    $('#hero').innerHTML = `
      <video class="hv" muted playsinline loop preload="auto" poster="assets/video/hero-poster.jpg"><source media="${portraitVideo}" src="assets/video/hero-mobile.mp4" type="video/mp4"><source src="assets/video/hero.mp4" type="video/mp4"></video>
      <div class="hero-shade"></div>
      <div class="hero-wm" aria-hidden="true">天魔神敎</div>
      <div class="hero-in">
        <p class="hero-tag"><i></i>${H.tag}</p>
        <h1 class="hero-title"><img src="${IMG}title.webp" alt="${D.title}" width="1431" height="782"></h1>
        <p class="hero-lead">${H.lead.map(s => `<span>${s}</span>`).join('')}</p>
        <div class="hero-btns"><a class="btn btn-red" data-crack href="${D.crack}">${H.play}<span class="ar"></span></a><a class="btn btn-line" href="#pv">${H.pv}</a></div>
      </div>
      <div class="hero-cap"><b>${H.cap[0]}</b><span>${H.cap[1]}</span></div>
      <a class="hero-scroll" href="#about">${H.scroll}<i></i></a>
      <div class="roster"><div class="roster-lab">${H.roster}</div><div class="roster-view"><div class="roster-track">${chips}${chips}</div></div></div>`;
    $('.roster').addEventListener('click', e => { const b = e.target.closest('.rchip'); if (b) Modal.open(b.dataset.c); });
  }

  /* ── 입장: 눈을 뜨면 소교주가 서 있다 ── */
  const Gate = (() => {
    const g = $('#gate'); let opened = false, tm = [];
    function build() {
      g.classList.add('idle'); g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', D.hero.enter);
      const v = $('.hv'); if (v) v.play().catch(() => { });
      setTimeout(() => g.classList.add('ready'), 80);
      g.addEventListener('click', () => open(false));
      addEventListener('keydown', e => { if (!opened && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) { e.preventDefault(); open(false); } });
      addEventListener('wheel', () => open(false), { passive: true, once: true });
      g.addEventListener('touchmove', () => open(false), { passive: true, once: true });
    }
    function open(instant) {
      if (opened) return; opened = true; tm.forEach(clearTimeout);
      Sound.arm();
      const v = $('.hv'); if (v) v.play().catch(() => { });
      const b = document.body;
      if (instant || RM) { g.classList.add('gone'); b.classList.remove('locked'); b.classList.add('open', 'noanim'); start(); return; }
      Sound.play('heart');
      g.classList.remove('idle'); void g.offsetWidth; g.classList.add('blink'); b.classList.add('waking');
      setTimeout(() => Sound.play('whoosh'), 1250);
      setTimeout(() => b.classList.add('open'), 900);
      setTimeout(() => { flash(true); Sound.play('gong'); Fx.slash(innerWidth * .3, innerHeight * .55, true); }, 2560);
      setTimeout(() => { g.classList.add('gone'); b.classList.remove('locked'); }, 2800);
      setTimeout(() => b.classList.remove('waking'), 3400);
      start();
    }
    return { build, open, get opened() { return opened; } };
  })();

  /* ── 01 작품 소개 ── */
  function buildAbout() {
    const A = D.about;
    const rows = [0, 1, 2].map(r => { const im = A.mosaic.slice(r * 4, r * 4 + 4).map(n => `<img loading="lazy" src="${IMG}scene/${n}.webp" alt="">`).join(''); return `<div class="mrow">${im}${im}</div>`; }).join('');
    $('#about').innerHTML = `<div class="story"><div class="story-pin">
        <div class="story-bgs">${A.beats.map((b, i) => b[3] ? `<i${i ? '' : ' class="on"'} style="background-image:url(${IMG}${b[3]})"></i>` : `<div class="story-mosaic">${rows}</div>`).join('')}</div>
        <div class="story-shade"></div>
        <div class="story-wms" aria-hidden="true">${A.beats.map((b, i) => `<b${i ? '' : ' class="on"'}>${b[2]}</b>`).join('')}</div>
        <div class="wrap story-in">${hd(A, '', true)}
          <div class="beats">${A.beats.map((b, i) => `<article class="beat${i ? '' : ' on'}"><span class="beat-no">${b[0]}</span><h3>${b[1]}</h3><p>${A.p[i]}</p></article>`).join('')}</div>
          <div class="story-prog">${A.beats.map(() => '<i></i>').join('')}</div>
        </div></div></div>
      <div class="wrap facts"><figure class="cover" data-r="left" data-tilt><img loading="lazy" src="${IMG}cover.jpg" alt="${A.coverAlt}" width="720" height="1080"></figure>
        <div class="fact-grid" data-r>${A.facts.map((f, i) => `<div class="fact" style="--k:${i}"><em data-count="${f.n}">0</em><i>${f.u}</i><span>${f.l}</span></div>`).join('')}</div></div>`;
  }
  let storyIdx = -1;
  function story() {
    const s = $('.story'); if (!s) return;
    const r = s.getBoundingClientRect(), tot = Math.max(1, s.offsetHeight - $('.story-pin', s).offsetHeight);
    if (r.bottom < 0 || r.top > innerHeight) return;
    const p = clamp(-r.top / tot, 0, 1), n = D.about.beats.length, idx = Math.min(n - 1, Math.floor(p * n));
    $$('.story-prog i', s).forEach((e, i) => e.style.setProperty('--p', clamp(p * n - i, 0, 1)));
    if (idx === storyIdx) return;
    if (storyIdx >= 0 && Gate.opened) Sound.play('pluck');
    storyIdx = idx;
    $$('.story-bgs>*', s).forEach((e, i) => e.classList.toggle('on', i === idx));
    $$('.story-wms b', s).forEach((e, i) => e.classList.toggle('on', i === idx));
    $$('.beat', s).forEach((e, i) => { e.classList.toggle('on', i === idx); e.classList.toggle('past', i < idx); });
  }

  /* ── 02 등장인물 ── */
  function buildCast() {
    const C = D.cast;
    const tabs = [[C.all, CODES]].concat(C.groups);
    $('#cast').innerHTML = `${wm(C, 'c')}<div class="wrap">${hd(C, 'c')}
      <div class="tabs" data-r>${tabs.map((t, i) => `<button type="button" data-g="${i}"${i ? '' : ' class="on"'}>${t[0]}<i>${t[1].length}</i></button>`).join('')}</div>
      <div class="cards">${CODES.map((c, i) => { const ch = D.chars[c]; return `<button class="card${i ? '' : ' big'}" type="button" data-c="${c}" data-r data-tilt style="--c:${ch.color};--dl:${(i % 4) * 70}ms;--rot:${[-1.4, 1.1, -.7, 1.6, -1.1, .8, -1.7, 1.3, .5][i % 9]}deg;--ty:${[0, 16, -8, 12, -12, 20, 4][i % 7]}px" aria-label="${ch.name}"><img loading="lazy" src="${IMG}card/${c}.webp" alt="${ch.name} · ${ch.role}" width="960" height="662"><span class="card-meta"><b>${pad2(i + 1)}</b><em><small>${C.skillBtn}</small>${ch.skill}<i lang="zh-Hant">${ch.han}</i></em></span></button>`; }).join('')}</div></div>`;
    const sec = $('#cast');
    $('.tabs', sec).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('.tabs button', sec).forEach(x => x.classList.toggle('on', x === b));
      const set = tabs[+b.dataset.g][1]; $('.cards', sec).classList.toggle('flt', +b.dataset.g > 0);
      $$('.card', sec).forEach(cd => { cd.classList.toggle('hide', !set.includes(cd.dataset.c)); cd.classList.add('in'); });
      Sound.play('whoosh');
    });
    $('.cards', sec).addEventListener('click', e => { const b = e.target.closest('.card'); if (b) Modal.open(b.dataset.c); });
  }

  function centerItem(track, target, instant = false) {
    if (track.scrollWidth <= track.clientWidth) return;
    const pos = target.getBoundingClientRect(), box = track.getBoundingClientRect();
    const left = track.scrollLeft + pos.left - box.left + (pos.width - box.width) / 2;
    track.scrollTo({ left, behavior: instant || RM ? 'instant' : 'smooth' });
  }
  // 세로 스크롤과 두 손가락 확대는 브라우저에 맡긴다.
  function swipe(el, change) {
    let start;
    el.addEventListener('touchstart', e => {
      start = e.touches.length === 1 && !e.target.closest('button,.sk-thumbs') ? e.touches[0] : null;
    }, { passive: true });
    el.addEventListener('touchcancel', () => { start = null; }, { passive: true });
    el.addEventListener('touchend', e => {
      if (!start) return;
      const end = e.changedTouches[0], dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.6)) change(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ── 03 절초 ── */
  const Skill = (() => {
    const DUR = 5200; let i = -1, busy = false, timer = null, live = false, hover = false, sk, a, b, sl, nameEl;
    const letters = s => [...s].map((ch, k) => ch === ' ' ? '<span class="sp"></span>' : `<span style="--i:${k}">${ch}</span>`).join('');
    const nameHtml = ch => `<b class="sk-ko">${letters(ch.skill)}</b><i class="sk-han" lang="zh-Hant">${letters(ch.han)}</i>`;
    function build() {
      const S = D.skill;
      $('#skill').innerHTML = `<div class="sk" style="--dur:${DUR}ms"><div class="sk-imgs"><img class="sk-a" alt=""><img class="sk-b" alt=""></div><div class="sk-shade"></div><div class="sk-slash"></div>
        <div class="wrap sk-in">${hd(S)}<div class="sk-name" aria-hidden="true"></div>
          <div class="sk-low"><div class="sk-info"><div class="sk-who"><span class="sk-no"></span><b></b><span class="sk-role"></span></div><button class="btn btn-line sk-open" type="button">${S.open}<span class="ar"></span></button></div>
          <div class="sk-bar"><button class="sk-arrow" type="button" data-d="-1" aria-label="${S.prev}"></button><div class="sk-thumbs">${CODES.map((c, k) => `<button type="button" data-i="${k}" style="--c:${D.chars[c].color}" aria-label="${D.chars[c].name} ${D.chars[c].skill}"><img loading="lazy" src="${face(c)}" alt=""></button>`).join('')}</div><button class="sk-arrow nx" type="button" data-d="1" aria-label="${S.next}"></button></div></div>
        </div></div>`;
      sk = $('.sk'); a = $('.sk-a', sk); b = $('.sk-b', sk); sl = $('.sk-slash', sk); nameEl = $('.sk-name', sk);
      sk.addEventListener('click', e => {
        const t = e.target.closest('.sk-thumbs button'), ar = e.target.closest('.sk-arrow');
        if (t) go(+t.dataset.i, true); else if (ar) go(i + (+ar.dataset.d), true); else if (e.target.closest('.sk-open')) Modal.open(CODES[i]);
      });
      swipe($('.sk-in', sk), dir => go(i + dir, true));
      sk.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; sched(); } });
      sk.addEventListener('pointerleave', () => { hover = false; sched(); });
      new IntersectionObserver(es => { live = es[0].isIntersecting; if (live && i < 0) go(0); sched(); }, { threshold: .35 }).observe(sk);
    }
    function sched() { clearTimeout(timer); const auto = live && !hover && !RM && !$('#modal').classList.contains('on'); sk.classList.toggle('auto', auto); if (auto) timer = setTimeout(() => go(i + 1), DUR); }
    function go(n, user) {
      if (busy) return; n = (n + CODES.length) % CODES.length; if (n === i) return;
      busy = true; const c = CODES[n], ch = D.chars[c], first = i < 0; i = n;
      const im = new Image();
      im.onload = im.onerror = () => {
        sk.style.setProperty('--c', ch.color);
        $('.sk-no', sk).textContent = `${pad2(n + 1)} / ${CODES.length}`; $('.sk-who b', sk).textContent = ch.name; $('.sk-role', sk).textContent = ch.role;
        $$('.sk-thumbs button', sk).forEach((t, k) => {
          t.classList.toggle('on', k === n);
          t.setAttribute('aria-pressed', String(k === n));
          if (k === n && (user || narrow.matches)) centerItem(t.parentNode, t);
        });
        nameEl.classList.remove('go'); nameEl.style.setProperty('--n', [...ch.skill].length); nameEl.innerHTML = nameHtml(ch); void nameEl.offsetWidth; nameEl.classList.add('go');
        const done = () => { a.style.transition = 'none'; sk.classList.remove('live'); a.src = im.src; void a.offsetWidth; a.style.transition = ''; sk.classList.add('live'); b.classList.remove('go'); busy = false; sched(); };
        if (first || RM) { done(); return; }
        b.src = im.src; b.classList.remove('go'); sl.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); sl.classList.add('go');
        if (user) Sound.play('slash');
        setTimeout(done, 900);
      };
      im.src = `${IMG}skill/${c}.webp`;
    }
    /* 인물 창에서 여는 전체 화면 절초 */
    function full(c, ev) {
      const ch = D.chars[c], f = $('#skillfx');
      f.style.setProperty('--cx', (ev ? ev.clientX : innerWidth / 2) + 'px'); f.style.setProperty('--cy', (ev ? ev.clientY : innerHeight / 2) + 'px'); f.style.setProperty('--c', ch.color);
      f.innerHTML = `<img src="${IMG}skill/${c}.webp" alt="${ch.name} ${ch.skill}"><div class="sk-name go" style="--n:${[...ch.skill].length}">${nameHtml(ch)}</div><div class="sfx-who"><span>${D.cast.skillClose}</span><b>${ch.name}</b></div>`;
      f.classList.add('on'); Sound.play('slash'); setTimeout(() => Sound.play('gong'), 350); flash(false);
    }
    return { build, full, sched: () => sk && sched() };
  })();

  /* ── 04 첫 장면 ── */
  function buildScene() {
    const S = D.scene;
    $('#scene').innerHTML = `${wm(S)}<div class="wrap">${hd(S)}<div class="vn" data-r>
      <div class="vn-screen" tabindex="0" role="button" aria-label="${S.next}">
        <div class="vn-bg"><img alt=""><img alt=""></div><div class="vn-fig"><img alt=""></div><div class="vn-shade"></div>
        <div class="vn-ui"><div class="vn-name hide"><span></span></div><p class="vn-text"></p></div><i class="vn-next"></i>
        <div class="vn-open"><img loading="lazy" src="${IMG}${S.place}" alt="${S.placeName}"><b>${S.open[0]}</b><span>${S.open[1]}</span><em>${S.next}</em></div>
        <div class="vn-choices"></div><div class="vn-end"></div>
      </div>
      <div class="vn-foot"><div class="vn-dots">${S.steps.map(() => '<i></i>').join('')}</div><span>${S.next}</span></div></div></div>`;
    const scr = $('.vn-screen'), bgs = $$('.vn-bg img', scr), fig = $('.vn-fig img', scr), nameEl = $('.vn-name', scr), text = $('.vn-text', scr),
      openEl = $('.vn-open', scr), choices = $('.vn-choices', scr), endEl = $('.vn-end', scr), dots = $$('.vn-dots i');
    let q = [], k = -1, phase = 'open', typing = null, fullText = '', bi = 0;
    function bg(src, blur) { const im = bgs[bi ^= 1]; bgs[bi ^ 1].classList.remove('on'); im.className = ''; im.src = IMG + src; void im.offsetWidth; im.className = 'on' + (blur ? ' blur' : ''); }
    function pic(st) {
      if (!st.pic) return;
      if (/^(scene|art)\//.test(st.pic)) { fig.className = ''; bg(st.pic, false); }
      else { const card = st.pic.startsWith('card/'); bg(card ? st.pic : 'art/A.webp', true); fig.className = ''; fig.src = IMG + st.pic; void fig.offsetWidth; fig.className = 'on' + (card ? ' card' : '') + (st.slam ? ' slam' : ''); }
    }
    function type(t) {
      fullText = t; let n = 0; text.textContent = ''; scr.classList.remove('wait'); clearInterval(typing);
      if (RM) { text.textContent = t; scr.classList.add('wait'); return; }
      typing = setInterval(() => { n++; text.textContent = fullText.slice(0, n); if (n % 3 === 0) Sound.play('type'); if (n >= fullText.length) { clearInterval(typing); typing = null; scr.classList.add('wait'); } }, 26);
    }
    function say(st) {
      if (st.t === 'd') { nameEl.classList.remove('hide'); nameEl.classList.toggle('you', st.who === S.you); nameEl.firstChild.textContent = st.who; } else nameEl.classList.add('hide');
      text.classList.toggle('nar', st.t === 'n'); type(st.text);
      if (st.slam) { Sound.play('slash'); flash(false); }
      if (st.thud) { Sound.play('thud'); scr.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(10px)' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], { duration: 380 }); }
    }
    function next() {
      if (phase === 'pick' || phase === 'end') return;
      if (typing) { clearInterval(typing); typing = null; text.textContent = fullText; scr.classList.add('wait'); return; }
      if (phase === 'open') { openEl.classList.add('off'); phase = 'steps'; q = S.steps; k = -1; bg('art/A.webp', true); }
      k++;
      if (k >= q.length) { if (phase === 'steps') pickUp(); else end(); return; }
      if (phase === 'steps') dots[k].classList.add('on');
      Sound.play('tick'); pic(q[k]); say(q[k]);
    }
    function pickUp() {
      phase = 'pick'; scr.classList.remove('wait');
      choices.innerHTML = `<h4>${S.pick}</h4>` + S.replies.map((r, i) => `<button type="button" data-i="${i}" style="--i:${i}">${r.label}</button>`).join('');
      choices.classList.add('on');
    }
    function end() {
      phase = 'end'; scr.classList.remove('wait'); const T = S.status;
      endEl.innerHTML = `<div class="st"><div class="st-top"><span>${T.date}</span><span>${T.place}</span></div>
        <div class="st-who"><img src="${face('A')}" alt=""><div><b>${T.who}</b><span>${T.rel}</span></div></div>
        <dl>${T.rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl><p class="st-think">${T.think}</p><p class="st-tie"><b>${T.tie[0]}</b>${T.tie[1]}</p></div>
        <div class="vn-fin"><h4>${S.after}</h4><a class="btn btn-red" data-crack href="${D.crack}">${D.hero.play}<span class="ar"></span></a><button class="again" type="button">${S.again}</button></div>`;
      endEl.classList.add('on'); Sound.play('pluck');
    }
    function reset() {
      clearInterval(typing); typing = null; phase = 'open'; k = -1; text.textContent = ''; nameEl.classList.add('hide');
      endEl.classList.remove('on'); choices.classList.remove('on'); openEl.classList.remove('off'); scr.classList.remove('wait');
      bgs.forEach(b => b.className = ''); fig.className = ''; dots.forEach(d => d.classList.remove('on'));
    }
    scr.addEventListener('click', e => {
      const ch = e.target.closest('.vn-choices button');
      if (ch) { const r = S.replies[+ch.dataset.i]; choices.classList.remove('on'); phase = 'reply'; q = r.text.map((t, j) => ({ t: j === 1 ? 'n' : 'd', who: S.you, text: t })).concat(r.react); k = -1; next(); return; }
      if (e.target.closest('.again')) { reset(); return; }
      if (e.target.closest('.vn-choices,.vn-end')) return;
      next();
    });
    scr.addEventListener('keydown', e => { if (e.target === scr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); } });
  }

  /* ── 05 천가연의 마음 ── */
  function buildHeart() {
    const Hh = D.heart;
    $('#heart').innerHTML = `${wm(Hh)}<div class="wrap heart-grid">
      <div class="heart-l">${hd(Hh, '', true)}<div class="heart-p" data-r>${Hh.p.map(p => `<p>${p}</p>`).join('')}</div>
        <div class="emo" data-r><h4>${Hh.startLabel}</h4>${Hh.start.map(e => `<div class="emo-row"><span>${e[0]}</span><i><b style="--v:${e[1]}"></b></i><em>${e[1]}%</em></div>`).join('')}</div></div>
      <div class="heart-r" data-r="right"><figure class="face" style="--s:0"><img loading="lazy" src="${IMG}${Hh.faces[0][1]}" alt="${D.chars.A.name}"><figcaption>${Hh.faces[0][0]}</figcaption><span class="lv"></span></figure>
        <div class="stg"><div class="lab">${Hh.stageLabel}<small>${Hh.stageHint}</small></div><div class="stg-track">${Hh.stages.map((s, i) => `<button type="button" data-i="${i}"><small>${i + 1}</small>${s[0]}</button>`).join('')}</div><p class="stg-desc"></p></div>
        <div class="lab" style="margin-top:26px">${Hh.faceLabel}</div><div class="chips" style="margin-top:0">${Hh.faces.map((f, i) => `<button type="button" data-i="${i}"${i ? '' : ' class="on"'}>${f[0]}</button>`).join('')}</div></div></div>`;
    const sec = $('#heart'), fg = $('.face', sec), img = $('img', fg);
    const stage = (i, quiet) => {
      fg.style.setProperty('--s', (i / (Hh.stages.length - 1)).toFixed(3));
      $$('.stg-track button', sec).forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('lit', k < i); });
      $('.stg-desc', sec).innerHTML = `<b>${Hh.stages[i][0]}</b> · ${Hh.stages[i][1]}`; $('.lv', fg).textContent = `${i + 1} / ${Hh.stages.length}`;
      if (!quiet) Sound.play('pluck');
    };
    $('.stg-track', sec).addEventListener('click', e => { const b = e.target.closest('button'); if (b) stage(+b.dataset.i); });
    $('.chips', sec).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const f = Hh.faces[+b.dataset.i];
      $$('.chips button', sec).forEach(x => x.classList.toggle('on', x === b));
      img.classList.add('out'); const im = new Image(); im.onload = im.onerror = () => { img.src = im.src; $('figcaption', fg).textContent = f[0]; img.classList.remove('out'); }; im.src = IMG + f[1];
      Sound.play('tap');
    });
    stage(0, true);
  }

  /* ── 06 강호 지도 ── */
  function buildMap() {
    const M = D.map; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const peaks = (cx, cy, n, sx, sy) => { let d = ''; for (let i = 0; i < n; i++) { const x = cx + (rnd() - .5) * sx, y = cy + (rnd() - .5) * sy, s = 9 + rnd() * 9; d += `M${(x - s).toFixed(0)} ${(y + s * .8).toFixed(0)}l${s.toFixed(0)} ${(-s * 1.6).toFixed(0)}l${s.toFixed(0)} ${(s * 1.6).toFixed(0)}`; } return d; };
    const mts = peaks(330, 655, 12, 240, 70) + peaks(140, 590, 8, 150, 80) + peaks(200, 330, 7, 150, 60) + peaks(470, 300, 5, 90, 40) + peaks(590, 262, 3, 50, 20) + peaks(790, 470, 4, 80, 34) + peaks(520, 100, 7, 300, 50) + peaks(90, 150, 8, 150, 120);
    const N = M.nodes, at = n => N.find(x => x.name === n), line = a => a.map(at).map((n, i) => `${i ? 'L' : 'M'}${n.x} ${n.y}`).join('');
    const roads = [['운남', '십만대산', '성도', '화산', '숭산', '개봉', '제남'], ['성도', '장강 삼협', '무창', '황산', '항주', '고소'], ['화산', '북해'], ['무창', '숭산']].map(line).join('');
    const coast = 'M905 0C880 50 852 92 832 128C858 142 902 138 940 160C958 178 932 198 902 206C926 252 950 300 968 338C992 374 962 412 938 440C954 500 942 562 916 612C892 660 852 700 804 720';
    const sea = [[956, 40], [898, 104], [972, 206], [984, 286], [988, 430], [972, 506], [956, 604], [934, 664], [890, 700], [962, 120]].map(p => `M${p[0] - 16} ${p[1]}q8 -7 16 0t16 0`).join('');
    const grid = Array.from({ length: 9 }, (_, i) => `<line x1="${(i + 1) * 100}" y1="0" x2="${(i + 1) * 100}" y2="720"/>`).join('') + Array.from({ length: 6 }, (_, i) => `<line x1="0" y1="${(i + 1) * 103}" x2="1000" y2="${(i + 1) * 103}"/>`).join('');
    const nodes = N.map((n, i) => `<g class="node" data-i="${i}" style="--i:${i}" transform="translate(${n.x} ${n.y})" tabindex="0" role="button" aria-label="${n.name} ${n.note}"><circle r="32" fill="transparent"/><circle class="pulse" r="9"/><circle class="dot" r="7"/><text class="nm" text-anchor="middle" y="${n.below ? 31 : -15}">${n.name}</text><text class="nt" text-anchor="middle" y="${n.below ? 47 : -36}">${n.note}</text></g>`).join('');
    $('#map').innerHTML = `${wm(M, 'l')}<div class="wrap">${hd(M, 'r')}<div class="map-grid">
      <div class="map-picks" role="group" aria-label="지역 선택">${N.map((n, i) => `<button type="button" data-i="${i}">${n.name}</button>`).join('')}</div>
      <div class="map-box" data-r="left"><svg viewBox="0 0 1000 720" role="img" aria-label="${M.h}">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dcb872" stop-opacity=".05"/><stop offset="1" stop-color="#dcb872" stop-opacity=".16"/></linearGradient></defs>
      <g class="grid">${grid}</g><path d="${coast}L0 720L0 0Z" fill="url(#lg)"/><path class="sea" d="${sea}"/>
      <g transform="translate(64 78)"><circle class="cps" r="27"/><circle class="cps" r="20" stroke-dasharray="2 5"/><path class="cps" d="M0 -34L7 0L0 34L-7 0Z" style="fill:#dcb87233"/><text class="cpt" text-anchor="middle" y="-40">北</text></g><path class="land" d="${coast}" style="fill:none" pathLength="1" />
      <path class="mt" d="${mts}"/>
      <path class="river" pathLength="1" d="M0 262C120 214 200 124 300 112C382 104 432 132 442 192C450 250 520 252 592 238C662 224 722 202 792 170C822 156 846 144 868 136"/>
      <path class="river" pathLength="1" d="M0 486C110 452 180 446 250 434C332 420 402 432 486 406C562 384 602 432 652 420C722 406 762 382 822 374C872 368 922 352 964 344"/>
      <text class="rv" x="350" y="92">황하</text><text class="rv" x="360" y="452">장강</text>
      ${M.regions.map(r => `<text class="rg" x="${r[1]}" y="${r[2]}" text-anchor="middle">${r[0]}</text>`).join('')}
      <path class="road" d="${roads}"/>${nodes}</svg></div><aside class="map-side" data-r="right"></aside></div></div>`;
    $$('#map [pathLength]').forEach(p => p.style.setProperty('--len', 1));
    const side = $('.map-side'), mb = $('.map-box'), picks = $('.map-picks');
    function centerRegion(instant) {
      centerItem(mb, $('.node.on .dot', mb), instant);
      centerItem(picks, $('[aria-pressed="true"]', picks), instant);
    }
    const pick = (i, quiet) => {
      const n = N[i]; $$('.node').forEach((g, k) => g.classList.toggle('on', k === i));
      $$('button', picks).forEach((b, k) => b.setAttribute('aria-pressed', String(i === k)));
      if (!quiet) centerRegion(false);
      side.classList.remove('swap'); void side.offsetWidth; side.classList.add('swap');
      side.innerHTML = `<div class="plq-one"><img src="${IMG}${n.place}" alt=""></div><h3><small>${n.note}</small>${n.name}</h3><div class="map-who">${n.who.map(c => { const ch = D.chars[c]; return `<button type="button" data-c="${c}" style="--c:${ch.color}"><img src="${IMG}art/${c}.webp" alt=""><span class="who-t"><span><b>${ch.name}</b><span>${ch.role} · ${ch.info}</span></span><em>${M.open}</em></span></button>`; }).join('')}</div>`;
      if (!quiet) Sound.play('pluck');
    };
    $('.map-box').addEventListener('click', e => { const g = e.target.closest('.node'); if (g) pick(+g.dataset.i); });
    $('.map-box').addEventListener('keydown', e => { const g = e.target.closest('.node'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+g.dataset.i); } });
    side.addEventListener('click', e => { const b = e.target.closest('button'); if (b) Modal.open(b.dataset.c); });
    pick(0, true);
    picks.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) pick(+b.dataset.i);
    });
    requestAnimationFrame(() => centerRegion(true));
    new ResizeObserver(() => centerRegion(true)).observe(mb);
  }

  /* ── 07 인물 관계 ── */
  function buildTies() {
    const T = D.ties;
    const thread = '<svg class="thread" viewBox="0 0 90 40" aria-hidden="true"><path pathLength="1" d="M0 20C16 0 28 40 45 20S74 0 90 20"/></svg>';
    $('#ties').innerHTML = `${wm(T, 'c')}<div class="wrap">${hd(T, 'c')}<div class="ties">${T.list.map((t, i) => `<article class="tie${t.who.length > 2 ? ' w3' : ''}" data-r="${i % 2 ? 'right' : 'left'}">
      <div class="tie-faces">${t.who.map((c, k) => `${k ? thread : ''}<button type="button" data-c="${c}" style="--c:${D.chars[c].color};--i:${k}" aria-label="${D.chars[c].name}"><img loading="lazy" src="${face(c)}" alt=""></button>`).join('')}</div>
      <div class="tie-t"><h3>${t.who.map(c => D.chars[c].name).join('<i>×</i>')}</h3><p>${t.text}</p></div></article>`).join('')}</div></div>`;
    $('.ties').addEventListener('click', e => { const b = e.target.closest('button'); if (b) Modal.open(b.dataset.c); });
  }

  /* ── 08 배경 현판 ── */
  let plqRows = [];
  function buildPlaces() {
    const P = D.places;
    $('#places').innerHTML = `${wm(P)}<div class="wrap">${hd(P)}</div><div class="plq-rows">${P.rows.map(r => { const it = r.map(k => `<figure class="plq"><img loading="lazy" src="${IMG}place/${k}.webp" alt="${P.names[k]}" title="${P.names[k]}"></figure>`).join(''); return `<div class="plq-row"><div class="plq-track">${it}${it}</div></div>`; }).join('')}</div>`;
    plqRows = $$('.plq-track').map((el, i) => ({ el, x: 0, dir: i % 2 ? 1 : -1, sp: .32 + (i % 3) * .1 }));
    let vis = false, lastY = scrollY, vel = 0;
    new IntersectionObserver(es => {
      const active = es[0].isIntersecting && !RM;
      if (!vis && active) { lastY = scrollY; vel = 0; requestAnimationFrame(tick); }
      vis = active;
    }, { rootMargin: '200px' }).observe($('.plq-rows'));
    const tick = () => {
      if (!vis) return;
      requestAnimationFrame(tick);
      if (document.hidden) return;
      const y = scrollY; vel += ((y - lastY) - vel) * .12; lastY = y;
      for (const r of plqRows) {
        const half = r.el.scrollWidth / 2; if (!half) continue;
        r.x += (r.sp + Math.abs(vel) * .25) * r.dir;
        if (r.x <= -half) r.x += half; if (r.x > 0) r.x -= half;
        r.el.style.transform = `translate3d(${r.x.toFixed(1)}px,0,0)`;
      }
    };
  }

  /* ── 09 영상 ── */
  function buildPv() {
    const P = D.pv;
    $('#pv').innerHTML = `${wm(P, 'c')}<div class="wrap">${hd(P, 'c')}<div class="pv-frame" data-r="zoom"><video preload="none" playsinline poster="${P.poster}" src="${P.src}"></video><button class="pv-play" type="button" aria-label="${P.play}"><i></i><span>${P.play}</span></button></div></div>`;
    const f = $('.pv-frame'), v = $('video', f);
    $('.pv-play', f).addEventListener('click', () => { v.controls = true; v.play().catch(() => { }); });
    v.addEventListener('play', () => { f.classList.add('playing'); Sound.duck(true); });
    v.addEventListener('pause', () => Sound.duck(false));
    v.addEventListener('ended', () => { f.classList.remove('playing'); v.controls = false; Sound.duck(false); });
  }

  /* ── 10 시작하기 ── */
  function buildStart() {
    const S = D.start, ring = '天魔神敎 · 初面婚談 · 江湖群雄 · '.repeat(5);
    $('#start').innerHTML = `<div class="moon" aria-hidden="true"></div><div class="moon-ring" aria-hidden="true"><svg viewBox="0 0 1000 1000"><defs><path id="mr" d="M500 500m-470 0a470 470 0 1 1 940 0a470 470 0 1 1-940 0"/></defs><text><textPath href="#mr">${ring}</textPath></text></svg></div>
      <div class="wrap start-in"><img class="start-logo" data-r="zoom" loading="lazy" src="${IMG}logo.webp" alt="${D.title}" width="1000" height="582">
      <h3 data-r>${S.name}</h3>${S.p.map(p => `<p data-r>${p}</p>`).join('')}<div data-r><a class="btn btn-red" data-crack href="${D.crack}">${S.play}<span class="ar"></span></a></div></div>`;
    const F = D.foot;
    $('#foot').innerHTML = `<div class="wrap"><b>${D.title}</b>${F.by}<br>${F.lines[0]} <a href="${F.gugak}" target="_blank" rel="noopener">${F.gugakLabel}</a><br>${F.lines[1]}</div>`;
  }

  /* ── 인물 창 ── */
  const Modal = (() => {
    const m = $('#modal'); let cur = null;
    function open(c, ev) {
      cur = c; const ch = D.chars[c], i = CODES.indexOf(c), pv = CODES[(i + CODES.length - 1) % CODES.length], nx = CODES[(i + 1) % CODES.length];
      const th = [[D.cast.artLabel, `art/${c}.webp`]].concat(ch.scenes.map((n, k) => [n, `scene/${c}_${[23, 25, 27][k]}.webp`]));
      m.innerHTML = `<div class="m-panel" style="--c:${ch.color}" role="dialog" aria-modal="true" aria-label="${ch.name}"><button class="m-x" type="button" aria-label="${D.cast.close}"></button>
        <div class="m-art"><img src="${IMG}${th[0][1]}" alt="${ch.name}"><span class="m-cap">${th[0][0]}</span></div>
        <div class="m-body"><div class="m-role">${ch.role} · ${ch.base}</div><h3>${ch.name}<small>${ch.info}</small></h3><p class="m-desc">${ch.desc}</p>
          <div class="m-quote"><small>${D.cast.quoteLabel}</small>“${ch.quote}”</div>
          <button class="btn btn-red m-skill" type="button"><small>${D.cast.skillBtn}</small><span class="m-tech">${ch.skill}</span><i class="han" lang="zh-Hant">${ch.han}</i><span class="ar"></span></button>
          <div class="m-th-lab">${D.cast.sceneLabel}</div><div class="m-thumbs" role="group" aria-label="${D.cast.sceneLabel}">${th.map((t, k) => `<button type="button" data-k="${k}" aria-pressed="${k === 0}"${k ? '' : ' class="on"'}><img loading="lazy" src="${IMG}${t[1]}" alt=""><span>${t[0]}</span></button>`).join('')}</div>
          <div class="m-navs"><button type="button" data-go="${pv}">← ${D.chars[pv].name}</button><button type="button" data-go="${nx}">${D.chars[nx].name} →</button></div></div></div>`;
      const thumbs = $$('.m-thumbs button', m);
      swipe($('.m-art', m), dir => {
        const active = thumbs.findIndex(b => b.classList.contains('on'));
        thumbs[(active + dir + thumbs.length) % thumbs.length].click();
      });
      m._th = th; m.classList.add('on'); document.documentElement.style.overflow = 'hidden'; Sound.play('whoosh'); Skill.sched();
    }
    function close() { if (!m.classList.contains('on')) return; m.classList.remove('on'); m.innerHTML = ''; document.documentElement.style.overflow = ''; cur = null; Skill.sched(); }
    m.addEventListener('click', e => {
      if (e.target === m || e.target.closest('.m-x')) { close(); return; }
      const t = e.target.closest('.m-thumbs button'), g = e.target.closest('[data-go]');
      if (t) {
        const th = m._th[+t.dataset.k], img = $('.m-art img', m);
        $$('.m-thumbs button', m).forEach(b => {
          b.classList.toggle('on', b === t);
          b.setAttribute('aria-pressed', String(b === t));
        });
        img.classList.add('out'); const im = new Image(); im.onload = () => {
          if (!m.contains(t) || !t.classList.contains('on')) return;
          const art = img.parentElement, scene = +t.dataset.k !== 0;
          art.classList.toggle('scene', scene);
          art.style.setProperty('--scene', scene ? `url("${im.src}")` : 'none');
          img.src = im.src; $('.m-cap', m).textContent = th[0]; img.classList.remove('out');
        };
        im.onerror = () => img.classList.remove('out'); im.src = IMG + th[1]; Sound.play('tap');
      } else if (g) open(g.dataset.go);
      else if (e.target.closest('.m-skill')) Skill.full(cur, e);
    });
    return { open, close, get cur() { return cur; } };
  })();

  /* ── 보이면 나타나기 · 숫자 세기 · 스크롤 ── */
  function watch() {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; const t = e.target; t.classList.add('in'); io.unobserve(t);
      $$('[data-count]', t).forEach(n => { const to = +n.dataset.count, t0 = performance.now(); if (RM) { n.textContent = to; return; } const f = now => { const p = clamp((now - t0) / 1500, 0, 1); n.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    }), { threshold: .14, rootMargin: '0px 0px -6% 0px' });
    $$('[data-r],.hd,.emo,.map-box,.tie').forEach(e => io.observe(e));
    const sio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); sio.unobserve(e.target); } }), { rootMargin: '0px 0px -20% 0px' });
    $$('.sec').forEach(e => sio.observe(e));
    const links = $$('.top-nav a');
    const so = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main>section').forEach(s => so.observe(s));
    const hv = $('.hv');
    new IntersectionObserver(es => { if (!hv) return; if (es[0].isIntersecting) hv.play().catch(() => { }); else hv.pause(); }).observe($('#hero'));
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false; const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      $('#bar').style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      $('#top').classList.toggle('solid', y > 40);
      if (y < innerHeight) $('.hv').style.setProperty('--py', (y * .18).toFixed(1) + 'px');
      story();
      if (!RM) $$('.wm').forEach(w => { const r = w.parentNode.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) w.style.setProperty('--wx', ((r.top - innerHeight * .3) * .12).toFixed(1) + 'px'); });
    });
  }

  let started = false;
  function start() {
    if (started) return; started = true;
    Fx.start(); watch(); addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
  }

  /* ── 손이 닿을 때마다 ── */
  function touch() {
    function tap(e) {
      if (!Gate.opened || e.button > 0) return;
      Fx.slash(e.clientX, e.clientY, false);
      if (!e.target.closest('.vn-screen,.sk,.pv-frame')) Sound.play('tap');
    }
    addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') tap(e); });
    addEventListener('click', e => { if (e.pointerType && e.pointerType !== 'mouse') tap(e); });
    let lastTick = 0;
    document.addEventListener('pointerover', e => { if (!FINE) return; const t = e.target.closest('a,button,.node'); if (t && performance.now() - lastTick > 70) { lastTick = performance.now(); Sound.play('tick'); } });
    document.addEventListener('click', e => { const a = e.target.closest('[data-crack]'); if (a && D.crack === '#') { e.preventDefault(); toast(D.crackWait); } });
    addEventListener('keydown', e => { if (e.key !== 'Escape') return; const f = $('#skillfx'); if (f.classList.contains('on')) { f.classList.remove('on'); f.innerHTML = ''; } else if ($('#modal').classList.contains('on')) Modal.close(); else setMenu(false); });
    $('#skillfx').addEventListener('click', () => { const f = $('#skillfx'); f.classList.remove('on'); f.innerHTML = ''; });
    if (FINE && !RM) {
      const cur = $('#cur'); let cx = 0, cy = 0, tx = 0, ty = 0;
      addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; cur.classList.add('show'); cur.classList.toggle('on', !!e.target.closest('a,button,.node,.vn-screen,#gate')); });
      document.addEventListener('pointerleave', () => cur.classList.remove('show'));
      const mv = () => { cx += (tx - cx) * .22; cy += (ty - cy) * .22; cur.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`; requestAnimationFrame(mv); }; mv();
      document.addEventListener('pointermove', e => {
        const t = e.target.closest('[data-tilt]'); if (!t) return;
        const r = t.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        t.style.setProperty('--ry', (px * 10).toFixed(2) + 'deg'); t.style.setProperty('--rx', (-py * 8).toFixed(2) + 'deg');
        if (!t._tl) { t._tl = true; t.addEventListener('pointerleave', () => { t.style.removeProperty('--ry'); t.style.removeProperty('--rx'); }); }
      });
    }
  }

  /* ── 차례대로 짓기 ── */
  buildTop(); buildHero(); buildAbout(); buildCast(); Skill.build(); buildScene(); buildHeart(); buildMap(); buildTies(); buildPlaces(); buildPv(); buildStart(); touch();
  Gate.build();
  if (location.hash && location.hash.length > 1 && document.getElementById(location.hash.slice(1))) {
    Gate.open(true); requestAnimationFrame(() => document.getElementById(location.hash.slice(1)).scrollIntoView());
  }
})();
