// 🐈 Wandering cat — a little buddy who pops in now and then along the bottom of the screen.
// He trots, chases a butterfly, bats a ball of yarn, snacks from a bowl or naps in a corner.
// SAFE BY DESIGN: the whole layer ignores taps/clicks (pointer-events: none), sits under pop-ups,
// and fades almost invisible whenever he's in front of anything you can tap. Silent. Hidden in print.
// Settings → Every game → Wandering cat. (To remove completely: say "REVERT CAT".)
const Kitty = {
  layer: null, run: 0, wait: null, busy: false,
  COATS: [
    { name: 'orange tabby', f: 'none' },
    { name: 'gray', f: 'grayscale(1) brightness(1.15)' },
    { name: 'black', f: 'grayscale(1) brightness(.42) contrast(1.2)' },
    { name: 'cream', f: 'sepia(.35) saturate(.55) brightness(1.18)' },
    { name: 'ginger', f: 'saturate(1.6) hue-rotate(-8deg)' },
  ],
  set(on) { on ? this.start() : this.stop(); },
  // phones (small screens) get no wandering cat; the smartboard and computers keep him
  phone() { return matchMedia('(max-width: 760px), (max-height: 500px)').matches; },
  // touch screens (iPhone/iPad Safari) can drop a CSS colour filter on an emoji for a frame,
  // which looks like flicker, so touch screens always get the plain orange tabby
  coat() { return matchMedia('(pointer: coarse)').matches ? this.COATS[0] : this.COATS[Math.floor(Math.random() * this.COATS.length)]; },
  // which way does this device's 🐈 emoji face? (the head side has more ink in the top third)
  facesRight: null,
  detectFacing() {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      g.font = '56px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textBaseline = 'top'; g.fillText('🐈', 2, 2);
      const d = g.getImageData(0, 0, 64, 64).data; let sx = 0, n = 0, minY = 64, maxY = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 40) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
      const top = minY + (maxY - minY) / 3; let cx = 0, cn = 0;
      for (let y = minY; y < top; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 40) { sx += x; n++; }
      for (let y = minY; y <= maxY; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 40) { cx += x; cn++; }
      return n && cn ? sx / n > cx / cn : false;
    } catch (e) { return false; }
  },
  start() {
    if (this.layer || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (this.facesRight === null) this.facesRight = this.detectFacing();
    const L = this.layer = document.createElement('div');
    L.id = 'kittyLayer'; L.setAttribute('aria-hidden', 'true');
    document.body.appendChild(L);
    this.schedule(3000 + Math.random() * 5000);
  },
  stop() {
    this.run++; clearTimeout(this.wait); this.busy = false;
    this.layer?.remove(); this.layer = null;
  },
  schedule(ms) { clearTimeout(this.wait); this.wait = setTimeout(() => this.visit(), ms); },

  // ---------- one visit: enter, do a little scene, leave ----------
  async visit(force) {
    if (!this.layer || this.busy) return;
    if (document.hidden) return this.schedule(5000);
    if (this.phone()) return this.schedule(10000);   // 📱 no wandering cat on phones (iPhone Safari made him flicker)
    this.busy = true; const id = ++this.run;
    const L = this.layer, W = innerWidth;
    const coat = this.coat();
    const cat = document.createElement('div'); cat.className = 'kitty';
    cat.innerHTML = `<span class="k-body" style="filter:${coat.f}">🐈</span>`;
    L.appendChild(cat);
    const alive = () => id === this.run && this.layer;
    const props = [];
    const prop = (cls, html, x) => { const p = document.createElement('div'); p.className = 'k-prop ' + cls; p.innerHTML = html; p.style.left = x + 'px'; L.appendChild(p); props.push(p); return p; };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    let x, dir;
    const place = () => { cat.style.left = x + 'px'; cat.style.setProperty('--dir', this.facesRight ? -dir : dir); };
    // walk/run to a spot at a given speed (px per second)
    const go = async (to, speed = 110, mode = 'walk') => {
      dir = to > x ? -1 : 1; cat.className = 'kitty ' + mode; place();
      const dist = Math.abs(to - x), ms = dist / speed * 1000;
      cat.style.transition = `left ${ms}ms linear`; void cat.offsetWidth;
      x = to; place(); await sleep(ms);
      cat.style.transition = 'none';
    };
    const pose = (p, ms) => { cat.className = 'kitty ' + p; return sleep(ms); };

    const fromLeft = Math.random() < 0.5, off = 90;
    x = fromLeft ? -off : W + 10; dir = fromLeft ? -1 : 1; place();
    const exit = fromLeft ? W + 20 : -off - 20;
    const mid = Math.round(W * (0.3 + Math.random() * 0.4));
    const corner = fromLeft ? W - 110 : 30;
    const scenes = ['stroll', 'butterfly', 'yarn', 'snack', 'nap', 'stroll'];
    const scene = force || scenes[Math.floor(Math.random() * scenes.length)];
    try {
      if (scene === 'stroll') {
        await go(mid, 100); if (!alive()) return;
        await pose('sit', 2200); if (!alive()) return;
        await pose('groom', 2400); if (!alive()) return;
        await go(exit, 120);
      } else if (scene === 'butterfly') {
        const b = prop('k-fly', '🦋', fromLeft ? -40 : W);
        b.style.transition = 'left 5.5s linear'; void b.offsetWidth; b.style.left = (fromLeft ? W + 60 : -80) + 'px';
        await sleep(700); if (!alive()) return;
        await go(exit, 230, 'run');
      } else if (scene === 'yarn') {
        const yx = mid + (fromLeft ? 60 : -60);
        const y = prop('k-yarn', '🧶', yx);
        await go(mid, 110); if (!alive()) return;
        for (let i = 0; i < 3 && alive(); i++) {
          await pose('bat', 650); if (!alive()) return;
          const nx = yx + (fromLeft ? 1 : -1) * (40 + i * 30);
          y.style.transition = 'left .7s cubic-bezier(.2,.8,.3,1), transform .7s'; y.style.left = nx + 'px';
          y.style.transform = `rotate(${(fromLeft ? 1 : -1) * 360 * (i + 1)}deg)`;
          await go(nx - (fromLeft ? 60 : -60), 160, 'walk'); if (!alive()) return;
        }
        await pose('sit', 1500); if (!alive()) return;
        y.style.transition = 'left 1.6s ease-in, transform 1.6s ease-in'; y.style.left = exit + 'px'; y.style.transform = `rotate(${(fromLeft ? 1 : -1) * 1800}deg)`;
        await go(exit, 200, 'run');
      } else if (scene === 'snack') {
        const bx = fromLeft ? W - 74 : 16;
        prop('k-bowl', `<svg viewBox="0 0 120 70"><g><circle cx="38" cy="30" r="8" fill="#b5651d"/><circle cx="56" cy="24" r="8" fill="#c97a2b"/><circle cx="74" cy="28" r="8" fill="#a0522d"/><circle cx="86" cy="32" r="7" fill="#d98c3a"/><circle cx="48" cy="33" r="7" fill="#a0522d"/></g><path d="M8 34 H112 L100 64 Q98 68 92 68 H28 Q22 68 20 64 Z" fill="#e8475f"/><rect x="4" y="30" width="112" height="9" rx="4.5" fill="#ff6b81"/></svg>`, bx);
        await go(fromLeft ? bx - 58 : bx + 58, 110); if (!alive()) return;
        cat.classList.add('eat'); cat.className = 'kitty eat';
        for (let i = 0; i < 4 && alive(); i++) { const n = prop('k-nom', 'nom', (fromLeft ? bx - 20 : bx + 40) + Math.random() * 20); setTimeout(() => n.remove(), 1400); await sleep(900); }
        if (!alive()) return;
        await pose('groom', 1800); if (!alive()) return;
        dir = fromLeft ? 1 : -1;
        await go(fromLeft ? -off - 20 : W + 20, 120);
      } else if (scene === 'nap') {
        await go(corner, 100); if (!alive()) return;
        await pose('sit', 1200); if (!alive()) return;
        cat.className = 'kitty nap';
        for (let i = 0; i < 6 && alive(); i++) { const z = prop('k-z', 'z', corner + 30 + Math.random() * 16); setTimeout(() => z.remove(), 2600); await sleep(1300); }
        if (!alive()) return;
        await pose('stretch', 1300); if (!alive()) return;
        await go(exit, 130);
      }
    } finally {
      if (id === this.run) {
        cat.remove(); props.forEach(p => p.remove()); this.busy = false;
        this.schedule(15000 + Math.random() * 30000);   // next visit in ~15–45 seconds
      }
    }
  },

  // fade him out whenever he's in front of something you could tap (checked a few times a second)
  watch() {
    const SEL = 'button, a, input, select, textarea, label, canvas, [role="button"], [role="slider"], [onclick], .k, .tile, .card, .tt-card, .wyr-opt, .cell, .game-card, .act-card';
    setInterval(() => {
      if (!this.layer) return;
      this.layer.querySelectorAll('.kitty, .k-prop').forEach(n => {
        const r = n.getBoundingClientRect(); if (!r.width) return;
        const pts = [[r.left + r.width * .5, r.top + r.height * .5], [r.left + 6, r.top + r.height * .5], [r.right - 6, r.top + r.height * .5], [r.left + r.width * .5, r.top + 6], [r.left + r.width * .5, r.bottom - 4]];
        const busy = pts.some(([px, py]) => px >= 0 && py >= 0 && px < innerWidth && py < innerHeight && document.elementsFromPoint(px, py).some(e => !e.closest('#kittyLayer') && e.closest(SEL)));
        // steady, no flicker: fade at once, but only come back once he's been clear for ~0.8s
        // (on a phone the cards sit close together, so he'd otherwise blink at every gap)
        if (busy) { n._clear = 0; n.classList.add('k-faded'); }
        else if (n.classList.contains('k-faded') && ++n._clear >= 4) n.classList.remove('k-faded');
      });
    }, 200);
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && Kitty.layer && !Kitty.busy) Kitty.schedule(3000); });
Kitty.watch();
