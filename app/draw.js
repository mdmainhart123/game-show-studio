// 🎨 Draw It — a Pictionary-style game. One person draws (on a whiteboard, paper or
// easel) while their team guesses. The artist sees the word privately with a quick
// "Peek" on the big screen while everyone else looks away.
const DRAW_POINTS = { easy: 100, medium: 200, hard: 300 };
const DRAW_LABEL = { easy: '🟢 Easy', medium: '🟡 Medium', hard: '🔴 Hard' };

App.screens.drawSetup = (el) => {
  const d = App.data;
  const L = GameFiles.pick('draw').filter(w => !w.sayOnly);
  const sayOnlyN = GameFiles.pick('draw').filter(w => w.sayOnly).length;
  const count = lv => L.filter(w => lv === 'mix' || w.level === lv).length;
  el.innerHTML = `
    <div class="setup">
      <h1>🎨 Draw It</h1>
      ${d.draw.length ? `
      <div class="panel">
        <p style="font-size:20px;margin:0 0 14px">One person draws, everyone else guesses before time runs out — <b>whoever guesses it draws next!</b> No letters or numbers in the drawing.</p>
        <div class="field-row">
          <label class="field"><span>How to play</span><select class="input" id="dMode">
            <option value="teams">${d.teams.length > 1 ? 'Teams (with points)' : `${esc(d.teams[0]?.name || 'Group')} (with points)`}</option>
            <option value="all" selected>No teams — everyone guesses, just for fun</option></select></label>
          <label class="field"><span>Words</span><select class="input" id="dLevel">
            ${['mix', 'easy', 'medium', 'hard'].map(lv => `<option value="${lv}">${lv === 'mix' ? '🎲 Mix of all levels' : DRAW_LABEL[lv]}${lv === 'mix' ? '' : ` (${DRAW_POINTS[lv]} pts)`} — ${count(lv)} words</option>`).join('')}</select></label>
        </div>
        <div class="field-row">
          <label class="field"><span>Time to draw</span><select class="input" id="dTime">
            ${[45, 60, 90, 120].map(s => `<option value="${s}" ${s === 60 ? 'selected' : ''}>${s} seconds</option>`).join('')}<option value="0">♾️ No time limit</option></select></label>
          <label class="field" id="dRoundsF"><span>How many drawings?</span><select class="input" id="dRounds">
            ${[5, 8, 10, 15, 20].map(n => `<option value="${n}" ${n === 10 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <div class="hint">Tip: the artist taps <b>👀 Peek</b> to see the word on the big screen while everyone else looks away.</div>
        ${sayOnlyN ? `<div class="hint">🗣️ ${sayOnlyN} words in your lists are describe-only — they play in Say It, Don't Say It instead of being drawn, so the counts here are a little lower than the full list in 📝 Questions.</div>` : ''}
      </div>
      <button class="btn xl pink" id="go">Start! ▶</button>
      <div><button class="link-btn" id="demo">🎬 Watch a demo first</button></div>`
      : `<div class="panel empty">No drawing words yet.<br><br><button class="btn yellow" id="add">📝 Add some words</button></div>`}
    </div>`;
  if (!d.draw.length) { $('#add', el).onclick = () => App.show('editor', 'draw'); return; }
  $('#demo', el).onclick = () => Demo.start('draw');
  const syncRounds = () => { $('#dRoundsF', el).style.display = $('#dMode', el).value === 'teams' ? '' : 'none'; };
  $('#dMode', el).onchange = syncRounds; syncRounds();
  $('#go', el).onclick = () => {
    const level = $('#dLevel', el).value;
    const pool = L.filter(w => level === 'mix' || w.level === level);
    if (!pool.length) { toast('No words at that level yet — pick another, or add some in 📝 Questions.', true); return; }
    Scores.resetAll();
    App.show('drawPlay', { mode: $('#dMode', el).value, level, time: +$('#dTime', el).value, rounds: +$('#dRounds', el).value });
  };
};

App.screens.drawPlay = (el, opts) => {
  const d = App.data, teamsMode = opts.mode === 'teams';
  const teams = Scores.teams();
  App.inGame = teamsMode; // the scoreboard only shows when teams are playing for points
  const drawPool = GameFiles.pick('draw').filter(w => !w.sayOnly).filter(w => opts.level === 'mix' || w.level === opts.level);
  const cycleKey = (GameFiles.chosen('draw') || 'everything') + '|' + opts.level;
  let deck = Cycles.order('draw', cycleKey, drawPool); // 🔁 unplayed words (across sessions) first
  let wi = -1, word, turn = 0, turnsDone = 0, phase, timerId, left, paused = false, peekT, peekFrom;
  // on-screen whiteboard: strokes are kept (in 0..1 board coordinates) so the drawing survives a Peek or a resize
  let strokes = [], pen = { color: '#111111', size: 1.5, erase: false }, boardRO = null, boardRaf = 0;
  // opts.rounds = how many drawings in the game. Whoever guesses a drawing draws the next one.
  const totalTurns = teamsMode ? opts.rounds : Infinity;
  const multi = teamsMode && teams.length > 1;
  const R = 52, C = 2 * Math.PI * R;
  const team = () => teams[turn % teams.length];

  App.gameBar({
    title: '🎨 Draw It',
    extra: teamsMode ? `<span class="turn-pill sm" id="dTurn"></span>` : '',
    next: () => { if (phase !== 'reveal') skipWord(); },
    nextTitle: 'Skip this word',
    pause: { toggle: () => { if (phase !== 'draw') return; paused = !paused; $('#dTimer', el)?.classList.toggle('paused', paused); $('#dBig', el)?.classList.toggle('paused', paused); }, get: () => paused },
    ...(teamsMode ? { endTitle: 'Draw It', endScreen: 'drawSetup' } : {}),
  });

  el.innerHTML = `
    <div class="dr">
      <div class="dr-top">
        <span class="pill dr-level" id="dLevel"></span>
        <span class="dr-count" id="dCount"></span>
        <div class="spacer"></div>
        <div class="timer" id="dTimer"><svg width="120" height="120"><circle cx="60" cy="60" r="${R}" stroke="rgba(255,255,255,.18)" stroke-width="12" fill="rgba(0,0,0,.25)"/>
          <circle id="dRing" cx="60" cy="60" r="${R}" stroke="#ffd23f" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0" style="transition:stroke-dashoffset .1s linear"/></svg>
          <div class="num" id="dNum"></div></div>
      </div>
      <div class="dr-card" id="dCard"></div>
      <div class="dr-msg" id="dMsg"></div>
      <div class="wh-actions dr-actions" id="dActs"></div>
    </div>`;

  const card = html => { if (!/class="wb"/.test(html)) boardOff(); $('#dCard', el).innerHTML = html; };
  const msg = html => { $('#dMsg', el).innerHTML = html; };
  const acts = (html, hs = {}) => { $('#dActs', el).innerHTML = html; Object.entries(hs).forEach(([id, fn]) => { const b = $('#' + id, el); if (b) b.onclick = fn; }); };
  const stop = () => { clearInterval(timerId); clearTimeout(peekT); };
  const showTimer = on => { $('#dTimer', el).style.visibility = on ? '' : 'hidden'; };

  function setTurnUI() {
    if (!teamsMode) return;
    const t = team(), pill = $('#dTurn');
    Scores.setActive(t.id);
    if (pill) { pill.style.setProperty('--tc', t.color); pill.textContent = `🎨 ${t.name}`; pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop'); }
  }
  function nextWord() {
    wi++;
    if (wi >= deck.length) { deck = Cycles.order('draw', cycleKey, drawPool); wi = 0; } // pool exhausted: a fresh cycle begins
    word = deck[wi];
    Cycles.commit('draw', cycleKey, word, drawPool); // 🔁 dealt for this cycle
    $('#dLevel', el).textContent = `${DRAW_LABEL[word.level] || DRAW_LABEL.easy}${teamsMode ? ` · ${DRAW_POINTS[word.level] || 100} pts` : ''}`;
    HostView.set({ game: '🎨 Draw It', meta: `${DRAW_LABEL[word.level] || ''}${teamsMode ? ` · ${team().name} is drawing` : ''}`, answer: word.word, answerLabel: 'Word to draw' });
  }

  // 1. get ready: pick an artist, they see the word privately
  function ready() {
    stop(); phase = 'ready';
    if (teamsMode && turnsDone >= totalTurns) { App.endGame('Draw It', 'drawSetup'); return; }
    setTurnUI(); nextWord(); showTimer(false);
    $('#dCount', el).textContent = teamsMode ? `Turn ${turnsDone + 1} of ${totalTurns}` : `Word ${wi + 1}`;
    card(`<div class="dr-ready">${teamsMode ? `<span class="dr-team" style="--tc:${team().color}">${esc(team().name)}</span>` : ''}
      <div class="dr-big">${multi || !teamsMode ? 'Pick an artist! ✏️' : 'Who\'s drawing? ✏️'}</div>
      <div class="dr-sub">Artist: tap <b>👀 Peek</b> to see your word — everyone else, look away!</div></div>`);
    msg('');
    acts(`<button class="btn lg ghost" id="dPeek">👀 Peek (artist only)</button><button class="btn lg pink" id="dGo">Start drawing ▶ <kbd>Space</kbd></button>`, { dPeek: peek, dGo: startDrawing });
  }
  // show the word on the big screen for a few seconds, with a warning first
  function peek() {
    if (phase === 'peek') return;
    const back = peekFrom = phase; phase = 'peek';
    let n = 3;
    const look = () => card(`<div class="dr-ready"><div class="dr-big">🙈 Everyone else — look away!</div><div class="dr-sub">Showing the word in ${n}…</div></div>`);
    look();
    const tick = () => {
      n--;
      if (n > 0) { look(); peekT = setTimeout(tick, 900); return; }
      let h = 4; // count down while the word shows
      const showWord = () => card(`<div class="dr-word">${esc(word.word)}</div><div class="dr-sub">Hiding in ${h} second${h === 1 ? '' : 's'}…</div>`);
      showWord();
      const hide = () => {
        h--;
        if (h > 0) { showWord(); peekT = setTimeout(hide, 1000); return; }
        phase = back; back === 'draw' ? drawingCard() : ready2();
      };
      peekT = setTimeout(hide, 1000);
    };
    peekT = setTimeout(tick, 900);
  }
  function ready2() { // back to the ready card without picking a new word
    card(`<div class="dr-ready">${teamsMode ? `<span class="dr-team" style="--tc:${team().color}">${esc(team().name)}</span>` : ''}
      <div class="dr-big">Got it? Start drawing! ✏️</div><div class="dr-sub">Tap <b>👀 Peek</b> again if you need another look.</div></div>`);
  }
  const COLORS = [['#111111', 'Black'], ['#e53935', 'Red'], ['#1e63d6', 'Blue'], ['#2e9d4a', 'Green'], ['#f28c18', 'Orange'], ['#8e44c9', 'Purple'], ['#8b5a2b', 'Brown']];
  const SIZES = [[1.5, 'Extra thin'], [3, 'Thin'], [6, 'Medium'], [12, 'Thick']];
  function drawingCard() {
    $('#dCard', el).classList.add('wb-on'); el.querySelector('.dr').classList.add('wb-mode'); document.body.classList.add('wb-drawing');
    card(`<div class="wb"><div class="wb-board"><canvas id="wbCanvas" aria-label="Drawing board"></canvas>
      <div class="wb-float wb-tl">
        <button class="wb-menu-btn" id="wbMenuBtn" aria-haspopup="true" aria-expanded="false"><span class="wb-cur" id="wbCur"></span> Options ▾</button>
        <div class="wb-menu" id="wbMenu" hidden>
          <div class="wb-label">Color</div>
          <div class="wb-group">${COLORS.map(([c, n]) => `<button class="wb-color" data-c="${c}" style="--c:${c}" title="${n}" aria-label="${n} pen"></button>`).join('')}</div>
          <div class="wb-label">Pen size</div>
          <div class="wb-group">${SIZES.map(([z, n]) => `<button class="wb-size" data-z="${z}" title="${n} pen" aria-label="${n} pen"><i style="--z:${Math.round(z * 1.4 + 3)}px"></i></button>`).join('')}</div>
          <div class="wb-group wb-row">
            <button class="wb-btn" id="wbErase" title="Eraser">🧽 Eraser</button>
            <button class="wb-btn" id="wbUndo" title="Undo the last line">↶ Undo</button>
            <button class="wb-btn" id="wbClear" title="Clear the whole board">🗑 Clear</button>
          </div>
          <div class="wb-label">Word</div>
          <div class="wb-group">
            <button class="wb-btn" id="wbPeek" title="Show the word to the artist again">👀 Peek</button>
            <button class="wb-btn" id="wbEnd" title="End this drawing with no points and show the word">✋ Show the word</button>
          </div>
        </div>
      </div>
      <div class="wb-float wb-tr">
        <div class="wb-tr-row">${opts.time ? `<div class="wb-clock dr-clock" id="dBig">${Math.ceil(left ?? opts.time)}</div>` : ''}
          <button class="btn green wb-got" id="dGot">✓ Got it!${teamsMode ? ` <small>+${fmt(DRAW_POINTS[word.level] || 100)}</small>` : ''}</button></div>
        <div class="wb-tr-row"><button class="wb-side" id="wbSkip" title="Swap in a new word">⏭ Skip word</button><button class="wb-side wb-stopbtn" id="wbStop" title="Stop this drawing">✋ Stop</button></div>
      </div>
      <div class="wb-stop" id="wbSkipBox" hidden><div class="wb-stop-card" id="wbSkipCard"></div></div>
      <div class="wb-stop" id="wbStopBox" hidden><div class="wb-stop-card">
        <div class="dr-big">✋ Stopped</div>
        <div class="dr-sub">No points this round.</div>
        <div class="wb-stop-btns"><button class="btn lg pink" id="wbNextTeam">${multi ? 'Next team ▶' : teamsMode ? 'Next turn ▶' : 'Next word ▶'}</button>
        <button class="btn ghost" id="wbResume">Keep drawing</button></div>
      </div></div>
    </div></div>`);
    setupBoard();
  }
  function setupBoard() {
    const cv = $('#wbCanvas', el), box = cv.parentElement, g = cv.getContext('2d');
    let rect = null, drawnTo = 0;
    const fit = () => {
      const r = box.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (!r.width || !r.height) return;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      rect = cv.getBoundingClientRect();   // keep the cached board position fresh for pen input
      redraw();
    };
    // Same renderer as the Whiteboard: smooth midpoint-quadratic curves instead of straight
    // segments. `from` is the index of the last point already inked; drawing resumes at the
    // midpoint just before it and ends with a short straight tail to the newest point, which
    // the next draw overdraws with the finished curve (same colour/width/round caps).
    const line = (st, from) => {
      const W = cv.width, H = cv.height, k = W / 1000; // pen sizes scale with the board
      g.strokeStyle = st.erase ? '#ffffff' : st.color; g.lineWidth = (st.erase ? Math.max(st.size * 3, 18) : st.size) * k;
      g.lineCap = g.lineJoin = 'round';
      const p = st.pts, n = p.length;
      if (n === 1) { g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(p[0][0] * W, p[0][1] * H, g.lineWidth / 2, 0, 7); g.fill(); return; }
      const X = i => p[i][0] * W, Y = i => p[i][1] * H;
      const MX = i => (p[i][0] + p[i + 1][0]) / 2 * W, MY = i => (p[i][1] + p[i + 1][1]) / 2 * H;
      g.beginPath();
      if (from <= 0) g.moveTo(X(0), Y(0)); else g.moveTo(MX(from - 1), MY(from - 1));
      for (let i = Math.max(1, from); i < n - 1; i++) g.quadraticCurveTo(X(i), Y(i), MX(i), MY(i));
      g.lineTo(X(n - 1), Y(n - 1));
      g.stroke();
    };
    function redraw() { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); strokes.forEach(st => line(st, 0)); }
    // Pen input, same as the Whiteboard: recover the samples browsers drop between frames
    // with getCoalescedEvents(), use the cached board rect (no layout reads while drawing),
    // and paint once per animation frame instead of once per event.
    const pos = (cx, cy) => { const r = rect || cv.getBoundingClientRect(); return [(cx - r.left) / r.width, (cy - r.top) / r.height]; };
    let cur = null;
    const flush = () => {
      boardRaf = 0;
      if (cur && cur.pts.length - 1 > drawnTo) { line(cur, drawnTo); drawnTo = cur.pts.length - 1; }
    };
    const queueDraw = () => { if (!boardRaf) boardRaf = requestAnimationFrame(flush); };
    cv.onpointerdown = e => {
      if (phase !== 'draw') return;
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      rect = cv.getBoundingClientRect();
      cur = { color: pen.color, size: pen.size, erase: pen.erase, pts: [pos(e.clientX, e.clientY)] }; strokes.push(cur); drawnTo = 0; line(cur, 0);
    };
    cv.onpointermove = e => {
      if (!cur) return; e.preventDefault();
      let evs = [e];
      if (e.getCoalescedEvents) { const c = e.getCoalescedEvents(); if (c && c.length) evs = c; }
      for (const ev of evs) cur.pts.push(pos(ev.clientX, ev.clientY));
      queueDraw();
    };
    cv.onpointerup = cv.onpointercancel = () => {
      if (boardRaf) { cancelAnimationFrame(boardRaf); boardRaf = 0; }
      if (cur && cur.pts.length - 1 > drawnTo) { line(cur, drawnTo); drawnTo = cur.pts.length - 1; }
      cur = null;
    };
    const menu = $('#wbMenu', el), mbtn = $('#wbMenuBtn', el);
    const open = on => { menu.hidden = !on; mbtn.setAttribute('aria-expanded', on); };
    const sync = () => {
      $$('.wb-color', el).forEach(b => b.classList.toggle('on', !pen.erase && b.dataset.c === pen.color));
      $$('.wb-size', el).forEach(b => b.classList.toggle('on', +b.dataset.z === pen.size));
      $('#wbErase', el).classList.toggle('on', pen.erase);
      const cur = $('#wbCur', el); cur.style.background = pen.erase ? '#fff' : pen.color; cur.textContent = pen.erase ? '🧽' : '';
    };
    sync();
    mbtn.onclick = e => { e.stopPropagation(); open(menu.hidden); };
    menu.onclick = e => e.stopPropagation();
    cv.addEventListener('pointerdown', () => open(false));
    $$('.wb-color', el).forEach(b => b.onclick = () => { pen.color = b.dataset.c; pen.erase = false; sync(); open(false); });
    $$('.wb-size', el).forEach(b => b.onclick = () => { pen.size = +b.dataset.z; sync(); open(false); });
    $('#wbErase', el).onclick = () => { pen.erase = !pen.erase; sync(); open(false); };
    $('#wbUndo', el).onclick = () => { strokes.pop(); redraw(); };
    $('#wbClear', el).onclick = () => { strokes = []; redraw(); open(false); };
    $('#wbPeek', el).onclick = () => { open(false); peek(); };
    // ⏭ Skip word: pause, new word, the artist peeks at it in a pop-up, then back to a clean board
    const skipBox = $('#wbSkipBox', el), skipCard = $('#wbSkipCard', el);
    const resume = () => { paused = false; $('#dBig', el)?.classList.remove('paused'); };
    $('#wbSkip', el).onclick = () => {
      if (phase !== 'draw') return;
      open(false); paused = true; $('#dBig', el)?.classList.add('paused');
      // nothing changes until Peek: ↩ Back returns to the same word and drawing
      skipCard.innerHTML = `<div class="dr-big">⏭ New word</div>
        <div class="dr-sub">Artist: tap <b>👀 Peek</b> to see your new word — everyone else, look away!</div>
        <div class="wb-stop-btns"><button class="btn lg pink" id="wbSkipPeek">👀 Peek</button>
        <button class="btn ghost" id="wbSkipBack">↩ Back to drawing</button></div>`;
      skipBox.hidden = false;
      $('#wbSkipBack', el).onclick = () => { skipBox.hidden = true; resume(); };
      $('#wbSkipPeek', el).onclick = () => {
        Played.mark(word); nextWord(); Sfx.click();
        const pts = $('#dGot small', el); if (pts) pts.textContent = `+${fmt(DRAW_POINTS[word.level] || 100)}`;
        strokes = []; redraw();
        let n = 4;
        const done = () => { clearTimeout(peekT); skipBox.hidden = true; strokes = []; redraw(); resume(); };
        const show = () => { skipCard.innerHTML = `<div class="dr-word">${esc(word.word)}</div><div class="dr-sub">Back to drawing in ${n}…</div>
          <div class="wb-stop-btns"><button class="btn lg pink" id="wbSkipGo">Start drawing ▶</button></div>`; $('#wbSkipGo', el).onclick = done; };
        show();
        const tick = () => {
          n--;
          if (n > 0) { show(); peekT = setTimeout(tick, 1000); return; }
          skipBox.hidden = true; strokes = []; redraw(); resume();
        };
        peekT = setTimeout(tick, 1000);
      };
    };
    const stopBox = $('#wbStopBox', el);
    $('#wbStop', el).onclick = () => { if (phase !== 'draw') return; open(false); paused = true; $('#dBig', el)?.classList.add('paused'); stopBox.hidden = false; };
    $('#wbResume', el).onclick = () => { stopBox.hidden = true; paused = false; $('#dBig', el)?.classList.remove('paused'); };
    $('#wbNextTeam', el).onclick = () => { stopBox.hidden = true; nextTeam(); };
    $('#wbEnd', el).onclick = () => { open(false); if (phase === 'draw') timeUp(true); };
    $('#dGot', el).onclick = () => (multi ? whoGuessed() : gotIt(teamsMode ? team() : null));
    boardRO?.disconnect(); boardRO = new ResizeObserver(fit); boardRO.observe(box);
    fit();
  }
  function boardOff() { if (boardRaf) { cancelAnimationFrame(boardRaf); boardRaf = 0; } boardRO?.disconnect(); boardRO = null; document.body.classList.remove('wb-drawing'); $('#dCard', el)?.classList.remove('wb-on'); el.querySelector('.dr')?.classList.remove('wb-mode'); }

  // 2. the clock runs while they draw and guess
  function startDrawing() {
    // the artist can start right away during a Peek — no need to wait out the countdown
    if (phase === 'peek' && peekFrom === 'ready') { clearTimeout(peekT); phase = 'ready'; }
    if (phase !== 'ready') return;
    phase = 'draw'; paused = false; left = opts.time;
    strokes = []; pen = { color: '#111111', size: 1.5, erase: false };
    drawingCard(); msg('');
    acts(''); // everything for drawing lives on the board: ✓ Got it! and the Options menu
    if (!opts.time) return; // ♾️ no time limit: the host taps Got it! or Options › Show the word
    showTimer(true);
    left = opts.time;
    const tb = $('#dTimer', el);
    tb.classList.remove('low', 'paused');
    let lastSec = left;
    $('#dNum', el).textContent = left; $('#dRing', el).style.strokeDashoffset = 0;
    timerId = setInterval(() => {
      if (paused || phase === 'peek') return;
      left = Math.max(0, left - 0.1);
      const s = Math.ceil(left);
      $('#dNum', el).textContent = s;
      const big = $('#dBig', el); if (big) { big.textContent = s; big.classList.toggle('low', s <= 10); }
      $('#dRing', el).style.strokeDashoffset = C * (1 - left / opts.time);
      tb.classList.toggle('low', s <= 10);
      if (s !== lastSec) { lastSec = s; if (s <= 5 && s > 0) Sfx.tick(); }
      if (left <= 0) timeUp();
    }, 100);
  }
  function skipWord() {
    if (phase !== 'draw' && phase !== 'ready') return;
    Played.mark(word);
    nextWord();
    Sfx.click();
    toast('New word — tap 👀 Peek to see it');
    if (phase === 'ready') ready2();
    else if (phase === 'draw') { strokes = []; drawingCard(); }
  }
  // Got it! — which team guessed it? They get the points and draw next.
  function whoGuessed() {
    if (phase !== 'draw') return;
    stop(); phase = 'who'; showTimer(false);
    card(`<div class="dr-big">🎉 Who guessed it?</div><div class="dr-sub">They get the points — and they draw next!</div>`);
    acts(`<div class="bq-steal">${teams.map(x => `<button class="bq-st" data-id="${x.id}" style="--tc:${x.color}">${esc(x.name)}</button>`).join('')}</div>`);
    $$('.bq-st', el).forEach(b => b.onclick = () => { phase = 'draw'; gotIt(teams.find(x => x.id === b.dataset.id)); });
  }
  function gotIt(t) {
    if (phase !== 'draw') return;
    stop(); phase = 'reveal';
    Played.mark(word);
    if (t) Scores.add(t.id, DRAW_POINTS[word.level] || 100);
    Sfx.correct(); confetti(1500);
    reveal(`<span class="msg-good">✓ Got it!</span>${t ? ` ${esc(t.name)} +${fmt(DRAW_POINTS[word.level] || 100)}` : ''}${multi ? '' : ' — whoever guessed it draws next!'}`, t);
  }
  // ✋ Stop › Next team: no points, clear the board, next team gets a new word from the same game
  function nextTeam() {
    if (phase !== 'draw') return;
    stop(); Played.mark(word); strokes = [];
    turnsDone++; turn++;
    Sfx.click();
    ready();
  }
  // 3. time's up (or Options › Show the word): no points, show the word, next team draws
  function timeUp(stopped) {
    stop(); if (!stopped) Sfx.buzz(); showTimer(false);
    Played.mark(word);
    phase = 'reveal';
    reveal(`<span class="msg-bad">${stopped ? '✋ Stopped' : "⏰ Time's up"}!</span> ${multi ? 'No points this time.' : 'Pick someone new to draw.'}`);
  }
  // next: the team that guessed (or stole) it draws; nobody = the next team in order
  function reveal(html, guesser) {
    showTimer(false);
    card(`<div class="dr-sub">The word was</div><div class="dr-word">${esc(word.word)}</div>`);
    msg(html);
    turnsDone++;
    if (guesser && multi) turn = teams.findIndex(x => x.id === guesser.id); else turn++;
    const last = teamsMode && turnsDone >= totalTurns;
    acts(`<button class="btn lg pink" id="dNext">${last ? 'Final scores 🏁' : teamsMode ? `Next: ${esc(team().name)} ▶` : 'Next word ▶'} <kbd>Space</kbd></button>`, { dNext: ready });
  }

  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code !== 'Space' && e.key !== 'Enter') return;
    e.preventDefault();
    if (phase === 'ready' || (phase === 'peek' && peekFrom === 'ready')) startDrawing();
    else if (phase === 'reveal') ready();
  };
  document.addEventListener('keydown', onKey);
  ready();
  return () => { stop(); boardOff(); document.removeEventListener('keydown', onKey); Scores.setActive(null); };
};
