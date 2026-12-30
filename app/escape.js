// 🔐 Escape Room — the whole group works together against the clock. Three locks open at once
// (word lock, trivia safe, Myth or Fact light switches); solving all three unchains the bookshelf
// (a scrambled note). Each lock drops one piece of the door code, marked with a symbol; the door
// shows the symbols in order. Enter the code, the door swings open, everyone escaped.
// Rooms are built from a topic set that's already in the app (words, trivia, phrases, myths).
// No points, no losing: when time runs out the host can add 5 more minutes.

// Story rooms: a set name → its story and a code word that fits the topic.
const ER_ROOMS = [
  { set: 'Intrusive Thoughts', name: 'The Thought Lab', ic: '🧪', code: 'PASS',
    story: 'A scientist locked up the lab and left their notes behind. Everything they learned about how thoughts work is the key out. Thoughts come and go, and so can you!',
    win: 'Just like a thought: you noticed it, worked with it, and let it pass.' },
  { set: 'Winter SAD', name: 'The Winter Cabin', ic: '🏔️', code: 'GLOW', snow: true,
    story: 'Snowed in at a mountain cabin! Find the light, the warmth and the routines that get you out before dark.',
    win: 'You found your glow, even in the middle of winter.' },
  { set: 'Hope and the Future', name: 'The Time Capsule', ic: '⏳', code: 'HOPE',
    story: 'Your future self locked you inside the time capsule room and left one note: "Everything you need is already in here."',
    win: 'Your future self knew you could do it.' },
  { set: 'New Year, New Intentions', name: 'The Countdown Room', ic: '🎆', code: '2027',
    story: 'The clock is ticking toward midnight. Open every lock to ring in the new year on the other side of the door.',
    win: 'Happy New Year! You started it as a team.' },
  { set: 'Christmas', name: 'The Holiday Workshop', ic: '🎁', code: 'GIFT', snow: true,
    story: 'The elves locked the workshop for the night with the last gifts still inside. Crack the codes and deliver some cheer!',
    win: 'The gifts are out the door. Nice teamwork!' },
  { set: 'Holiday Party', name: 'The Night Before Lock-In', ic: '🍪', code: 'CAKE', snow: true,
    story: 'It\'s the night before the big holiday party, and the workshop\'s treat vault just clicked shut — with every cookie, cocoa packet and party treat locked inside! The locks are set to today\'s topic. Crack them all, find the code, and save the party!',
    win: 'The vault is open and the treats are saved. This party is officially ON — nice teamwork!' },
];
// Myth or Fact uses slightly different topic names than the question sets.
const ER_MYTH_CAT = {
  'Intrusive Thoughts': "Thoughts Aren't Facts", 'Winter SAD': 'Winter Wellness', 'New Year, New Intentions': 'New Year, New Intentions',
  'Inner Critics': 'Inner Critic & Self-Kindness', 'Holiday Cash': 'Holiday Cash', 'Stressful Holiday Moments': 'Holiday Coping',
  'Peer Pressure & Recovery': 'Peer Pressure & Recovery', 'AI Utilization for Good': 'AI Utilization for Good', 'The Science of Leisure': 'The Science of Leisure',
  'Early Warning System': 'Early Warning System', 'Nutritional Values': 'Food & Nutrition', 'Loneliness': 'Staying Connected',
  'Toxic Relationships': 'Healthy Relationships',
};
// the four locks that give a code piece, each with its own symbol + colour
const ER_LOCKS = [
  { k: 'drawer', name: 'Desk Drawer', what: 'Word lock', sym: '▲', col: '#ff8a3d' },
  { k: 'safe', name: 'Wall Safe', what: 'Trivia safe', sym: '●', col: '#3d9bff' },
  { k: 'lights', name: 'Light Switches', what: 'Myth or Fact', sym: '■', col: '#3ee08f' },
  { k: 'shelf', name: 'Bookshelf', what: 'Scrambled note', sym: '★', col: '#ffd23f' },
];
const ER_HINT_AFTER = 180; // seconds on one lock before "Want a hint?" pops up
// Difficulty: how hard each lock is. Hot Seat levels (lvl 1–5) pick the trivia when a set has them;
// Hard also uses the set's 400/500 Quiz Board clues as multiple choice.
const ER_DIFF = [
  { name: 'Easy', ic: '🟢', wheel: 3, qs: 3, lv: [1, 2], myths: 3, hints: 3, sub: 'Fewer letters, a head start on the note, wrong switches flash' },
  { name: 'Medium', ic: '🟡', wheel: 4, qs: 3, lv: [2, 3, 4], myths: 4, hints: 3, sub: 'The classic room' },
  { name: 'Hard', ic: '🔴', wheel: 6, qs: 4, lv: [4, 5], myths: 6, hints: 2, sub: 'Tougher questions, 6 switches, decoy letters, 2 hints' },
];
// Escape Run: 3 rooms in a row, each one a step harder
// Rooms of the house. A single room is the living room; an Escape Run goes living room → kitchen → attic.
// Each room has its own look, its own names for the lock objects, and a few decorations.
const ER_HOUSE = {
  living: { name: 'The Living Room', cls: 'rm-living', plant: '🪴',
    labels: { drawer: 'Side Table', safe: 'Wall Safe', lights: 'Light Switches', shelf: 'Bookshelf', door: 'Front Door' },
    props: [['rug', ''], ['couch', '🛋️'], ['frame', '🖼️'], ['clock', '🕰️']] },
  kitchen: { name: 'The Kitchen', cls: 'rm-kitchen', plant: '🧺',
    swap: { safe: 'match' }, // the kitchen's oven is a recipe matching lock instead of a trivia safe
    labels: { drawer: 'Kitchen Drawer', safe: 'Old Oven', lights: 'Light Switches', shelf: 'Pantry Shelf', door: 'Back Door' },
    props: [['pots', '🍳'], ['fridge', ''], ['table', ''], ['kettle', '☕'], ['fruit', '🍎']] },
  attic: { name: 'The Attic', cls: 'rm-attic', plant: '🕯️',
    swap: { lights: 'radio' }, // the attic's old radio replaces the light switches: tune out the myth
    labels: { drawer: 'Old Dresser', safe: 'Iron Strongbox', lights: 'Old Radio', shelf: 'Dusty Shelf', door: 'Attic Hatch' },
    props: [['beams', ''], ['web', '🕸️'], ['boxes', '📦'], ['box2', '📦'], ['trunk', '🧳']] },
};
const ER_STAGES = ['living', 'kitchen', 'attic'].map(k => ({ k, name: ER_HOUSE[k].name }));
// Holiday decorations by topic
const erDeco = set => /christmas|holiday/i.test(set) ? 'xmas' : /new year|year in review/i.test(set) ? 'newyear' : /thanksgiving/i.test(set) ? 'fall' : /halloween/i.test(set) ? 'halloween' : '';
const ER_DECO = {
  xmas: [['tree', '🎄'], ['gift1', '🎁'], ['gift2', '🎁'], ['stock1', '🧦'], ['stock2', '🧦'], ['wreath', '']],
  newyear: [['bal1', '🎈'], ['bal2', '🎈'], ['bal3', '🎈'], ['party', '🎉'], ['hat', '🥳']],
  fall: [['pump1', '🎃'], ['corn', '🌽'], ['leaf1', '🍁'], ['leaf2', '🍂'], ['pie', '🥧']],
  halloween: [['pump1', '🎃'], ['pump2', '🎃'], ['bat1', '🦇'], ['bat2', '🦇'], ['ghost', '👻'], ['web2', '🕸️']],
};

const erNorm = s => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const erInSet = (k, set) => (App.data[k] || []).filter(x => (x.sets || []).includes(set));
const erWords = set => erInSet('words', set).filter(w => /^[A-Za-z]{5}$/.test(w.word || ''));
const erTrivia = set => erInSet('trivia', set).filter(q => q.question && q.answer && (q.wrong || []).filter(Boolean).length >= 1);
const erPhrases = (set, hard) => erInSet('wheel', set).filter(p => {
  const ws = String(p.phrase || '').toUpperCase().split(/\s+/).filter(Boolean);
  return ws.length >= 2 && ws.length <= (hard ? 6 : 5) && ws.every(w => /^[A-Z'\-]+$/.test(w) && w.length <= (hard ? 9 : 10)) && ws.join('').length <= (hard ? 26 : 24) && ws.some(w => w.length >= 3);
});
// trivia for the safe, by difficulty. Uses Hot Seat levels when the set has them; Hard adds 400/500 Quiz Board clues.
function erPickQs(set, diff, n, used) {
  const pool = erTrivia(set).filter(q => !used.has('q' + q.question)), all = pool.length >= n ? pool : erTrivia(set);
  const want = ER_DIFF[diff].lv, lv = q => q.lvl || 0;
  let out = [];
  if (all.filter(q => lv(q)).length >= n * 2) {
    out = shuffle(all.filter(q => want.includes(lv(q))));
    if (out.length < n) out.push(...shuffle(all.filter(q => !out.includes(q))).sort((a, b) => Math.abs(lv(a) - want[0]) - Math.abs(lv(b) - want[0])));
  } else if (diff === 2) {
    const clues = (App.data.board || []).filter(c => c.board === set && c.value >= 400 && c.answer && !/^(myth|fact|true|false)$/i.test(c.answer.trim()) && !used.has('q' + c.clue));
    const answers = (App.data.board || []).filter(c => c.board === set && c.answer && !/^(myth|fact|true|false)$/i.test(c.answer.trim()));
    const asQ = c => {
      const same = shuffle(answers.filter(a => a.category === c.category && erNorm(a.answer) !== erNorm(c.answer)));
      const other = shuffle(answers.filter(a => a.category !== c.category && erNorm(a.answer) !== erNorm(c.answer)));
      const wrong = [...new Set([...same, ...other].map(a => a.answer.trim()))].slice(0, 3);
      return wrong.length === 3 ? { question: c.clue, answer: c.answer.trim(), wrong } : null;
    };
    const bq = shuffle(clues).map(asQ).filter(Boolean).slice(0, Math.ceil(n / 2));
    // the rest: the set's longest (usually hardest) trivia questions
    const tq = all.slice().sort((a, b) => (b.question.length + b.answer.length) - (a.question.length + a.answer.length)).slice(0, Math.max(n * 2, 6));
    out = [...bq, ...shuffle(tq)];
  } else if (diff === 0) {
    out = shuffle(all.slice().sort((a, b) => (a.question.length + a.answer.length) - (b.question.length + b.answer.length)).slice(0, Math.max(n * 2, 6)));
  } else out = shuffle(all);
  return shuffle(out.slice(0, n));
}
function erMyths(set) {
  const M = window.GS_ACTIVITIES?.myths || [];
  const want = ER_MYTH_CAT[set] || set, n = erNorm(want);
  const mine = M.filter(m => erNorm(m.cat) === n);
  return mine.length >= 4 ? mine : M.filter(m => !/christmas|holiday/i.test(m.cat) || /christmas|holiday/i.test(set));
}
// every set that has enough material for a full room
function erSets() {
  const names = new Set();
  ['words', 'trivia', 'wheel'].forEach(k => (App.data[k] || []).forEach(x => (x.sets || []).forEach(s => names.add(s))));
  return [...names].filter(s => erWords(s).length && erTrivia(s).length >= 3 && erPhrases(s).length).sort((a, b) => a.localeCompare(b));
}
const erRoomFor = set => ER_ROOMS.find(r => r.set === set) || {
  set, name: `The ${set} Room`, ic: '🔐', code: null,
  story: `The door just locked behind you! Everything you need to get out is hidden in this room, and every clue connects to today's topic: ${set}.`,
  win: 'You worked it out together. Great teamwork!',
};
const erTime = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;

// ---------------------------------------------------------------- setup
App.screens.escapeSetup = (el) => {
  const s = App.data.settings, sets = erSets();
  const rooms = ER_ROOMS.filter(r => sets.includes(r.set));
  let pick = sets.includes(s.erSet) ? s.erSet : (rooms[0]?.set || sets[0] || '');
  const others = sets.filter(x => !rooms.some(r => r.set === x));
  el.innerHTML = `
    <div class="setup er-setup">
      <h1>🔐 Escape Room</h1>
      <p class="er-tag">Work together to open every lock and escape before time runs out!</p>
      ${sets.length ? `
      <div class="er-rooms">
        ${rooms.map(r => `<button class="er-room" data-set="${esc(r.set)}"><span class="ic">${r.ic}</span><b>${esc(r.name)}</b><small>${esc(r.set)}</small></button>`).join('')}
        <label class="er-room any" data-set=""><span class="ic">🗝️</span><b>Any topic</b>
          <select class="input" id="erAny"><option value="">Pick a topic…</option>${Archive.options(others.map(x => ({ value: x, label: x, name: x, selected: x === pick })))}</select></label>
      </div>
      <div class="er-opts">
        <div class="er-seg" id="erDiff"><span class="er-seg-l">Difficulty</span>${ER_DIFF.map((d, i) => `<button data-v="${i}">${d.ic} ${d.name}</button>`).join('')}</div>
        <div class="er-seg" id="erMode"><span class="er-seg-l">Play</span><button data-v="one">🚪 One room</button><button data-v="run">🏃 Escape Run · 3 rooms</button></div>
      </div>
      <div class="er-sub" id="erSub"></div>
      <div class="er-go">
        <label class="field"><span id="erMinL">Time</span><select class="input" id="erMin"></select></label>
        <button class="btn xl pink" id="go">Enter the room ▶</button>
      </div>
      <div class="hint">Everyone plays together. A volunteer taps the answers while the group calls out ideas. Stuck? Every lock has 💡 hints.</div>`
      : `<div class="panel"><p style="font-size:20px">Escape Room builds its rooms from your question sets. Add a set with Word Guess words, trivia and Spin &amp; Solve puzzles to play.</p></div>`}
    </div>`;
  if (!sets.length) return;
  const mark = () => {
    $$('.er-room', el).forEach(b => b.classList.toggle('on', !!b.dataset.set && b.dataset.set === pick));
    $('.er-room.any', el).classList.toggle('on', others.includes(pick));
  };
  $$('button.er-room', el).forEach(b => b.onclick = () => { Sfx.click(); pick = b.dataset.set; mark(); });
  $('#erAny', el).onchange = e => { if (e.target.value) { pick = e.target.value; Sfx.click(); mark(); } };
  mark();
  let diff = [0, 1, 2].includes(s.erDiff) ? s.erDiff : 1, mode = s.erMode === 'run' ? 'run' : 'one';
  const paintOpts = () => {
    $$('#erDiff button', el).forEach(b => b.classList.toggle('on', +b.dataset.v === diff));
    $$('#erMode button', el).forEach(b => b.classList.toggle('on', b.dataset.v === mode));
    const run = mode === 'run', mins = run ? [10, 12, 15] : [15, 20, 30], cur = run ? (s.erRunMin || 12) : (s.erMin || 20);
    $('#erMin', el).innerHTML = mins.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${m} minutes${run ? ' per room' : ''}</option>`).join('');
    $('#erMinL', el).textContent = run ? 'Time per room' : 'Time';
    const steps = [diff, Math.min(diff + 1, 2), 2];
    $('#erSub', el).innerHTML = run
      ? `3 rooms, each a step harder: ${steps.map((d, i) => `<b>${ER_STAGES[i].name}</b> (${ER_DIFF[d].name})`).join(' → ')}`
      : `${ER_DIFF[diff].ic} <b>${ER_DIFF[diff].name}:</b> ${ER_DIFF[diff].sub}`;
  };
  $$('#erDiff button', el).forEach(b => b.onclick = () => { diff = +b.dataset.v; Sfx.click(); paintOpts(); });
  $$('#erMode button', el).forEach(b => b.onclick = () => { mode = b.dataset.v; Sfx.click(); paintOpts(); });
  paintOpts();
  $('#go', el).onclick = () => {
    if (!pick) return toast('Pick a room or a topic first', true);
    const m = +$('#erMin', el).value;
    s.erSet = pick; s.erDiff = diff; s.erMode = mode; if (mode === 'run') s.erRunMin = m; else s.erMin = m; App.save();
    App.show('escapePlay', { set: pick, minutes: m, diff, run: mode === 'run' ? { stage: 0, start: diff, used: [], times: [] } : null });
  };
};

// ---------------------------------------------------------------- the room
App.screens.escapePlay = (el, opts) => {
  const set = opts.set, base = erRoomFor(set), run = opts.run, D = ER_DIFF[opts.diff ?? 1];
  const stage = run ? ER_STAGES[run.stage] : null, house = ER_HOUSE[stage ? stage.k : 'living'], deco = erDeco(set), lastRoom = !run || run.stage === ER_STAGES.length - 1;
  // in a run, rooms 1–2 get their own name and a number code; the story room's code word opens the last door
  const room = run ? { ...base, name: `${stage.name}`, code: lastRoom ? base.code : null, story: run.stage === 0 ? base.story : `Room ${run.stage + 1} of 3: ${stage.name}. ${run.stage === 1 ? 'The next door locked behind you. It gets trickier from here!' : 'The last room. Get through this door and you are free!'}` } : base;
  const used = new Set(run ? run.used : []);
  const fresh = (list, key) => { const f = list.filter(x => !used.has(key(x))); return f.length ? f : list; };
  // ---- build the puzzles from the set
  const word = shuffle(fresh(erWords(set), w => 'w' + w.word))[0], W = word.word.toUpperCase();
  const qs = erPickQs(set, opts.diff ?? 1, D.qs, used);
  const myths = (() => {
    const all = shuffle(fresh(erMyths(set), m => 'm' + m.s)), f = all.filter(m => m.fact), m = all.filter(m => !m.fact), n = D.myths;
    const pick = [...m.slice(0, Math.ceil(n / 2)), ...f.slice(0, Math.floor(n / 2))];
    return shuffle(pick.length === n ? pick : all.slice(0, n));
  })();
  // Easy gets the shortest phrases, Hard the longest
  const phrase = (() => { const ps = fresh(erPhrases(set, D === ER_DIFF[2]), p => 'p' + p.phrase).sort((a, b) => a.phrase.length - b.phrase.length), third = Math.max(1, Math.ceil(ps.length / 3));
    const band = D === ER_DIFF[0] ? ps.slice(0, third) : D === ER_DIFF[2] ? ps.slice(-third) : ps; return shuffle(band)[0]; })();
  const P = phrase.phrase.toUpperCase().split(/\s+/);
  const usedNow = [...used, 'w' + word.word, ...qs.map(q => 'q' + q.question), ...myths.map(m => 'm' + m.s), 'p' + phrase.phrase];
  // a matching Quiz Board clue makes a nicer word-lock clue than the set name
  const wordClue = (() => {
    const b = (App.data.board || []).find(c => erNorm(c.answer) === erNorm(W));
    if (b) return b.clue;
    const t = (App.data.trivia || []).find(q => erNorm(q.answer) === erNorm(W));
    if (t) return t.question;
    return word.hint && erNorm(word.hint) !== erNorm(set) ? word.hint : '';
  })();
  // ---- room swaps: the kitchen's recipe match (crossword word + clue pairs) and the attic's radio (spot the myth)
  const kind = { safe: house.swap?.safe || 'trivia', lights: house.swap?.lights || 'switches' };
  const pairs = kind.safe !== 'match' ? [] : (() => {
    const n = [3, 4, 5][opts.diff ?? 1];
    const cr = (App.data.cross || []).filter(c => c.title === set || (c.sets || []).includes(set)).flatMap(c => c.entries || [])
      .filter(e => e.word && e.clue && e.clue.length <= 70 && e.word.length <= 16 && erNorm(e.word) !== erNorm(W)).map(e => ({ a: e.clue, b: e.word.toUpperCase() }));
    const bd = (App.data.board || []).filter(c => c.board === set && c.answer && c.clue && c.clue.length <= 90 && c.answer.length <= 22 && !/^(myth|fact|true|false)$/i.test(c.answer.trim())).map(c => ({ a: c.clue, b: c.answer.trim() }));
    const tq = erTrivia(set).filter(q => q.question.length <= 90 && q.answer.length <= 22).map(q => ({ a: q.question, b: q.answer }));
    const out = [], seen = new Set();
    for (const x of [...shuffle(fresh(cr, x => 'c' + x.b)), ...shuffle(bd), ...shuffle(tq)]) { const k = erNorm(x.b); if (!seen.has(k)) { seen.add(k); out.push(x); } if (out.length >= n) break; }
    return out;
  })();
  const radio = kind.lights !== 'radio' ? [] : (() => {
    const n = [2, 3, 4][opts.diff ?? 1];
    const all = (window.GS_ACTIVITIES?.myths || []).filter(m => !/christmas|holiday/i.test(m.cat) || /christmas|holiday/i.test(set));
    const mine = erMyths(set);
    const ff = shuffle(fresh(mine.filter(m => m.fact), m => 'm' + m.s)), mm = shuffle(fresh(mine.filter(m => !m.fact), m => 'm' + m.s));
    const used2 = new Set();
    const extraF = shuffle(all.filter(m => m.fact && !used2.has(m.s))), extraM = shuffle(all.filter(m => !m.fact && !used2.has(m.s)));
    const F = [...ff, ...extraF].filter(m => !used2.has(m.s)), M = [...mm, ...extraM].filter(m => !used2.has(m.s));
    return Array.from({ length: n }, (_, i) => ({ myth: M[i], opts: shuffle([M[i], F[i * 2], F[i * 2 + 1]]) })).filter(r => r.opts.every(Boolean));
  })();
  usedNow.push(...pairs.map(x => 'c' + x.b), ...radio.flatMap(r => r.opts.map(m => 'm' + m.s)));
  // ---- the door code: symbols in a random order on the door; each lock gives the piece for its symbol
  const doorOrder = shuffle(ER_LOCKS.map(l => l.k));
  const code = room.code || Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('');
  const digits = /^\d+$/.test(code);
  const piece = {}; doorOrder.forEach((k, i) => { piece[k] = code[i]; });
  const L = k => ER_LOCKS.find(l => l.k === k);

  const st = { solved: {}, hints: {}, open: null, openSince: 0, onLock: {}, total: opts.minutes * 60, left: opts.minutes * 60, last: Date.now(), running: false, over: false, shared: false, miss: {} };
  App.gameBar({ title: `${room.ic} ${esc(room.name)}${run ? ` <small class="er-runpill">Room ${run.stage + 1}/3</small>` : ''} <small class="er-diffpill d${opts.diff ?? 1}">${D.name}</small>`, extra: `<span class="er-clock" id="erClock">${erTime(st.left)}</span>`, endAction: async () => { if (await confirmBox('Leave the room? The game will end.', 'Leave')) App.show('escapeSetup'); } });

  el.innerHTML = `
    <div class="er ${room.snow || deco === 'xmas' ? 'snowy' : ''} ${house.cls} ${deco ? 'deco-' + deco : ''}">
      <div class="er-pan" id="erPan"><div class="er-scene" id="erScene">
        <div class="er-wall"></div><div class="er-floor"></div>
        <div class="er-lamp" id="erLamp"><i></i><b></b></div>
        <div class="er-props">${house.props.map(([c, e]) => `<span class="er-prop p-${c}">${e}</span>`).join('')}
          ${deco ? `<span class="er-garland"></span>${ER_DECO[deco].map(([c, e]) => `<span class="er-prop d-${c}">${e}</span>`).join('')}` : ''}</div>
        <div class="er-dark" id="erDark"></div>

        <button class="er-obj er-desk" data-k="drawer" style="--lc:${L('drawer').col}">
          <span class="er-art"><span class="top"></span><span class="drawer"><i></i></span><span class="leg l"></span><span class="leg r"></span><span class="er-plant">${house.plant}</span></span>
          <span class="er-badge">${L('drawer').sym}</span><span class="er-lbl">${house.labels.drawer}<small>Word lock</small></span></button>

        <button class="er-obj er-safe ${kind.safe === 'match' ? 'is-match' : ''}" data-k="safe" style="--lc:${L('safe').col}">
          <span class="er-art"><span class="door"><span class="dial"></span><span class="lights">${(kind.safe === 'match' ? pairs : qs).map(() => '<i></i>').join('')}</span></span>${kind.safe === 'match' ? '<span class="er-cards">🗂️</span>' : ''}</span>
          <span class="er-badge">${L('safe').sym}</span><span class="er-lbl">${house.labels.safe}<small>${kind.safe === 'match' ? 'Match the recipe cards' : 'Trivia'}</small></span></button>

        <button class="er-obj er-switch ${kind.lights === 'radio' ? 'is-radio' : ''}" data-k="lights" style="--lc:${L('lights').col}">
          <span class="er-art">${kind.lights === 'radio' ? `<span class="radio"><span class="spk"></span><span class="dialr"><i></i></span><span class="leds">${radio.map(() => '<i></i>').join('')}</span></span>` : '<span class="plate"><i></i><i></i><i></i><i></i></span>'}</span>
          <span class="er-badge">${L('lights').sym}</span><span class="er-lbl">${house.labels.lights}<small>${kind.lights === 'radio' ? 'Tune out the myth' : 'Myth or Fact'}</small></span></button>

        <button class="er-obj er-window" data-k="window">
          <span class="er-art"><span class="sky"><span class="sun"></span><span class="flakes"></span></span><span class="bars"></span></span>
          <span class="er-badge bonus">+2</span><span class="er-lbl">Window<small>Bonus time</small></span></button>

        <button class="er-obj er-shelf locked" data-k="shelf" style="--lc:${L('shelf').col}">
          <span class="er-art"><span class="row">${'<i></i>'.repeat(6)}</span><span class="row">${'<i></i>'.repeat(5)}<span class="note">📜</span></span><span class="row">${'<i></i>'.repeat(6)}</span>
            <span class="chain a"></span><span class="chain b"></span><span class="padlock">🔒</span></span>
          <span class="er-badge">${L('shelf').sym}</span><span class="er-lbl">${house.labels.shelf}<small id="erShelfSub">Opens after 3 locks</small></span></button>

        <button class="er-obj er-door" data-k="door">
          <span class="er-art"><span class="slab"><span class="panel1"></span><span class="panel2"></span><span class="knob"></span>
            <span class="syms">${doorOrder.map(k => `<i style="color:${L(k).col}">${L(k).sym}</i>`).join('')}</span></span><span class="glow"></span></span>
          <span class="er-lbl">${house.labels.door}<small>Enter the code</small></span></button>
      </div></div>
      <div class="er-swipe" id="erSwipe" hidden>👆 Swipe sideways to see the whole room</div>
      <div class="er-bar">
        <button class="btn ghost sm" id="erStory">📜 Story</button>
        <div class="er-code" id="erCode">${ER_LOCKS.map(l => `<div class="er-slot" data-k="${l.k}" style="--lc:${l.col}"><span class="sym">${l.sym}</span><b>?</b></div>`).join('')}</div>
        <div class="er-prog" id="erProg">0 of 4 pieces found</div>
      </div>
      <div class="er-pop" id="erPop" hidden></div>
    </div>`;
  const scene = $('#erScene', el), pop = $('#erPop', el);
  // 📱 small screens: the room keeps its shape and scrolls sideways instead of squashing
  const pan = $('#erPan', el), swipe = $('#erSwipe', el);
  requestAnimationFrame(() => { if (pan.scrollWidth > pan.clientWidth + 8) swipe.hidden = false; });
  pan.addEventListener('scroll', () => { swipe.hidden = true; }, { once: true, passive: true });

  // ---- clock
  const clockEl = () => $('#erClock');
  const tickT = setInterval(() => {
    const now = Date.now(), dt = (now - st.last) / 1000; st.last = now;
    if (!st.running || st.over) return;
    st.left -= dt;
    if (st.open && !st.solved[st.open]) st.onLock[st.open] = (st.onLock[st.open] || 0) + dt;
    const c = clockEl();
    if (c) {
      c.textContent = erTime(Math.ceil(Math.max(0, st.left)));
      c.classList.toggle('low', st.left <= 60);
      if (st.left <= 10 && st.left > 0 && Math.ceil(st.left) !== st.lastTick) { st.lastTick = Math.ceil(st.left); Sfx.tick(); c.classList.remove('beat'); void c.offsetWidth; c.classList.add('beat'); }
    }
    if (st.open && !st.solved[st.open] && (st.onLock[st.open] || 0) >= ER_HINT_AFTER) $('#erHint', pop)?.classList.add('nudge');
    if (st.left <= 0) timeUp();
  }, 250);

  // ---- story card (also the intro)
  function story(first) {
    st.running = false;
    pop.hidden = false; pop.className = 'er-pop story';
    pop.innerHTML = `<div class="er-card er-story">
      <div class="er-story-ic">${room.ic}</div>
      <h2>${esc(room.name)}</h2>
      <p>${esc(room.story)}</p>
      <ul class="er-how">
        <li><b>Tap anything with a symbol</b> to open its lock. Three are open now; the bookshelf unlocks after them.</li>
        <li>Each lock gives one <b>piece of the code</b>. The door shows which symbol goes where.</li>
        <li>Open the <b>window</b> any time to share and win 2 extra minutes.</li>
      </ul>
      <button class="btn xl pink" id="erBegin">${first ? `Start the clock: ${opts.minutes}:00 ▶` : 'Back to the room ▶'}</button></div>`;
    $('#erBegin', pop).onclick = () => { Sfx.click(); closePop(); st.running = true; st.last = Date.now(); if (first) { scene.classList.add('awake'); Sfx.whoosh(); Cat?.show(); Cat?.cheer($('.er-desk', scene), "Let's go! 🐾"); } };
  }
  $('#erStory', el).onclick = () => { if (!st.over) story(false); };

  // ---- objects
  $$('.er-obj', scene).forEach(b => b.onclick = () => {
    if (st.over) return;
    const k = b.dataset.k;
    if (k === 'shelf' && !shelfOpen()) { Sfx.noLetter(); shake(b); toast('Chained shut! Open the other three locks first.'); return; }
    if (st.solved[k] && k !== 'window') { Sfx.click(); toast(`Already open: that piece is ${L(k)?.sym || ''} ${piece[k] || ''}`); return; }
    Sfx.click(); openLock(k, b);
  });
  const shelfOpen = () => ['drawer', 'safe', 'lights'].every(k => st.solved[k]);
  function shake(n) { n.classList.remove('er-shake'); void n.offsetWidth; n.classList.add('er-shake'); }

  function openLock(k, from) {
    st.open = k;
    const r = from.getBoundingClientRect(), pr = el.querySelector('.er').getBoundingClientRect();
    pop.style.setProperty('--ox', `${r.left + r.width / 2 - pr.left}px`);
    pop.style.setProperty('--oy', `${r.top + r.height / 2 - pr.top}px`);
    pop.hidden = false; pop.className = 'er-pop zoom';
    const lock = L(k);
    const head = (title, sub) => `<div class="er-head"><span class="er-hsym" style="color:${lock ? lock.col : 'var(--yellow)'}">${lock ? lock.sym : (k === 'door' ? '🚪' : '🪟')}</span>
      <div><h2>${title}</h2><small>${sub}</small></div><div class="spacer"></div>
      ${k === 'window' || k === 'door' ? '' : `<button class="btn ghost sm er-hintbtn" id="erHint">💡 Hint <span id="erHintN"></span></button>`}
      <button class="btn ghost sm" id="erBack">✕ Back to room</button></div>`;
    const builders = { drawer: drawerLock, safe: kind.safe === 'match' ? matchLock : safeLock, lights: kind.lights === 'radio' ? radioLock : lightsLock, shelf: shelfLock, window: windowCard, door: doorLock };
    pop.innerHTML = `<div class="er-card er-lock-${k}">${head(...({
      drawer: [house.labels.drawer, 'A 5-letter word lock. Roll the letters to spell a word about ' + esc(set) + '.'],
      safe: kind.safe === 'match' ? [house.labels.safe, `Match each recipe card to its word to heat the oven. ${pairs.length} pairs.`] : [house.labels.safe, `Answer ${qs.length} questions to light every dial.`],
      lights: kind.lights === 'radio' ? [house.labels.lights, `Every station plays two facts and one myth. Tune out the myth! ${radio.length} stations.`] : [house.labels.lights, 'Set each switch to MYTH or FACT, then test the lights.'],
      shelf: [house.labels.shelf, 'The note is scrambled! Unscramble each word.'],
      window: ['The Window', 'Share as a group and win 2 extra minutes.'],
      door: [house.labels.door, 'Enter the code in the order the door shows.'],
    }[k]))}<div class="er-body" id="erBody"></div></div>`;
    $('#erBack', pop).onclick = () => { Sfx.click(); closePop(); };
    builders[k]($('#erBody', pop));
    paintHint();
    // the host window (☰ Menu → host view) shows this lock's answer
    const ans = { drawer: W, safe: ansSafe(), lights: ansLights(), shelf: P.join(' '), door: code }[k];
    if (ans) HostView.set({ game: '🔐 Escape Room', meta: `${room.name} · ${house.labels[k] || 'Window'}`, answer: ans, answerLabel: `Door code: ${code}` });
    setTimeout(() => { if (st.open === k) Cat?.settle(); }, 380);
  }
  function ansSafe() { return kind.safe === 'match' ? pairs.map(x => x.b).join(' · ') : qs.map((q, i) => `${i + 1}. ${q.answer}`).join('  '); }
  function ansLights() { return kind.lights === 'radio' ? radio.map((r, i) => `${i + 1}. Myth: ${r.myth.s}`).join('  ') : myths.map((m, i) => `${i + 1} ${m.fact ? 'FACT' : 'MYTH'}`).join(' · '); }
  function closePop() { pop.hidden = true; pop.className = 'er-pop'; pop.innerHTML = ''; st.open = null; setTimeout(() => { if (!st.open && !st.over) Cat?.settle(); }, 0); HostView.set({ game: '🔐 Escape Room', meta: room.name, answer: `Door code: ${code}` }); }
  function paintHint() {
    const b = $('#erHint', pop); if (!b) return;
    const used = st.hints[st.open] || 0;
    $('#erHintN', pop).textContent = `${D.hints - used} left`;
    b.disabled = used >= D.hints || st.solved[st.open];
    b.onclick = () => { if (b.disabled) return; st.hints[st.open] = used + 1; b.classList.remove('nudge'); st.onLock[st.open] = 0; Sfx.reveal(); hintFns[st.open]?.(used + 1); paintHint(); };
  }
  const hintFns = {};

  // ---- 🐈 the helper cat: opens locks when the group gets it right; tilts its head, pats the lock
  // and says "try again" when it's wrong; after 2 misses in a row it nudges the hint button.
  // Calm mode: it only fades in and out. Cat turned off (Settings): no cat at all.
  const Cat = (() => {
    if (App.data.settings.kitty === false || typeof Kitty === 'undefined') return null;
    const root = el.querySelector('.er'), calm = () => !!(App.calm && App.calm());
    if (Kitty.facesRight === null) Kitty.facesRight = Kitty.detectFacing();
    const coat = Kitty.coat ? Kitty.coat() : Kitty.COATS[0];
    // The helper is always the Cat (the Christmas character companions were
    // removed Dec 26, 2026 — companion.js now only ever reports 'cat').
    const faceR = Kitty.facesRight;
    const c = document.createElement('div');
    c.className = 'er-kit'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = `<div class="er-kit-bub"></div><div class="er-kit-body sit"><span class="k-body"><span class="k-emoji" style="filter:${coat.f}">🐈</span></span></div>`;
    // 🧢 WINTER: in Winter mode the helper cat wears the knit beanie too.
    // Like the wandering cat's, it sits ON .k-body (the element that bobs/tilts),
    // not on the flipping wrapper — same Dec 22, 2026 anchoring rule as kitty.js.
    if (document.body.classList.contains('season-winter') && Kitty.BEANIE) {
      const h = document.createElement('span');
      h.className = 'er-kit-beanie'; h.innerHTML = Kitty.BEANIE;
      // same first beanie seating as the wandering cat's (see kitty.js),
      // nudged a touch for the helper's slightly larger body
      h.style.left = Kitty.facesRight ? '26%' : '1%';
      $('.er-kit-body .k-body', c).appendChild(h);
    }
    // 🎆 NEW YEAR: in New Year mode the helper wears the gold party hat
    // instead of the beanie — same .k-body anchoring and left offsets as the
    // wandering cat's party hat (see kitty.js).
    if (document.body.classList.contains('season-newyear') && Kitty.PARTYHAT) {
      const h = document.createElement('span');
      h.className = 'er-kit-partyhat'; h.innerHTML = Kitty.PARTYHAT;
      h.style.left = Kitty.facesRight ? '26%' : '1%';
      $('.er-kit-body .k-body', c).appendChild(h);
    }
    root.appendChild(c);
    const body = $('.er-kit-body', c), bub = $('.er-kit-bub', c);
    let x = 40, y = 0, run = 0, bubT;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const pose = p => { body.className = 'er-kit-body ' + p; };
    const at = (nx, ny, dirFrom) => {
      if (dirFrom !== undefined) c.style.setProperty('--dir', (nx >= dirFrom ? 1 : -1) * (faceR ? -1 : 1));
      x = nx; y = ny; c.style.left = x + 'px'; c.style.top = y + 'px';
    };
    const rel = node => { const r = node.getBoundingClientRect(), R = root.getBoundingClientRect(); return { l: r.left - R.left, t: r.top - R.top, w: r.width, h: r.height }; };
    // where the cat waits: on the puzzle card's lower-left corner, or on the floor of the room
    const home = () => {
      const card = $('.er-pop:not([hidden]) .er-card', root);
      if (card) { const b = rel(card); return [b.l + 14, b.t + b.h - 62]; }
      const sc = rel(scene); return [sc.l + sc.w * 0.30, sc.t + sc.h - 70];
    };
    const say = (t, ms = 1600) => { clearTimeout(bubT); bub.textContent = t; c.classList.add('talk'); bubT = setTimeout(() => c.classList.remove('talk'), ms); };
    // walk (or trot) to a spot; Calm mode just fades there
    async function go(nx, ny, id, fast) {
      if (calm()) { c.classList.add('hide'); await sleep(220); if (id !== run) return false; c.style.transition = 'none'; at(nx, ny); void c.offsetWidth; c.style.transition = ''; c.classList.remove('hide'); await sleep(260); return id === run; }
      const d = Math.hypot(nx - x, ny - y), ms = Math.min(1100, Math.max(260, d * (fast ? 1.1 : 1.8)));
      c.style.transitionDuration = ms + 'ms'; pose(fast ? 'run' : 'walk'); at(nx, ny, x); await sleep(ms);
      return id === run;
    }
    // stand just beside a thing (left of it if there's room), feet level with its bottom edge
    const target = node => { const b = rel(node), R = root.getBoundingClientRect(); const lx = b.l - 66; return [lx > 4 ? lx : Math.min(b.l + b.w + 6, R.width - 70), b.t + b.h - 66]; };
    return {
      show() { const [hx, hy] = home(); c.style.transition = 'none'; at(hx, hy, hx - 1); void c.offsetWidth; c.style.transition = ''; c.classList.add('on'); pose('sit'); },
      async settle() { const id = ++run; const [hx, hy] = home(); if (await go(hx, hy, id)) pose('sit'); },
      // ✓ right: trot over and open the lock
      async cheer(node, line = 'Got it! 🔓') {
        const id = ++run; if (!node || !node.isConnected) return;
        const [tx, ty] = target(node);
        if (!(await go(tx, ty, id, true))) return;
        pose(calm() ? 'sit' : 'bat'); say(line, 1300); await sleep(650); if (id !== run) return;
        pose('sit'); await sleep(500); if (id !== run) return;
        this.settle();
      },
      // ✗ wrong: head tilt, a curious paw-tap, "hmm", then sits and grooms ("try again")
      async puzzled(node, misses) {
        const id = ++run; if (!node || !node.isConnected) return;
        const [tx, ty] = target(node);
        if (!(await go(tx, ty, id))) return;
        pose(calm() ? 'sit' : 'tilt'); say('Hmm… 🤔', 1500); await sleep(700); if (id !== run) return;
        if (!calm()) { pose('bat'); await sleep(420); if (id !== run) return; }
        pose(calm() ? 'sit' : 'groom'); say(misses >= 2 ? 'Psst… 💡' : 'Try again! 🐾', 1400); await sleep(1000); if (id !== run) return;
        const hb = $('#erHint:not([disabled])', root);
        if (misses >= 2 && hb) {
          const [hx, hy] = target(hb);
          if (!(await go(hx, hy + 6, id))) return;
          pose(calm() ? 'sit' : 'bat'); hb.classList.add('nudge'); say('Want a hint? 💡', 2200); await sleep(800); if (id !== run) return;
        }
        pose('sit'); await sleep(300); if (id !== run) return;
        this.settle();
      },
      // the lock is open: run to the object in the room and pop it open
      async openLock(node) {
        const id = ++run; if (!node) return;
        const [tx, ty] = target(node);
        if (!(await go(tx, Math.min(ty, rel(scene).t + rel(scene).h - 60), id, true))) return;
        pose(calm() ? 'sit' : 'bat'); say('🔓!', 900); await sleep(550);
        if (id === run) { pose('sit'); setTimeout(() => { if (id === run) this.settle(); }, 1400); }
      },
      async exit(door) { const id = ++run; const [tx, ty] = target(door); await go(tx, ty, id, true); if (id !== run) return; say('Freedom! 🎉', 2000); c.classList.add('hide'); },
      remove() { run++; c.remove(); },
    };
  })();
  // a wrong answer: shame-free sound + the cat helps
  function miss(k, node) {
    Sfx.wrong();
    st.miss[k] = (st.miss[k] || 0) + 1;
    Cat?.puzzled(node, st.miss[k]);
  }
  function good(k, node, line) { st.miss[k] = 0; Cat?.cheer(node, line); }

  // ---- a lock is solved: piece flies to the code bar
  function solve(k, done) {
    if (st.solved[k]) return;
    st.solved[k] = true;
    Sfx.correct();
    const obj = $(`.er-obj[data-k="${k}"]`, scene);
    obj.classList.add('solved');
    setTimeout(() => { done?.(); }, 0);
    st.miss[k] = 0;
    setTimeout(() => {
      if (st.open === k) closePop();
      if (Cat) { Cat.openLock(obj); setTimeout(() => flyPiece(k), 700); } else flyPiece(k);
    }, 1500);
  }
  function flyPiece(k) {
    const obj = $(`.er-obj[data-k="${k}"] .er-badge`, scene), slot = $(`.er-slot[data-k="${k}"]`, el), lock = L(k);
    const a = obj.getBoundingClientRect(), b = slot.getBoundingClientRect();
    const t = document.createElement('div');
    t.className = 'er-token'; t.style.setProperty('--lc', lock.col);
    t.innerHTML = `<span class="sym">${lock.sym}</span><b>${esc(piece[k])}</b>`;
    t.style.left = a.left + a.width / 2 + 'px'; t.style.top = a.top + a.height / 2 + 'px';
    document.body.appendChild(t);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      t.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(1)`;
    }));
    setTimeout(() => {
      t.remove(); Sfx.bell();
      slot.classList.add('got'); $('b', slot).textContent = piece[k];
      const n = ER_LOCKS.filter(l => st.solved[l.k]).length;
      $('#erProg', el).textContent = n === 4 ? 'All 4 pieces! Head for the door 🚪' : `${n} of 4 pieces found`;
      if (k !== 'shelf' && shelfOpen()) unchainShelf();
      if (n === 4) { $('.er-door', scene).classList.add('ready'); Sfx.fanfare(); }
    }, 1000);
  }
  function unchainShelf() {
    const sh = $('.er-shelf', scene);
    if (!sh.classList.contains('locked')) return;
    sh.classList.remove('locked'); sh.classList.add('unchain');
    $('#erShelfSub', el).textContent = 'Scrambled note';
    Sfx.loseTurn?.(); setTimeout(() => Sfx.ding(), 450);
    toast(`🔗 The chains fell off the ${house.labels.shelf.toLowerCase()}!`);
  }

  // ---------------- 🔤 Desk drawer: 5 letter wheels
  function drawerLock(body) {
    // each wheel offers the right letter + 3 others (like a real word padlock)
    const NW = D.wheel;
    st.wheels ||= [...W].map((ch, j) => {
      const pool = shuffle([...'ABCDEFGHIJKLMNOPRSTUWY'].filter(x => x !== ch)).slice(0, NW - 1), o = shuffle([ch, ...pool]);
      const head = D === ER_DIFF[0] && j === 0; // Easy: the first letter starts locked in
      return { opts: o, i: head ? o.indexOf(ch) : Math.floor(Math.random() * NW), fixed: head };
    });
    // make sure the starting position isn't already the answer
    if (!st.solved.drawer && st.wheels.every((w, j) => w.opts[w.i] === W[j])) st.wheels[4].i = (st.wheels[4].i + 1) % NW;
    body.innerHTML = `
      ${wordClue ? `<div class="er-clue">🔎 <b>Clue:</b> ${esc(wordClue)}</div>` : `<div class="er-clue">🔎 <b>Clue:</b> a 5-letter word from <b>${esc(set)}</b>.</div>`}
      <div class="er-wheels" id="erWheels">${st.wheels.map((w, j) => `
        <div class="er-wheel ${w.fixed ? 'fixed' : ''}" data-j="${j}">
          <button class="up" aria-label="Previous letter">▲</button>
          <div class="win"><span class="l">${w.opts[w.i]}</span></div>
          <button class="dn" aria-label="Next letter">▼</button></div>`).join('')}</div>
      <div class="er-msg" id="erMsg">Roll each wheel ▲ ▼ until it spells a word, then try the lock.</div>
      <button class="btn xl pink" id="erTry">🔓 Try the lock</button>`;
    const paint = (j, dir) => {
      const w = st.wheels[j], node = $(`.er-wheel[data-j="${j}"]`, body), l = $('.l', node);
      l.textContent = w.opts[w.i]; node.classList.toggle('fixed', w.fixed);
      if (dir) { l.classList.remove('rollU', 'rollD'); void l.offsetWidth; l.classList.add(dir > 0 ? 'rollD' : 'rollU'); }
    };
    $$('.er-wheel', body).forEach(n => {
      const j = +n.dataset.j, w = st.wheels[j];
      $('.up', n).onclick = () => { if (w.fixed || st.solved.drawer) return; w.i = (w.i + NW - 1) % NW; Sfx.tileTurn(); paint(j, -1); };
      $('.dn', n).onclick = () => { if (w.fixed || st.solved.drawer) return; w.i = (w.i + 1) % NW; Sfx.tileTurn(); paint(j, 1); };
    });
    const msg = $('#erMsg', body);
    $('#erTry', body).onclick = () => {
      if (st.solved.drawer) return;
      const guess = st.wheels.map(w => w.opts[w.i]).join('');
      if (guess === W) {
        msg.innerHTML = `<b class="ok">✓ ${W}!</b> The drawer slides open…`;
        $('#erWheels', body).classList.add('win');
        Cat?.cheer($('#erWheels', body), `${W}! 🔓`); solve('drawer');
      } else {
        const right = [...guess].filter((c, j) => c === W[j]).length;
        miss('drawer', $('#erTry', body)); shake($('#erWheels', body));
        msg.innerHTML = `Not quite. <b>${right} of 5</b> letters are in the right spot.`;
      }
    };
    if (st.solved.drawer) { $('#erWheels', body).classList.add('win'); msg.innerHTML = `<b class="ok">✓ ${W}</b>`; }
    hintFns.drawer = n => {
      const easy = D === ER_DIFF[0], last = n >= D.hints && D !== ER_DIFF[2];
      const reveal = last ? [0, 1, 2, 3, 4] : easy ? (n === 1 ? [0, 4] : [0, 2, 4]) : (n === 1 ? [0] : [0, 2, 4]);
      reveal.forEach(j => { const w = st.wheels[j]; w.i = w.opts.indexOf(W[j]); w.fixed = true; paint(j, 1); });
      msg.innerHTML = last ? `💡 The word is <b>${W}</b>. Tap Try the lock!` : `💡 ${reveal.length} letters are locked in.`;
    };
  }

  // ---------------- 🔢 Wall safe: 3 trivia questions
  function safeLock(body) {
    st.qi ??= 0; st.out ||= {};
    const q = () => qs[st.qi];
    const draw = () => {
      if (st.qi >= qs.length) {
        body.innerHTML = `<div class="er-dials">${qs.map(() => '<i class="on"></i>').join('')}</div><div class="er-msg"><b class="ok">✓ The safe clicks open!</b></div>`;
        return;
      }
      const cur = q(); cur._opts ||= shuffle([cur.answer, ...cur.wrong.filter(Boolean).slice(0, 3)]);
      const out = st.out[st.qi] ||= [];
      body.innerHTML = `
        <div class="er-dials">${qs.map((_, j) => `<i class="${j < st.qi ? 'on' : ''}"></i>`).join('')}</div>
        <div class="er-q"><small>Question ${st.qi + 1} of ${qs.length}</small>${esc(cur.question)}</div>
        <div class="er-ans">${cur._opts.map((o, j) => `<button class="er-a ${out.includes(o) ? 'out' : ''}" data-j="${j}"><span>${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}</div>`;
      $$('.er-a', body).forEach(b => b.onclick = () => {
        const o = cur._opts[+b.dataset.j];
        if (out.includes(o)) return;
        if (o === cur.answer) {
          b.classList.add('right'); Sfx.ding(); good('safe', b, st.qi + 1 < qs.length ? 'Yes! 🐾' : 'Got it! 🔓');
          const dial = $$('.er-dials i', body)[st.qi]; dial.classList.add('on', 'pop');
          $$('.er-safe .lights i', scene)[st.qi]?.classList.add('on');
          st.qi++;
          setTimeout(() => { if (st.qi >= qs.length) { solve('safe'); } if (st.open === 'safe') draw(); }, 900);
        } else { out.push(o); b.classList.add('out'); shake(b); miss('safe', b); }
      });
    };
    draw();
    hintFns.safe = () => {
      if (st.qi >= qs.length) return;
      const cur = q(), out = st.out[st.qi] ||= [];
      const w = cur._opts.find(o => o !== cur.answer && !out.includes(o));
      if (w) out.push(w); else return;
      draw(); toast('💡 One wrong answer crossed out');
    };
  }

  // ---------------- 💡 Light switches: Myth or Fact
  function lightsLock(body) {
    st.sw ||= myths.map(() => null); st.lockedSw ||= [];
    body.innerHTML = `
      <div class="er-bulbs ${myths.length > 4 ? 'many' : ''}" id="erBulbs">${myths.map(() => '<i></i>').join('')}</div>
      <div class="er-sws ${myths.length > 4 ? 'many' : ''}">${myths.map((m, j) => `
        <div class="er-sw ${st.lockedSw.includes(j) ? 'fixed' : ''}" data-j="${j}"><div class="s">${esc(m.s)}${st.lockedSw.includes(j) ? `<small>💡 ${esc(m.why)}</small>` : ''}</div>
          <div class="tog"><button class="m ${st.sw[j] === false ? 'on' : ''}">🧐 MYTH</button><button class="f ${st.sw[j] === true ? 'on' : ''}">✅ FACT</button></div></div>`).join('')}</div>
      <div class="er-msg" id="erMsg">${st.solved.lights ? '<b class="ok">✓ Let there be light!</b>' : `Set all ${myths.length} switches, then test the lights.`}</div>
      <button class="btn xl pink" id="erTest" ${st.solved.lights ? 'disabled' : ''}>💡 Test the lights</button>`;
    if (st.solved.lights) $$('#erBulbs i', body).forEach(b => b.classList.add('on'));
    $$('.er-sw', body).forEach(r => {
      const j = +r.dataset.j;
      const set1 = v => { if (st.solved.lights || st.lockedSw.includes(j)) return; st.sw[j] = v; Sfx.tick(); $('.m', r).classList.toggle('on', v === false); $('.f', r).classList.toggle('on', v === true); };
      $('.m', r).onclick = () => set1(false); $('.f', r).onclick = () => set1(true);
    });
    const msg = $('#erMsg', body);
    $('#erTest', body).onclick = () => {
      if (st.solved.lights) return;
      if (st.sw.some(v => v === null)) { msg.textContent = 'Flip every switch to MYTH or FACT first.'; shake(msg); return; }
      const right = myths.filter((m, j) => st.sw[j] === m.fact).length;
      $$('.er-sw', body).forEach(r => r.classList.remove('wrong'));
      const bulbs = $$('#erBulbs i', body); bulbs.forEach(b => b.classList.remove('on'));
      bulbs.slice(0, right).forEach((b, i) => setTimeout(() => { b.classList.add('on'); Sfx.tone(523 + i * 130, 0.12, 'triangle', 0.12); }, 250 + i * 300));
      setTimeout(() => {
        if (right === myths.length) { msg.innerHTML = '<b class="ok">✓ Let there be light!</b>'; scene.classList.add('lit'); Cat?.cheer($('#erBulbs', body), 'Lights on! 💡'); solve('lights'); }
        else {
          miss('lights', $('#erTest', body));
          if (D === ER_DIFF[0]) { // Easy: the wrong switches flash
            $$('.er-sw', body).forEach(r => { const j = +r.dataset.j; if (st.sw[j] !== myths[j].fact) { r.classList.remove('wrong'); void r.offsetWidth; r.classList.add('wrong'); } });
            msg.innerHTML = `<b>${right} of ${myths.length}</b> lights came on. The flashing switches are wrong!`;
          } else msg.innerHTML = `<b>${right} of ${myths.length}</b> lights came on. Some switches are wrong. Which ones?`;
        }
      }, 300 + right * 300);
    };
    hintFns.lights = () => {
      const j = myths.findIndex((m, i) => !st.lockedSw.includes(i) && st.sw[i] !== m.fact) >= 0 ? myths.findIndex((m, i) => !st.lockedSw.includes(i) && st.sw[i] !== m.fact) : myths.findIndex((m, i) => !st.lockedSw.includes(i));
      if (j < 0) return;
      st.sw[j] = myths[j].fact; st.lockedSw.push(j);
      lightsLock(body); paintHint();
      toast(`💡 Switch ${j + 1} is set for you`);
    };
  }

  // ---------------- 🗂️ Kitchen oven: match each recipe card (clue) to its word
  function matchLock(body) {
    st.mt ||= { done: [], pick: null, L: shuffle(pairs.map((_, i) => i)), R: shuffle(pairs.map((_, i) => i)) };
    const m = st.mt;
    const draw = () => {
      body.innerHTML = `
        <div class="er-dials">${pairs.map((_, j) => `<i class="${j < m.done.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="er-match ${pairs.length > 4 ? 'many' : ''}">
          <div class="col">${m.L.map(i => `<button class="er-mc card ${m.done.includes(i) ? 'done' : ''} ${m.pick === i ? 'sel' : ''}" data-i="${i}">${m.done.includes(i) ? `<em>${m.done.indexOf(i) + 1}</em>` : '📝'} ${esc(pairs[i].a)}</button>`).join('')}</div>
          <div class="col">${m.R.map(i => `<button class="er-mc word ${m.done.includes(i) ? 'done' : ''}" data-i="${i}">${m.done.includes(i) ? `<em>${m.done.indexOf(i) + 1}</em>` : ''}${esc(pairs[i].b)}</button>`).join('')}</div>
        </div>
        <div class="er-msg" id="erMsg">${st.solved.safe ? '<b class="ok">✓ The oven is hot and the door pops open!</b>' : m.pick === null ? 'Tap a recipe card, then tap the word it matches.' : 'Now tap the word that matches.'}</div>`;
      $$('.er-mc.card', body).forEach(b => b.onclick = () => { const i = +b.dataset.i; if (st.solved.safe || m.done.includes(i)) return; m.pick = m.pick === i ? null : i; Sfx.tick(); draw(); });
      $$('.er-mc.word', body).forEach(b => b.onclick = () => {
        const i = +b.dataset.i; if (st.solved.safe || m.done.includes(i)) return;
        if (m.pick === null) { const msg = $('#erMsg', body); msg.textContent = 'Pick a recipe card first (left side).'; shake(msg); return; }
        if (i === m.pick) { matched(i, b); }
        else { shake(b); shake($(`.er-mc.card[data-i="${m.pick}"]`, body)); miss('safe', b); }
      });
    };
    const matched = (i, b) => {
      m.done.push(i); m.pick = null; Sfx.ding();
      $$('.er-safe .lights i', scene)[m.done.length - 1]?.classList.add('on');
      good('safe', $(`.er-mc.card[data-i="${i}"]`, body) || $('.er-dials', body), m.done.length < pairs.length ? 'Yum! 🐾' : 'Done! 🔓');
      draw();
      if (m.done.length >= pairs.length) solve('safe');
    };
    draw();
    hintFns.safe = () => {
      const i = (m.pick !== null && !m.done.includes(m.pick)) ? m.pick : pairs.findIndex((_, j) => !m.done.includes(j));
      if (i < 0) return;
      matched(i); toast('💡 One pair matched for you');
    };
  }

  // ---------------- 📻 Attic radio: every station plays 2 facts and 1 myth. Tune out the myth.
  function radioLock(body) {
    st.rd ??= 0; st.rdOut ||= {};
    const draw = () => {
      if (st.rd >= radio.length) {
        body.innerHTML = `<div class="er-dials">${radio.map(() => '<i class="on"></i>').join('')}</div><div class="er-msg"><b class="ok">✓ The radio hums and the lights flicker on!</b></div>`;
        return;
      }
      const r = radio[st.rd], out = st.rdOut[st.rd] ||= [];
      body.innerHTML = `
        <div class="er-dials">${radio.map((_, j) => `<i class="${j < st.rd ? 'on' : ''}"></i>`).join('')}</div>
        <div class="er-q er-station"><small>📻 Station ${st.rd + 1} of ${radio.length}</small>Two of these are true. Which one is the <b>MYTH</b>?</div>
        <div class="er-ans er-radio-ans">${r.opts.map((o, j) => `<button class="er-a ${out.includes(j) ? 'out' : ''}" data-j="${j}"><span>${j + 1}</span>${esc(o.s)}</button>`).join('')}</div>`;
      $$('.er-a', body).forEach(b => b.onclick = () => {
        const j = +b.dataset.j, o = r.opts[j];
        if (out.includes(j)) return;
        if (o === r.myth) {
          b.classList.add('right'); b.innerHTML += `<small>${esc(o.why || '')}</small>`; Sfx.ding(); good('lights', b, st.rd + 1 < radio.length ? 'Static gone! 🐾' : 'Clear signal! 📻');
          $$('.er-dials i', body)[st.rd]?.classList.add('on', 'pop');
          $$('.er-switch .leds i', scene)[st.rd]?.classList.add('on');
          st.rd++;
          setTimeout(() => { if (st.rd >= radio.length) { scene.classList.add('lit'); solve('lights'); } if (st.open === 'lights') draw(); }, 2200);
        } else { out.push(j); b.classList.add('out', 'truth'); b.innerHTML += '<small>✅ That one is true!</small>'; shake(b); miss('lights', b); }
      });
    };
    draw();
    hintFns.lights = () => {
      if (st.rd >= radio.length) return;
      const r = radio[st.rd], out = st.rdOut[st.rd] ||= [];
      const j = r.opts.findIndex((o, i) => o !== r.myth && !out.includes(i));
      if (j < 0) return;
      out.push(j); draw(); toast('💡 One true statement tuned out');
    };
  }

  // ---------------- 📜 Bookshelf: scrambled note
  function shelfLock(body) {
    st.note ||= P.map(w => {
      const easy = w.length <= 2 || !/[A-Z]/.test(w);
      const letters = [...w];
      if (!easy && D === ER_DIFF[2]) letters.push(shuffle([...'BCDFGHKLMNPRSTW'])[0]); // Hard: one decoy letter per word
      let mix = letters; if (!easy) { for (let n = 0; n < 8 && mix.slice(0, w.length).join('') === w; n++) mix = shuffle(letters); }
      const tiles = mix.map((c, i) => ({ c, i }));
      // Easy: each word's first letter is already in place
      const placed = !easy && D === ER_DIFF[0] ? [tiles.find(t => t.c === w[0])] : [];
      return { w, tiles, placed, keep: placed.length, done: easy };
    });
    body.innerHTML = `
      ${D === ER_DIFF[2] ? '<div class="er-cat">Category: ???</div>' : `<div class="er-cat">${esc(phrase.category || 'Phrase')}</div>`}
      <div class="er-note" id="erNote">${st.note.map((n, wi) => `
        <div class="er-nw ${n.done ? 'done' : ''}" data-w="${wi}">
          <div class="slots">${[...n.w].map((c, i) => `<span class="sl">${n.done ? c : (n.placed[i] ? n.placed[i].c : '')}</span>`).join('')}</div>
          ${n.done ? '' : `<div class="tiles">${n.tiles.map((t, ti) => `<button class="tl ${n.placed.includes(t) ? 'used' : ''}" data-t="${ti}">${t.c}</button>`).join('')}</div>`}
        </div>`).join('')}</div>
      <div class="er-msg" id="erMsg">${st.solved.shelf ? `<b class="ok">✓ "${esc(P.join(' '))}"</b>` : `Tap the letters in order to rebuild each word. Tap a placed letter to take it back.${D === ER_DIFF[2] ? ' Careful: each word has one extra letter that doesn&#39;t belong!' : ''}`}</div>`;
    $$('.er-nw', body).forEach(nd => {
      const n = st.note[+nd.dataset.w];
      if (n.done) return;
      $$('.tl', nd).forEach(b => b.onclick = () => {
        const t = n.tiles[+b.dataset.t]; if (n.placed.includes(t) || n.placed.length >= n.w.length) return;
        n.placed.push(t); Sfx.tileTurn();
        if (n.placed.length === n.w.length) {
          if (n.placed.map(x => x.c).join('') === n.w) { n.done = true; Sfx.bell(); setTimeout(() => good('shelf', $(`.er-nw[data-w="${nd.dataset.w}"]`, pop), 'Yes! 🐾'), 30); }
          else { miss('shelf', $(`.er-nw[data-w="${nd.dataset.w}"]`, body)); shelfLock(body); const node = $(`.er-nw[data-w="${nd.dataset.w}"]`, body); shake(node); setTimeout(() => { n.placed = n.placed.slice(0, n.keep); if (st.open === 'shelf') shelfLock(body); }, 700); return; }
        }
        shelfLock(body);
        if (st.note.every(x => x.done)) solve('shelf');
      });
      $$('.sl', nd).forEach((s, i) => s.onclick = () => { if (i < n.placed.length && i >= n.keep) { n.placed.splice(i); Sfx.click(); shelfLock(body); } });
    });
    if (st.solved.shelf) $('#erNote', body).classList.add('win');
    hintFns.shelf = () => {
      const n = st.note.find(x => !x.done); if (!n) return;
      n.done = true; n.placed = [];
      shelfLock(body); paintHint();
      if (st.note.every(x => x.done)) solve('shelf');
    };
  }

  // ---------------- 🪟 Window: reflection for bonus time
  function windowCard(body) {
    const all = (typeof CHECKIN !== 'undefined' ? CHECKIN : []).flatMap(s => s.q.map(q => ({ q, e: s.e, label: s.label })));
    const pickQ = () => all.length ? all[Math.floor(Math.random() * all.length)] : { q: 'What is one thing that helped you today?', e: '💬', label: 'Share' };
    let cur = pickQ();
    const draw = () => {
      body.innerHTML = `
        <div class="er-reflect"><span class="tag">${cur.e} ${esc(cur.label)}</span><div class="q">${esc(cur.q)}</div>
        <div class="hint">Go around the room or take a few volunteers. Passing is always okay.</div></div>
        <div class="er-acts">
          <button class="btn lg ghost" id="erOther">🔄 Another question</button>
          <button class="btn lg green" id="erShared" ${st.shared ? 'disabled' : ''}>${st.shared ? '✓ Bonus already used' : '✓ We shared! +2 minutes'}</button></div>`;
      $('#erOther', body).onclick = () => { cur = pickQ(); Sfx.click(); draw(); };
      $('#erShared', body).onclick = () => {
        if (st.shared) return; st.shared = true; st.left += 120;
        Sfx.correct(); $('.er-window', scene).classList.add('solved', 'sunny');
        const c = clockEl(); if (c) { c.textContent = erTime(Math.ceil(st.left)); c.classList.remove('bonus'); void c.offsetWidth; c.classList.add('bonus'); }
        toast('☀️ +2 minutes! Thanks for sharing.');
        setTimeout(() => { if (st.open === 'window') closePop(); }, 900);
      };
    };
    draw();
  }

  // ---------------- 🚪 Door: keypad
  function doorLock(body) {
    let typed = '';
    const keys = digits ? '1234567890'.split('') : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    body.innerHTML = `
      <div class="er-doorrow"><span class="er-dl">The door reads</span><div class="er-order">${doorOrder.map(k => `<div class="er-os" style="--lc:${L(k).col}"><span class="sym">${L(k).sym}</span></div>`).join('<span class="arr">→</span>')}</div></div>
      <div class="er-doorrow"><span class="er-dl">Your pieces</span><div class="er-order mine">${ER_LOCKS.map(l => `<div class="er-os" style="--lc:${l.col}"><span class="sym">${l.sym}</span><b>${st.solved[l.k] ? esc(piece[l.k]) : '?'}</b></div>`).join('')}</div></div>
      <div class="er-entry" id="erEntry">${doorOrder.map(() => '<span></span>').join('')}</div>
      <div class="er-keys ${digits ? 'num' : ''}">${keys.map(c => `<button class="k" data-c="${c}">${c}</button>`).join('')}<button class="k wide" data-c="⌫">⌫</button></div>
      <div class="er-msg" id="erMsg">${ER_LOCKS.every(l => st.solved[l.k]) ? 'You have every piece! Match the symbols and type them in the door\'s order.' : `You still need ${4 - ER_LOCKS.filter(l => st.solved[l.k]).length} more piece(s), but you can try a guess.`}</div>`;
    const paint = () => $$('#erEntry span', body).forEach((s, i) => { s.textContent = typed[i] || ''; s.classList.toggle('on', !!typed[i]); });
    const press = c => {
      if (st.over) return;
      if (c === '⌫') { typed = typed.slice(0, -1); Sfx.click(); return paint(); }
      if (typed.length >= code.length) return;
      typed += c; Sfx.tick(); paint();
      if (typed.length === code.length) setTimeout(() => {
        if (typed === code) escape();
        else { Sfx.buzz(); st.miss.door = (st.miss.door || 0) + 1; Cat?.puzzled($('#erEntry', body), 1); shake($('#erEntry', body)); $('#erMsg', body).textContent = 'The door buzzes. Not quite! Check the symbols on the door.'; typed = ''; setTimeout(paint, 400); }
      }, 250);
    };
    $$('.k', body).forEach(b => b.onclick = () => press(b.dataset.c));
    st.doorKey = e => { const c = e.key.toUpperCase(); if (e.key === 'Backspace') press('⌫'); else if (keys.includes(c)) press(c); };
  }

  // ---------------- 🎉 escaped!
  function escape() {
    st.over = true; st.running = false;
    closePop();
    const used = st.total + (st.shared ? 120 : 0) - Math.max(0, st.left);
    const door = $('.er-door', scene); door.classList.add('opening');
    setTimeout(() => Cat?.exit(door), 500);
    const times = run ? [...run.times, Math.round(used)] : null;
    scene.classList.add('escaped');
    Sfx.solve(); setTimeout(() => confetti(4500), 700);
    HostView.set({ game: '🔐 Escape Room', meta: room.name, answer: 'Escaped!' });
    setTimeout(() => {
      pop.hidden = false; pop.className = 'er-pop story';
      pop.innerHTML = `<div class="er-card er-win">
        <div class="er-win-ic">🚪✨</div>
        ${run && !lastRoom ? `<h2>Room ${run.stage + 1} cleared!</h2>
        <p class="er-win-t">in <b>${erTime(Math.round(used))}</b>. ${3 - run.stage - 1} more room${run.stage === 1 ? '' : 's'} to go.</p>
        <p>Next up: <b>${esc(ER_STAGES[run.stage + 1].name)}</b> (${ER_DIFF[nextDiff].ic} ${ER_DIFF[nextDiff].name}). It gets trickier!</p>
        <div class="er-runmap">${ER_STAGES.map((g, i) => `<span class="${i <= run.stage ? 'done' : i === run.stage + 1 ? 'next' : ''}">${i <= run.stage ? '✓' : '🔒'} ${esc(g.name)}</span>`).join('<i>→</i>')}</div>
        <div class="er-acts"><button class="btn xl pink" id="erNext">On to room ${run.stage + 2} ▶</button></div></div>`
        : `<h2>You escaped!</h2>
        <p class="er-win-t">${run ? `All 3 rooms in <b>${erTime(times.reduce((a, b) => a + b, 0))}</b>` : `in <b>${erTime(Math.round(used))}</b>${st.left > 0 ? ` with <b>${erTime(Math.ceil(st.left))}</b> to spare` : ''}`}</p>
        ${run ? `<div class="er-runmap">${ER_STAGES.map((g, i) => `<span class="done">✓ ${esc(g.name)} <small>${erTime(times[i] || 0)}</small></span>`).join('<i>→</i>')}</div>` : ''}
        <p>${esc(room.win)}</p>
        <div class="er-debrief"><b>Talk it over</b><ul><li>What was the easiest lock? The hardest?</li><li>Who helped the group get unstuck?</li><li>What would we do differently next time?</li></ul></div>
        <div class="er-acts"><button class="btn lg ghost" id="erOther">🗝️ Pick another room</button><button class="btn lg pink" id="erAgain">🔄 Play ${run ? 'the run' : 'this room'} again</button></div></div>`}`;
      $('#erNext', pop) && ($('#erNext', pop).onclick = () => nextRoom(times));
      $('#erOther', pop) && ($('#erOther', pop).onclick = () => App.show('escapeSetup'));
      $('#erAgain', pop) && ($('#erAgain', pop).onclick = () => App.show('escapePlay', run ? { ...opts, diff: run.start, run: { stage: 0, start: run.start, used: [], times: [] } } : opts));
    }, 2600);
  }

  // ---------------- 🏃 Escape Run: on to the next room, one step harder
  const nextDiff = run ? Math.min((opts.diff ?? 1) + 1, 2) : 0;
  function nextRoom(times) {
    App.show('escapePlay', { ...opts, diff: run.stage + 1 === 2 ? 2 : nextDiff, run: { ...run, stage: run.stage + 1, used: usedNow, times } });
  }

  // ---------------- ⏰ time's up (no losing: add time or see the answers)
  function timeUp() {
    if (st.over) return;
    st.running = false; st.left = 0; Sfx.loseTurn();
    const c = clockEl(); if (c) c.textContent = '0:00';
    pop.hidden = false; pop.className = 'er-pop story';
    pop.innerHTML = `<div class="er-card er-timeup">
      <div class="er-win-ic">⏰</div><h2>So close!</h2>
      <p>You found <b>${ER_LOCKS.filter(l => st.solved[l.k]).length} of 4</b> pieces. Want 5 more minutes to finish?</p>
      <div class="er-acts"><button class="btn lg ghost" id="erShow">👀 Show the answers</button><button class="btn xl pink" id="erMore">+5 minutes ▶</button></div></div>`;
    $('#erMore', pop).onclick = () => { st.left = 300; st.total += 300; st.last = Date.now(); st.running = true; closePop(); Sfx.whoosh(); };
    $('#erShow', pop).onclick = () => {
      st.over = true;
      pop.innerHTML = `<div class="er-card er-answers"><h2>The answers</h2>
        <ul>
          <li><b style="color:${L('drawer').col}">${L('drawer').sym}</b> ${house.labels.drawer}: <b>${W}</b></li>
          <li><b style="color:${L('safe').col}">${L('safe').sym}</b> ${house.labels.safe}: ${kind.safe === 'match' ? pairs.map(x => `<b>${esc(x.b)}</b> = ${esc(x.a)}`).join('; ') : qs.map((q, i) => `<b>${i + 1}.</b> ${esc(q.answer)}`).join('&nbsp;&nbsp;')}</li>
          <li><b style="color:${L('lights').col}">${L('lights').sym}</b> ${house.labels.lights}: ${kind.lights === 'radio' ? radio.map((r, i) => `<b>${i + 1}.</b> the myth was "${esc(r.myth.s)}"`).join(' ') : myths.map(m => m.fact ? 'FACT' : 'MYTH').join(', ')}</li>
          <li><b style="color:${L('shelf').col}">${L('shelf').sym}</b> ${house.labels.shelf} note: <b>${esc(P.join(' '))}</b></li>
          <li>🚪 Door code: <b>${esc(code)}</b></li></ul>
        <p>${esc(room.win)}</p>
        <div class="er-acts"><button class="btn lg ghost" id="erOther">🗝️ Pick another room</button>${run && !lastRoom ? `<button class="btn lg pink" id="erNext">On to room ${run.stage + 2} ▶</button>` : `<button class="btn lg pink" id="erAgain">🔄 Try this room again</button>`}</div></div>`;
      $('#erOther', pop).onclick = () => App.show('escapeSetup');
      $('#erAgain', pop) && ($('#erAgain', pop).onclick = () => App.show('escapePlay', opts));
      $('#erNext', pop) && ($('#erNext', pop).onclick = () => nextRoom([...(run.times || []), st.total + 300]));
    };
  }

  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'Escape' && st.open) { closePop(); return; }
    if (st.open === 'door' && st.doorKey) st.doorKey(e);
  };
  document.addEventListener('keydown', onKey);
  HostView.set({ game: '🔐 Escape Room', meta: room.name, answer: `Door code: ${code}`, answerLabel: `Word ${W} · Note: ${P.join(' ')}` });
  const wander = Cat && typeof Kitty !== 'undefined' && Kitty.layer;
  if (wander) Kitty.stop(); // one cat at a time: the helper cat replaces the wandering one in here
  story(true);
  return () => { clearInterval(tickT); document.removeEventListener('keydown', onKey); $$('.er-token').forEach(t => t.remove()); Cat?.remove(); if (wander && App.data.settings.kitty !== false) Kitty.start(); };
};
