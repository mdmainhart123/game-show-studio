// ⏱ Standalone timer — big editable hours/minutes, seconds count down, and a cat that walks
// to its food bowl over the length of the timer. When it gets there: two meows and dinner time.
// Drag the cat back and forth to change the time left. Keeps running if you leave the screen.
const BigTimer = { total: 0, left: 0, endAt: 0, running: false, done: false, h: 0, m: 10, sec: 0 };

// a synthesized "meow": a quick pitch rise then a long fall, through a soft filter
function tmMeow(when = 0, pitch = 1) {   // pitch < 1 = deeper meow
  if (!App.data?.settings.sound) return;
  try {
    Sfx.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const c = Sfx.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'triangle';
    [[o, 1], [o2, 2]].forEach(([osc, k]) => {
      osc.frequency.setValueAtTime(520 * k * pitch, t);
      osc.frequency.linearRampToValueAtTime(880 * k * pitch, t + 0.14);
      osc.frequency.linearRampToValueAtTime(760 * k * pitch, t + 0.3);
      osc.frequency.exponentialRampToValueAtTime(430 * k * pitch, t + 0.62);
    });
    f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(1400 * pitch, t); f.frequency.linearRampToValueAtTime(2200 * pitch, t + 0.15); f.frequency.linearRampToValueAtTime(1100 * pitch, t + 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.06);
    g.gain.setValueAtTime(0.35, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);
    const g2 = c.createGain(); g2.gain.value = 0.25;
    o.connect(f); o2.connect(g2).connect(f); f.connect(g).connect(c.destination);
    o.start(t); o2.start(t); o.stop(t + 0.7); o2.stop(t + 0.7);
  } catch (e) {}
}

App.screens.timer = (el) => {
  const T = BigTimer, s = App.data.settings;
  if (!T.total) { T.h = 0; T.m = 3; T.sec = 0; }   // every visit starts at 3:00 (unless a timer is already going)
  const catName = () => (s.tmCatName || 'CAT').toUpperCase();
  App.gameBar({ title: '⏱ Timer' });
  el.innerHTML = `
    <div class="tm">
      <div class="tm-clock" id="tmClock">
        <div class="tm-unit"><button class="tm-step" data-u="h" data-d="1" aria-label="More hours">▲</button>
          <input class="tm-num" id="tmH" inputmode="numeric" aria-label="Hours"><button class="tm-step" data-u="h" data-d="-1" aria-label="Fewer hours">▼</button><small>hours</small></div>
        <span class="tm-colon">:</span>
        <div class="tm-unit"><button class="tm-step" data-u="m" data-d="1" aria-label="More minutes">▲</button>
          <input class="tm-num" id="tmM" inputmode="numeric" aria-label="Minutes"><button class="tm-step" data-u="m" data-d="-1" aria-label="Fewer minutes">▼</button><small>minutes</small></div>
        <span class="tm-colon">:</span>
        <div class="tm-unit"><button class="tm-step" data-u="s" data-d="1" aria-label="More seconds">▲</button>
          <input class="tm-num sec" id="tmS" inputmode="numeric" aria-label="Seconds"><button class="tm-step" data-u="s" data-d="-1" aria-label="Fewer seconds">▼</button><small>seconds</small></div>
      </div>
      <div class="tm-msg" id="tmMsg"></div>
      <div class="tm-acts">
        <button class="btn xl pink" id="tmGo"></button>
        <button class="btn lg ghost" id="tmReset">↺ Reset</button>
      </div>
      <div class="tm-track" id="tmTrack">
        <div class="tm-lane"></div>
        <div class="tm-start">START</div>
        <button class="tm-bowl" id="tmBowl" title="Click to name the cat" aria-label="Name the cat">
          <svg viewBox="0 0 120 70">
            <g class="tm-kibble">
              <circle cx="34" cy="30" r="7" fill="#b5651d"/><circle cx="48" cy="24" r="7" fill="#c97a2b"/><circle cx="62" cy="27" r="7" fill="#a0522d"/>
              <circle cx="76" cy="23" r="7" fill="#c97a2b"/><circle cx="88" cy="30" r="7" fill="#b5651d"/><circle cx="55" cy="16" r="6" fill="#d98c3a"/>
              <circle cx="70" cy="15" r="6" fill="#b5651d"/><circle cx="42" cy="34" r="6" fill="#a0522d"/><circle cx="80" cy="35" r="6" fill="#d98c3a"/>
            </g>
            <path d="M8 34 H112 L100 64 Q98 68 92 68 H28 Q22 68 20 64 Z" fill="#e8475f"/>
            <rect x="4" y="30" width="112" height="9" rx="4.5" fill="#ff6b81"/>
            <text id="tmName" x="60" y="58" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="13" fill="#fff" letter-spacing="1" textLength="" lengthAdjust="spacingAndGlyphs"></text>
          </svg>
          <div class="tm-noms" id="tmNoms"></div>
        </button>
        <div class="tm-runner" id="tmRunner" role="slider" aria-label="Drag the cat to change the time left" tabindex="0">🐈</div>
      </div>
    </div>`;
  const $h = $('#tmH', el), $m = $('#tmM', el), $s = $('#tmS', el), clock = $('#tmClock', el), cat = $('#tmRunner', el), track = $('#tmTrack', el);
  const pad = n => String(n).padStart(2, '0');
  const clamp = (v, max) => Math.max(0, Math.min(max, Math.floor(+v || 0)));
  let tick, dragging = false, nomT;

  function paint() {
    const editing = !T.running && !T.total;
    clock.classList.toggle('editing', editing);
    clock.classList.toggle('running', T.running);
    let h, m, sec;
    if (editing) { h = T.h; m = T.m; sec = T.sec; }
    else { const t = Math.ceil(T.left); h = Math.floor(t / 3600); m = Math.floor(t % 3600 / 60); sec = t % 60; }
    if (document.activeElement !== $h) $h.value = pad(h);
    if (document.activeElement !== $m) $m.value = pad(m);
    if (document.activeElement !== $s) $s.value = pad(sec);
    $h.readOnly = $m.readOnly = $s.readOnly = !editing;
    clock.classList.toggle('warn', !!(T.total && !T.done && T.left <= 60));
    clock.classList.toggle('last', !!(T.total && !T.done && T.left <= 10));
    clock.classList.toggle('done', T.done);
    cat.style.setProperty('--p', T.total ? Math.min(1, 1 - T.left / T.total) : 0);
    cat.classList.toggle('moving', T.running && !dragging);
    cat.classList.toggle('eating', T.done);
    track.classList.toggle('done', T.done);
    $('#tmGo', el).innerHTML = T.done ? '🔁 Run it again' : T.running ? '⏸ Pause <kbd>Space</kbd>' : T.total ? '▶ Resume <kbd>Space</kbd>' : '▶ Start <kbd>Space</kbd>';
    $('#tmGo', el).disabled = editing && !(T.h || T.m || T.sec);
    $('#tmMsg', el).innerHTML = T.done ? '🐈 Dinner time! Time’s up!' : !T.total ? 'Tap the hours, minutes or seconds to set the timer — or drag the cat' : T.running ? '' : '⏸ Paused';
  }
  function loop() {
    if (!T.running || dragging) return;
    T.left = Math.max(0, (T.endAt - Date.now()) / 1000);
    if (T.left <= 0) finish();
    paint();
  }
  function ensureTotal() {
    if (T.total) return true;
    T.total = T.h * 3600 + T.m * 60 + T.sec; T.left = T.total;
    if (!T.total) return false;
    s.tmH = T.h; s.tmM = T.m; s.tmS = T.sec; App.save(); return true;
  }
  function start() {
    if (T.done) reset();
    if (!ensureTotal()) return;
    T.endAt = Date.now() + T.left * 1000; T.running = true; Sfx.click();
    clearInterval(tick); tick = setInterval(loop, 200); paint();
  }
  function pause() { if (!T.running) return; loop(); T.running = false; clearInterval(tick); Sfx.click(); paint(); }
  function reset() { T.running = false; T.done = false; T.total = 0; T.left = 0; clearInterval(tick); stopNoms(); paint(); }
  function finish() {
    T.running = false; T.done = true; T.left = 0; clearInterval(tick);
    tmMeow(0.15); tmMeow(0.95); confetti(2500); startNoms(); paint();
  }
  // little "nom" bubbles while the cat eats
  function startNoms() {
    stopNoms(); let k = 0;
    nomT = setInterval(() => {
      const box = $('#tmNoms', el); if (!box || !T.done) return stopNoms();
      const n = document.createElement('span'); n.className = 'tm-nom';
      n.textContent = k++ % 3 === 2 ? '😋' : 'nom';
      n.style.left = (10 + Math.random() * 60) + '%';
      box.appendChild(n); setTimeout(() => n.remove(), 1400);
    }, 550);
  }
  function stopNoms() { clearInterval(nomT); nomT = null; const box = $('#tmNoms', el); if (box) box.innerHTML = ''; }

  // drag the cat: its spot on the track sets how much time is left
  function fracFromEvent(e) {
    const r = track.getBoundingClientRect(), catW = cat.getBoundingClientRect().width, bowlW = $('.tm-bowl', el).getBoundingClientRect().width;
    const usable = r.width - bowlW - catW * 0.55;
    return Math.max(0, Math.min(1, (e.clientX - r.left - catW / 2) / usable));
  }
  function setFrac(p) {
    if (!ensureTotal()) return;
    const wasDone = T.done;
    T.left = Math.round(T.total * (1 - p));
    if (T.left <= 0) { if (!wasDone) { T.left = 0; finish(); } return; }
    if (wasDone) { T.done = false; stopNoms(); }
    if (T.running) T.endAt = Date.now() + T.left * 1000;
    paint();
  }
  cat.addEventListener('pointerdown', e => {
    e.preventDefault(); dragging = true; cat.setPointerCapture(e.pointerId); cat.classList.add('drag');
    ensureTotal(); paint();
  });
  cat.addEventListener('pointermove', e => { if (dragging) setFrac(fracFromEvent(e)); });
  const endDrag = e => {
    if (!dragging) return; dragging = false; cat.classList.remove('drag');
    try { cat.releasePointerCapture(e.pointerId); } catch (_) {}
    if (T.running && T.left > 0) T.endAt = Date.now() + T.left * 1000;
    paint();
  };
  cat.addEventListener('pointerup', endDrag); cat.addEventListener('pointercancel', endDrag);
  cat.addEventListener('keydown', e => {   // arrow keys nudge the cat by a minute
    if (!/Arrow(Left|Right)/.test(e.key) || !ensureTotal()) return;
    e.preventDefault(); e.stopPropagation();
    const left = Math.max(0, Math.min(T.total, T.left + (e.key === 'ArrowLeft' ? 60 : -60)));
    setFrac(1 - left / T.total);
  });

  const toggle = () => T.running ? pause() : start();
  $('#tmGo', el).onclick = toggle;
  $('#tmReset', el).onclick = () => { reset(); Sfx.click(); };
  $$('.tm-step[data-u]', el).forEach(b => b.onclick = () => {
    if (T.running || T.total) return;
    const u = b.dataset.u, d = +b.dataset.d;
    if (u === 'h') T.h = (T.h + d + 100) % 100; else if (u === 'm') T.m = (T.m + d + 60) % 60; else T.sec = (T.sec + d + 60) % 60;
    Sfx.click(); paint();
  });
  const commit = () => { T.h = clamp($h.value, 99); T.m = clamp($m.value, 59); T.sec = clamp($s.value, 59); paint(); };
  [$h, $m, $s].forEach(inp => {
    let before = '', fresh = false;
    inp.onfocus = () => { if (inp.readOnly) return; before = inp.value; fresh = true; inp.select(); setTimeout(() => inp.select(), 0); };
    // the first digit typed replaces what's there; after that the last two digits are kept
    inp.oninput = () => {
      let v = inp.value.replace(/\D/g, '');
      if (fresh && v.length > before.length && v.startsWith(before)) v = v.slice(before.length);
      fresh = false; inp.value = v.slice(-2);
    };
    inp.onblur = commit;
    inp.onkeydown = e => { if (e.key === 'Enter') inp.blur(); };
  });
  // the cat's name goes on the food bowl — click the bowl to change it
  function paintName() {
    const n = catName(), t = $('#tmName', el);
    t.textContent = n;
    if (n.length > 6) t.setAttribute('textLength', n.length > 11 ? 84 : 74); else t.removeAttribute('textLength');
    t.setAttribute('font-size', n.length > 12 ? 10 : n.length > 9 ? 11 : 13);
  }
  $('#tmBowl', el).onclick = () => {
    const m = Modal.open({
      title: '🐈 Name the cat',
      body: `<p style="margin:0 0 10px">The name goes on the food bowl.</p><input class="input" id="tmNameIn" maxlength="16" value="${esc(s.tmCatName || '')}" placeholder="CAT" style="font-size:24px;text-transform:uppercase">`,
      actions: [
        { label: 'Cancel', cls: 'ghost' },
        { label: 'Save name', cls: 'pink', onClick: (c, body) => { s.tmCatName = $('#tmNameIn', body).value.trim(); App.save(); paintName(); c(); if (s.tmCatName) tmMeow(0); } },
      ],
    });
    $('#tmNameIn', m.el).addEventListener('keydown', e => { if (e.key === 'Enter') $$('.actions .btn', m.el)[1].click(); });
  };
  paintName();
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); e.target.blur?.(); toggle(); }
    else if (/^r$/i.test(e.key)) reset();
  };
  document.addEventListener('keydown', onKey);
  if (T.done) startNoms();
  if (T.running) { tick = setInterval(loop, 200); loop(); } else paint();
  return () => { clearInterval(tick); stopNoms(); document.removeEventListener('keydown', onKey); };
};
