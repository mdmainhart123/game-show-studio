// 🫙 Gratitude Jar — pull a slip, share, and watch the jar fill up. No scores — just good feelings.
// Printable slips and a jar label are built in. Prompts live in activities-data.js.
App.screens.gratjar = (el) => {
  const S = window.GS_ACTIVITIES.gratitude;
  const COLORS = ['#ffd23f', '#ff8fab', '#7bdff2', '#b2f7a5', '#cdb4ff', '#ffb38a'];
  let deck = shuffle(S.slice()), di = 0, slip = null, filled = [], phase = 'idle';
  // the jar starts about half full of folded slips, so the cat has a pile to pick from
  const PILE_ROWS = 6, PER_ROW = 5;
  const pile = Array.from({ length: PILE_ROWS * PER_ROW }, (_, k) => ({ c: COLORS[(k * 7 + 3) % COLORS.length], r: Math.round(Math.random() * 40 - 20), dx: Math.round(Math.random() * 8 - 4) }));
  const slipXY = (k, dx = 0) => { const row = Math.floor(k / PER_ROW), col = k % PER_ROW; return [40 + col * 34 + (row % 2 ? 14 : 0) + dx, 268 - row * 16]; };
  const pileTopY = () => slipXY(pile.length + filled.length - 1)[1];   // top of the heap, in jar units
  el.innerHTML = `
    <div class="gj">
      <div class="gj-left">
        <svg class="gj-jar" viewBox="0 0 240 300" aria-hidden="true">
          <defs><clipPath id="gjClip"><path d="M40 70 Q30 80 30 100 L30 260 Q30 290 60 290 L180 290 Q210 290 210 260 L210 100 Q210 80 200 70 Z"/></clipPath></defs>
          <g clip-path="url(#gjClip)" id="gjSlips"></g>
          <path class="gj-glass" d="M40 70 Q30 80 30 100 L30 260 Q30 290 60 290 L180 290 Q210 290 210 260 L210 100 Q210 80 200 70 Z"/>
          <path class="gj-shine" d="M48 110 L48 250"/>
          <rect class="gj-lid" x="34" y="40" width="172" height="32" rx="8"/>
          <rect class="gj-tag" x="70" y="84" width="100" height="44" rx="8"/>
          <text class="gj-tag-txt" x="120" y="104" text-anchor="middle">Gratitude</text>
          <text class="gj-tag-n" x="120" y="122" text-anchor="middle" id="gjN">0</text>
        </svg>
        <div class="gj-count" id="gjCount">Let’s fill our jar!</div>
      </div>
      <div class="gj-right">
        <div class="gj-slip" id="gjSlip"></div>
        <div class="mf-acts" id="gjActs"></div>
      </div>
    </div>`;
  App.gameBar({ title: '🫙 Gratitude Jar' });
  const acts = (h, hs = {}) => { $('#gjActs', el).innerHTML = h; Object.entries(hs).forEach(([id, fn]) => { const b = $('#' + id, el); if (b) b.onclick = fn; }); };
  function paintJar(dropNew) {
    const g = $('#gjSlips', el);
    // slips stack up from the bottom of the jar, a few per row, tilted a little
    g.innerHTML = pile.map((f, k) => {
      const [x, y] = slipXY(k, f.dx);
      return `<rect class="gj-s pile" x="${x}" y="${y}" width="30" height="14" rx="3" fill="${f.c}" transform="rotate(${f.r} ${x + 15} ${y + 7})"/>`;
    }).join('') + filled.map((f, k) => {
      const [x, y] = slipXY(pile.length + k);
      return `<rect class="gj-s${dropNew && k === filled.length - 1 ? ' drop' : ''}" x="${x}" y="${y}" width="30" height="14" rx="3" fill="${f.c}" transform="rotate(${f.r} ${x + 15} ${y + 7})"/>`;
    }).join('');
    $('#gjN', el).textContent = filled.length;
    $('#gjCount', el).innerHTML = filled.length ? `<b>${filled.length}</b> moment${filled.length === 1 ? '' : 's'} of gratitude today 💛` : 'Let’s fill our jar!';
  }
  function home() {
    phase = 'idle';
    $('#gjSlip', el).className = 'gj-slip idle';
    $('#gjSlip', el).innerHTML = `<div class="gj-big">🫙 ${filled.length ? 'Pull another slip!' : 'Pull a slip!'}</div>
      <div class="gj-sub">Finish the sentence out loud, then press Done to add it to the jar.</div>`;
    acts(`<button class="btn xl pink" id="gjPull">🫙 Pull a slip <kbd>Space</kbd></button>
      ${filled.length ? `<button class="btn lg ghost" id="gjDone">🎉 Look at our jar!</button>` : ''}
      <div class="gf-files gj-print" id="gjPrint"><button class="btn ghost sm gf-toggle">🖨 Print ▾</button>
        <div class="gf-menu" hidden><button class="gf-item" data-p="slips">✂ Slips to cut out</button><button class="gf-item" data-p="label">🏷 Jar label</button></div></div>`,
      { gjPull: pull, gjDone: celebrate });
    const bar = $('#gjPrint', el), menu = $('.gf-menu', bar);
    $('.gf-toggle', bar).onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; };
    $$('.gf-item', menu).forEach(b => b.onclick = () => { menu.hidden = true; gjPrint(b.dataset.p); });
  }
  // 🐈 the jar cat: lowered in from above the screen (meowing twice), grabs a slip in its mouth,
  // then gets pulled back up and out of sight — and the slip it fetched unfolds.
  function catFetch(done) {
    const left = $('.gj-left', el), jar = $('.gj-jar', el);
    if (!left || !jar || !Element.prototype.animate) return done();
    const L = left.getBoundingClientRect(), J = jar.getBoundingClientRect();
    const crane = document.createElement('div'); crane.className = 'gj-crane';
    crane.innerHTML = `<div class="gj-crane-cat">🐈</div><div class="gj-crane-slip" style="--c:${COLORS[filled.length % COLORS.length]}"></div>`;
    left.appendChild(crane); jar.classList.add('open');   // pop the lid off for the cat
    const ch = crane.getBoundingClientRect().height;
    crane.style.left = (J.left - L.left + J.width / 2) + 'px';
    const off = -(L.top + ch + 40);                       // fully above the top of the screen
    const inside = (J.top - L.top) + J.height * (Math.min(250, pileTopY() + 10) / 300) - ch;   // mouth reaches the top of the pile
    if (typeof tmMeow === 'function') { tmMeow(0.05); tmMeow(0.8); }
    const down = crane.animate([{ transform: `translateY(${off}px)` }, { transform: `translateY(${inside}px)` }], { duration: 1500, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' });
    down.onfinish = () => {
      crane.classList.add('grab'); Sfx.click();
      setTimeout(() => {
        const up = crane.animate([{ transform: `translateY(${inside}px)` }, { transform: `translateY(${inside + 10}px)`, offset: .12 }, { transform: `translateY(${off}px)` }], { duration: 1200, easing: 'ease-in', fill: 'forwards' });
        up.onfinish = () => { crane.remove(); jar.classList.remove('open'); done(); };
      }, 550);
    };
  }
  function pull() {
    if (phase === 'fetch') return;
    phase = 'fetch';
    $$('#gjActs button', el).forEach(b => b.disabled = true);
    $('#gjSlip', el).className = 'gj-slip idle';
    $('#gjSlip', el).innerHTML = `<div class="gj-big">🐈 Fetching a slip…</div>`;
    catFetch(showSlip);
  }
  function showSlip() {
    if (di >= deck.length) { deck = shuffle(S.slice()); di = 0; }
    slip = deck[di++]; phase = 'slip'; Sfx.click();
    const sl = $('#gjSlip', el);
    sl.className = 'gj-slip open'; void sl.offsetWidth;
    sl.innerHTML = `<div class="gj-paper" style="--c:${COLORS[filled.length % COLORS.length]}"><small>I’m grateful for…</small><div>${esc(slip)}</div></div>`;
    acts(`<button class="btn xl green" id="gjAdd">✅ Done <kbd>Space</kbd></button>
      <button class="btn lg ghost" id="gjSwap">🔁 Different slip</button>`, { gjAdd: add, gjSwap: pull });
  }
  function add() {
    if (phase !== 'slip') return;
    filled.push({ c: COLORS[filled.length % COLORS.length], r: Math.round(Math.random() * 30 - 15) });
    Sfx.ding(); paintJar(true);
    if ([10, 20, 30, 40].includes(filled.length)) confetti(1500);
    $('#gjSlip', el).className = 'gj-slip fly';
    setTimeout(home, 450);
  }
  function celebrate() {
    phase = 'done'; confetti(3000); Sfx.fanfare?.();
    $('#gjSlip', el).className = 'gj-slip idle';
    $('#gjSlip', el).innerHTML = `<div class="gj-big">🎉 Look at our jar!</div>
      <div class="gj-score">${filled.length}</div><div class="gj-sub">moments of gratitude shared today. Be proud of this group — and of yourself! 💛</div>`;
    acts(`<button class="btn lg pink" id="gjMore">🫙 Keep going</button>`, { gjMore: home });
  }
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code !== 'Space' && e.key !== 'Enter') return;
    e.preventDefault();
    if (phase === 'idle') pull(); else if (phase === 'slip') add();
  };
  const closeMenu = e => { const b = $('#gjPrint', el); if (b && !b.contains(e.target)) $('.gf-menu', b).hidden = true; };
  document.addEventListener('keydown', onKey); document.addEventListener('click', closeMenu);
  paintJar(); home();
  return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', closeMenu); };
};

function gjPrint(what) {
  const S = window.GS_ACTIVITIES.gratitude;
  if (what === 'label') {
    printPage('Gratitude Jar Label', `<div class="pk-label"><div class="pk-label-in"><div class="pk-label-t">🫙 Our Gratitude Jar</div><div class="pk-label-s">Moments we’re thankful for</div><div class="pk-label-d">Started: ____________________</div></div></div>
      <div class="pk-label small"><div class="pk-label-in"><div class="pk-label-t">🫙 Our Gratitude Jar</div><div class="pk-label-s">Moments we’re thankful for</div></div></div>`, 'pk-gj');
    return;
  }
  const blanks = Array(9).fill('I’m grateful for…');
  printPage('Gratitude Slips', `<h1 class="pk-big">🫙 Gratitude Slips</h1><p class="pk-sub">✂ Cut along the dashed lines, fold, and drop them in the jar. Pull one, finish the sentence out loud! Blank slips at the end are for your own.</p>
    <div class="pk-slips">${[...S.map(t => 'I’m grateful for ' + t), ...blanks].map((t, k) => `<div class="pk-slip${k >= S.length ? ' blank' : ''}">${esc(t)}${k >= S.length ? '<span class="pk-blank-line"></span>' : ''}</div>`).join('')}</div>`, 'pk-gj');
}
