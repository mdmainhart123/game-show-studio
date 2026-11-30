// ⏱ Standalone timer — big editable hours/minutes, seconds count down, and a runner that
// travels along a track to the finish line over the length of the timer.
// The timer keeps running if you leave the screen and come back.
const BigTimer = { total: 0, left: 0, endAt: 0, running: false, done: false, h: 0, m: 10 };
const TM_RUNNERS = ['🐈', '🏃', '🐢', '🐎', '🚗', '🚀', '🐌', '🦆', '🚂'];

App.screens.timer = (el) => {
  const T = BigTimer, s = App.data.settings;
  if (!s.tmCat) { s.tmCat = 1; s.tmRunner = '🐈'; }  // the cat is the default runner
  let runner = TM_RUNNERS.includes(s.tmRunner) ? s.tmRunner : TM_RUNNERS[0];
  if (!T.total) { T.h = s.tmH ?? 0; T.m = s.tmM ?? 10; }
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
        <div class="tm-unit"><span class="tm-step ghost"></span><div class="tm-num sec" id="tmS">00</div><span class="tm-step ghost"></span><small>seconds</small></div>
      </div>
      <div class="tm-msg" id="tmMsg"></div>
      <div class="tm-acts">
        <button class="btn xl pink" id="tmGo"></button>
        <button class="btn lg ghost" id="tmReset">↺ Reset</button>
        <div class="tm-presets" id="tmPresets">${[[0, 5], [0, 10], [0, 15], [0, 30], [1, 0]].map(([h, m]) => `<button class="ps-chip" data-h="${h}" data-m="${m}">${h ? h + ' hr' : m + ' min'}</button>`).join('')}</div>
      </div>
      <div class="tm-track" id="tmTrack">
        <div class="tm-lane"></div>
        <div class="tm-start">START</div>
        <div class="tm-finish" aria-hidden="true"></div>
        <button class="tm-runner" id="tmRunner" data-r="${runner}" title="Tap to change the runner">${runner}</button>
      </div>
    </div>`;
  const $h = $('#tmH', el), $m = $('#tmM', el), $s = $('#tmS', el), clock = $('#tmClock', el);
  const pad = n => String(n).padStart(2, '0');
  const clamp = (v, max) => Math.max(0, Math.min(max, Math.floor(+v || 0)));
  let tick;

  function paint() {
    const editing = !T.running && !T.total;
    clock.classList.toggle('editing', editing);
    clock.classList.toggle('running', T.running);
    let h, m, sec;
    if (editing) { h = T.h; m = T.m; sec = 0; }
    else { const t = Math.ceil(T.left); h = Math.floor(t / 3600); m = Math.floor(t % 3600 / 60); sec = t % 60; }
    if (document.activeElement !== $h) $h.value = pad(h);
    if (document.activeElement !== $m) $m.value = pad(m);
    $h.readOnly = $m.readOnly = !editing;
    $s.textContent = pad(sec);
    const warn = T.total && !T.done && T.left <= 60, last10 = T.total && !T.done && T.left <= 10;
    clock.classList.toggle('warn', !!warn); clock.classList.toggle('last', !!last10);
    clock.classList.toggle('done', T.done);
    // runner position along the track
    const frac = T.total ? Math.min(1, 1 - T.left / T.total) : 0;
    $('#tmRunner', el).style.setProperty('--p', frac);
    $('#tmRunner', el).classList.toggle('moving', T.running);
    $('#tmGo', el).innerHTML = T.done ? '🔁 Run it again' : T.running ? '⏸ Pause <kbd>Space</kbd>' : T.total ? '▶ Resume <kbd>Space</kbd>' : '▶ Start <kbd>Space</kbd>';
    $('#tmGo', el).disabled = editing && !(T.h || T.m);
    $('#tmPresets', el).hidden = !editing;
    $('#tmMsg', el).innerHTML = T.done ? '🏁 Time’s up!' : !T.total ? 'Tap the hours or minutes to set the timer' : T.running ? '' : '⏸ Paused';
  }
  function loop() {
    if (!T.running) return;
    T.left = Math.max(0, (T.endAt - Date.now()) / 1000);
    if (T.left <= 0) finish();
    paint();
  }
  function start() {
    if (T.done) { reset(); }
    if (!T.total) { T.total = T.h * 3600 + T.m * 60; T.left = T.total; if (!T.total) return; s.tmH = T.h; s.tmM = T.m; App.save(); }
    T.endAt = Date.now() + T.left * 1000; T.running = true; Sfx.click();
    clearInterval(tick); tick = setInterval(loop, 200); paint();
  }
  function pause() { if (!T.running) return; loop(); T.running = false; clearInterval(tick); Sfx.click(); paint(); }
  function reset() { T.running = false; T.done = false; T.total = 0; T.left = 0; clearInterval(tick); paint(); }
  function finish() {
    T.running = false; T.done = true; T.left = 0; clearInterval(tick);
    Sfx.fanfare(); confetti(3000);
  }
  const toggle = () => T.running ? pause() : start();
  $('#tmGo', el).onclick = toggle;
  $('#tmReset', el).onclick = () => { reset(); Sfx.click(); };
  // editing hours / minutes
  $$('.tm-step[data-u]', el).forEach(b => b.onclick = () => {
    if (T.running || T.total) return;
    const u = b.dataset.u, d = +b.dataset.d;
    if (u === 'h') T.h = (T.h + d + 100) % 100; else T.m = (T.m + d + 60) % 60;
    Sfx.click(); paint();
  });
  const commit = () => { T.h = clamp($h.value, 99); T.m = clamp($m.value, 59); paint(); };
  [$h, $m].forEach(inp => {
    let before = '', fresh = false;
    inp.onfocus = () => { if (inp.readOnly) return; before = inp.value; fresh = true; inp.select(); setTimeout(() => inp.select(), 0); };
    // the first digit typed replaces what's there; after that the last two digits are kept
    inp.oninput = () => {
      let v = inp.value.replace(/\D/g, '');
      if (fresh && v.length > before.length && v.startsWith(before)) v = v.slice(before.length);
      fresh = false; inp.value = v.slice(-2);
    };
    inp.onblur = commit;
    inp.onkeydown = e => { if (e.key === 'Enter') { inp.blur(); } };
  });
  $$('#tmPresets .ps-chip', el).forEach(b => b.onclick = () => { T.h = +b.dataset.h; T.m = +b.dataset.m; Sfx.click(); paint(); });
  $('#tmRunner', el).onclick = () => {
    runner = TM_RUNNERS[(TM_RUNNERS.indexOf(runner) + 1) % TM_RUNNERS.length];
    $('#tmRunner', el).textContent = runner; $('#tmRunner', el).dataset.r = runner; s.tmRunner = runner; App.save();
  };
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); e.target.blur?.(); toggle(); }
    else if (/^r$/i.test(e.key)) reset();
  };
  document.addEventListener('keydown', onKey);
  if (T.running) { tick = setInterval(loop, 200); loop(); } else paint();
  return () => { clearInterval(tick); document.removeEventListener('keydown', onKey); };
};
