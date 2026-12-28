// 💌 Kindness Cards — fillable cards the group writes together, inside Prompt Studio.
// Inspired by the kindness cards from Orly Wahba's Life Vest Inside talk (the Acts of
// Kindness session, Dec 22, 2026): a card you hand to someone, with kind words on it.
// Matt's spec (Dec 23, 2026): "Have a card, fill it out, then add a new one keeping the
// old one — kind of like Whiteboard does when you add a new page." So the stack mirrors
// Whiteboard's page mechanics exactly: one card on screen, ＋ New card inserts a fresh
// blank after the current one and moves to it, ◀ ▶ flip through the stack, ✕ deletes
// (with a confirm when the card has writing on it). The stack lives in module state, so
// the cards stay put if you visit another screen and come back — same as Whiteboard
// pages. Four starter chips suggest who a card could be for; the cards themselves are
// blank until the group fills them in.
// Dec 23, 2026 follow-up: Matt reported from the smartboard that "the pen doesn't work
// when writing them" — of course it didn't: the kind-words area was a plain <textarea>,
// and a stylus can't handwrite into a text field. The card now has real PEN INK, built on
// the Whiteboard's own engine (same stroke model in 0..1 card coordinates, coalesced
// pointer events, cached canvas rect, frame-batched midpoint-quadratic rendering, the
// pen-lag fix from Dec 20). Each card owns its strokes, so handwriting survives card
// flips and trips to other screens within the session (not reloads — same as Whiteboard).
// ✍️ Pen is the primary mode; ⌨️ Type keeps the original textarea, and a toggle switches
// between them. "This card is for…" stays a text field either way (the starter chips
// fill it). There is no overlay above the canvas: the canvas itself takes the pointer
// events, with touch-action: none so pen strokes never scroll the page.
const KC = {
  cards: [{ to: '', words: '', ink: [] }], at: 0, mode: 'pen',
  blank() { return { to: '', words: '', ink: [] }; },
  cur() { return this.cards[this.at]; },
  set(field, value) { this.cur()[field] = value; },
  add() { this.cards.splice(this.at + 1, 0, this.blank()); this.at += 1; return this.at; },
  go(i) { this.at = Math.max(0, Math.min(this.cards.length - 1, i)); return this.at; },
  del() {
    if (this.cards.length === 1) { this.cards = [this.blank()]; this.at = 0; }
    else { this.cards.splice(this.at, 1); this.at = Math.min(this.at, this.cards.length - 1); }
    return this.at;
  },
  clearInk() { this.cur().ink = []; },
};
const KC_IDEAS = ['Someone having a hard day', 'A coworker who helped you', 'Someone new', 'A stranger in line'];
const KC_INK = { color: '#2b50c8', size: 5 };   // friendly blue pen ink; size in Whiteboard units (scaled by card width)

// ✒️ The ink engine — the Whiteboard's, scaled to a card. Strokes are {color, size,
// pts:[[x,y],…]} in 0..1 card coordinates, so a card redraws stroke-for-stroke at any
// size. Rendering is the same smooth midpoint-quadratic path as whiteboard.js: `from`
// is the index of the last point already inked, drawing resumes at the midpoint just
// before it and ends with a short straight tail the next draw overdraws.
const KCInk = {
  line(ctx, W, H, st, from) {
    const k = W / 1000;
    ctx.strokeStyle = st.color; ctx.lineWidth = st.size * k;
    ctx.lineCap = ctx.lineJoin = 'round';
    const p = st.pts, n = p.length;
    if (n === 1) { ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(p[0][0] * W, p[0][1] * H, ctx.lineWidth / 2, 0, 7); ctx.fill(); return; }
    const X = i => p[i][0] * W, Y = i => p[i][1] * H;
    const MX = i => (p[i][0] + p[i + 1][0]) / 2 * W, MY = i => (p[i][1] + p[i + 1][1]) / 2 * H;
    ctx.beginPath();
    if (from <= 0) ctx.moveTo(X(0), Y(0)); else ctx.moveTo(MX(from - 1), MY(from - 1));
    for (let i = Math.max(1, from); i < n - 1; i++) ctx.quadraticCurveTo(X(i), Y(i), MX(i), MY(i));
    ctx.lineTo(X(n - 1), Y(n - 1));
    ctx.stroke();
  },
  paint(ctx, W, H, strokes) { ctx.clearRect(0, 0, W, H); (strokes || []).forEach(st => KCInk.line(ctx, W, H, st, 0)); },
  // Attach pen input to a canvas. getStrokes() returns the CURRENT card's stroke array
  // (looked up per stroke, so a card flip mid-session never writes to the wrong card).
  attach(cv, getStrokes, onChange) {
    const box = cv.parentElement, g = cv.getContext('2d');
    let rect = null, cur = null, drawnTo = 0, rafId = 0, dead = false;
    const strokes = () => getStrokes() || [];
    function redraw() { KCInk.paint(g, cv.width, cv.height, strokes()); }
    const fit = () => {
      const r = box.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (!r.width || !r.height) return;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      rect = cv.getBoundingClientRect();   // keep the cached card position fresh for pen input
      redraw();
    };
    const pos = (cx, cy) => { const r = rect || cv.getBoundingClientRect(); return [(cx - r.left) / r.width, (cy - r.top) / r.height]; };
    const flush = () => {
      rafId = 0;
      if (cur && cur.pts.length - 1 > drawnTo) { KCInk.line(g, cv.width, cv.height, cur, drawnTo); drawnTo = cur.pts.length - 1; }
    };
    const queueDraw = () => { if (!rafId) rafId = requestAnimationFrame(flush); };
    const down = e => {
      e.preventDefault();
      if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) { /* older engines */ } }
      rect = cv.getBoundingClientRect();
      cur = { color: KC_INK.color, size: KC_INK.size, pts: [pos(e.clientX, e.clientY)] };
      strokes().push(cur); drawnTo = 0; KCInk.line(g, cv.width, cv.height, cur, 0);
      if (onChange) onChange();
    };
    const move = e => {
      if (!cur) return; e.preventDefault();
      let evs = [e];
      if (e.getCoalescedEvents) { const c = e.getCoalescedEvents(); if (c && c.length) evs = c; }
      for (const ev of evs) cur.pts.push(pos(ev.clientX, ev.clientY));
      queueDraw();
    };
    const up = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      if (cur && cur.pts.length - 1 > drawnTo) { KCInk.line(g, cv.width, cv.height, cur, drawnTo); drawnTo = cur.pts.length - 1; }
      cur = null;
    };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(fit); ro.observe(box); }
    fit();
    return {
      redraw, fit,
      destroy() {
        dead = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (ro) ro.disconnect();
        cv.removeEventListener('pointerdown', down);
        cv.removeEventListener('pointermove', move);
        cv.removeEventListener('pointerup', up);
        cv.removeEventListener('pointercancel', up);
      },
      get drawing() { return !!cur; }, get dead() { return dead; },
    };
  },
};

window.KindnessCards = {
  state: KC, ideas: KC_IDEAS, ink: KCInk,
  mount(mountEl) {
    mountEl.innerHTML = `
      <div class="kc-card" id="kcCard">
        <div class="kc-head">
          <span class="kc-label">💌 Kindness Card</span>
          <span class="kc-pager">
            <button class="btn ghost sm kc-pgbtn" id="kcPrev" title="Previous card" aria-label="Previous card">◀</button>
            <span class="kc-pg" id="kcPg"></span>
            <button class="btn ghost sm kc-pgbtn" id="kcNext" title="Next card" aria-label="Next card">▶</button>
          </span>
        </div>
        <div class="kc-forrow">
          <label class="kc-flabel" for="kcTo">This card is for…</label>
          <input class="input kc-to" id="kcTo" type="text" autocomplete="off" placeholder="Who would you hand this card to?">
        </div>
        <div class="kc-ideas"><button class="kc-ideas-toggle" id="kcIdeasToggle" aria-expanded="false" title="Ideas for who this card could be for">💡 Need an idea?<span class="kc-ideas-caret" aria-hidden="true">▾</span></button><span class="kc-ideas-chips" id="kcIdeasChips" hidden>${KC_IDEAS.map(t => `<button class="kc-chip" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</span></div>
        <div class="kc-words-head">
          <span class="kc-flabel" id="kcWordsLabel">The kind words on the card…</span>
          <span class="kc-modes" role="group" aria-label="Write with the pen or type">
            <button class="kc-mode" id="kcPenMode" title="Write on the card with the pen">✍️ Pen</button>
            <button class="kc-mode" id="kcTypeMode" title="Type the kind words instead">⌨️ Type</button>
          </span>
        </div>
        <div class="kc-inkwrap" id="kcInkWrap">
          <canvas id="kcCanvas" aria-label="Write the kind words on the card with the pen"></canvas>
          <div class="kc-inkhint" id="kcInkHint">✍️ Write here with the pen…</div>
        </div>
        <textarea class="input kc-words" id="kcWords" rows="4" placeholder="Write the kind words you would say as you hand it over…" hidden></textarea>
      </div>
      <div class="kc-bar">
        <button class="btn pink" id="kcAdd" title="Add a new blank card — this one stays in the stack">＋ New card</button>
        <span class="kc-bar-right">
          <span class="kc-inkbar" id="kcInkBar">
            <button class="btn ghost sm" id="kcClearInk" title="Rub out the handwriting on this card">🧽 Clear ink</button>
          </span>
          <button class="btn ghost" id="kcDel" title="Remove this card">✕ Delete this card</button>
        </span>
      </div>`;
    const cardEl = $('#kcCard', mountEl), toEl = $('#kcTo', mountEl), wordsEl = $('#kcWords', mountEl);
    const wrapEl = $('#kcInkWrap', mountEl), cvEl = $('#kcCanvas', mountEl), hintEl = $('#kcInkHint', mountEl);
    const penB = $('#kcPenMode', mountEl), typeB = $('#kcTypeMode', mountEl), clearB = $('#kcClearInk', mountEl), inkBar = $('#kcInkBar', mountEl);
    const pgEl = $('#kcPg', mountEl), prevB = $('#kcPrev', mountEl), nextB = $('#kcNext', mountEl), delB = $('#kcDel', mountEl);
    const hasWriting = c => !!(c.to.trim() || c.words.trim() || (c.ink && c.ink.length));
    function pager() {
      const n = KC.cards.length, c = KC.cur();
      pgEl.textContent = `Card ${KC.at + 1} of ${n}`;
      prevB.disabled = KC.at === 0;
      nextB.disabled = KC.at >= n - 1;
      delB.disabled = n === 1 && !hasWriting(c);
      clearB.disabled = !(c.ink && c.ink.length);
      hintEl.style.display = (KC.mode === 'pen' && !(c.ink && c.ink.length)) ? '' : 'none';
    }
    const inkCtl = KCInk.attach(cvEl, () => KC.cur().ink, pager);
    function syncMode() {
      const pen = KC.mode === 'pen';
      penB.classList.toggle('on', pen); typeB.classList.toggle('on', !pen);
      wrapEl.hidden = !pen; inkBar.hidden = !pen; wordsEl.hidden = pen;
      if (pen) requestAnimationFrame(() => inkCtl.fit());
      pager();
    }
    function paint(flip) {
      const c = KC.cur();
      toEl.value = c.to; wordsEl.value = c.words;
      syncMode();
      inkCtl.redraw();
      if (flip) { cardEl.classList.remove('kc-flip'); void cardEl.offsetWidth; cardEl.classList.add('kc-flip'); }
    }
    const go = i => { const before = KC.at; KC.go(i); if (KC.at !== before) { Sfx.click(); paint(true); } };
    toEl.addEventListener('input', () => { KC.set('to', toEl.value); pager(); });
    wordsEl.addEventListener('input', () => { KC.set('words', wordsEl.value); pager(); });
    $$('.kc-chip', mountEl).forEach(b => b.onclick = () => { KC.set('to', b.dataset.t); toEl.value = b.dataset.t; pager(); Sfx.click(); if (KC.mode === 'pen') cvEl.focus(); else wordsEl.focus(); });
    // 💡 the idea chips stay tucked away until asked for (Dec 26, 2026, round 3:
    // they ate up to three rows of the card). One tap on the label opens them,
    // one more tap tucks them back; picking a chip leaves them open.
    const ideasBtn = $('#kcIdeasToggle', mountEl), ideasChips = $('#kcIdeasChips', mountEl);
    ideasBtn.onclick = () => {
      const open = ideasChips.hidden;
      ideasChips.hidden = !open;
      ideasBtn.setAttribute('aria-expanded', String(open));
      ideasBtn.classList.toggle('open', open);
      Sfx.click();
    };
    penB.onclick = () => { if (KC.mode !== 'pen') { KC.mode = 'pen'; Sfx.click(); syncMode(); } };
    typeB.onclick = () => { if (KC.mode !== 'type') { KC.mode = 'type'; Sfx.click(); syncMode(); wordsEl.focus(); } };
    clearB.onclick = async () => {
      const c = KC.cur();
      if (!(c.ink && c.ink.length)) return;
      if (!await confirmBox(`Clear the handwriting on card ${KC.at + 1}? The rest of the card stays.`, 'Clear ink', true)) return;
      KC.clearInk(); inkCtl.redraw(); pager();
    };
    prevB.onclick = () => go(KC.at - 1);
    nextB.onclick = () => go(KC.at + 1);
    $('#kcAdd', mountEl).onclick = () => { KC.add(); paint(true); toast(`💌 Card ${KC.at + 1} added`); toEl.focus(); };
    delB.onclick = async () => {
      if (hasWriting(KC.cur()) && !await confirmBox(`Delete card ${KC.at + 1}? Anything written on it will be gone.`, 'Delete card', true)) return;
      KC.del(); paint(true);
    };
    // keyboard: ← → flip cards (never while typing — same guard as Whiteboard)
    const onKey = e => {
      if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') go(KC.at - 1);
      else if (e.key === 'ArrowRight') go(KC.at + 1);
    };
    document.addEventListener('keydown', onKey);
    paint(false);
    return () => { document.removeEventListener('keydown', onKey); inkCtl.destroy(); };
  },
};
