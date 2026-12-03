// 🤔 Would You Rather? — two choices go head to head. The room picks a side (show of hands),
// tap the side you'd pick and tell the group why. No votes, teams or points — just conversation. Questions live in activities-data.js (wyr).
const wyrList = () => window.GS_ACTIVITIES.wyr || [];
// a bright, happy "bling" when someone picks a side (left climbs from C, right from G)
function wyrChime(side) {
  if (!App.data?.settings.sound) return;
  const notes = side === 'a' ? [523, 659, 784, 1047] : [587, 740, 880, 1175];
  notes.forEach((f, i) => { Sfx.tone(f, 0.22, 'triangle', 0.13, i * 0.07); Sfx.tone(f * 2, 0.18, 'sine', 0.04, i * 0.07); });
  Sfx.tone(notes[3] * 1.5, 0.5, 'sine', 0.05, 0.3);
}
const wyrCats = () => [...new Set(wyrList().map(q => q.cat))];
App.screens.wyrSetup = (el) => {
  const s = App.data.settings, Q = wyrList();
  const cats = wyrCats(), cur = cats.includes(s.wyrCat) ? s.wyrCat : 'mix';
  const count = c => Q.filter(q => c === 'mix' || q.cat === c).length;
  el.innerHTML = `
    <div class="setup">
      <h1>🤔 Would You Rather?</h1>
      <div class="panel">
        <p style="font-size:20px;margin:0 0 14px">Two choices go head to head — <b class="wyr-ta">this</b> or <b class="wyr-tb">that</b>? Tap the side you’d pick, then type in <b>why</b> you chose it. No points — just good conversation.</p>
        <label class="field"><span>Topic</span><select class="input" id="wyrCat">
          <option value="mix" ${cur === 'mix' ? 'selected' : ''}>🎲 Mix of everything — ${count('mix')} questions</option>
          ${cats.map(c => `<option value="${esc(c)}" ${cur === c ? 'selected' : ''}>${esc(c)} — ${count(c)}</option>`).join('')}</select></label>
        <label class="field"><span>How many?</span><select class="input" id="wyrN">
          ${[10, 15, 20].map(n => `<option value="${n}" ${n === (s.wyrN ?? 10) ? 'selected' : ''}>${n} questions</option>`).join('')}
          <option value="0" ${s.wyrN === 0 ? 'selected' : ''}>All of them</option></select></label>
        <div class="hint">Next unlocks once a side is picked and a reason is typed in. Tip: <kbd>←</kbd> / <kbd>→</kbd> picks a side, <kbd>Enter</kbd> goes to the next question.</div>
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
  let i = 0, pick = null, over = false;
  App.gameBar({ title: '🤔 Would You Rather?' });
  el.innerHTML = `
    <div class="wyr">
      <div class="dr-top"><span class="dr-count" id="wyrCount"></span><div class="spacer"></div><span class="pill" id="wyrCatPill"></span></div>
      <div class="wyr-ask">Would you rather…</div>
      <div class="wyr-duel" id="wyrDuel">
        <button class="wyr-opt a" id="wyrA"><div class="wyr-txt" id="wyrAt"></div></button>
        <div class="wyr-or">OR</div>
        <button class="wyr-opt b" id="wyrB"><div class="wyr-txt" id="wyrBt"></div></button>
      </div>
      <div class="wyr-whyrow" id="wyrWhyRow">
        <label class="wyr-whylbl" for="wyrWhy">…and why?</label>
        <input class="input wyr-whyin" id="wyrWhy" maxlength="160" autocomplete="off" placeholder="Pick a side first, then tell us why!" disabled>
      </div>
      <div class="mf-acts" id="wyrActs"><button class="btn lg pink" id="wyrNext" disabled>Next ▶</button></div>
    </div>`;
  function choose(side) {
    if (over) return;
    pick = side; wyrChime(side);
    const w = $('#wyrWhy', el); w.disabled = false; w.placeholder = 'I picked this because…'; setTimeout(() => w.focus(), 60); ready();
    const d = $('#wyrDuel', el); d.classList.remove('pick-a', 'pick-b'); void d.offsetWidth; d.classList.add('pick-' + side);
    const card = $(side === 'a' ? '#wyrA' : '#wyrB', el);
    $$('.wyr-badge, .wyr-spark', el).forEach(n => n.remove());
    card.insertAdjacentHTML('beforeend', '<div class="wyr-badge">✓ My pick!</div>');
    const sym = ['✨', '⭐', '💫', '🌟'];
    for (let k = 0; k < 16; k++) {
      const p = document.createElement('span'), ang = (k / 16) * Math.PI * 2 + Math.random() * .3, dist = 140 + Math.random() * 120;
      p.className = 'wyr-spark'; p.textContent = sym[k % sym.length];
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px'); p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      p.style.animationDelay = Math.random() * 0.08 + 's';
      card.appendChild(p); setTimeout(() => p.remove(), 1100);
    }
  }
  function show() {
    if (i >= items.length) return finish();
    const q = items[i]; pick = null;
    const w = $('#wyrWhy', el); w.value = ''; w.disabled = true; w.placeholder = 'Pick a side first, then tell us why!'; w.blur();
    HostView.set?.({ game: '🤔 Would You Rather?', meta: `${q.cat || ''} · ${i + 1} of ${items.length}`, prompt: `${q.a}  — OR —  ${q.b}` });
    $('#wyrCount', el).textContent = `${i + 1} of ${items.length}`;
    $('#wyrCatPill', el).textContent = q.cat || '';
    $('#wyrCatPill', el).style.visibility = q.cat ? '' : 'hidden';
    $('#wyrAt', el).textContent = q.a; $('#wyrBt', el).textContent = q.b;
    const L = Math.max(q.a.length, q.b.length);   // long options get a little smaller text so they fit
    ['#wyrAt', '#wyrBt'].forEach(id => { const t = $(id, el); t.classList.toggle('long', L > 55); t.classList.toggle('xlong', L > 75); });
    $$('.wyr-badge, .wyr-spark', el).forEach(n => n.remove());
    const d = $('#wyrDuel', el); d.className = 'wyr-duel'; void d.offsetWidth; d.classList.add('in');
    $('#wyrNext', el).innerHTML = i + 1 >= items.length ? 'Finish 🎉' : 'Next ▶';
    ready();
  }
  // Next only unlocks once a side is picked AND there's a reason typed in
  const ok = () => pick && $('#wyrWhy', el).value.trim().length >= 3;
  function ready() { $('#wyrNext', el).disabled = !ok(); $('#wyrWhyRow', el).classList.toggle('done', !!ok()); }
  function next() {
    if (over) return;
    if (!ok()) { const r = $('#wyrWhyRow', el); r.classList.remove('nudge'); void r.offsetWidth; r.classList.add('nudge'); if (pick) $('#wyrWhy', el).focus(); return; }
    i++; show();
  }
  function finish() {
    over = true; confetti(2500); Sfx.fanfare?.();
    $('#wyrCount', el).textContent = ''; $('#wyrCatPill', el).style.visibility = 'hidden';
    $('.wyr-ask', el).textContent = '🎉 That’s a wrap!';
    $('#wyrDuel', el).className = 'wyr-duel done';
    $('#wyrWhyRow', el).remove();
    $('#wyrDuel', el).innerHTML = `<div class="wyr-end">Thanks for sharing!<br><small>Every answer tells us a little more about each other.</small></div>`;
    $('#wyrActs', el).innerHTML = `<button class="btn lg pink" id="wyrAgain">Play again ▶</button>`;
    $('#wyrAgain', el).onclick = () => App.show('wyrSetup');
  }
  $('#wyrA', el).onclick = () => choose('a');
  $('#wyrB', el).onclick = () => choose('b');
  $('#wyrNext', el).onclick = next;
  $('#wyrWhy', el).oninput = ready;
  $('#wyrWhy', el).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); next(); } };
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); choose('a'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); choose('b'); }
  };
  document.addEventListener('keydown', onKey);
  show();
  return () => document.removeEventListener('keydown', onKey);
};
