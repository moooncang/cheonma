/* 천마신교에 납치당했다. 소개 사이트 — 움직임. 글은 data.js 에 있습니다. */
(() => {
'use strict';
const D = window.CM;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const IMG = 'assets/img/';
const INK = '#17130f';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = (k, s) => { const v = Math.sin(k * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };
function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 못 해도 그대로 둔다 */ } }
};
const body = document.body;
let opened = false;

/* ───────── 소리(합성) ───────── */
const Sound = (() => {
  let ctx = null, on = store.get('cm-sound') !== '0', armed = false;
  const ac = () => {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const noise = (c, dur) => {
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; return s;
  };
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (c, t, f0, f1, dur, peak) => {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, .004, peak, dur); o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05);
  };
  const hiss = (c, t, type, f0, f1, dur, peak, q) => {
    const n = noise(c, dur + .05), f = c.createBiquadFilter(), g = c.createGain();
    f.type = type; f.Q.value = q || .7; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, .005, peak, dur); n.connect(f).connect(g).connect(c.destination); n.start(t); n.stop(t + dur + .05);
  };
  const fx = {
    splat(c, t) { hiss(c, t, 'lowpass', 2200, 160, .32, .75); tone(c, t, 150, 46, .2, .6); },
    thud(c, t) { tone(c, t, 96, 32, .42, .85); hiss(c, t, 'lowpass', 500, 90, .12, .4); },
    tick(c, t) { hiss(c, t, 'bandpass', 2400, 1600, .05, .16, 2); },
    drip(c, t) { tone(c, t, 720, 360, .07, .1); },
    swish(c, t) { hiss(c, t, 'bandpass', 420, 3400, .3, .32, 1.4); },
    paper(c, t) { hiss(c, t, 'highpass', 3200, 2400, .09, .05); }
  };
  return {
    arm() { armed = true; },
    play(name) { if (!on || !armed) return; try { const c = ac(); if (c) fx[name](c, c.currentTime); } catch (e) { /* 소리가 안 나도 화면은 그대로 */ } },
    get on() { return on; },
    toggle() { on = !on; store.set('cm-sound', on ? '1' : '0'); return on; }
  };
})();

/* ───────── 먹물 자국 ───────── */
function makeSplat(x, y, R, seed, o) {
  const r = rng(seed), lobes = [], spikes = [], drops = [];
  const n = 9 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) lobes.push({ a: (i / n) * Math.PI * 2 + r() * .5, d: R * (.55 + r() * .42), r: R * (.26 + r() * .3) });
  const sn = 5 + Math.floor(r() * 5);
  for (let i = 0; i < sn; i++) spikes.push({ a: r() * Math.PI * 2, len: R * (1.35 + r() * 1.3), w: R * (.06 + r() * .1) });
  for (let i = 0; i < o.drops; i++) {
    drops.push({ a: r() * Math.PI * 2, dist: R * (1.35 + Math.pow(r(), 1.7) * o.spread), r: Math.max(1.1, R * (.025 + r() * r() * .16)), delay: r() * .28, tail: r() < .28 });
  }
  return { x, y, R, lobes, spikes, drops };
}
function drawSplat(ctx, s, t) {
  const e = 1 - Math.pow(1 - clamp(t / .6, 0, 1), 3);
  if (e <= 0) return;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.R * e, 0, Math.PI * 2);
  for (const l of s.lobes) {
    const cx = s.x + Math.cos(l.a) * l.d * e, cy = s.y + Math.sin(l.a) * l.d * e;
    ctx.moveTo(cx + l.r * e, cy); ctx.arc(cx, cy, l.r * e, 0, Math.PI * 2);
  }
  ctx.fill();
  for (const p of s.spikes) {
    const c = Math.cos(p.a), n = Math.sin(p.a), b = s.R * .55 * e, L = p.len * e, w = p.w * e;
    ctx.beginPath();
    ctx.moveTo(s.x + c * b - n * w, s.y + n * b + c * w);
    ctx.quadraticCurveTo(s.x + c * L * .7, s.y + n * L * .7, s.x + c * L, s.y + n * L);
    ctx.quadraticCurveTo(s.x + c * L * .7, s.y + n * L * .7, s.x + c * b + n * w, s.y + n * b - c * w);
    ctx.fill();
  }
  for (const d of s.drops) {
    const tt = clamp((t - d.delay) / .55, 0, 1);
    if (tt <= 0) continue;
    const ee = 1 - Math.pow(1 - tt, 2), c = Math.cos(d.a), n = Math.sin(d.a);
    const px = s.x + c * d.dist * ee, py = s.y + n * d.dist * ee;
    ctx.beginPath(); ctx.arc(px, py, d.r * (.55 + .45 * ee), 0, Math.PI * 2); ctx.fill();
    if (d.tail) {
      const q = d.dist * ee * .86;
      ctx.beginPath(); ctx.moveTo(px - n * d.r * .7, py + c * d.r * .7);
      ctx.lineTo(s.x + c * q, s.y + n * q); ctx.lineTo(px + n * d.r * .7, py - c * d.r * .7); ctx.fill();
    }
  }
}
function fitCanvas(cv, w, h) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/* ───────── 누른 자리에 튀는 먹물 ───────── */
const Fx = (() => {
  const cv = $('#fx'); let ctx, W = 0, H = 0, list = [], raf = 0;
  const size = () => { W = innerWidth; H = innerHeight; ctx = fitCanvas(cv, W, H); };
  function frame(now) {
    ctx.clearRect(0, 0, W, H);
    list = list.filter(s => now - s.t0 < s.life);
    for (const s of list) {
      const t = (now - s.t0) / s.life;
      ctx.globalAlpha = (1 - smooth(.4, 1, t)) * .9; ctx.fillStyle = s.color;
      drawSplat(ctx, s.shape, Math.min(1, t * 3));
    }
    ctx.globalAlpha = 1;
    raf = list.length ? requestAnimationFrame(frame) : 0;
  }
  function add(x, y, R, color) {
    if (reduce) return;
    list.push({ t0: performance.now(), life: 1500, color: color || INK, shape: makeSplat(x, y, R, (Math.random() * 1e9) | 0, { drops: 12, spread: 3.4 }) });
    if (list.length > 8) list.shift();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  size(); addEventListener('resize', size);
  return { add };
})();

/* ───────── 등줄기 붓칠 ───────── */
const Spine = (() => {
  const cv = $('#spine'), tip = $('#tip');
  let ctx, W = 0, H = 0, x0 = 0, y0 = 0, hb = 0, yEnd = 0, G = 40, base = 14, amp = 10, ready = false, headK = 0, marks = [], queued = false, lastY = 0, rot = 16;
  function measure() {
    W = innerWidth; H = innerHeight; ctx = fitCanvas(cv, W, H);
    const gate = $('#gate');
    hb = gate.offsetTop + gate.offsetHeight;
    yEnd = $('#foot').offsetTop - 26;
    G = parseFloat(getComputedStyle($('#about')).paddingLeft) * .5;
    base = W < 760 ? 8 : 15; amp = W < 760 ? 4 : 11;
    marks = $$('.sec .hd').map(e => e.getBoundingClientRect().top + scrollY + e.offsetHeight * .42);
  }
  function xAt(y) {
    const sway = Math.sin(y / 190) * amp + Math.sin(y / 71 + 1.7) * amp * .45;
    if (y <= hb) {
      const s = clamp((y - y0) / Math.max(1, hb - y0), 0, 1), e = s * s * (3 - 2 * s);
      return lerp(x0, G, e) + sway * e;
    }
    return G + sway;
  }
  function wAt(y, head) {
    let w = base * (.8 + .3 * Math.sin(y / 113 + .6) + .13 * Math.sin(y / 37));
    const a = y - y0; if (a < 110) w *= lerp(2.1, 1, a / 110);
    const b = head - y; if (b < 54) w *= lerp(.3, 1, b / 54);
    return w;
  }
  function poly(P, k) {
    ctx.beginPath();
    P.forEach((p, i) => { const x = p[0] - p[2] * k / 2; i ? ctx.lineTo(x, p[1]) : ctx.moveTo(x, p[1]); });
    for (let i = P.length - 1; i >= 0; i--) ctx.lineTo(P[i][0] + P[i][2] * k / 2, P[i][1]);
    ctx.closePath(); ctx.fill();
  }
  function draw() {
    queued = false;
    if (!ctx) return;
    const sy = scrollY;
    ctx.clearRect(0, 0, W, H);
    if (!ready) return;
    const head = lerp(y0, clamp(sy + H * .62, y0, yEnd), headK * smooth(0, H * .3, sy + (y0 > H ? H : 0)));
    const a = Math.max(y0, sy - 80), b = Math.min(head, sy + H + 80);
    if (b > a) {
      const P = [];
      for (let y = a; ; y += 5) {
        const yy = Math.min(y, b), x = xAt(yy), dx = (xAt(yy + 3) - xAt(yy - 3)) / 6;
        P.push([x, yy - sy, wAt(yy, head) * Math.min(3.4, Math.sqrt(1 + dx * dx))]);
        if (yy >= b) break;
      }
      ctx.fillStyle = 'rgba(23,19,15,.07)'; poly(P, 2);
      ctx.fillStyle = INK; poly(P, 1);
      const k0 = Math.floor(a / 210), k1 = Math.floor(b / 210);
      for (let k = k0; k <= k1; k++) {
        const yk = k * 210 + hash(k, 1) * 130;
        if (yk < y0 + 80 || yk > head - 30) continue;
        const side = hash(k, 2) > .5 ? 1 : -1, r = 1.1 + hash(k, 4) * (base * .24);
        ctx.beginPath(); ctx.arc(xAt(yk) + side * base * (1 + hash(k, 3) * 2.1), yk - sy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#b3261e';
      for (const m of marks) {
        if (m > head - 4 || m < sy - 40 || m > sy + H + 40) continue;
        const s = base * .98;
        ctx.save(); ctx.translate(xAt(m), m - sy); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#efe6d3'; ctx.fillRect(-s / 2 - 3, -s / 2 - 3, s + 6, s + 6);
        ctx.fillStyle = '#b3261e'; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
      }
      if (hb + 80 > sy) {
        ctx.globalCompositeOperation = 'destination-in';
        const g = ctx.createLinearGradient(0, hb - 240 - sy, 0, hb + 60 - sy);
        g.addColorStop(0, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    const ty = head - sy, v = sy - lastY; lastY = sy;
    rot = lerp(rot, 16 + clamp(v * .5, -16, 16), .3);
    tip.style.setProperty('--tx', xAt(head).toFixed(1) + 'px');
    tip.style.setProperty('--ty', ty.toFixed(1) + 'px');
    tip.style.setProperty('--rot', rot.toFixed(1) + 'deg');
    tip.classList.toggle('show', head < yEnd - 4 && ty > -20 && ty < H + 200);
    if (Math.abs(rot - 16) > .6) request();
  }
  function request() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  function start(px, py, instant) {
    measure(); x0 = px; y0 = py; ready = true;
    tip.classList.remove('hover', 'slam');
    if (instant || reduce) { headK = 1; draw(); return; }
    const t0 = performance.now();
    (function grow(now) { headK = smooth(0, 1, (now - t0) / 1300); draw(); if (headK < 1) requestAnimationFrame(grow); })(t0);
  }
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { measure(); request(); });
  if (window.ResizeObserver) new ResizeObserver(() => { if (ready) { measure(); request(); } }).observe($('main'));
  return { start, request };
})();

/* ───────── 글 넣기 ───────── */
const STROKE = '<svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M3 11C40 3 120 15 210 8s150-4 187 2c-40 6-110 9-190 8S50 19 3 11z"/></svg>';
const head = t => `<header class="hd" data-r><h2>${esc(t)}</h2>${STROKE}</header>`;
const leads = (arr, d0 = .1) => [].concat(arr).map((p, i) => `<p class="lead" data-r style="--d:${(d0 + i * .1).toFixed(2)}s">${esc(p)}</p>`).join('');
const C = D.chars, ORDER = Object.keys(C);
const crackLink = (cls, label) => `<a class="btn ${cls}" data-crack href="${esc(D.crack)}"${D.crack !== '#' ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a>`;

function buildTop() {
  $('.top-name').textContent = D.title;
  $('.top-nav').innerHTML = D.nav.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const b = $('.top-sound'), paint = () => { b.textContent = Sound.on ? D.sound.on : D.sound.off; b.setAttribute('aria-pressed', Sound.on); };
  b.addEventListener('click', () => { Sound.toggle(); paint(); Sound.play('tick'); });
  paint();
}
function buildHero() {
  const h = D.hero;
  $('.gate-hint span').textContent = h.hint;
  $('.gate-skip').textContent = h.skip;
  $('.splat-word').textContent = h.splat;
  $('.hero-tag').textContent = h.tag;
  $('.hero-lead').innerHTML = h.lead.map(l => `<span>${esc(l)}</span>`).join('');
  $('.hero-btns').innerHTML = crackLink('btn-red', h.play) + `<a class="btn btn-line" href="#pv">${esc(h.pv)}</a>`;
  $('.hero-scroll span').textContent = h.scroll;
  const im = $('.scroll-art img'); im.src = IMG + h.art; im.alt = h.artName;
  const pt = document.createElement('div'); pt.className = 'petals'; pt.setAttribute('aria-hidden', 'true');
  pt.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="--x:${(hash(i, 1) * 100).toFixed(1)}%;--s:${(.6 + hash(i, 2) * .9).toFixed(2)};--t:${(10 + hash(i, 3) * 10).toFixed(1)}s;--dl:${(-hash(i, 4) * 20).toFixed(1)}s;--dx:${((hash(i, 5) - .5) * 30).toFixed(0)}vw"></i>`).join('');
  $('#gate').insertBefore(pt, $('.hero'));
  $('.scroll-art figcaption').textContent = h.artName;
}
function buildAbout() {
  const a = D.about;
  $('#about .wrap').innerHTML = head(a.h) + `<div class="about-grid"><div>${leads(a.p)}</div><figure class="cover" data-r style="--d:.2s"><img class="inkin" src="${IMG}cover.jpg" alt="${esc(a.coverAlt)}" loading="lazy" width="720" height="1080"></figure></div>` + '<div class="facts">' +
    a.facts.map((f, i) => `<div class="fact" data-r style="--d:${(.1 + i * .1).toFixed(2)}s"><b><em data-count="${f.n}">0</em><small>${esc(f.u)}</small></b><span>${esc(f.l)}</span></div>`).join('') + '</div>';
}

/* ───────── 첫 장면 ───────── */
function buildScene() {
  const S = D.scene;
  $('#scene .wrap').innerHTML = head(S.h) + leads(S.p) + `
  <div class="stage" data-r tabindex="0" role="button" aria-label="${esc(S.next)}">
    <div class="stage-plaque"><img src="${IMG + S.place}" alt="${esc(S.placeName)}" width="900" height="180"></div>
    <div class="stage-pic"></div>
    <div class="stage-box"><span class="stage-who"></span><p class="stage-line" aria-live="polite"></p><span class="stage-count"></span><span class="stage-next">${esc(S.next)}</span></div>
    <div class="stage-choices"></div>
    <div class="status"></div>
    <div class="stage-foot"><span>${esc(S.after)}</span><div><button class="btn btn-line" type="button" data-again>${esc(S.again)}</button>${crackLink('btn-red', D.hero.play)}</div></div>
  </div>`;
  const st = $('.stage'), pic = $('.stage-pic'), who = $('.stage-who'), line = $('.stage-line'), cnt = $('.stage-count'), ch = $('.stage-choices'), stat = $('.status');
  let queue = [], i = -1, typing = 0, phase = 'play', curPic = '', full = '', timer = 0;
  function setPic(src, o) {
    if (!src || src === curPic) return;
    curPic = src;
    const old = $$('img,.stage-open', pic), im = new Image();
    im.alt = ''; im.src = IMG + src; if (o && o.slam) im.className = 'slam';
    pic.appendChild(im);
    requestAnimationFrame(() => requestAnimationFrame(() => im.classList.add('on')));
    old.forEach(e => { e.classList.remove('on'); e.classList.add('off'); setTimeout(() => e.remove(), 650); });
  }
  function show(step) {
    who.textContent = step.who || '';
    line.className = 'stage-line' + (step.t === 'n' ? ' nar' : '');
    if (step.pic) setPic(step.pic, step);
    if (step.slam) Sound.play('swish');
    if (step.thud) { st.classList.remove('thud'); void st.offsetWidth; st.classList.add('thud'); Sound.play('thud'); }
    clearInterval(typing); typing = 0;
    if (step.html) { line.innerHTML = step.html; return; }
    full = step.text;
    if (reduce) { line.textContent = full; return; }
    let n = 0; line.textContent = '';
    typing = setInterval(() => { n++; line.textContent = full.slice(0, n); if (n >= full.length) { clearInterval(typing); typing = 0; } }, 24);
  }
  function advance() {
    if (phase === 'ask' || phase === 'done') return;
    if (typing) { clearInterval(typing); typing = 0; line.textContent = full; return; }
    if (i >= queue.length - 1) return;
    i++; show(queue[i]); Sound.play('paper');
    cnt.textContent = phase === 'play' ? `${i + 1} / ${queue.length}` : '';
    clearTimeout(timer);
    if (i === queue.length - 1) timer = setTimeout(phase === 'play' ? ask : finish, phase === 'play' ? 700 : 1500);
  }
  function ask() {
    phase = 'ask'; st.classList.add('ask');
    setTimeout(() => ch.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 80);
    ch.innerHTML = `<p>${esc(S.pick)}</p>` + S.replies.map((r, k) => `<button class="choice" type="button" data-k="${k}" style="--d:${(.1 + k * .12).toFixed(2)}s">${esc(r.label)}</button>`).join('');
  }
  function finish() {
    phase = 'done'; st.classList.add('done'); cnt.textContent = '';
    const s = S.status;
    stat.innerHTML = `<div class="st-top" style="--d:0s"><span>${esc(s.date)}</span><span>⌛${esc(s.turn)}</span></div>
      <div style="--d:.1s">「${esc(s.place)}」</div><div class="st-div" style="--d:.2s"><i></i></div>
      <div style="--d:.3s">〔心〕${esc(s.who)} ─ ${esc(s.rel)}</div>` +
      s.rows.map((r, k) => `<div class="st-row" style="--d:${(.4 + k * .1).toFixed(1)}s"><b>${esc(r[0])}</b>${esc(r[1]).replace(/(\d+%)/g, '<em>$1</em>')}</div>`).join('') +
      `<div class="st-think" style="--d:.6s">${esc(s.think)}</div><div class="st-div" style="--d:.7s"><i></i></div>
      <div style="--d:.8s">〔緣〕${esc(s.tie[0])} ─ ${esc(s.tie[1])}</div>`;
    Sound.play('tick');
    setTimeout(() => $('.stage-foot', st).scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 80);
  }
  function reset() {
    clearTimeout(timer); clearInterval(typing); typing = 0;
    phase = 'play'; st.classList.remove('ask', 'done'); queue = S.steps.slice(); i = -1; curPic = '';
    pic.innerHTML = `<div class="stage-open"><b>${esc(S.open[0])}</b><span>${esc(S.open[1])}</span></div>`;
    ch.innerHTML = ''; stat.innerHTML = '';
    advance();
  }
  st.addEventListener('click', e => {
    if (e.target.closest('[data-again]')) { reset(); return; }
    const b = e.target.closest('.choice');
    if (b) {
      const r = S.replies[+b.dataset.k];
      st.classList.remove('ask'); phase = 'react';
      queue = [{ t: 'd', who: S.you, html: `${esc(r.text[0])}<span class="act">${esc(r.text[1])}</span>${esc(r.text[2])}` }].concat(r.react);
      i = -1; advance(); return;
    }
    if (e.target.closest('a')) return;
    advance();
  });
  st.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === st) { e.preventDefault(); advance(); } });
  reset();
}

/* ───────── 천가연의 마음 ───────── */
function buildHeart() {
  const Hh = D.heart;
  $('#heart .wrap').innerHTML = head(Hh.h) + leads(Hh.p) + `
  <div class="heart-pic" data-r style="--hum:0"><img class="on" src="${IMG + Hh.faces[0][1]}" alt="${esc(C.A.name)}" loading="lazy"><span class="hp-tag">${esc(Hh.faces[0][0])}</span></div>
  <div class="heart-grid">
    <div data-r>
      <div class="lab">${esc(Hh.stageLabel)}<small>${esc(Hh.stageHint)}</small></div>
      <div class="stages" style="--p:0">${Hh.stages.map((s, i) => `<button class="stg${i ? '' : ' on'}" type="button" data-i="${i}"><i>${i + 1}</i>${esc(s[0])}</button>`).join('')}</div>
      <div class="stage-desc"></div>
    </div>
    <div data-r style="--d:.15s">
      <div class="lab">${esc(Hh.faceLabel)}</div>
      <div class="faces">${Hh.faces.map((f, i) => `<button class="chip${i ? '' : ' on'}" type="button" data-i="${i}">${esc(f[0])}</button>`).join('')}</div>
      <div class="emo"><div class="lab">${esc(Hh.startLabel)}</div>${Hh.start.map(e => `<div class="emo-row"><span>${esc(e[0])}</span><div class="emo-bar"><i style="--w:${e[1]}%"></i></div><b>${e[1]}%</b></div>`).join('')}</div>
    </div>
  </div>`;
  const pic = $('.heart-pic'), tag = $('.hp-tag'), desc = $('.stage-desc'), stages = $('.stages');
  const setStage = k => {
    const p = k / (Hh.stages.length - 1);
    pic.style.setProperty('--hum', p.toFixed(3)); stages.style.setProperty('--p', p.toFixed(3));
    $$('.stg', stages).forEach((b, i) => { b.classList.toggle('on', i === k); b.classList.toggle('past', i < k); });
    desc.innerHTML = `<b>${esc(Hh.stages[k][0])}</b>(${k + 1}/${Hh.stages.length}) ${esc(Hh.stages[k][1])}`;
  };
  stages.addEventListener('click', e => { const b = e.target.closest('.stg'); if (!b) return; setStage(+b.dataset.i); Sound.play('tick'); });
  $('.faces').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    const f = Hh.faces[+b.dataset.i];
    $$('.chip').forEach(c => c.classList.toggle('on', c === b));
    const old = $$('img', pic), im = new Image();
    im.alt = C.A.name; im.src = IMG + f[1]; pic.insertBefore(im, tag);
    requestAnimationFrame(() => requestAnimationFrame(() => im.classList.add('on')));
    old.forEach(o => { o.classList.remove('on'); setTimeout(() => o.remove(), 750); });
    tag.textContent = f[0]; Sound.play('paper');
  });
  setStage(0);
}

/* ───────── 강호 지도 ───────── */
function buildMap() {
  const M = D.map;
  const peak = (x, y, s, o, i) => `<g class="mt" style="--d:${(.3 + i * .07).toFixed(2)}s;--o:${o}"><path transform="translate(${x} ${y}) scale(${s})" fill="url(#mg)" d="M-52 40Q-30 6-18-22q5-10 10 0Q4-4 10 4q8-12 16-30 5-9 10 1Q50 8 66 40z"/></g>`;
  const peaks = [
    [290, 668, 1.5, .9], [372, 676, 1.25, .75], [226, 676, 1.1, .65], [330, 620, .95, .5], [420, 640, .8, .45],
    [122, 590, 1.05, .6], [188, 606, .8, .45], [470, 292, .95, .8], [434, 304, .7, .5], [592, 320, .85, .75],
    [800, 462, .9, .7], [836, 470, .65, .45], [470, 96, 1.15, .55], [566, 100, 1.3, .65], [640, 108, .9, .4],
    [214, 330, .9, .45], [160, 300, .7, .35], [338, 210, .8, .35]
  ].map((p, i) => peak(p[0], p[1], p[2], p[3], i)).join('');
  const nodes = M.nodes.map((n, i) => `<g class="node" data-i="${i}" transform="translate(${n.x} ${n.y})" style="--d:${(1 + i * .11).toFixed(2)}s" tabindex="0" role="button" aria-label="${esc(n.name)}">
      <circle class="halo" r="34"/><circle class="ring" r="15"/><circle r="30" fill="transparent"/>
      <rect class="dot" x="-8" y="-8" width="16" height="16" rx="2"/>
      <text y="${n.below ? 42 : -22}">${esc(n.name)}</text></g>`).join('');
  $('#map .wrap').innerHTML = head(M.h) + leads(M.p) + `
  <div class="map-grid">
    <div class="map-box" data-r>
      <svg viewBox="0 0 1000 720" role="group" aria-label="${esc(M.h)}">
        <defs>
          <linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17130f"/><stop offset=".55" stop-color="#17130f" stop-opacity=".45"/><stop offset="1" stop-color="#17130f" stop-opacity="0"/></linearGradient>
          <linearGradient id="sg" x1="0" x2="1"><stop offset="0" stop-color="#5f8fa8" stop-opacity="0"/><stop offset="1" stop-color="#5f8fa8" stop-opacity=".3"/></linearGradient>
        </defs>
        <path class="sea" fill="url(#sg)" d="M1000 90C960 170 992 280 968 372s-28 152-70 232-78 96-130 116h232z"/>
        ${M.regions.map(r => `<text class="rg" x="${r[1]}" y="${r[2]}" text-anchor="middle">${esc(r[0])}</text>`).join('')}
        ${peaks}
        <path class="river" pathLength="1" stroke-width="5" opacity=".3" style="--d:.5s" d="M300 252c56-48 116-104 196-86s66 88 144 74 122-28 192-52 100-30 140-38"/>
        <path class="river" pathLength="1" stroke-width="9" opacity=".5" style="--d:.2s" d="M96 468c82-34 132-2 204-16s130-56 186-52 104 26 164 12 130-34 180-12 100-14 142-10"/>
        ${nodes}
      </svg>
    </div>
    <aside class="map-panel" data-r style="--d:.2s" aria-live="polite"></aside>
  </div>`;
  const panel = $('.map-panel'), els = $$('.node');
  function pick(i, quiet) {
    const n = M.nodes[i];
    els.forEach((e, k) => e.classList.toggle('on', k === i));
    panel.innerHTML = `<img class="mp-plaque" src="${IMG + n.place}" alt="" width="900" height="180"><h3>${esc(n.name)}<small>${esc(n.note)}</small></h3><div class="mp-who">` +
      n.who.map(c => `<button class="mp-row" type="button" data-c="${c}"><img src="${IMG}av/${c}.webp" alt="" width="64" height="64"><span><b>${esc(C[c].name)}</b>${esc(C[c].role)}<em>${esc(M.open)} ›</em></span></button>`).join('') + '</div>';
    if (!quiet) { panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap'); Sound.play('tick'); }
  }
  $('.map-box svg').addEventListener('click', e => { const g = e.target.closest('.node'); if (g) pick(+g.dataset.i); });
  $('.map-box svg').addEventListener('keydown', e => { const g = e.target.closest('.node'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+g.dataset.i); } });
  panel.addEventListener('click', e => { const b = e.target.closest('.mp-row'); if (b) Modal.open(b.dataset.c); });
  pick(0, true);
}

/* ───────── 등장인물 ───────── */
function buildCast() {
  const K = D.cast;
  $('#cast .wrap').innerHTML = head(K.h) + leads(K.p) + K.groups.map(g => `
    <h3 class="cast-group" data-r>${esc(g[0])}<small>${g[1].length}${esc(K.count)}</small></h3>
    <div class="cast-grid">${g[1].map((c, i) => `<div class="card-wrap" data-r style="--d:${(i % 4 * .09).toFixed(2)}s;--tilt:${i % 2 ? 2 : -2}deg"><button class="card" type="button" data-c="${c}" style="--c:${C[c].color}"><img src="${IMG}card/${c}.webp" alt="${esc(C[c].name)} · ${esc(C[c].role)}" loading="lazy" width="960" height="662"></button></div>`).join('')}</div>`).join('');
  const sec = $('#cast');
  sec.addEventListener('click', e => { const b = e.target.closest('.card'); if (b) Modal.open(b.dataset.c); });
  if (fine && !reduce) {
    sec.addEventListener('pointermove', e => {
      const b = e.target.closest('.card'); if (!b) return;
      const r = b.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      b.style.setProperty('--ry', ((px - .5) * 14).toFixed(2) + 'deg'); b.style.setProperty('--rx', ((.5 - py) * 12).toFixed(2) + 'deg');
      b.style.setProperty('--gx', (px * 100).toFixed(0) + '%'); b.style.setProperty('--gy', (py * 100).toFixed(0) + '%');
    });
    sec.addEventListener('pointerout', e => { const b = e.target.closest('.card'); if (b && !b.contains(e.relatedTarget)) { b.style.setProperty('--rx', '0deg'); b.style.setProperty('--ry', '0deg'); } });
  }
}

const Modal = (() => {
  const m = $('#modal'), K = D.cast; let cur = '';
  function fill(code) {
    cur = code;
    const c = C[code], i = ORDER.indexOf(code), prev = ORDER[(i + ORDER.length - 1) % ORDER.length], next = ORDER[(i + 1) % ORDER.length];
    const thumbs = [[K.artLabel, `art/${code}.webp`]].concat([23, 25, 27].map((n, k) => [c.scenes[k], `scene/${code}_${n}.webp`]));
    m.innerHTML = `<div class="m-panel" style="--c:${c.color}" role="dialog" aria-modal="true" aria-label="${esc(c.name)}">
      <button class="m-close" type="button" aria-label="${esc(K.close)}">×</button>
      <div class="m-art"><img class="inkin in" src="${IMG}art/${code}.webp" alt="${esc(c.name)}"><i class="m-bar"></i><span class="m-cap">${esc(K.artLabel)}</span></div>
      <div class="m-info">
        <div class="m-role" style="--d:.08s">${esc(c.role)} · ${esc(c.base)}</div>
        <h3 class="m-name" style="--d:.14s">${esc(c.name)}<small>${esc(c.info)}</small></h3>
        <p class="m-desc" style="--d:.2s">${esc(c.desc)}</p>
        <div class="m-quote" style="--d:.26s"><small>${esc(K.quoteLabel)}</small>“${esc(c.quote)}”</div>
        <button class="btn m-skill" type="button" style="--d:.32s">${esc(K.skillBtn)} · <b>${esc(c.skill)}</b></button>
        <div class="m-lab" style="--d:.38s">${esc(K.sceneLabel)}</div>
        <div class="m-scenes" style="--d:.42s">${thumbs.map((t, k) => `<button class="m-sc${k ? '' : ' on'}" type="button" data-src="${t[1]}" data-cap="${esc(t[0])}"><img src="${IMG + t[1]}" alt="" loading="lazy"><span>${esc(t[0])}</span></button>`).join('')}</div>
        <div class="m-nav" style="--d:.48s"><button type="button" data-go="${prev}">‹ ${esc(C[prev].name)}</button><button type="button" data-go="${next}">${esc(C[next].name)} ›</button></div>
      </div></div>`;
  }
  function open(code) {
    fill(code); m.hidden = false; body.classList.add('modal-open');
    requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('on')));
    Sound.play('paper');
  }
  function close() { m.classList.remove('on'); body.classList.remove('modal-open'); setTimeout(() => { if (!m.classList.contains('on')) { m.hidden = true; m.innerHTML = ''; } }, 380); }
  m.addEventListener('click', e => {
    if (e.target === m || e.target.closest('.m-close')) { close(); return; }
    const go = e.target.closest('[data-go]'); if (go) { fill(go.dataset.go); Sound.play('paper'); return; }
    if (e.target.closest('.m-skill')) { Skill.open(cur, e); return; }
    const sc = e.target.closest('.m-sc');
    if (sc) {
      $$('.m-sc', m).forEach(b => b.classList.toggle('on', b === sc));
      const art = $('.m-art', m), old = $('img', art), im = new Image();
      im.className = 'inkin in'; im.alt = C[cur].name; im.src = IMG + sc.dataset.src;
      art.replaceChild(im, old); $('.m-cap', m).textContent = sc.dataset.cap; Sound.play('tick');
    }
  });
  return { open, close, get shown() { return !m.hidden; } };
})();

const Skill = (() => {
  const s = $('#skillfx'); let t1 = 0;
  function open(code, e) {
    const c = C[code];
    s.style.setProperty('--ox', (e ? e.clientX : innerWidth / 2) + 'px'); s.style.setProperty('--oy', (e ? e.clientY : innerHeight / 2) + 'px'); s.style.setProperty('--c', c.color);
    s.innerHTML = `<img class="sk-img" src="${IMG}skill/${code}.webp" alt="${esc(c.name)} ${esc(c.skill)}"><div class="sk-rays"></div><div class="sk-shade"></div><div class="sk-flash"></div>
      <div class="sk-name" aria-label="${esc(c.skill)}">${Array.from(c.skill).map((x, i) => x === ' ' ? '<i class="sp"></i>' : `<i style="--i:${i}">${esc(x)}</i>`).join('')}</div>
      <div class="sk-who"><b>${esc(c.name)}</b><span>${esc(c.role)} · ${esc(D.cast.skillClose)}</span></div>`;
    s.classList.toggle('long', Array.from(c.skill).length > 5);
    s.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('on')));
    Sound.play('swish'); clearTimeout(t1); t1 = setTimeout(() => Sound.play('thud'), 330);
  }
  function close() { s.classList.remove('on'); setTimeout(() => { if (!s.classList.contains('on')) { s.hidden = true; s.innerHTML = ''; } }, 580); }
  s.addEventListener('click', close);
  return { open, close, get shown() { return !s.hidden; } };
})();

/* ───────── 관계 · 배경 · 영상 · 시작 ───────── */
function buildTies() {
  const T = D.ties;
  $('#ties .wrap').innerHTML = head(T.h) + leads(T.p) + '<div class="ties">' + T.list.map((t, i) => `
    <div class="tie" data-r style="--d:${(i % 2 * .12).toFixed(2)}s">
      <div class="tie-who"><svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 10C60 2 110 18 150 10S240 2 296 10"/></svg>
      ${t.who.map(c => `<button class="tie-p" type="button" data-c="${c}" style="--c:${C[c].color}"><img src="${IMG}av/${c}.webp" alt="" loading="lazy" width="72" height="72">${esc(C[c].name)}</button>`).join('')}</div>
      <p>${esc(t.text)}</p>
    </div>`).join('') + '</div>';
  $('.ties').addEventListener('click', e => { const b = e.target.closest('.tie-p'); if (b) Modal.open(b.dataset.c); });
}
function buildPlaces() {
  const P = D.places;
  $('#places .wrap').innerHTML = head(P.h) + leads(P.p);
  const box = document.createElement('div'); box.className = 'plq'; box.setAttribute('data-r', '');
  box.innerHTML = P.rows.map(r => `<div class="plq-row"><div class="plq-track">${r.concat(r).map((c, i) => `<img src="${IMG}place/${c}.webp" alt="${i < r.length ? esc(P.names[c] || c) : ''}" loading="lazy" width="900" height="180">`).join('')}</div></div>`).join('');
  $('#places').appendChild(box);
  const tracks = $$('.plq-track', box).map((el, i) => ({ el, dir: i % 2 ? 1 : -1, off: i * 137, half: 1 }));
  let boost = 0, last = 0, lastY = scrollY, run = false, raf = 0;
  const measure = () => tracks.forEach(t => { t.half = (t.el.scrollWidth + (parseFloat(getComputedStyle(t.el).columnGap) || 0)) / 2; });
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    boost *= Math.pow(.04, dt);
    for (const t of tracks) {
      t.off = (t.off + (28 + boost) * dt) % t.half;
      t.el.style.transform = `translate3d(${(t.dir < 0 ? -t.off : t.off - t.half).toFixed(1)}px,0,0)`;
    }
    raf = run ? requestAnimationFrame(loop) : 0;
  }
  addEventListener('scroll', () => { const y = scrollY; boost = Math.min(900, boost + Math.abs(y - lastY) * 2.2); lastY = y; }, { passive: true });
  addEventListener('resize', measure);
  new IntersectionObserver(es => { run = es[0].isIntersecting && !reduce; if (run && !raf) { measure(); last = performance.now(); raf = requestAnimationFrame(loop); } }, { rootMargin: '120px' }).observe(box);
  measure();
}
function buildPv() {
  const P = D.pv;
  $('#pv .wrap').innerHTML = head(P.h) + leads(P.p) + `<div class="pv-frame" data-r><video src="${esc(P.src)}" poster="${esc(P.poster)}" preload="none" playsinline></video><button class="pv-play" type="button" aria-label="${esc(P.play)}"><i></i></button></div>`;
  const f = $('.pv-frame'), v = $('video', f);
  $('.pv-play', f).addEventListener('click', () => { f.classList.add('playing'); v.controls = true; const p = v.play(); if (p && p.catch) p.catch(() => {}); });
  v.addEventListener('ended', () => { f.classList.remove('playing'); v.controls = false; });
}
function buildStart() {
  const S = D.start, F = D.foot;
  $('#start .wrap').innerHTML = head(S.h) + `<div class="fin" data-r><i class="fin-moon"></i><img class="fin-logo" src="${IMG}logo.webp" alt="${esc(D.title)}" loading="lazy" width="1000" height="582">
    <div><h3>${esc(S.name)}</h3>${S.p.map(p => `<p>${esc(p)}</p>`).join('')}${crackLink('btn-red', S.play)}</div></div>`;
  $('#foot').innerHTML = `<div class="wrap"><b>${esc(D.title)} · ${esc(F.by)}</b>${F.lines.map(l => `<div>${esc(l)}</div>`).join('')}<a href="${esc(F.gugak)}" target="_blank" rel="noopener">${esc(F.gugakLabel)}</a></div>`;
}

/* ───────── 입장 ───────── */
const Gate = (() => {
  const gate = $('#gate'), cv = $('#blot'), tip = $('#tip');
  let ctx, W = 0, H = 0, shape = null;
  function size() { W = gate.offsetWidth; H = gate.offsetHeight; ctx = fitCanvas(cv, W, H); if (shape) paint(1); }
  function paint(t) {
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = INK;
    ctx.shadowColor = 'rgba(23,19,15,.45)'; ctx.shadowBlur = shape.R * .2;
    drawSplat(ctx, shape, t); ctx.shadowBlur = 0;
  }
  function place(x, y) { tip.style.setProperty('--tx', x + 'px'); tip.style.setProperty('--ty', y + 'px'); }
  function open(cx, cy, instant) {
    if (opened) return;
    opened = true; Sound.arm(); size();
    const r = gate.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
    shape = makeSplat(x, y, clamp(Math.min(W, innerHeight) * .1, 40, 108), 20261216, { drops: 56, spread: 5.2 });
    if (instant || reduce) {
      paint(1); body.classList.remove('locked'); body.classList.add('open', 'noanim');
      Spine.start(cx, cy + scrollY, true); return;
    }
    gate.style.setProperty('--sx', x + 'px'); gate.style.setProperty('--sy', y + 'px');
    place(cx, cy); tip.classList.remove('hover'); tip.classList.add('show', 'slam');
    body.classList.add('opening');
    setTimeout(() => {
      Sound.play('splat');
      const t0 = performance.now();
      (function grow(now) { const t = clamp((now - t0) / 620, 0, 1); paint(t); if (t < 1) requestAnimationFrame(grow); })(t0);
    }, 140);
    setTimeout(() => { Sound.play('swish'); }, 520);
    setTimeout(() => { Sound.play('thud'); body.classList.add('shake'); setTimeout(() => body.classList.remove('shake'), 400); }, 1900);
    setTimeout(() => { body.classList.remove('locked'); body.classList.add('open'); Spine.start(cx, cy + scrollY); }, 2050);
    setTimeout(() => body.classList.remove('opening'), 2700);
  }
  gate.addEventListener('pointerdown', e => {
    if (opened || e.button > 0) return;
    if (e.target.closest('.gate-skip')) return;
    open(e.clientX, e.clientY);
  });
  $('.gate-skip').addEventListener('click', () => open(innerWidth * .5, innerHeight * .56, true));
  addEventListener('keydown', e => { if (!opened && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(innerWidth * .5, innerHeight * .56); } });
  if (fine) gate.addEventListener('pointermove', e => { if (opened) return; place(e.clientX, e.clientY); tip.classList.add('show', 'hover'); });
  addEventListener('resize', size);
  size();
  return { open };
})();

/* ───────── 나타나기 · 숫자 · 위쪽 줄 ───────── */
function countUp(el) {
  const to = +el.dataset.count;
  if (reduce) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 1300;
  (function step(now) { const t = clamp((now - t0) / dur, 0, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - t, 3))); if (t < 1) requestAnimationFrame(step); })(t0);
}
function watch() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    $$('[data-count]', e.target).forEach(countUp);
  }), { threshold: .12, rootMargin: '0px 0px -7% 0px' });
  $$('[data-r]').forEach(n => io.observe(n));
  const links = $$('.top-nav a');
  const nav = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(a => { const on = a.getAttribute('href') === '#' + e.target.id; a.classList.toggle('on', on); if (on && a.scrollIntoView && innerWidth < 900) a.parentNode.scrollLeft = a.offsetLeft - 40; });
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section').forEach(s => nav.observe(s));
}
let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

/* ───────── 시작 ───────── */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
buildTop(); buildHero(); buildAbout(); buildScene(); buildHeart(); buildMap(); buildCast(); buildTies(); buildPlaces(); buildPv(); buildStart();
watch();

document.addEventListener('click', e => {
  const a = e.target.closest('[data-crack]');
  if (a && D.crack === '#') { e.preventDefault(); toast(D.crackWait); }
});
document.addEventListener('pointerdown', e => {
  if (!body.classList.contains('open')) return;
  const dark = e.target.closest('.stage,.map-panel,.fin,#skillfx,.m-art,.pv-frame,#modal');
  Fx.add(e.clientX, e.clientY, 6 + Math.random() * 8, dark ? 'rgba(216,189,124,.9)' : INK);
  if (!e.target.closest('a,button,.stage,.node,video')) Sound.play('drip');
});
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (Skill.shown) Skill.close(); else if (Modal.shown) Modal.close();
});

const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
if (target && target.id !== 'gate') {
  Gate.open(innerWidth * .5, innerHeight * .56, true);
  setTimeout(() => target.scrollIntoView(), 80);
} else {
  scrollTo(0, 0);
}
})();
