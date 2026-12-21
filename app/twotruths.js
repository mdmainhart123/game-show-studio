// 🤥 Two Truths and a Lie — three statements, one is a lie. The room picks the one it thinks is
// the lie, then the big reveal.
//  • Topic mode: two FACTS + one MYTH from a Myth or Fact topic (with the "here's why" on reveal).
//  • Our Stories: a group member secretly types their own two truths and a lie.
// No teams: the room plays together and we keep a friendly "lies spotted" count.
const ttBank = () => window.GS_ACTIVITIES.twoTruths || [];
const ttCats = () => [...new Set(ttBank().map(r => r.cat))].sort((a, b) => a.localeCompare(b));
// rounds for a choice: a challenge topic, 'mix' (all challenge topics) or 'easy' (built from Myth or Fact statements)
function ttRounds(cat, n) {
  if (cat === 'easy') return ttEasyRounds(n);
  const pool = ttBank().filter(r => cat === 'mix' || r.cat === cat);
  // 🔁 no-repeat cycle per topic (rounds have no ids — tracked by their text)
  return Cycles.draw('twotruths', cat, pool, n).map(r => ({ cat: r.cat, items: shuffle([{ s: r.t[0], lie: false }, { s: r.t[1], lie: false }, { s: r.lie, lie: true, why: r.why }]) }));
}
function ttEasyRounds(n) {
  const M = window.GS_ACTIVITIES.myths || [];
  const cats = [...new Set(M.map(m => m.cat))];
  const pools = {}; cats.forEach(c => pools[c] = { t: shuffle(M.filter(m => m.cat === c && m.fact)), f: shuffle(M.filter(m => m.cat === c && !m.fact)) });
  const out = []; let i = 0, order = shuffle(cats), dead = 0;
  while (out.length < n && dead < order.length) {
    const c = order[i++ % order.length], p = pools[c];
    if (p.t.length < 2 || !p.f.length) { dead++; continue; }
    dead = 0;
    out.push({ cat: c, items: shuffle([{ ...p.t.pop(), lie: false }, { ...p.t.pop(), lie: false }, { ...p.f.pop(), lie: true }]).map(m => ({ s: m.s, lie: m.lie, why: m.why })) });
  }
  return out;
}
const ttAvail = c => c === 'easy' ? 15 : ttBank().filter(r => c === 'mix' || r.cat === c).length;

App.screens.ttSetup = (el) => {
  const s = App.data.settings, cats = ttCats();
  const cur = cats.includes(s.ttCat) || s.ttCat === 'easy' ? s.ttCat : 'mix';
  let mode = s.ttMode === 'stories' ? 'stories' : 'topic';
  el.innerHTML = `
    <div class="setup">
      <h1>🤥 Two Truths and a Lie</h1>
      <div class="panel">
        <p style="font-size:20px;margin:0 0 14px">Three statements pop up — <b class="tt-tg">two are true</b> and <b class="tt-tl">one is a lie</b>. Can the room spot the lie?</p>
        <div class="mode-pick" id="ttMode">
          <button class="mode ${mode === 'topic' ? 'on' : ''}" data-m="topic"><b>🧠 Topic mode</b><small>Two facts and a myth from a topic — with the "here’s why" on the reveal</small></button>
          <button class="mode ${mode === 'stories' ? 'on' : ''}" data-m="stories"><b>🙋 Our stories</b><small>Group members take turns typing their own two truths and a lie</small></button>
        </div>
        <div id="ttTopicOpts">
          <div class="field-row">
            <label class="field"><span>Topic</span><select class="input" id="ttCat">
              <option value="mix" ${cur === 'mix' ? 'selected' : ''}>🎲 Mix of everything — ${ttAvail('mix')} rounds</option>
              ${cats.map(c => `<option value="${esc(c)}" ${cur === c ? 'selected' : ''}>${esc(c)} — ${ttAvail(c)} rounds</option>`).join('')}
              <option value="easy" ${cur === 'easy' ? 'selected' : ''}>🙂 Easier mix (from Myth or Fact)</option></select></label>
            <label class="field"><span>How many?</span><select class="input" id="ttN"></select></label>
          </div>
        </div>
        <div class="hint" id="ttHint"></div>
      </div>
      <button class="btn xl pink" id="go">Start! ▶</button>
    </div>`;
  const paint = () => {
    $$('#ttMode .mode', el).forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    $('#ttTopicOpts', el).hidden = mode !== 'topic';
    $('#ttHint', el).innerHTML = mode === 'topic'
      ? 'The lies are sneaky twists on real facts! Tap the statement the room thinks is the lie (or press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>), then <b>Reveal</b>.'
      : 'One person types their statements while everyone else looks away 🙈 — then the room guesses. No scores, just stories.';
  };
  $$('#ttMode .mode', el).forEach(b => b.onclick = () => { mode = b.dataset.m; paint(); });
  // 10–15 rounds, depending on how many the topic has
  const fillN = () => {
    const av = ttAvail($('#ttCat', el).value), want = s.ttN || 10;
    const opts = [...new Set([10, 12, 15].filter(n => n <= av).concat(av < 15 && av >= 10 ? [av] : []))].sort((a, b) => a - b);
    if (!opts.length) opts.push(av);
    $('#ttN', el).innerHTML = opts.map(n => `<option value="${n}" ${n === Math.min(want, av) || (!opts.includes(want) && n === opts[0]) ? 'selected' : ''}>${n === av && av < 15 ? `All ${n}` : n} rounds</option>`).join('');
  };
  $('#ttCat', el).onchange = fillN; fillN();
  paint();
  $('#go', el).onclick = () => {
    s.ttMode = mode;
    if (mode === 'stories') { App.save(); return App.show('ttStory', { n: 0 }); }
    s.ttCat = $('#ttCat', el).value; s.ttN = +$('#ttN', el).value; App.save();
    const rounds = ttRounds(s.ttCat, s.ttN);
    if (!rounds.length) return toast('Not enough statements in that topic yet.');
    App.show('ttPlay', { rounds });
  };
};

// Our Stories: the storyteller types three statements and marks the lie (others look away)
App.screens.ttStory = (el, opts) => {
  App.gameBar({ title: '🤥 Two Truths and a Lie' });
  el.innerHTML = `
    <div class="setup tt-story">
      <h1>🙈 Everyone else, look away!</h1>
      <div class="panel">
        <label class="field"><span>Storyteller’s name (optional)</span><input class="input" id="ttName" maxlength="24" autocomplete="off" placeholder="e.g. Sam"></label>
        <p class="tt-story-tip">Type two things that are <b>true</b> about you and one that’s <b>a lie</b> — then tap the 🤥 next to the lie.</p>
        ${[0, 1, 2].map(i => `<div class="tt-in-row">
          <span class="tt-in-n">${i + 1}</span>
          <input class="input tt-in" data-i="${i}" maxlength="120" autocomplete="off" placeholder="${['I have been to the ocean', 'I can juggle', 'I once met a famous chef'][i]}">
          <button class="tt-lie-pick" data-i="${i}" title="This one is the lie">🤥</button></div>`).join('')}
      </div>
      <button class="btn xl pink" id="ttReady" disabled>Hide it & let them guess ▶</button>
    </div>`;
  let lie = -1;
  const ready = () => {
    const ok = $$('.tt-in', el).every(i => i.value.trim().length >= 2) && lie >= 0;
    $('#ttReady', el).disabled = !ok;
  };
  $$('.tt-lie-pick', el).forEach(b => b.onclick = () => {
    lie = +b.dataset.i; Sfx.click();
    $$('.tt-lie-pick', el).forEach(x => x.classList.toggle('on', +x.dataset.i === lie));
    $$('.tt-in-row', el).forEach((r, i) => r.classList.toggle('is-lie', i === lie)); ready();
  });
  $$('.tt-in', el).forEach(i => i.oninput = ready);
  $('#ttName', el).focus();
  $('#ttReady', el).onclick = () => {
    const items = shuffle($$('.tt-in', el).map((i, k) => ({ s: i.value.trim(), lie: k === lie })));
    const name = $('#ttName', el).value.trim();
    App.show('ttPlay', { rounds: [{ cat: '', who: name, items }], stories: true, n: opts.n || 0 });
  };
};

App.screens.ttPlay = (el, opts) => {
  const { rounds, stories } = opts;
  let r = 0, pick = -1, shown = false, spotted = 0, over = false;
  App.gameBar({ title: '🤥 Two Truths and a Lie' });
  el.innerHTML = `
    <div class="tt">
      <div class="dr-top"><span class="dr-count" id="ttCount"></span><span class="pill" id="ttPill"></span></div>
      <div class="tt-ask" id="ttAsk"></div>
      <div class="tt-cards" id="ttCards"></div>
      <div class="mf-acts" id="ttActs"></div>
    </div>`;
  const acts = (h, hs = {}) => { $('#ttActs', el).innerHTML = h; Object.entries(hs).forEach(([id, fn]) => { const b = $('#' + id, el); if (b) b.onclick = fn; }); };
  function show() {
    const R = rounds[r]; pick = -1; shown = false;
    HostView.set?.({ game: '🤥 Two Truths and a Lie', meta: stories ? (R.who || 'Our stories') : `${R.cat} · ${r + 1} of ${rounds.length}`,
      prompt: R.items.map((x, i) => `${i + 1}. ${x.s}${x.lie ? '  ← LIE' : ''}`).join('\n') });
    $('#ttCount', el).textContent = stories ? '' : `${r + 1} of ${rounds.length}`;
    $('#ttPill', el).textContent = R.cat || ''; $('#ttPill', el).style.visibility = R.cat ? '' : 'hidden';
    $('#ttAsk', el).innerHTML = stories && R.who ? `Which of <b>${esc(R.who)}</b>’s is the lie? 🤔` : 'Which one is the lie? 🤔';
    const box = $('#ttCards', el);
    box.className = 'tt-cards'; void box.offsetWidth; box.classList.add('in');
    box.innerHTML = R.items.map((x, i) => `
      <button class="tt-card" data-i="${i}" style="--d:${i * 0.08}s">
        <span class="tt-num">${i + 1}</span><span class="tt-s">${esc(x.s)}</span>
        <span class="tt-tag"></span>
        <span class="tt-why"></span>
      </button>`).join('');
    $$('.tt-card', box).forEach(b => b.onclick = () => choose(+b.dataset.i));
    acts(`<button class="btn lg pink" id="ttReveal" disabled>🎭 Reveal <kbd>Space</kbd></button>`, { ttReveal: reveal });
  }
  function choose(i) {
    if (shown || over) return;
    pick = i; Sfx.click();
    $$('.tt-card', el).forEach((b, k) => b.classList.toggle('picked', k === i));
    $('#ttReveal', el).disabled = false;
  }
  function reveal() {
    if (shown || over || pick < 0) return; shown = true;
    const R = rounds[r], right = R.items[pick].lie;
    const box = $('#ttCards', el); box.classList.add('shown');
    $$('.tt-card', box).forEach((b, k) => {
      const x = R.items[k];
      b.classList.add(x.lie ? 'is-lie' : 'is-true');
      $('.tt-tag', b).textContent = x.lie ? '🤥 THE LIE' : '✅ TRUE';
      if (x.why) $('.tt-why', b).textContent = x.why;
    });
    if (right) { spotted++; Sfx.ding?.(); confetti(900); } else Sfx.buzz?.();
    $('#ttAsk', el).innerHTML = right ? '🎉 You spotted the lie!' : '😮 Fooled you! Here’s the lie…';
    const last = stories || r + 1 >= rounds.length;
    acts(stories
      ? `<button class="btn ghost" id="ttDone">✅ All done</button><button class="btn lg pink" id="ttNextP">🙋 Next storyteller ▶</button>`
      : `<button class="btn lg pink" id="ttNext">${last ? 'Finish 🎉' : 'Next ▶'} <kbd>Space</kbd></button>`,
      { ttNext: next, ttNextP: () => App.show('ttStory', { n: (opts.n || 0) + 1 }), ttDone: () => finish(true) });
  }
  function next() { if (!shown || over) return; if (r + 1 >= rounds.length) return finish(); r++; show(); }
  function finish(storiesDone) {
    confetti(2200); Sfx.fanfare?.();
    $('#ttCount', el).textContent = ''; $('#ttPill', el).style.visibility = 'hidden';
    $('#ttAsk', el).textContent = '🎉 That’s a wrap!';
    $('#ttCards', el).className = 'tt-cards done';
    $('#ttCards', el).innerHTML = storiesDone
      ? `<div class="tt-end">Thanks for sharing your stories!<br><small>Now we know a little more about each other.</small></div>`
      : `<div class="tt-end">The room spotted <b>${spotted}</b> of <b>${rounds.length}</b> lies!<br><small>${spotted === rounds.length ? 'Perfect — nobody can fool this group! 🕵️' : spotted >= rounds.length / 2 ? 'Sharp detectives! 🕵️' : 'Those lies were sneaky! 😄'}</small></div>`;
    acts(`<button class="btn lg pink" id="ttAgain">Play again ▶</button>`, { ttAgain: () => App.show('ttSetup') });
    over = true;
  }
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (['1', '2', '3'].includes(e.key)) choose(+e.key - 1);
    else if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); shown ? (stories ? null : next()) : reveal(); }
  };
  document.addEventListener('keydown', onKey);
  show();
  return () => document.removeEventListener('keydown', onKey);
};
