// 💬 Check-In Wheel — a warm way to open group. Spin, land on a slice (a win, energy, mood
// weather, gratitude…), and a check-in question pops up for whoever's turn it is.
// Then "Pass it on" for the next person. No points, no pressure — "Pass" is always okay.
const CHECKIN = [
  { k: 'win', e: '🏆', label: 'A Win', c: '#f5b83d', q: [
    'What is one win from this week — big or small?', 'What is something you’re proud of lately?',
    'What went better than you expected this week?', 'What is a small victory from today?' ] },
  { k: 'energy', e: '🔋', label: 'Energy', c: '#4cc38a', q: [
    'Rate your energy from 1 to 10. What’s behind that number?', 'What gave you energy this week?',
    'What drained your battery this week, and what helps recharge it?', 'What time of day do you feel your best?' ] },
  { k: 'weather', e: '🌤️', label: 'Mood Weather', c: '#5aa8ff', q: [
    'If your mood were weather today, what would it be?', 'What’s the forecast for the rest of your week?',
    'Sunny, cloudy or stormy — how’s your inside weather today?', 'What would turn today’s clouds into sunshine?' ] },
  { k: 'grateful', e: '🙏', label: 'Grateful', c: '#e8708f', q: [
    'What is one thing you’re grateful for today?', 'Who is someone you’re thankful for this week, and why?',
    'What is a simple thing that made you smile lately?', 'What is something you have now that you once hoped for?' ] },
  { k: 'goal', e: '🎯', label: 'Goal', c: '#9b7bea', q: [
    'What is one small goal for this week?', 'What is one thing you want to get done before we meet again?',
    'What step are you taking toward something that matters to you?', 'What would make this week a good week?' ] },
  { k: 'coping', e: '💪', label: 'Coping', c: '#2fb5b0', q: [
    'What is something that helped you cope this week?', 'When things got tough, what did you do that helped?',
    'What is a go-to skill that keeps you steady?', 'Who or what do you lean on when you need support?' ] },
  { k: 'connect', e: '🤝', label: 'Connection', c: '#ff8a5c', q: [
    'Who made your week a little better?', 'When did you feel connected to someone this week?',
    'Who is someone you’d like to reach out to soon?', 'What is a kind thing someone did for you lately?' ] },
  { k: 'fun', e: '🎵', label: 'Just for Fun', c: '#d36bd6', q: [
    'What song matches your mood today?', 'What is the best thing you ate this week?',
    'What made you laugh recently?', 'If today had a theme song, what would it be?' ] },
  { k: 'care', e: '🛁', label: 'Self-Care', c: '#6fc4e8', q: [
    'What is one way you took care of yourself this week?', 'What does a perfect relaxing evening look like for you?',
    'What helps you unwind after a long day?', 'What is one kind thing you can do for yourself today?' ] },
  { k: 'ahead', e: '🔮', label: 'Looking Ahead', c: '#7c8cf0', q: [
    'What is something you’re looking forward to?', 'What are you hoping for this month?',
    'What is something new you’d like to try?', 'Where do you hope to be a year from now?' ] },
];

App.screens.checkin = (el) => {
  const N = CHECKIN.length, seg = 360 / N;
  let rot = 0, spinning = false, landed = null, turns = 0, lastQ = {}, tickT = [];
  App.gameBar({ title: '💬 Check-In Wheel' });
  // wheel slices (SVG), pointer at the top
  const R = 200, cx = 210, cy = 210;
  const pt = (a, r) => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)];
  const slices = CHECKIN.map((s, i) => {
    const a0 = i * seg, a1 = a0 + seg, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), mid = a0 + seg / 2;
    const [ex, ey] = pt(mid, R * 0.865), [lx, ly] = pt(mid, R * 0.49);
    return `<g class="ci-slice" data-i="${i}">
      <path d="M${cx},${cy} L${x0},${y0} A${R},${R} 0 0,1 ${x1},${y1} Z" fill="${s.c}" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
      <text x="${ex}" y="${ey}" font-size="28" text-anchor="middle" dominant-baseline="central" transform="rotate(${mid} ${ex} ${ey})">${s.e}</text>
      <text x="${lx}" y="${ly}" class="ci-lbl" text-anchor="middle" dominant-baseline="central" transform="rotate(${mid > 180 ? mid + 90 : mid - 90} ${lx} ${ly})">${esc(s.label)}</text></g>`;
  }).join('');
  el.innerHTML = `
    <div class="ci">
      <div class="ci-wheelbox">
        <div class="ci-pointer">▼</div>
        <svg class="ci-wheel" id="ciWheel" viewBox="0 0 420 420" aria-label="Check-in wheel">
          <g id="ciRot">${slices}</g>
          <circle cx="${cx}" cy="${cy}" r="34" fill="#fff" stroke="rgba(0,0,0,.2)" stroke-width="3"/>
          <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="30">💬</text>
        </svg>
        <button class="ci-hub" id="ciHub" title="Spin">SPIN</button>
      </div>
      <div class="ci-side">
        <div class="ci-card" id="ciCard">
          <div class="ci-card-top">Welcome to check-in! 👋</div>
          <div class="ci-q">Tap <b>Spin</b> to get started.</div>
          <div class="ci-note">Answer as much or as little as you like — “pass” is always okay.</div>
        </div>
        <div class="ci-acts" id="ciActs"></div>
        <div class="ci-count" id="ciCount"></div>
      </div>
    </div>`;
  const wheel = $('#ciRot', el);
  const acts = (h, hs = {}) => { $('#ciActs', el).innerHTML = h; Object.entries(hs).forEach(([id, fn]) => { const b = $('#' + id, el); if (b) b.onclick = fn; }); };
  const pickQ = s => { const opts = s.q.filter(q => q !== lastQ[s.k]); const q = opts[Math.floor(Math.random() * opts.length)]; lastQ[s.k] = q; return q; };
  function idle() {
    acts(`<button class="btn xl pink" id="ciSpin">🎡 Spin! <kbd>Space</kbd></button>`, { ciSpin: spin });
  }
  function spin() {
    if (spinning) return; spinning = true;
    tickT.forEach(clearTimeout); tickT = [];
    const target = Math.floor(Math.random() * N);
    // land somewhere inside the target slice (not on a line)
    const within = seg * (0.2 + Math.random() * 0.6);
    const want = 360 - (target * seg + within);             // slice under the top pointer
    const base = Math.ceil(rot / 360) * 360;
    rot = base + 360 * (4 + Math.floor(Math.random() * 2)) + want;
    const dur = 4200;
    wheel.style.transition = `transform ${dur}ms cubic-bezier(.12,.75,.12,1)`;
    wheel.style.transform = `rotate(${rot}deg)`;
    $('#ciCard', el).classList.add('dim');
    acts(`<button class="btn xl pink" disabled>🎡 Spinning…</button>`);
    // ticking that slows down with the wheel
    let t = 0, gap = 45; while (t < dur - 250) { tickT.push(setTimeout(() => Sfx.click(), t)); t += gap; gap *= 1.075; }
    setTimeout(() => land(target), dur + 80);
  }
  function land(i) {
    spinning = false; landed = i; turns++;
    const s = CHECKIN[i];
    Sfx.ding?.();
    $$('.ci-slice', el).forEach(g => g.classList.toggle('hit', +g.dataset.i === i));
    showQ(s, pickQ(s));
    $('#ciCount', el).textContent = turns === 1 ? '1 check-in so far' : `${turns} check-ins so far`;
  }
  function showQ(s, q) {
    HostView.set?.({ game: '💬 Check-In Wheel', meta: s.label, prompt: q });
    const card = $('#ciCard', el);
    card.classList.remove('dim', 'pop'); void card.offsetWidth; card.classList.add('pop');
    card.style.setProperty('--c', s.c);
    card.innerHTML = `<div class="ci-card-top"><span class="ci-chip">${s.e} ${esc(s.label)}</span></div>
      <div class="ci-q">${esc(q)}</div>
      <div class="ci-note">Answer as much or as little as you like — “pass” is always okay.</div>`;
    acts(`<button class="btn ghost" id="ciOther">🔀 Different question</button>
      <button class="btn xl pink" id="ciPass">👉 Pass it on & spin <kbd>Space</kbd></button>`,
      { ciOther: () => showQ(s, pickQ(s)), ciPass: spin });
  }
  $('#ciHub', el).onclick = spin;
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); spin(); }
  };
  document.addEventListener('keydown', onKey);
  idle();
  return () => { document.removeEventListener('keydown', onKey); tickT.forEach(clearTimeout); };
};
