// 🧑‍🏫 Whiteboard — a full-screen board for teaching. Same pens as Draw It (colors, sizes, eraser,
// undo, clear), plus pages: ＋ New page, ◀ ▶ to flip between them. ✅ Finished asks Save or
// Don't save — Save downloads every page as one PDF (made right here, no outside services).
// The pages stay put if you visit another screen and come back, until you press Finished.
const WB = { pages: [[]], at: 0, pen: { color: '#111111', size: 6, erase: false } };

App.screens.whiteboard = (el) => {
  const COLORS = [['#111111', 'Black'], ['#e53935', 'Red'], ['#1e63d6', 'Blue'], ['#2e9d4a', 'Green'], ['#f28c18', 'Orange'], ['#8e44c9', 'Purple'], ['#8b5a2b', 'Brown']];
  const SIZES = [[1.5, 'Extra thin'], [3, 'Thin'], [6, 'Medium'], [12, 'Thick']];
  const pen = WB.pen;
  App.gameBar({ title: '🧑‍🏫 Whiteboard' });
  document.body.classList.add('wb-drawing');
  el.innerHTML = `
    <div class="wbx"><div class="wb"><div class="wb-board"><canvas id="wbCanvas" aria-label="Whiteboard"></canvas>
      <div class="wb-float wb-tl">
        <button class="wb-menu-btn" id="wbMenuBtn" aria-haspopup="true" aria-expanded="false"><span class="wb-cur" id="wbCur"></span> Options ▾</button>
        <div class="wb-menu" id="wbMenu" hidden>
          <div class="wb-label">Color</div>
          <div class="wb-group">${COLORS.map(([c, n]) => `<button class="wb-color" data-c="${c}" style="--c:${c}" title="${n}" aria-label="${n} pen"></button>`).join('')}</div>
          <div class="wb-label">Pen size</div>
          <div class="wb-group">${SIZES.map(([z, n]) => `<button class="wb-size" data-z="${z}" title="${n} pen" aria-label="${n} pen"><i style="--z:${Math.round(z * 1.4 + 3)}px"></i></button>`).join('')}</div>
          <div class="wb-group wb-row">
            <button class="wb-btn" id="wbErase" title="Eraser">🧽 Eraser</button>
            <button class="wb-btn" id="wbUndo" title="Undo the last line">↶ Undo</button>
            <button class="wb-btn" id="wbClear" title="Clear this page">🗑 Clear page</button>
          </div>
          <div class="wb-label">Pages</div>
          <div class="wb-group">
            <button class="wb-btn" id="wbDelPage" title="Remove this page">✕ Delete this page</button>
          </div>
        </div>
      </div>
      <div class="wb-float wb-tr">
        <div class="wb-tr-row">
          <div class="wbx-pager">
            <button class="wb-side" id="wbPrev" title="Previous page" aria-label="Previous page">◀</button>
            <span class="wbx-pg" id="wbPg"></span>
            <button class="wb-side" id="wbNext" title="Next page" aria-label="Next page">▶</button>
          </div>
          <button class="wb-side" id="wbAdd" title="Add a new blank page">＋ New page</button>
          <button class="btn green wb-got" id="wbFinish">✅ Finished</button>
        </div>
      </div>
      <div class="wb-stop" id="wbFinBox" hidden><div class="wb-stop-card">
        <div class="dr-big">✅ All done?</div>
        <div class="dr-sub" id="wbFinSub"></div>
        <div class="wb-stop-btns">
          <button class="btn lg pink" id="wbSave">💾 Save as PDF</button>
          <button class="btn lg ghost" id="wbNoSave">🗑 Don’t save</button>
        </div>
        <button class="btn ghost sm" id="wbKeep">↩ Keep writing</button>
      </div></div>
    </div></div></div>`;

  const cv = $('#wbCanvas', el), box = cv.parentElement, g = cv.getContext('2d');
  const strokes = () => WB.pages[WB.at];
  const fit = () => {
    const r = box.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width || !r.height) return;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    WB.aspect = r.height / r.width;
    rect = cv.getBoundingClientRect();   // keep the cached board position fresh for pen input
    redraw();
  };
  // Strokes render as smooth midpoint-quadratic curves, not straight segments, so live ink,
  // page flips, undo, resize redraws and the PDF export all draw the same path. `from` is the
  // index of the last point already inked: drawing resumes at the midpoint just before it,
  // curves through each newer point, and ends with a short straight tail to the newest point
  // (the next draw overdraws that tail with the finished curve — same colour/width/round caps).
  const line = (ctx, W, H, st, from) => {
    const k = W / 1000;   // pen sizes scale with the board
    ctx.strokeStyle = st.erase ? '#ffffff' : st.color; ctx.lineWidth = (st.erase ? Math.max(st.size * 3, 18) : st.size) * k;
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
  };
  const paintPage = (ctx, W, H, page) => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); page.forEach(st => line(ctx, W, H, st, 0)); };
  function redraw() { paintPage(g, cv.width, cv.height, strokes()); pager(); }
  const pgEl = $('#wbPg', el), prevB = $('#wbPrev', el), nextB = $('#wbNext', el), delB = $('#wbDelPage', el);
  function pager() {
    const n = WB.pages.length;
    pgEl.textContent = `Page ${WB.at + 1} of ${n}`;
    prevB.disabled = WB.at === 0;
    nextB.disabled = WB.at >= n - 1;
    delB.disabled = n === 1 && !strokes().length;
  }
  // Pen input, built to keep up with a smartboard pen: browsers drop most pen samples
  // between frames, so pointermove asks for them back with getCoalescedEvents(); positions
  // use the board rect cached at pointerdown (refreshed by fit) instead of a layout read per
  // event; and painting happens once per animation frame, not once per event.
  let rect = null;
  const pos = (cx, cy) => { const r = rect || cv.getBoundingClientRect(); return [(cx - r.left) / r.width, (cy - r.top) / r.height]; };
  let cur = null, drawnTo = 0, rafId = 0;
  const flush = () => {
    rafId = 0;
    if (cur && cur.pts.length - 1 > drawnTo) { line(g, cv.width, cv.height, cur, drawnTo); drawnTo = cur.pts.length - 1; }
  };
  const queueDraw = () => { if (!rafId) rafId = requestAnimationFrame(flush); };
  cv.onpointerdown = e => {
    if (!$('#wbFinBox', el).hidden) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    rect = cv.getBoundingClientRect();
    cur = { color: pen.color, size: pen.size, erase: pen.erase, pts: [pos(e.clientX, e.clientY)] }; strokes().push(cur); drawnTo = 0; line(g, cv.width, cv.height, cur, 0); pager();
  };
  cv.onpointermove = e => {
    if (!cur) return; e.preventDefault();
    let evs = [e];
    if (e.getCoalescedEvents) { const c = e.getCoalescedEvents(); if (c && c.length) evs = c; }
    for (const ev of evs) cur.pts.push(pos(ev.clientX, ev.clientY));
    queueDraw();
  };
  cv.onpointerup = cv.onpointercancel = () => {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (cur && cur.pts.length - 1 > drawnTo) { line(g, cv.width, cv.height, cur, drawnTo); drawnTo = cur.pts.length - 1; }
    cur = null;
  };

  // the Options menu — same as Draw It
  const menu = $('#wbMenu', el), mbtn = $('#wbMenuBtn', el);
  const open = on => { menu.hidden = !on; mbtn.setAttribute('aria-expanded', on); };
  const sync = () => {
    $$('.wb-color', el).forEach(b => b.classList.toggle('on', !pen.erase && b.dataset.c === pen.color));
    $$('.wb-size', el).forEach(b => b.classList.toggle('on', +b.dataset.z === pen.size));
    $('#wbErase', el).classList.toggle('on', pen.erase);
    const c = $('#wbCur', el); c.style.background = pen.erase ? '#fff' : pen.color; c.textContent = pen.erase ? '🧽' : '';
  };
  sync();
  mbtn.onclick = e => { e.stopPropagation(); open(menu.hidden); };
  menu.onclick = e => e.stopPropagation();
  cv.addEventListener('pointerdown', () => open(false));
  const closeMenu = e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== mbtn) open(false); };
  document.addEventListener('click', closeMenu);
  $$('.wb-color', el).forEach(b => b.onclick = () => { pen.color = b.dataset.c; pen.erase = false; sync(); open(false); });
  $$('.wb-size', el).forEach(b => b.onclick = () => { pen.size = +b.dataset.z; sync(); open(false); });
  $('#wbErase', el).onclick = () => { pen.erase = !pen.erase; sync(); open(false); };
  $('#wbUndo', el).onclick = () => { strokes().pop(); redraw(); };
  $('#wbClear', el).onclick = () => { WB.pages[WB.at] = []; redraw(); open(false); };
  $('#wbDelPage', el).onclick = async () => {
    open(false);
    if (strokes().length && !await confirmBox(`Delete page ${WB.at + 1}? Anything on it will be gone.`, 'Delete page', true)) return;
    if (WB.pages.length === 1) WB.pages = [[]]; else { WB.pages.splice(WB.at, 1); WB.at = Math.min(WB.at, WB.pages.length - 1); }
    redraw();
  };

  // pages
  const go = i => { WB.at = Math.max(0, Math.min(WB.pages.length - 1, i)); Sfx.click(); redraw(); flash(); };
  const flash = () => { box.classList.remove('wbx-flip'); void box.offsetWidth; box.classList.add('wbx-flip'); };
  $('#wbPrev', el).onclick = () => go(WB.at - 1);
  $('#wbNext', el).onclick = () => go(WB.at + 1);
  $('#wbAdd', el).onclick = () => { WB.pages.splice(WB.at + 1, 0, []); go(WB.at + 1); toast(`📄 Page ${WB.at + 1} added`); };

  // ✅ Finished → Save as PDF / Don't save
  const fin = $('#wbFinBox', el);
  const reset = () => { WB.pages = [[]]; WB.at = 0; };
  $('#wbFinish', el).onclick = () => {
    open(false);
    const n = WB.pages.length, used = WB.pages.filter(p => p.length).length;
    $('#wbFinSub', el).innerHTML = `You have <b>${n} page${n === 1 ? '' : 's'}</b>${used < n ? ` (${used} with writing)` : ''}. Save ${n === 1 ? 'it' : 'them'} as a PDF?`;
    fin.hidden = false;
  };
  $('#wbKeep', el).onclick = () => { fin.hidden = true; };
  $('#wbNoSave', el).onclick = async () => {
    if (WB.pages.some(p => p.length) && !await confirmBox('Erase the whiteboard without saving? This can’t be undone.', 'Don’t save', true)) return;
    reset(); fin.hidden = true; toast('🗑 Whiteboard cleared'); App.show('home');
  };
  $('#wbSave', el).onclick = () => {
    const btn = $('#wbSave', el); btn.disabled = true; btn.textContent = '⏳ Making the PDF…';
    setTimeout(() => {
      try {
        const aspect = WB.aspect || 0.5, W = 1800, H = Math.round(W * aspect);
        const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d');
        const jpegs = WB.pages.map(pg => { paintPage(g2, W, H, pg); return c2.toDataURL('image/jpeg', 0.92); });
        const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        wbDownload(wbMakePdf(jpegs, W, H), `Whiteboard ${stamp}.pdf`);
        reset(); fin.hidden = true; Sfx.ding(); toast('💾 Saved — check your Downloads folder'); App.show('home');
      } catch (e) {
        btn.disabled = false; btn.textContent = '💾 Save as PDF'; toast('Sorry — the PDF could not be made on this device', true);
      }
    }, 60);
  };

  // keyboard: ← → flip pages, Ctrl+Z undo
  const onKey = e => {
    if (Modal.stack.length || Menu.isOpen() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !fin.hidden) return;
    if (e.key === 'ArrowLeft') go(WB.at - 1);
    else if (e.key === 'ArrowRight') go(WB.at + 1);
    else if ((e.ctrlKey || e.metaKey) && /^z$/i.test(e.key)) { e.preventDefault(); strokes().pop(); redraw(); }
  };
  document.addEventListener('keydown', onKey);
  // In full screen, the page arrows, ＋ New page and ✅ Finished move up into the top bar
  // (more room to write); Options stays on the board.
  const tr = $('.wb-tr', el), trHome = tr.parentElement;
  const isFull = () => !!document.fullscreenElement || (Math.abs(window.innerHeight - screen.height) < 3 && Math.abs(window.innerWidth - screen.width) < 3);
  function place() {
    const top = $('#topActions'), full = isFull() && top;
    if (full && tr.parentElement !== top) { top.appendChild(tr); tr.classList.add('in-top'); }
    else if (!full && tr.parentElement !== trHome) { trHome.appendChild(tr); tr.classList.remove('in-top'); }
  }
  const onFs = () => setTimeout(place, 120);
  document.addEventListener('fullscreenchange', onFs); window.addEventListener('resize', onFs);
  place();
  const ro = new ResizeObserver(fit); ro.observe(box); fit();
  return () => { if (rafId) cancelAnimationFrame(rafId); document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('resize', onFs); tr.remove(); ro.disconnect(); document.body.classList.remove('wb-drawing'); document.removeEventListener('keydown', onKey); document.removeEventListener('click', closeMenu); };
};

// A small PDF writer: one landscape letter page per board page, each holding a JPEG of the board.
function wbMakePdf(jpegDataUrls, imgW, imgH) {
  const enc = new TextEncoder(), parts = [], offsets = [];
  let len = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
  const PW = 792, PH = 612, M = 24;                      // US Letter landscape, ½-inch-ish margin
  const s = Math.min((PW - 2 * M) / imgW, (PH - 2 * M) / imgH), dw = imgW * s, dh = imgH * s;
  const dx = (PW - dw) / 2, dy = (PH - dh) / 2;
  const n = jpegDataUrls.length, kids = [];
  for (let i = 0; i < n; i++) kids.push(`${3 + i * 3} 0 R`);
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Count ${n} /Kids [${kids.join(' ')}] >>`));
  jpegDataUrls.forEach((url, i) => {
    const pg = 3 + i * 3, img = pg + 1, cs = pg + 2;
    const bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
    const content = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im${i} Do Q`;
    obj(pg, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im${i} ${img} 0 R >> >> /Contents ${cs} 0 R >>`));
    obj(img, () => { push(`<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); push(bytes); push('\nendstream'); });
    obj(cs, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  });
  const total = 3 + n * 3, xref = len;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let k = 1; k < total; k++) push(`${String(offsets[k]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
function wbDownload(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
