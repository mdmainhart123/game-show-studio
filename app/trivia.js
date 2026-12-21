// ⚡ Trivia Blitz — multiple choice with timer, host awards teams.
const NEXT_DELAY = 15; // seconds the answer stays up before the next question appears
// Counts down inside the Next button ("Next question ▶ 15"); the small ⏸ Stay button stops it.
// Returns the interval id so the screen can clear it.
function countdownButton(el, label, fire) {
  let n = NEXT_DELAY;
  const btn = () => $('.cd-btn', el);
  const paint = () => { const b = btn(); if (b) b.innerHTML = `${label} <span class="cd">${n}</span>`; };
  paint();
  const id = setInterval(() => { n--; if (n <= 0) { clearInterval(id); fire(); } else paint(); }, 1000);
  const st = $('#stay', el);
  if (st) st.onclick = () => { clearInterval(id); const b = btn(); if (b) b.innerHTML = label; st.remove(); };
  return id;
}
// ---- quiz-show presentation helpers (shared by both play styles) ----
const QZ_SHAPES = ['▲', '◆', '●', '■'];
const QZ_READ_MS = 3800; // the question shows on its own for a few seconds before the answers appear
// 3 · 2 · 1 countdown with a spinning shape, then the "Quiz" badge, then go()
function quizIntro(el, total, done) {
  const ov = document.createElement('div');
  ov.className = 'qz-intro';
  el.appendChild(ov);
  const steps = [['3', 'sq'], ['2', 'dia'], ['1', 'sq']];
  const quick = typeof Demo !== 'undefined' && Demo.running;
  let i = 0;
  const next = () => {
    if (!ov.isConnected) return;
    if (i < steps.length) {
      const [n, s] = steps[i++];
      ov.innerHTML = `<div class="qz-shape ${s}"><span>${n}</span></div>`;
      Sfx.qzCount(i);
      setTimeout(next, quick ? 450 : 900);
    } else {
      ov.innerHTML = `<div class="qz-badge"><div class="qz-logo">${QZ_SHAPES.map((s, k) => `<i class="s${k}">${s}</i>`).join('')}</div><div class="qz-word">Quiz</div><div class="qz-count">${total} questions</div></div>`;
      Sfx.whoosh();
      setTimeout(() => { ov.classList.add('out'); setTimeout(() => { ov.remove(); done(); }, 350); }, quick ? 600 : 1300);
    }
  };
  next();
}
// The question alone with a filling bar, then the answer layout appears (calls ready()).
function quizRead(el, ready) {
  const w = $('.tq-wrap', el); if (!w) return ready();
  const ms = typeof Demo !== 'undefined' && Demo.running ? 900 : QZ_READ_MS;
  w.classList.add('reading');
  w.style.setProperty('--read', ms + 'ms');
  Sfx.qzQuestion();
  const t = setTimeout(() => { if (!w.isConnected) return; w.classList.remove('reading'); Sfx.whoosh(); ready(); }, ms);
  return () => clearTimeout(t);
}
// Big "Correct / Incorrect" banner over the answers
function quizResult(el, ok, sub) {
  const w = $('.tq-wrap', el); if (!w) return;
  $('.qz-result', w)?.remove();
  const r = document.createElement('div');
  r.className = 'qz-result ' + (ok ? 'ok' : 'bad');
  r.innerHTML = `<div class="qz-rbox"><b>${ok ? 'Correct' : 'Incorrect'}</b><i>${ok ? '✓' : '✕'}</i>${sub ? `<small>${sub}</small>` : ''}</div>`;
  w.appendChild(r);
  setTimeout(() => r.classList.add('out'), 1500);
  setTimeout(() => r.remove(), 1900);
}
function quizLayout({ q, idx, count, order, turns, R, C }) {
  return `
      <div class="tq-wrap kq">
        <div class="tq-top">
          <span class="pill qz-cat">${esc(q.category || 'General')}</span>
          <span class="qz-num">${idx + 1} / ${count}</span>
          <div class="spacer"></div>
          ${turns ? '<span class="turn-pill" id="turnPill"></span>' : ''}
        </div>
        <div class="tq-card">${esc(q.question)}</div>
        <div class="qz-mid">
          <div class="timer qz-timer" id="timer"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" stroke="rgba(255,255,255,.18)" stroke-width="10" fill="#46178f"/>
            <circle id="ring" cx="60" cy="60" r="${R}" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0" style="transition:stroke-dashoffset .1s linear"/></svg>
            <div class="num" id="tnum">${q.time || 20}</div></div>
          <div class="qz-art"><span>${['❓', '💡', '🧠', '⭐', '🎯'][idx % 5]}</span></div>
          <div class="qz-side" id="qzSide"></div>
        </div>
        <div class="qz-readbar"><i></i></div>
        <div class="answers ${turns ? 'turns' : ''}" id="answers" style="${order.length <= 2 ? 'grid-template-columns:1fr 1fr' : ''}">
          ${order.map((a, i) => `<${turns ? 'button' : 'div'} class="ans a${i} ${a === q.answer ? 'right' : 'wrong'}" data-i="${i}" title="Key ${'ABCD'[i]}"><div class="shape"><span>${QZ_SHAPES[i]}</span></div><div class="atext">${esc(a)}${turns ? '<div class="who"></div>' : ''}</div></${turns ? 'button' : 'div'}>`).join('')}
        </div>
        <div class="award" id="award">${turns ? '<span class="lbl" id="tstatus"></span><div class="spacer"></div><span id="tbtns"></span>' : ''}</div>
      </div>`;
}

App.screens.triviaSetup = (el) => {
  const d = App.data, L = GameFiles.pick('trivia');
  const cats = [...new Set(L.map(q => q.category || 'General'))].sort((a, b) => a.localeCompare(b));
  el.innerHTML = `
    <div class="setup">
      <h1>⚡ Trivia Blitz</h1>
      ${d.trivia.length ? `
      <div class="panel">
        <label class="field"><span>Category</span>
          <select class="input" id="cat"><option value="">🎲 All categories (${L.length}${L.some(q => q.played) ? ` · ${L.filter(q => !q.played).length} left` : ''})</option>
          ${cats.map(c => `<option value="${esc(c)}">${esc(Played.label(c, L.filter(q => (q.category || 'General') === c)))}</option>`).join('')}</select></label>
        ${d.trivia.some(q => q.played) ? `<div class="played-note">✓ = every question in that category has been played. New games use unplayed questions first. <button class="link-btn sm" id="resetPlayed">Reset played marks</button></div>` : ''}
        <label class="field"><span>How many questions?</span>
          <select class="input" id="num">${[5, 10, 15, 20, 30].map(n => `<option value="${n}" ${n === 10 ? 'selected' : ''}>${n}</option>`).join('')}<option value="9999">All of them</option></select></label>
        <div class="field"><span>Play style</span>
          <div class="mode-pick">
            <button class="mode ${d.settings.triviaMode !== 'all' ? 'on' : ''}" data-m="turns"><b>🎯 Take turns</b><small>One team at a time. Tap their answer: right = +${d.settings.triviaPoints}; wrong = ${({ none: 'no penalty', half: '−' + Math.round(d.settings.triviaPoints / 20) * 10, full: '−' + d.settings.triviaPoints })[d.settings.triviaPenalty] || 'no penalty'} and the next team tries. Each new question goes to the next team in order. With one team, everyone answers together.</small></button>
            <button class="mode ${d.settings.triviaMode === 'all' ? 'on' : ''}" data-m="all"><b>👥 Everyone answers</b><small>All teams answer at once. Reveal, then tick every team that got it right.</small></button>
          </div></div>
        <div class="hint">Points per question: ${d.settings.triviaPoints} (change in ☰ Menu → Settings). Scores reset to 0 after each game.</div>
      </div>
      <button class="btn xl pink" id="go">Start! ▶</button>
      <div><button class="link-btn" id="demo">🎬 Watch a demo first</button></div>`
      : `<div class="panel empty">No trivia questions yet.<br><br><button class="btn yellow" id="add">📝 Add some questions</button></div>`}
    </div>`;
  if (!d.trivia.length) { $('#add', el).onclick = () => App.show('editor', 'trivia'); return; }
  $$('.mode', el).forEach(b => b.onclick = () => {
    d.settings.triviaMode = b.dataset.m; App.save();
    $$('.mode', el).forEach(x => x.classList.toggle('on', x === b));
  });
  $('#demo', el).onclick = () => Demo.start('trivia');
  if ($('#resetPlayed', el)) $('#resetPlayed', el).onclick = async () => {
    if (await confirmBox('Clear all the "played" marks so every trivia category shows as fresh again?', 'Reset marks')) { Played.reset(d.trivia); App.show('triviaSetup'); toast('Played marks cleared ✓'); }
  };
  $('#go', el).onclick = () => {
    const cat = $('#cat', el).value;
    Scores.resetAll(); // every new game starts at 0
    // 🔁 no-repeat cycle: deal from this category's remaining questions (across sessions)
    const chosen = Cycles.draw('trivia', (GameFiles.chosen('trivia') || 'everything') + '|' + (cat || 'all categories'),
      L.filter(q => !cat || (q.category || 'General') === cat), +$('#num', el).value);
    App.playedTrivia = new Set(chosen.map(q => q.id)); // the Final Round picks a question not used here
    App.show(d.settings.triviaMode === 'all' ? 'triviaPlay' : 'triviaTurns', chosen);
  };
};

App.screens.triviaPlay = (el, questions) => {
  App.inGame = true;
  const d = App.data;
  // records[i] = { order, pts, teams:Set } once a question has been revealed
  const records = [];
  let idx = -1, phase, timeLeft, total, timerId, paused, picked, pts, order, stopRead = () => {};
  const R = 50, C = 2 * Math.PI * R;
  const solo = Scores.teams().length === 1; // Group / one team: no "who got it right?" — tap the group's answer
  document.body.classList.add('kq-on');
  App.gameBar({
    pause: { toggle: () => { if (phase !== 'q') return; paused = !paused; $('#timer', el)?.classList.toggle('paused', paused); }, get: () => paused },
    back: () => { if (phase === 'r') applyAward(true); go(idx - 1); },
    next: () => { if (phase === 'r') applyAward(true); go(idx + 1); },
    endTitle: 'Trivia Blitz', endScreen: 'triviaSetup',
    title: '⚡ Trivia Blitz', backTitle: 'Previous question', nextTitle: 'Next question',
  });

  let countT;
  function go(i) {
    clearInterval(timerId); clearInterval(countT); stopRead && stopRead();
    if (App.current !== 'triviaPlay' || i < 0) return;
    if (i >= questions.length) { App.endGame('Trivia Blitz', 'triviaSetup'); return; }
    idx = i;
    App.setNavEnabled(idx > 0, true);
    const q = questions[idx];
    Played.mark(q);
    HostView.set({ game: '⚡ Trivia Blitz', meta: `${q.category || 'General'} · Question ${idx + 1} of ${questions.length}`, prompt: q.question, answer: q.answer });
    const rec = records[idx];
    order = rec ? rec.order : shuffle([q.answer, ...q.wrong]);
    total = timeLeft = q.time || 20;
    phase = 'q'; paused = false; picked = new Set(rec ? rec.teams : []);
    el.innerHTML = quizLayout({ q, idx, count: questions.length, order, turns: false, R, C });
    $('#award', el).innerHTML = `<span class="lbl">${solo ? 'What\'s the group\'s answer? <span class="hint">Tap it to lock it in.</span>' : 'Lock in your answers! <span class="hint">Tap any answer (or Reveal) to show the right one.</span>'}</span><div class="spacer"></div>
          <button class="btn lg yellow" id="reveal">Reveal answer <kbd>Space</kbd></button>`;
    if (rec) { // revisiting: show the answer and the saved picks, no timer
      $('#timer', el).style.visibility = 'hidden';
      reveal(true);
      return;
    }
    $('#reveal', el).onclick = () => reveal();
    // tapping any answer also reveals it (then tick the teams that got it right)
    // one team / Group: the answer tapped IS the group's answer — points go to the group automatically
    $$('.ans', el).forEach(b => b.onclick = () => { if (phase === 'q') reveal(false, solo ? +b.dataset.i : undefined); });
    phase = 'reading';
    stopRead = quizRead(el, () => { phase = 'q'; startClock(); });
  }
  function startClock() {
    let lastSec = timeLeft;
    timerId = setInterval(() => {
      if (paused) return;
      timeLeft = Math.max(0, timeLeft - 0.1);
      const s = Math.ceil(timeLeft);
      $('#tnum').textContent = s;
      $('#ring').style.strokeDashoffset = C * (1 - timeLeft / total);
      $('#timer').classList.toggle('low', s <= 5);
      if (s !== lastSec) { lastSec = s; if (s <= 5 && s > 0) Sfx.tick(); }
      if (timeLeft <= 0) { Sfx.gong(); reveal(); }
    }, 100);
  }

  function reveal(revisit, chosen) {
    if (phase !== 'q') return;
    clearInterval(timerId);
    phase = 'r';
    if (revisit) pts = records[idx].pts;
    else {
      const bonus = d.settings.speedBonus ? 1 + 0.5 * (timeLeft / total) : 1;
      pts = Math.round((d.settings.triviaPoints * bonus) / 10) * 10;
      records[idx] = { order, pts, teams: new Set() };
      Sfx.reveal();
    }
    $('#answers', el).classList.add('revealed');
    $$('.ans', el).forEach(b => App[b.classList.contains('right') ? 'glow' : 'settle'](b)); // ✨ Batch 2 glow / settle
    const teams = Scores.teams();
    const last = idx + 1 >= questions.length;
    if (solo) {
      const g = teams[0];
      if (!revisit) {
        const right = chosen != null && order[chosen] === questions[idx].answer;
        picked = new Set(right ? [g.id] : []);
        syncAward(); // the group's score updates right away
        if (chosen != null) { quizResult(el, right, right ? `${esc(g.name)} +${fmt(pts)}` : esc(g.name)); if (!right) Sfx.wrong(); }
      }
      const got = picked.has(g.id);
      const label = last ? 'Final scores 🏁' : 'Next question ▶';
      $('#award', el).innerHTML = `
        <span class="lbl">${got ? `<span class="msg-good">✓ Correct!</span> ${esc(g.name)} +${fmt(pts)}` : chosen == null && !revisit ? 'No answer — no points' : `<span class="msg-bad">✗ Not this time</span>`}</span>
        <div class="spacer"></div>
        ${revisit ? '' : '<button class="btn sm ghost" id="stay" title="Stop the countdown">Stay here</button>'}
        <button class="btn lg pink cd-btn" id="nextBtn">${label}</button>`;
      if (!revisit) countT = countdownButton(el, label, () => $('#nextBtn', el)?.click());
      $('#nextBtn', el).onclick = () => { clearInterval(countT); if (phase !== 'r') return; applyAward(true); if (got && !revisit) Sfx.correct(); go(idx + 1); };
      return;
    }
    $('#award', el).innerHTML = `
      <span class="lbl">${revisit ? 'Already scored — fix it if needed:' : 'Who got it right?'} <span style="color:var(--yellow)">+${fmt(pts)}</span></span>
      ${teams.map((t, i) => `<button class="tpick ${picked.has(t.id) ? 'on' : ''}" data-id="${t.id}" style="--tc:${t.color}" title="Key ${(i + 1) % 10}">${esc(t.name)}</button>`).join('')}
      <div class="spacer"></div>
      ${revisit ? '' : '<button class="btn sm ghost" id="stay" title="Stop the countdown">Stay here</button>'}
      <button class="btn lg pink cd-btn" id="nextBtn">${revisit ? (last ? 'Save &amp; finish 🏁' : 'Save &amp; next ▶') : (last ? 'Award &amp; finish 🏁' : 'Award &amp; next ▶')}</button>`;
    $$('.tpick', el).forEach(b => b.onclick = () => toggle(b.dataset.id));
    if (!revisit) countT = countdownButton(el, last ? 'Award &amp; finish 🏁' : 'Award &amp; next ▶', () => $('#nextBtn', el)?.click());
    $('#nextBtn', el).onclick = () => {
      clearInterval(countT);
      if (phase !== 'r') return;
      const from = idx;
      if (applyAward()) setTimeout(() => { if (idx === from) go(from + 1); }, 700); else go(from + 1);
    };
  }
  function toggle(id) {
    picked.has(id) ? picked.delete(id) : picked.add(id);
    $$('.tpick', el).forEach(b => b.classList.toggle('on', picked.has(b.dataset.id)));
    syncAward(); // the scoreboard updates straight away
    Sfx.click();
  }
  // Makes the scoreboard match the teams ticked for this question (adds/removes points).
  function syncAward() {
    const rec = records[idx]; let gained = false;
    picked.forEach(id => { if (!rec.teams.has(id)) { Scores.add(id, rec.pts); gained = true; } });
    rec.teams.forEach(id => { if (!picked.has(id)) Scores.add(id, -rec.pts); });
    rec.teams = new Set(picked);
    return gained;
  }
  // Adds points for newly-picked teams and removes them from un-picked ones.
  // Returns true if anyone gained points (to pause for the cheer).
  function applyAward(quiet) {
    if (phase !== 'r') return false;
    phase = 'done';
    const gained = syncAward();
    if (gained && !quiet) Sfx.correct();
    return gained && !quiet;
  }
  const onKey = e => {
    if (Modal.stack.length || e.target.tagName === 'INPUT') return;
    if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); if (phase === 'q') reveal(); else if (phase === 'r') $('#nextBtn', el)?.click(); }
    const n = e.key === '0' ? 10 : parseInt(e.key, 10);
    if (phase === 'r' && n >= 1 && n <= Scores.teams().length) toggle(Scores.teams()[n - 1].id);
  };
  document.addEventListener('keydown', onKey);
  quizIntro(el, questions.length, () => go(0));
  return () => { clearInterval(timerId); clearInterval(countT); stopRead && stopRead(); document.body.classList.remove('kq-on'); document.removeEventListener('keydown', onKey); };
};

// 🎯 Take-turns mode: the team whose turn it is taps an answer.
// Right = +points, and that same team starts the next question.
// Wrong = −points, that answer is crossed out, and the next team tries;
// each new question goes to the next team in order, whoever got the last one.
App.screens.triviaTurns = (el, questions) => {
  App.inGame = true;
  const d = App.data, teams = Scores.teams(), pts = d.settings.triviaPoints;
  // wrong-answer penalty: none / half / full (☰ Menu → Settings)
  const penalty = ({ none: 0, half: Math.round(pts / 20) * 10, full: pts })[d.settings.triviaPenalty] ?? 0;
  const lostTxt = name => penalty ? `✗ ${esc(name)} −${fmt(penalty)}` : `✗ Not quite, ${esc(name)}`;
  const bad = s => `<span class="msg-bad">${s}</span>`;
  const records = [];
  let idx = -1, turn = 0, phase, timeLeft, total, timerId, paused, rec, advanceT, countT, stopRead = () => {};
  let pendingTurn = null; // host chip-click between questions: who starts the next question
  const R = 50, C = 2 * Math.PI * R;
  document.body.classList.add('kq-on');
  const team = () => teams[turn % teams.length];
  // Each new question goes to the next team in order (Red → Blue → Gold → Red…).
  // With only one team, everyone plays together: a wrong answer is crossed out and the group keeps guessing.
  const solo = teams.length === 1;
  const starter = i => i % teams.length;
  App.gameBar({
    pause: { toggle: () => { if (phase !== 'q') return; paused = !paused; $('#timer', el)?.classList.toggle('paused', paused); }, get: () => paused },
    back: () => go(idx - 1),
    next: () => go(idx + 1),
    endTitle: 'Trivia Blitz', endScreen: 'triviaSetup',
    title: '⚡ Trivia Blitz', backTitle: 'Previous question', nextTitle: 'Next question',
  });
  // host can click a team on the scoreboard to hand them the turn (same idea as Quiz Board's pick)
  App.chipClick = id => {
    const ti = teams.findIndex(t => t.id === id);
    if (ti < 0 || solo) return; // playing as one group: nobody to hand the turn to
    if (phase === 'q') { // mid-question: the clicked team answers now, with a fresh clock
      if (ti === turn % teams.length) return;
      turn = ti; Sfx.click();
      App.turnBanner(team());
      startTurn(`🎯 ${esc(team().name)}'s turn`);
    } else if (phase === 'done') { // answer revealed: the clicked team starts the next question
      pendingTurn = ti; Sfx.click();
      const t = teams[ti], pill = $('#turnPill', el);
      if (pill) { pill.style.setProperty('--tc', t.color); pill.textContent = `Next up: ${t.name}`; }
      Scores.setActive(t.id);
    } else if (phase === 'reading') { // question being read: the clicked team will answer it
      turn = ti; Sfx.click(); setTurnUI();
    } else { pendingTurn = ti; Sfx.click(); } // intro screen: applies when the first question opens
  };

  function stopTimers() { clearInterval(timerId); clearTimeout(advanceT); clearInterval(countT); stopRead && stopRead(); }

  function go(i) {
    stopTimers();
    if (App.current !== 'triviaTurns' || i < 0) return;
    if (rec && !rec.done && rec.log.length) rec.done = true; // left mid-question after some guesses
    if (i >= questions.length) { App.endGame('Trivia Blitz', 'triviaSetup'); return; }
    idx = i;
    App.setNavEnabled(idx > 0, true);
    const q = questions[idx];
    Played.mark(q);
    HostView.set({ game: '⚡ Trivia Blitz', meta: `${q.category || 'General'} · Question ${idx + 1} of ${questions.length}`, prompt: q.question, answer: q.answer });
    rec = records[idx] ||= { order: shuffle([q.answer, ...q.wrong]), out: [], tried: new Set(), log: [], done: false };
    if (!rec.done) { turn = pendingTurn !== null ? pendingTurn : starter(idx); pendingTurn = null; }
    el.innerHTML = quizLayout({ q, idx, count: questions.length, order: rec.order, turns: true, R, C });
    $$('.ans', el).forEach(b => b.onclick = () => pick(+b.dataset.i));
    rec.out.forEach(markOut);
    if (rec.done) { finish(null, true); return; }
    phase = 'reading'; setTurnUI();
    stopRead = quizRead(el, () => startTurn(''));
  }

  function markOut(o) {
    const b = $(`.ans[data-i="${o.i}"]`, el);
    if (!b) return;
    b.classList.add('out'); App.settle(b); // ✨ Batch 2 gentle settle, no shake
    const t = teams.find(x => x.id === o.team);
    $('.who', b).textContent = t ? '✗ ' + t.name : '✗';
  }

  function setTurnUI() {
    const t = team();
    const pill = $('#turnPill', el);
    pill.style.setProperty('--tc', t.color);
    pill.textContent = `🎯 ${t.name}`;
    pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop');
    Scores.setActive(t.id);
  }

  function startTurn(msg) {
    const q = questions[idx];
    phase = 'q'; paused = false;
    setTurnUI();
    $('#tstatus', el).innerHTML = msg;
    $('#tbtns', el).innerHTML = `<button class="btn ghost" id="giveUp" title="Show the answer, no points">Reveal answer</button>`;
    $('#giveUp', el).onclick = () => { turn++; finish(`Answer revealed · no points`); };
    total = timeLeft = q.time || 20;
    $('#timer', el).style.visibility = '';
    $('#tnum').textContent = Math.ceil(timeLeft);
    $('#ring').style.strokeDashoffset = 0;
    $('#timer').classList.remove('low');
    clearInterval(timerId);
    let lastSec = Math.ceil(timeLeft);
    timerId = setInterval(() => {
      if (paused) return;
      timeLeft = Math.max(0, timeLeft - 0.1);
      const s = Math.ceil(timeLeft);
      $('#tnum').textContent = s;
      $('#ring').style.strokeDashoffset = C * (1 - timeLeft / total);
      $('#timer').classList.toggle('low', s <= 5);
      if (s !== lastSec) { lastSec = s; if (s <= 5 && s > 0) Sfx.tick(); }
      if (timeLeft <= 0) timeUp();
    }, 100);
  }

  function pick(i) {
    if (phase !== 'q' || rec.out.some(o => o.i === i)) return;
    clearInterval(timerId);
    const q = questions[idx], t = team();
    rec.tried.add(t.id);
    if (rec.order[i] === q.answer) {
      Scores.add(t.id, pts);
      rec.log.push(`✓ ${t.name} +${fmt(pts)}`);
      Sfx.correct(); quizResult(el, true, `${esc(t.name)} +${fmt(pts)}`);
      finish(`<span class="msg-good">✓ Correct!</span> ${esc(t.name)} +${fmt(pts)}`, false, true);
      return;
    }
    const pen = solo ? 0 : penalty; // playing as one group: no penalty, just keep guessing
    if (pen) Scores.add(t.id, -pen);
    rec.log.push(pen ? `✗ ${t.name} −${fmt(pen)}` : `✗ ${t.name}`);
    const o = { i, team: t.id };
    rec.out.push(o); markOut(o);
    Sfx.wrong(); quizResult(el, false, pen ? `${esc(t.name)} −${fmt(pen)}` : solo ? 'Try again!' : esc(t.name));
    if (!solo) turn++;
    const left = rec.order.length - rec.out.length;
    if (solo) {
      if (left <= 1) finish(`${bad('✗ Not quite')} · only one answer left`);
      else startTurn(`${bad('✗ Not quite')} · keep guessing!`);
      return;
    }
    if (left <= 1 || rec.tried.size >= teams.length) {
      finish(`${bad(lostTxt(t.name))} · ${left <= 1 ? 'only one answer left' : 'every team has tried'}`);
      return;
    }
    App.turnBanner(team()); // ✨ Batch 2 hand-off banner
    startTurn(`${bad(lostTxt(t.name))} · ${esc(team().name)}'s turn`);
  }

  function timeUp() {
    clearInterval(timerId);
    const t = team();
    Sfx.gong();
    rec.tried.add(t.id);
    rec.log.push(`⏰ ${t.name} ran out of time`);
    if (!solo) turn++;
    if (solo || rec.tried.size >= teams.length) { finish(`${bad(`⏰ Time's up, ${esc(t.name)}`)} · every team has tried`); return; }
    App.turnBanner(team()); // ✨ Batch 2 hand-off banner
    startTurn(`${bad(`⏰ Time's up, ${esc(t.name)}`)} · ${esc(team().name)}'s turn`);
  }

  // Show the answer, then move on (automatically after a correct answer).
  function finish(msg, revisit, auto) {
    stopTimers();
    phase = 'done';
    rec.done = true;
    $('#answers', el).classList.add('revealed');
    App.glow($(`.ans[data-i="${rec.order.indexOf(questions[idx].answer)}"]`, el)); // ✨ Batch 2 glow
    $('#timer', el).style.visibility = 'hidden';
    if (!revisit) Sfx.reveal();
    Scores.setActive(null);
    const pill = $('#turnPill', el);
    const nxt = teams[starter(idx + 1)];
    pill.style.setProperty('--tc', nxt.color);
    pill.textContent = solo ? `🎉 ${nxt.name}` : `Next up: ${nxt.name}`;
    const last = idx + 1 >= questions.length;
    $('#tstatus', el).innerHTML = revisit ? (rec.log.length ? rec.log.map(esc).join(' &nbsp;·&nbsp; ') : 'Answer revealed · no points') : msg;
    const label = last ? 'Final scores 🏁' : 'Next question ▶';
    $('#tbtns', el).innerHTML = `${revisit ? '' : '<button class="btn sm ghost" id="stay" title="Stop the countdown">Stay here</button>'}<button class="btn lg pink cd-btn" id="nextQ">${label}</button>`;
    $('#nextQ', el).onclick = () => go(idx + 1);
    if (!revisit) countT = countdownButton(el, label, () => go(idx + 1));
  }

  const onKey = e => {
    if (Modal.stack.length || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    const i = 'abcd'.indexOf(k) >= 0 ? 'abcd'.indexOf(k) : ['1', '2', '3', '4'].indexOf(k);
    if (i >= 0 && i < rec.order.length) pick(i);
    if ((e.code === 'Space' || e.key === 'Enter') && phase === 'done') { e.preventDefault(); go(idx + 1); }
  };
  document.addEventListener('keydown', onKey);
  quizIntro(el, questions.length, () => go(0));
  return () => { stopTimers(); document.body.classList.remove('kq-on'); document.removeEventListener('keydown', onKey); Scores.setActive(null); };
};
