// 🤔 Would You Rather? — two choices go head to head. The room picks a side (show of hands),
// the host taps in the votes, then the big reveal and a "tell us why" to get people talking.
// No teams or points: it's a conversation game. Questions live in activities-data.js (wyr).
const wyrList = () => window.GS_ACTIVITIES.wyr || [];
const wyrCats = () => [...new Set(wyrList().map(q => q.cat))];
const WYR_WHY = [
  'Someone from each side — why did you pick it?',
  'What made that choice easy (or hard) for you?',
  'Anyone change their mind halfway? What tipped it?',
  'Is there a story behind your pick? Share it!',
  'What would it take to switch sides?',
  'Hear from someone who was in the smaller group!',
];

App.screens.wyrSetup = (el) => {
  const s = App.data.settings, Q = wyrList();
  const cats = wyrCats(), cur = cats.includes(s.wyrCat) ? s.wyrCat : 'mix';
  const count = c => Q.filter(q => c === 'mix' || q.cat === c).length;
  el.innerHTML = `
    <div class="setup">
      <h1>🤔 Would You Rather?</h1>
      <div class="panel">
        <p style="font-size:20px;margin:0 0 14px">Two choices go head to head — <b class="wyr-ta">this</b> or <b class="wyr-tb">that</b>? Everyone picks a side with a show of hands, then see how the room split and hear <b>why</b>. No points, just good conversation.</p>
        <label class="field"><span>Topic</span><select class="input" id="wyrCat">
          <option value="mix" ${cur === 'mix' ? 'selected' : ''}>🎲 Mix of everything — ${count('mix')} questions</option>
          ${cats.map(c => `<option value="${esc(c)}" ${cur === c ? 'selected' : ''}>${esc(c)} — ${count(c)}</option>`).join('')}</select></label>
        <label class="field"><span>How many?</span><select class="input" id="wyrN">
          ${[10, 15, 20].map(n => `<option value="${n}" ${n === (s.wyrN ?? 10) ? 'selected' : ''}>${n} questions</option>`).join('')}
          <option value="0" ${s.wyrN === 0 ? 'selected' : ''}>All of them</option></select></label>
        <div class="hint">Tap a side (or press <kbd>←</kbd> / <kbd>→</kbd>) once for each hand that goes up. Skip the counting anytime — just press <b>Reveal</b>.</div>
      </div>
      <button class="btn xl pink" id="go" ${Q.length ? '' : 'disabled'}>Start! ▶</button>
    </div>`;
  $('#go', el).onclick = () => {
    s.wyrCat = $('#wyrCat', el).value; s.wyrN = +$('#wyrN', el).value; App.save();
    const pool = Q.filter(q => s.wyrCat === 'mix' || q.cat === s.wyrCat);
    const all = Played.order ? Played.order(pool) : shuffle(pool);
    App.show('wyrPlay', { items: all.slice(0, s.wyrN || all.length) });
  };
};

App.screens.wyrPlay = (el, opts) => {
  const items = opts.items;
  let i = 0, phase, va = 0, vb = 0;
  App.gameBar({ title: '🤔 Would You Rather?' });
  el.innerHTML = `
    <div class="wyr">
      <div class="dr-top"><span class="dr-count" id="wyrCount"></span><div class="spacer"></div><span class="pill" id="wyrCatPill"></span></div>
      <div class="wyr-ask">Would you rather…</div>
      <div class="wyr-duel" id="wyrDuel">
        <button class="wyr-opt a" id="wyrA"><div class="wyr-txt" id="wyrAt"></div><div class="wyr-foot"><span class="wyr-n" id="wyrAn"></span><span class="wyr-pct" id="wyrAp"></span></div><div class="wyr-fill" id="wyrAf"></div></button>
        <div class="wyr-or">OR</div>
        <button class="wyr-opt b" id="wyrB"><div class="wyr-txt" id="wyrBt"></div><div class="wyr-foot"><span class="wyr-n" id="wyrBn"></span><span class="wyr-pct" id="wyrBp"></span></div><div class="wyr-fill" id="wyrBf"></div></button>
      </div>
      <div class="wyr-why" id="wyrWhy" hidden></div>
      <div class="mf-acts" id="wyrActs"></div>
    </div>`;
  const acts = (h, hs = {}) => { $('#wyrActs', el).innerHTML = h; Object.entries(hs).forEach(([id, fn]) => { const b = $('#' + id, el); if (b) b.onclick = fn; }); };
  const tally = () => {
    $('#wyrAn', el).textContent = va ? `✋ ${va}` : '';
    $('#wyrBn', el).textContent = vb ? `✋ ${vb}` : '';
    const u = $('#wyrUndo', el); if (u) u.disabled = !(va || vb);
  };
  let last = [];
  function vote(side) {
    if (phase !== 'ask') return;
    side === 'a' ? va++ : vb++; last.push(side); Sfx.click(); tally();
    const b = $(side === 'a' ? '#wyrA' : '#wyrB', el); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }
  function undo() { const s = last.pop(); if (!s) return; s === 'a' ? va-- : vb--; tally(); }
  function ask() {
    if (i >= items.length) return finish();
    phase = 'ask'; va = vb = 0; last = [];
    const q = items[i];
    HostView.set?.({ game: '🤔 Would You Rather?', meta: `${q.cat || ''} · ${i + 1} of ${items.length}`, prompt: `${q.a}  — OR —  ${q.b}` });
    $('#wyrCount', el).textContent = `${i + 1} of ${items.length}`;
    $('#wyrCatPill', el).textContent = q.cat || '';
    $('#wyrCatPill', el).style.visibility = q.cat ? '' : 'hidden';
    $('#wyrAt', el).textContent = q.a; $('#wyrBt', el).textContent = q.b;
    const duel = $('#wyrDuel', el); duel.className = 'wyr-duel'; void duel.offsetWidth; duel.classList.add('in');
    ['A', 'B'].forEach(k => { $('#wyr' + k + 'p', el).textContent = ''; $('#wyr' + k + 'f', el).style.height = '0'; });
    $('#wyrWhy', el).hidden = true;
    acts(`<button class="btn ghost" id="wyrUndo" disabled>↶ Undo vote</button>
      <button class="btn lg pink" id="wyrReveal">📊 Reveal <kbd>Space</kbd></button>`, { wyrUndo: undo, wyrReveal: reveal });
    tally();
  }
  function reveal() {
    if (phase !== 'ask') return; phase = 'reveal';
    const q = items[i], tot = va + vb, duel = $('#wyrDuel', el);
    if (tot) {
      const pa = Math.round(va * 100 / tot), pb = 100 - pa;
      $('#wyrAp', el).textContent = pa + '%'; $('#wyrBp', el).textContent = pb + '%';
      requestAnimationFrame(() => { $('#wyrAf', el).style.height = pa + '%'; $('#wyrBf', el).style.height = pb + '%'; });
      duel.classList.add('shown', va > vb ? 'win-a' : vb > va ? 'win-b' : 'tie');
      Sfx.ding?.(); if (va !== vb) confetti(700);
    } else duel.classList.add('shown', 'tie');
    const why = q.why || WYR_WHY[i % WYR_WHY.length];
    const head = !tot ? '' : va === vb ? '🤝 A perfect split!' : `${va > vb ? '👈 Left side' : 'Right side 👉'} wins it, ${Math.max(va, vb)} to ${Math.min(va, vb)}!`;
    const w = $('#wyrWhy', el); w.hidden = false;
    w.innerHTML = `${head ? `<b>${head}</b> ` : ''}💬 ${esc(why)}`;
    i++;
    acts(`<button class="btn lg pink" id="wyrNext">${i >= items.length ? 'Wrap it up 🎉' : 'Next ▶'} <kbd>Space</kbd></button>`, { wyrNext: next });
  }
  function next() { if (phase !== 'reveal') return; ask(); }
  function finish() {
    phase = 'over'; confetti(2500); Sfx.fanfare?.();
    $('#wyrCount', el).textContent = ''; $('#wyrCatPill', el).style.visibility = 'hidden';
    $('.wyr-ask', el).textContent = '🎉 That’s a wrap!';
    $('#wyrDuel', el).className = 'wyr-duel done';
    $('#wyrDuel', el).innerHTML = `<div class="wyr-end">We answered <b>${items.length}</b> “would you rather” questions together.<br><small>Thanks for sharing — every answer tells us a little more about each other.</small></div>`;
    $('#wyrWhy', el).hidden = true;
    acts(`<button class="btn lg pink" id="wyrAgain">Play again ▶</button>`, { wyrAgain: () => App.show('wyrSetup') });
  }
  $('#wyrA', el).onclick = () => vote('a');
  $('#wyrB', el).onclick = () => vote('b');
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); phase === 'ask' ? reveal() : next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); vote('a'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); vote('b'); }
    else if (e.key === 'Backspace' && phase === 'ask') { e.preventDefault(); undo(); }
  };
  document.addEventListener('keydown', onKey);
  ask();
  return () => document.removeEventListener('keydown', onKey);
};
