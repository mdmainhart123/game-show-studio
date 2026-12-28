// 💬 Check-In Wheel — a warm way to open group. Spin, land on a slice (a win, energy, mood
// weather, gratitude…), and a check-in question pops up for whoever's turn it is.
// Then "Pass it on" for the next person. No points, no pressure — "Pass" is always okay.
const CHECKIN = [
  { k: 'win', e: '🏆', label: 'A Win', c: '#f5b83d', q: [
    'What is one win from this week — big or small?', 'What is something you’re proud of lately?',
    'What went better than you expected this week?', 'What is a small victory from today?',
    'What is a win from this year that still makes you smile?',
    'What is a small party-season win — a gift wrapped, a plan made, a recipe that worked?', 'What is one thing you finished this week that felt good to cross off the list?' ] },
  { k: 'energy', e: '🔋', label: 'Energy', c: '#4cc38a', q: [
    'Rate your energy from 1 to 10. What’s behind that number?', 'What gave you energy this week?',
    'What drained your battery this week, and what helps recharge it?', 'What time of day do you feel your best?' ] },
  { k: 'weather', e: '🌤️', label: 'Mood Weather', c: '#5aa8ff', q: [
    'If your mood were weather today, what would it be?', 'What’s the forecast for the rest of your week?',
    'Sunny, cloudy or stormy — how’s your inside weather today?', 'What would turn today’s clouds into sunshine?' ] },
  { k: 'grateful', e: '🙏', label: 'Grateful', c: '#e8708f', q: [
    'What is one thing you’re grateful for today?', 'Who is someone you’re thankful for this week, and why?',
    'What is a simple thing that made you smile lately?', 'What is something you have now that you once hoped for?',
    'What is something from this year you’re still grateful for?',
    'What is a kindness someone showed you that you still think about?',
    'Who is someone whose company you’re grateful for?',
    'What is one party or gathering you are still grateful happened?', 'What is a winter comfort — a food, a blanket, a cozy place — that you are grateful for?' ] },
  { k: 'goal', e: '🎯', label: 'Goal', c: '#9b7bea', q: [
    'What is one small goal for this week?', 'What is one thing you want to get done before we meet again?',
    'What step are you taking toward something that matters to you?', 'What would make this week a good week?',
    'What is one intention you’d like to set for the new year?',
    'What is one kind act you’d like to do before we meet again?',
    'What is one small step toward connection you’d like to take this week?' ] },
  { k: 'coping', e: '💪', label: 'Coping', c: '#2fb5b0', q: [
    'What is something that helped you cope this week?', 'When things got tough, what did you do that helped?',
    'What is a go-to skill that keeps you steady?', 'Who or what do you lean on when you need support?',
    'What helped you through the hardest part of this year?',
    'What is one plan you have for a stressful moment this season?',
    'When a moment gets tense, what is your go-to way to reset?' ] },
  { k: 'connect', e: '🤝', label: 'Connection', c: '#ff8a5c', q: [
    'Who made your week a little better?', 'When did you feel connected to someone this week?',
    'Who is someone you’d like to reach out to soon?', 'What is a kind thing someone did for you lately?',
    'What is a kind thing you could do for someone this week?',
    'What is a small moment of connection you noticed this week?',
    'Who is the first person you would put on your holiday party guest list, and why?', 'Who would you love to sit next to at a holiday meal, and why?' ] },
  { k: 'fun', e: '🎵', label: 'Just for Fun', c: '#d36bd6', q: [
    'What song matches your mood today?', 'What is the best thing you ate this week?',
    'What made you laugh recently?', 'If today had a theme song, what would it be?',
    'If you could invite one dream guest to a holiday party — anyone at all — who would it be?', 'At a party, what is your role: snack scout, game starter, music maker or storyteller?', 'Which Misfit Toy are you most like — and what makes you one of a kind?', 'Are you Team Heat Miser or Team Snow Miser — toasty warm or snow-day cozy?', 'If you could add one brand-new tradition to the holidays, what would it be?' ] },
  { k: 'care', e: '🛁', label: 'Self-Care', c: '#6fc4e8', q: [
    'What is one way you took care of yourself this week?', 'What does a perfect relaxing evening look like for you?',
    'What helps you unwind after a long day?', 'What is one kind thing you can do for yourself today?',
    'How could you be a little kinder to yourself this week?',
    'What is one thing you did this week that got you around people?',
    'What is one way you’re protecting your peace this season?' ] },
  { k: 'ahead', e: '🔮', label: 'Looking Ahead', c: '#7c8cf0', q: [
    'What is something you’re looking forward to?', 'What are you hoping for this month?',
    'What is something new you’d like to try?', 'Where do you hope to be a year from now?',
    'Where do you hope to be by this time next year?',
    'What is one holiday moment you’re genuinely looking forward to?',
    'What is one thing you want to make time for before the year ends?' ] },
  { k: 'newyear', e: '🎆', label: 'New Year', c: '#f2c14e', q: [
    'What is one thing from this year that you’re proud of?', 'What is one hope you’re carrying into January?',
    'What is one thing you’d like to leave behind in the old year?', 'What is one small thing you’re looking forward to in the new year?',
    'What is one kind thing you could do for yourself this January?', 'What is one lesson from this year you want to carry with you?' ] },
];

App.screens.checkin = (el) => {
  const N = CHECKIN.length, seg = 360 / N;
  let rot = 0, spinning = false, landed = null, turns = 0, lastQ = {}, tickT = [];
  App.gameBar({ title: '💬 Check-In Wheel' });
  // wheel slices (SVG), pointer at the top — colors come from the current look (styles.css)
  const R = 196, cx = 220, cy = 220;
  const pt = (a, r) => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)];
  const slices = CHECKIN.map((s, i) => {
    const a0 = i * seg, a1 = a0 + seg, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), mid = a0 + seg / 2;
    const [ex, ey] = pt(mid, R * 0.66);
    return `<g class="ci-slice c${i % 5}" data-i="${i}">
      <path d="M${cx},${cy} L${x0},${y0} A${R},${R} 0 0,1 ${x1},${y1} Z"/>
      <text x="${ex}" y="${ey}" font-size="40" text-anchor="middle" dominant-baseline="central" transform="rotate(${mid} ${ex} ${ey})">${s.e}</text></g>`;
  }).join('');
  const bulbs = Array.from({ length: 30 }, (_, i) => { const [bx, by] = pt(i * 12 + 6, R + 12); return `<circle class="ci-bulb${i % 2 ? ' alt' : ''}" cx="${bx}" cy="${by}" r="4.6"/>`; }).join('');
  const pegs = CHECKIN.map((_, i) => { const [px, py] = pt(i * seg, R - 3); return `<circle class="ci-peg" cx="${px}" cy="${py}" r="4"/>`; }).join('');
  el.innerHTML = `
    <div class="ci">
      <div class="ci-wheelbox">
        <svg class="ci-pointer" viewBox="0 0 60 56" aria-hidden="true"><path d="M30 54 L4 6 Q2 2 7 2 H53 Q58 2 56 6 Z"/></svg>
        <svg class="ci-wheel" id="ciWheel" viewBox="0 0 440 440" aria-label="Check-in wheel">
          <circle class="ci-rim" cx="${cx}" cy="${cy}" r="${R + 20}"/>
          ${bulbs}
          <g id="ciRot">${slices}<circle class="ci-shine" cx="${cx}" cy="${cy}" r="${R}"/>${pegs}</g>
          <circle class="ci-hubc" cx="${cx}" cy="${cy}" r="44"/>
          <text class="ci-hubt" x="${cx}" y="${cy + 1}" text-anchor="middle" dominant-baseline="central">SPIN</text>
        </svg>
        <button class="ci-hub" id="ciHub" title="Spin" aria-label="Spin the wheel"></button>
      </div>
      <div class="ci-side">
        <div class="ci-card" id="ciCard">
          <div class="ci-card-top">Welcome to check-in! 👋</div>
          <div class="ci-q">Spin the wheel to get started.</div>
          <div class="ci-note">Share as much or as little as you like — passing is always okay.</div>
        </div>
        <div class="ci-acts" id="ciActs"></div>
        <div class="ci-count" id="ciCount"></div>
      </div>
    </div>`;
  const wheel = $('#ciRot', el);
  const acts = (h, hs = {}) => { $('#ciActs', el).innerHTML = h; Object.entries(hs).forEach(([id, fn]) => { const b = $('#' + id, el); if (b) b.onclick = fn; }); };
  // 🔁 no-repeat cycle (same App.cycles system as the question games): each slice's
  // questions are dealt without repeats — across sessions too — until that slice's
  // pool runs out, then a fresh shuffled cycle begins. Settings → Reset all question
  // cycles covers check-ins as well, since it's the same storage.
  const pickQ = s => { const q = Cycles.draw('checkin', s.k, s.q, 1)[0]; lastQ[s.k] = q; return q; };
  function idle() {
    acts(`<button class="btn lg pink ci-btn" id="ciSpin">🎡 Spin</button>`, { ciSpin: spin });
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
    acts(`<button class="btn lg pink ci-btn" disabled>🎡 Spinning…</button>`);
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
    card.style.setProperty('--c', `var(--c${CHECKIN.indexOf(s) % 5})`);
    card.innerHTML = `<div class="ci-card-top"><span class="ci-chip">${s.e} ${esc(s.label)}</span></div>
      <div class="ci-q">${esc(q)}</div>
      <div class="ci-note">Share as much or as little as you like — passing is always okay.</div>`;
    acts(`<button class="btn lg ghost ci-btn" id="ciOther">🔄 New question</button>
      <button class="btn lg pink ci-btn" id="ciPass">🎡 Spin again</button>`,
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
