// 🪑 Hot Seat — a climb-the-ladder quiz: one contestant (a team, or the whole group) answers
// 10 or 15 multiple-choice questions that get harder, with milestones and four lifelines.
// Uses the Trivia Blitz questions. Our own name, look and sounds — no TV-show branding.
const HS_LADDER = {
  10: [100, 500, 1000, 5000, 10000, 25000, 50000, 100000, 500000, 1000000],
  15: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000],
};
const HS_SAFE = { 10: [5], 15: [5, 10] }; // milestones: answer these and you keep that amount
const HS_LEVELS = ['Easy', 'Intermediate', 'Hard'];

// Question sources: every trivia set, plus "Theme: Easy → Hard" when a theme has level sets
function hsSources() {
  const sets = [...GameFiles.sets('trivia').entries()]; // [name, count]
  const themes = {};
  sets.forEach(([n]) => { const m = n.match(/^(.*) (Easy|Intermediate|Hard)$/); if (m) (themes[m[1]] ||= []).push(m[2]); });
  const out = [{ id: 'all', label: `🎲 All trivia questions (${App.data.trivia.length})`, name: '' }];
  Object.entries(themes).filter(([, l]) => l.length >= 2).forEach(([t, l]) =>
    out.push({ id: 'ladder:' + t, name: `${t} ${l[0]}`, label: `${t}: ${HS_LEVELS.filter(x => l.includes(x)).join(' → ')}` }));
  sets.forEach(([n, c]) => out.push({ id: 'set:' + n, name: n, label: `${n} (${c})` }));
  return out;
}
function hsQuestions(src, count) {
  const T = App.data.trivia, inSet = n => q => (q.sets || []).includes(n);
  if (src.startsWith('ladder:')) {
    const t = src.slice(7);
    // 🔁 each level set is its own cycle pool; the ladder order (Easy → Hard) is kept
    const pools = HS_LEVELS.map(l => ({ level: l, pool: T.filter(inSet(`${t} ${l}`)) })).filter(x => x.pool.length);
    const per = pools.map((_, i) => Math.floor(count / pools.length) + (i >= pools.length - count % pools.length ? 1 : 0));
    const picked = []; const used = new Set();
    pools.forEach((rp, i) => { Cycles.draw('hotseat', src + '|' + rp.level, rp.pool, per[i]).forEach(q => { picked.push(q); used.add(q.id); }); });
    if (picked.length < count) Cycles.draw('hotseat', src + '|filler', pools.flatMap(rp => rp.pool).filter(q => !used.has(q.id)), count - picked.length).forEach(q => { picked.push(q); used.add(q.id); });
    return picked.length >= count ? picked : null;
  }
  const pool = src.startsWith('set:') ? T.filter(inSet(src.slice(4))) : T;
  if (pool.length < count) return null;
  // a set whose questions carry a level (1 = easiest … 5 = hardest) climbs from easy to hard
  if (src.startsWith('set:') && pool.filter(q => q.lvl).length >= Math.min(count, 9)) {
    // spread the ladder evenly across however many levels the set uses (3 for easy/medium/hard, up to 5)
    const levels = [...new Set(pool.map(q => q.lvl || 2))].sort((a, b) => a - b);
    const tiers = levels.map(l => pool.filter(q => (q.lvl || 2) === l));
    const base = Math.floor(count / levels.length), extra = count % levels.length, mid = Math.floor(levels.length / 2);
    const per = levels.map((_, i) => base + (extra && Math.abs(i - mid) < (extra + 1) / 2 ? 1 : 0));
    for (let i = 0, k = per.reduce((a, b) => a + b, 0); k < count; i++, k++) per[(mid + i) % levels.length]++;
    const picked = [], used = new Set();
    // 🔁 cycle chooses WHICH questions per level; the sort below still orders the climb
    tiers.forEach((t, i) => Cycles.draw('hotseat', src + '|lvl' + levels[i], t, per[i]).forEach(q => { picked.push(q); used.add(q.id); }));
    if (picked.length < count) Cycles.draw('hotseat', src, pool.filter(q => !used.has(q.id)), count - picked.length).forEach(q => { picked.push(q); used.add(q.id); });
    return picked.sort((a, b) => ((a.lvl || 2) - (b.lvl || 2)) || ((a.ord || 0) - (b.ord || 0)));
  }
  return Cycles.draw('hotseat', src, pool, count);
}

App.screens.hotseatSetup = (el, opts = {}) => {
  const d = App.data, s = d.settings, teams = d.teams;
  const sources = hsSources();
  const src = sources.find(x => x.id === s.hsSource) ? s.hsSource : (sources[1]?.id || 'all');
  // picker order only (default above still uses hsSources order): themed ladders first, sorted among themselves, then sets A→Z
  const byName = (a, b) => a.name.localeCompare(b.name);
  const hsList = [...sources.slice(1).filter(o => o.id.startsWith('ladder:')).sort(byName),
    ...sources.slice(1).filter(o => !o.id.startsWith('ladder:')).sort(byName)];
  const next = opts.nextTeam ?? 0;
  // 👥 GROUP DEFAULT (Dec 26, 2026 — Matt): a fresh setup preselects "The whole group" in the
  // Who picker below; a Next-contestant continuation (opts.cont) still preselects the next team.
  el.innerHTML = `
    <div class="setup">
      <h1>🪑 Hot Seat</h1>
      ${d.trivia.length >= 10 ? `
      <div class="panel">
        <p style="font-size:20px;margin:0 0 14px">Climb the ladder one question at a time — each is worth more than the last. Pass a <b>🛡 milestone</b> and you keep that amount. Four lifelines, and you can <b>walk away</b> with what you've won at any time.</p>
        <label class="field"><span>Questions from</span><select class="input" id="hSrc">
          <option value="all" ${src === 'all' ? 'selected' : ''}>${esc(sources[0].label)}</option>
          ${Archive.options(hsList.map(o => ({ value: o.id, name: o.name, label: o.label, selected: o.id === src })))}</select></label>
        <div class="field-row">
          <label class="field"><span>Who's in the hot seat?</span><select class="input" id="hWho">
            ${teams.map((t, i) => `<option value="${t.id}" ${opts.cont && i === next % teams.length ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
            <option value="group" ${opts.cont ? '' : 'selected'}>The whole group (no points)</option></select></label>
          <label class="field"><span>How many questions?</span><select class="input" id="hCount">
            ${[10, 15].map(n => `<option value="${n}" ${(s.hsCount || 15) === n ? 'selected' : ''}>${n} questions — top prize ${fmt(1000000)}</option>`).join('')}</select></label>
        </div>
        <label class="field"><span>Time per question</span><select class="input" id="hTime">
          <option value="0">♾️ No time limit</option>
          ${[30, 45, 60].map(n => `<option value="${n}" ${s.hsTime === n ? 'selected' : ''}>${n} seconds</option>`).join('')}</select></label>
        <div class="hint">Uses your Trivia Blitz questions — they get harder as you climb.${opts.cont ? ' Scores carry on from the last contestant.' : ''}</div>
      </div>
      <button class="btn xl pink" id="go">Take a seat! ▶</button>`
      : `<div class="panel empty">Hot Seat needs at least 10 trivia questions.<br><br><button class="btn yellow" id="add">📝 Add some questions</button></div>`}
    </div>`;
  if (d.trivia.length < 10) { $('#add', el).onclick = () => App.show('editor', 'trivia'); return; }
  $('#go', el).onclick = () => {
    const count = +$('#hCount', el).value, source = $('#hSrc', el).value;
    const qs = hsQuestions(source, count);
    if (!qs) { toast(`That choice has fewer than ${count} questions — pick another or choose 10 questions.`, true); return; }
    s.hsSource = source; s.hsCount = count; s.hsTime = +$('#hTime', el).value; App.save();
    if (!opts.cont) Scores.resetAll();
    App.show('hotseatPlay', { qs, count, who: $('#hWho', el).value, time: s.hsTime });
  };
};

App.screens.hotseatPlay = (el, opts) => {
  const ladder = HS_LADDER[opts.count], safe = HS_SAFE[opts.count];
  const teams = Scores.teams();
  const who = teams.find(t => t.id === opts.who);
  App.inGame = !!who;
  if (who) Scores.setActive(who.id);
  // Whole group (or no teams): Ask the Group doesn't fit a room that shouts answers
  // together, so the group gets Switch the Question, Silent Vote and Quiet Voice instead.
  // Group play or a single team (Matt, Dec 22, 2026): there is nobody else to ask, so the
  // Ask the Group slot becomes a SECOND Google It — two independent look-ups.
  // Whole group (Matt, Dec 29, 2026): the group line-up is two Google Its, a 50:50 and a
  // 📞 Phone a Peer (60 seconds) — "Let's try those lifelines."
  // Trimmed the same day (Matt, on the options widget: "Trim group Hot Seat to just the
  // four"): the whole-group line-up is now EXACTLY those four. 🔄 Switch the Question,
  // 🤫 Silent Vote and 🎤 Quiet Voice are out of the group line-up — their buttons are no
  // longer rendered and their entries are gone from LIFE below, but their implementations
  // stay in this file (wired only if a button ever renders again), so the trim is
  // restorable. The line-up is fixed here, at game start, from the configuration
  // the game was started in.
  const solo = !who || teams.length <= 1;
  const LIFE = who
    ? (solo
      ? [['hFifty', 'fifty'], ['hGoogle2', 'google2'], ['hPhone', 'phone'], ['hGoogle', 'google']]
      : [['hFifty', 'fifty'], ['hAsk', 'ask'], ['hPhone', 'phone'], ['hGoogle', 'google']])
    : [['hFifty', 'fifty'], ['hGoogle', 'google'], ['hGoogle2', 'google2'], ['hPhone', 'phone']];
  let qi = 0, q, answers, pick = null, phase, used = { fifty: false, ask: false, phone: false, google: false, google2: false, swap: false, silent: false, quiet: false }, hidden = new Set(), timerId, left, paused = false, sT;
  const L = ['A', 'B', 'C', 'D'];
  const won = () => qi > 0 ? ladder[qi - 1] : 0;
  const banked = () => { const m = safe.filter(n => n <= qi).pop(); return m ? ladder[m - 1] : 0; };

  App.gameBar({
    title: '🪑 Hot Seat',
    extra: who ? `<span class="turn-pill sm" style="--tc:${who.color}">🪑 ${esc(who.name)}</span>` : '',
    ...(opts.time ? { pause: { toggle: () => { if (phase !== 'ask') return; paused = !paused; RingClock.set($('#hClock', el), left, opts.time, paused); }, get: () => paused } } : {}),
    ...(who ? { endTitle: 'Hot Seat', endScreen: 'hotseatSetup' } : {}),
  });

  el.innerHTML = `
    <div class="hs">
      <div class="hs-main">
        <div class="hs-top">
          <div class="hs-lifelines">
            <button class="hs-life" id="hFifty" title="50:50 — remove two wrong answers">50:50</button>
            ${who && !solo ? `<button class="hs-life" id="hAsk" title="Ask the Group — everyone votes">👥</button>` : ''}
            ${solo ? `<button class="hs-life" id="hGoogle2" title="Google It — 30 seconds to look it up">🔍</button>` : ''}
            <button class="hs-life" id="hPhone" title="Phone a Peer — 60 seconds with one person">📞</button>
            <button class="hs-life" id="hGoogle" title="Google It — 30 seconds to look it up">🔍</button>
            <!-- Trimmed Dec 29, 2026: the three extra whole-group lifeline buttons
                 (🔄 / 🤫 / 🎤) are no longer rendered — Matt: "just the four". Their
                 handlers further down stay in the file, guarded on the button existing. -->
          </div>
          <div class="hs-for" id="hFor"></div>
          <div class="spacer"></div>
          <div id="hClockBox"></div>
          <button class="btn ghost hs-walk" id="hWalk">🚶 Walk away</button>
        </div>
        <div class="hs-q" id="hQ"></div>
        <div class="hs-answers" id="hA"></div>
        <div class="hs-msg" id="hMsg"></div>
        <div class="hs-acts" id="hActs"></div>
        <div class="hs-overlay" id="hOver" hidden></div>
      </div>
      <div class="hs-tower">
        <div class="hs-tower-head">🏆 Prize Ladder</div>
        <ol class="hs-ladder" id="hLadder" reversed>${ladder.map((v, i) => {
          const n = i + 1, tier = n === ladder.length ? 'top' : n > ladder.length * 2 / 3 ? 'gold' : n > ladder.length / 3 ? 'silver' : 'bronze';
          return `<li data-n="${n}" class="t-${tier}${safe.includes(n) ? ' safe' : ''}"><span class="hs-n">${n}</span><b class="hs-v">${n === ladder.length ? '🏆 ' : ''}${fmt(v)}</b>${safe.includes(n) ? '<em class="hs-safe">🛡 SAFE</em>' : ''}</li>`;
        }).reverse().join('')}</ol>
        <div class="hs-tower-foot" id="hBank"></div>
      </div>
    </div>`;
  const msg = h => { $('#hMsg', el).innerHTML = h; };
  const acts = (h, hs = {}) => { $('#hActs', el).innerHTML = h; Object.entries(hs).forEach(([id, fn]) => { const b = $('#' + id, el); if (b) b.onclick = fn; }); };
  const stopClock = () => { clearInterval(timerId); clearTimeout(sT); };
  function paintLadder() {
    $$('#hLadder li', el).forEach(li => {
      const n = +li.dataset.n, now = n === qi + 1 && phase !== 'over';
      li.classList.toggle('done', n <= qi);
      if (now && !li.classList.contains('now')) { li.classList.remove('climb'); void li.offsetWidth; li.classList.add('climb'); }
      li.classList.toggle('now', now);
    });
    const b = $('#hBank', el);
    if (b) b.innerHTML = `<span>Won <b>${fmt(won())}</b></span><span>🛡 Safe <b>${fmt(banked())}</b></span>`;
  }
  function lifelines() {
    LIFE.forEach(([id, k]) => { const b = $('#' + id, el); b.classList.toggle('used', used[k]); b.disabled = used[k] || phase !== 'ask'; });
    $('#hWalk', el).disabled = phase !== 'ask' || qi === 0;
  }

  // 1. show a question
  function ask() {
    stopClock(); phase = 'ask'; pick = null; hidden = new Set();
    q = opts.qs[qi];
    answers = shuffle([q.answer, ...q.wrong]);
    while (answers.length < 4) answers.push('—');
    HostView.set({ game: '🪑 Hot Seat', meta: `Question ${qi + 1} for ${fmt(ladder[qi])}`, answer: q.answer });
    $('#hFor', el).innerHTML = `Question <b>${qi + 1}</b> of ${ladder.length} · for <b class="hs-gold">${fmt(ladder[qi])}</b>`;
    $('#hQ', el).innerHTML = `<div class="hs-qtext">${esc(q.question)}</div>`;
    drawAnswers();
    msg('Tap an answer to choose it.');
    acts('');
    paintLadder(); lifelines();
    $('#hClockBox', el).innerHTML = opts.time ? RingClock.html('hClock', opts.time, 'sm') : '';
    if (opts.time) {
      left = opts.time; paused = false;
      timerId = setInterval(() => {
        if (phase !== 'ask' || paused || !$('#hOver', el).hidden) return;
        left = Math.max(0, left - 0.1); RingClock.set($('#hClock', el), left, opts.time, paused);
        if (left <= 0) { stopClock(); pick = null; reveal(true); }
      }, 100);
    }
  }
  function drawAnswers() {
    $('#hA', el).innerHTML = answers.map((a, i) => `
      <button class="hs-ans${hidden.has(i) ? ' gone' : ''}${pick === i ? ' picked' : ''}" data-i="${i}" ${hidden.has(i) ? 'disabled' : ''}>
        <span class="hs-letter">${L[i]}</span><span class="hs-atext">${hidden.has(i) ? '' : esc(a)}</span></button>`).join('');
    $$('.hs-ans', el).forEach(b => b.onclick = () => choose(+b.dataset.i));
  }
  // 2. "Final answer?"
  function choose(i) {
    if (phase !== 'ask' || hidden.has(i)) return;
    pick = i; Sfx.click(); drawAnswers();
    msg(`<b>${L[i]}: ${esc(answers[i])}</b> — is that your final answer?`);
    acts(`<button class="btn lg yellow" id="hLock">🔒 Final answer!</button><button class="btn lg ghost" id="hChange">Let me think…</button>`, {
      hLock: lock, hChange: () => { pick = null; drawAnswers(); msg('Take your time — tap an answer.'); acts(''); },
    });
  }
  // 3. lock it in, a dramatic pause, then the reveal
  function lock() {
    if (pick === null) return;
    stopClock(); phase = 'lock'; lifelines(); acts('');
    $$('.hs-ans', el).forEach(b => b.disabled = true);
    $(`.hs-ans[data-i="${pick}"]`, el).classList.add('locked');
    msg('🔒 Locked in…');
    let beats = 0;
    // a soft, low heartbeat for suspense (no high-pitched ticking)
    const thump = () => { Sfx.tone(70, 0.18, 'sine', 0.22); Sfx.tone(62, 0.22, 'sine', 0.16, 0.2); };
    const drum = () => { if (beats++ < 3) { thump(); sT = setTimeout(drum, 650); } else reveal(false); };
    sT = setTimeout(drum, 300);
  }
  function reveal(timedOut) {
    phase = 'reveal';
    const ci = answers.indexOf(q.answer);
    $$('.hs-ans', el).forEach(b => b.disabled = true);
    $(`.hs-ans[data-i="${ci}"]`, el).classList.add('right'); App.glow($(`.hs-ans[data-i="${ci}"]`, el)); // ✨ Batch 2 glow
    if (!timedOut && pick === ci) {
      Played.mark(q);
      qi++; paintLadder(); Sfx.correct();
      if (qi === ladder.length) return gameOver('top');
      const isSafe = safe.includes(qi);
      msg(`<span class="msg-good">✓ Correct!</span> You've won <b class="hs-gold">${fmt(won())}</b>${isSafe ? ' — 🛡 that\'s a milestone, it\'s yours to keep!' : ''}`);
      if (isSafe) confetti(1200);
      acts(`<button class="btn lg pink" id="hNext">Next question for ${fmt(ladder[qi])} ▶</button>`, { hNext: ask });
    } else {
      if (pick !== null) { $(`.hs-ans[data-i="${pick}"]`, el).classList.add('wrong'); App.settle($(`.hs-ans[data-i="${pick}"]`, el)); } // ✨ Batch 2 gentle settle
      Played.mark(q); Sfx.wrong();
      gameOver(timedOut ? 'time' : 'wrong');
    }
  }
  // 4. the end of the climb
  function gameOver(why) {
    stopClock(); phase = 'over';
    const prize = why === 'top' ? ladder[ladder.length - 1] : why === 'walk' ? won() : banked();
    if (who && prize) Scores.add(who.id, prize);
    paintLadder(); lifelines();
    const ci = answers.indexOf(q.answer);
    const head = {
      top: '🏆 TOP OF THE LADDER!',
      walk: '🚶 Walked away!',
      wrong: '❌ That\'s not it!',
      time: '⏰ Out of time!',
    }[why];
    if (why === 'top') { confetti(4000); Sfx.fanfare(); }
    if (why === 'walk') { $(`.hs-ans[data-i="${ci}"]`, el).classList.add('right'); Sfx.ding(); }
    msg(`<span class="${why === 'top' || why === 'walk' ? 'msg-good' : 'msg-bad'}">${head}</span> ${why === 'wrong' || why === 'time' ? `The answer was <b>${L[ci]}: ${esc(q.answer)}</b>. ` : ''}${who ? `<b>${esc(who.name)}</b> takes home` : 'Final total:'} <b class="hs-gold">${fmt(prize)}</b>`);
    const nextIdx = who ? (teams.findIndex(t => t.id === who.id) + 1) : 0;
    acts(`${who ? `<button class="btn lg pink" id="hAgain">Next contestant ▶</button><button class="btn lg ghost" id="hEnd">Final scores 🏁</button>` : `<button class="btn lg pink" id="hAgain">Play again ▶</button>`}`, {
      hAgain: () => App.show('hotseatSetup', { cont: !!who, nextTeam: nextIdx }),
      hEnd: () => App.endGame('Hot Seat', 'hotseatSetup'),
    });
  }

  // Lifelines
  $('#hFifty', el).onclick = () => {
    if (used.fifty || phase !== 'ask') return;
    used.fifty = true; Sfx.ding();
    const ci = answers.indexOf(q.answer);
    shuffle([0, 1, 2, 3].filter(i => i !== ci && !hidden.has(i))).slice(0, 2).forEach(i => hidden.add(i));
    if (hidden.has(pick)) pick = null;
    drawAnswers(); lifelines(); msg('✂️ 50:50 — two wrong answers are gone!');
  };
  const poll = (k, title, how, says) => () => {
    if (used[k] || phase !== 'ask') return;
    used[k] = true; lifelines(); Sfx.ding();
    const votes = [0, 0, 0, 0];
    const over = $('#hOver', el); over.hidden = false;
    const draw = () => {
      const tot = votes.reduce((a, b) => a + b, 0) || 1;
      over.innerHTML = `<div class="hs-pop hs-askpop"><h2>${title}</h2>
        <div class="hs-askq">${esc(q.question)}</div>
        <p>${how}</p>
        <div class="hs-poll">${L.map((l, i) => hidden.has(i) ? '' : `
          <div class="hs-pollcol"><button class="hs-bar" data-i="${i}"><span class="hs-bar-fill" style="height:${Math.round(votes[i] / tot * 100)}%"></span>
          <span class="hs-bar-n">${votes[i]}</span><span class="hs-bar-l">${l}</span></button>
          <div class="hs-bar-a">${esc(answers[i])}</div></div>`).join('')}</div>
        <div class="hs-pop-btns"><button class="btn ghost" id="hReset">Reset</button><button class="btn lg pink" id="hDone">Done ✓</button></div></div>`;
      $$('.hs-bar', over).forEach(b => b.onclick = () => { votes[+b.dataset.i]++; Sfx.click(); draw(); });
      $('#hReset', over).onclick = () => { votes.fill(0); draw(); };
      $('#hDone', over).onclick = () => { over.hidden = true; const tot = votes.reduce((a, b) => a + b, 0); if (tot) msg(`${says}: ${L.map((l, i) => hidden.has(i) ? '' : `<b>${l}</b> ${Math.round(votes[i] / tot * 100)}%`).filter(Boolean).join(' · ')}`); };
    };
    draw();
  };
  if (who && !solo) $('#hAsk', el).onclick = poll('ask', '👥 Ask the Group', 'Show of hands — tap a bar to count each vote.', '👥 The group says');
  // 🔄 Switch the Question, 🤫 Silent Vote and 🎤 Quiet Voice were trimmed from the
  // whole-group line-up on Dec 29, 2026 (Matt: "Trim group Hot Seat to just the four").
  // Their implementations stay below, wired only if their button is ever rendered
  // again — restoring one is just its render line + its LIFE entry.
  if (!who && $('#hSilent', el)) $('#hSilent', el).onclick = poll('silent', '🤫 Silent Vote',
    'No talking! On the count of three, everyone holds up fingers at once: <b>1 = A · 2 = B · 3 = C · 4 = D</b>. Tap a bar to count each vote.', '🤫 The silent vote');
  // Quiet Voice: someone who hasn't answered yet gets 20 seconds to make the call
  if (!who && $('#hQuiet', el)) $('#hQuiet', el).onclick = () => {
    if (used.quiet || phase !== 'ask') return;
    used.quiet = true; lifelines(); Sfx.ding();
    const over = $('#hOver', el); over.hidden = false;
    let t = 20, qT;
    over.innerHTML = `<div class="hs-pop hs-askpop"><h2>🎤 Quiet Voice</h2>
      <div class="hs-askq">${esc(q.question)}</div>
      <p>Pick someone who hasn't answered yet. They have 20 seconds to make the call — and the room backs them up!</p>
      ${RingClock.html('hQuietClock', 20)}<div class="hs-pop-btns"><button class="btn lg pink" id="hDone">Done ✓</button></div></div>`;
    const end = () => { clearInterval(qT); over.hidden = true; msg('🎤 Their call — tap that answer, then 🔒 Final answer!'); };
    $('#hDone', over).onclick = end;
    qT = setInterval(() => { t = Math.max(0, t - 0.1); RingClock.set($('#hQuietClock', over), t, 20, false); if (t <= 0) { clearInterval(qT); Sfx.buzz(); setTimeout(end, 900); } }, 100);
  };
  // Switch the Question: a fresh question worth the same amount (same set and level when possible)
  if (!who && $('#hSwitch', el)) $('#hSwitch', el).onclick = () => {
    if (used.swap || phase !== 'ask') return;
    const taken = new Set(opts.qs.map(x => x.id)), T = App.data.trivia.filter(x => !taken.has(x.id));
    const sets = q.sets || [], same = x => (x.sets || []).some(n => sets.includes(n));
    const pool = [T.filter(x => same(x) && (x.lvl || 0) === (q.lvl || 0)), T.filter(same), T].find(p => p.length);
    if (!pool) { toast('No other questions to switch to.', true); return; }
    used.swap = true; Sfx.ding();
    opts.qs[qi] = shuffle(pool)[0];
    ask();
    msg('🔄 Switched! Here\'s a new question for the same amount.');
  };
  $('#hPhone', el).onclick = () => {
    if (used.phone || phase !== 'ask') return;
    used.phone = true; lifelines(); Sfx.ding();
    const over = $('#hOver', el); over.hidden = false;
    let t = 60, pT;
    over.innerHTML = `<div class="hs-pop"><h2>📞 Phone a Peer</h2><p>Pick one person in the room. You have 60 seconds to talk it over!</p>
      ${RingClock.html('hPhoneClock', 60)}<div class="hs-pop-btns"><button class="btn lg pink" id="hDone">Done ✓</button></div></div>`;
    const end = () => { clearInterval(pT); over.hidden = true; };
    $('#hDone', over).onclick = end;
    pT = setInterval(() => { t = Math.max(0, t - 0.1); RingClock.set($('#hPhoneClock', over), t, 60, false); if (t <= 0) { clearInterval(pT); Sfx.buzz(); setTimeout(end, 900); } }, 100);
  };
  const google = k => () => {
    if (used[k] || phase !== 'ask') return;
    used[k] = true; lifelines(); Sfx.ding();
    const over = $('#hOver', el); over.hidden = false;
    let t = 30, gT;
    over.innerHTML = `<div class="hs-pop hs-askpop"><h2>🔍 Google It</h2>
      <div class="hs-askq">${esc(q.question)}</div>
      <p>You have 30 seconds to look it up on a phone or computer — go, go, go!</p>
      <div class="hs-google-opts">${L.map((l, i) => hidden.has(i) ? '' : `<span><b>${l}</b> ${esc(answers[i])}</span>`).join('')}</div>
      ${RingClock.html('hGoogleClock', 30)}<div class="hs-pop-btns"><button class="btn lg pink" id="hDone">Done ✓</button></div></div>`;
    const end = () => { clearInterval(gT); over.hidden = true; };
    $('#hDone', over).onclick = end;
    gT = setInterval(() => { t = Math.max(0, t - 0.1); RingClock.set($('#hGoogleClock', over), t, 30, false); if (t <= 0) { clearInterval(gT); Sfx.buzz(); setTimeout(end, 900); } }, 100);
  };
  $('#hGoogle', el).onclick = google('google');
  if (solo) $('#hGoogle2', el).onclick = google('google2');
  $('#hWalk', el).onclick = () => {
    if (phase !== 'ask' || qi === 0) return;
    confirmBox(`🚶 Walk away and take home ${fmt(won())}?`, 'Walk away').then(ok => { if (ok && phase === 'ask') gameOver('walk'); });
  };

  ask();
  return () => { stopClock(); Scores.setActive(null); };
};
