// 🐈 Wandering cat — a little buddy who pops in now and then along the bottom of the screen.
// He trots, chases a butterfly, bats a ball of yarn, snacks from a bowl or naps in a corner —
// and now and then flies by in a little plane, or heads out winter-style: chasing a rolling
// snowball, a drifting snowflake, a red cardinal or a wind-blown scarf, and riding a sled,
// a snow tube, skis, a snowboard, ice skates, or a very patient penguin (Dec 26, 2026).
// SAFE BY DESIGN: the whole layer ignores taps/clicks (pointer-events: none), stays in front of
// everything (topmost layer), and NEVER fades or dims — his opacity is locked at 1, fully present
// for the whole crossing (Matt, Dec 22, 2026: the old fade-over-tappable-things behavior read as
// flicker and "not in the foreground" on the card-dense home screen, so it was removed outright).
// Movement is transform-based (translateX), never `left`, so crossings composite on the GPU
// instead of repainting every frame. Silent. Hidden in print.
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
  // 🧢 WINTER BEANIE: a little knit cap with a pom-pom (inline SVG) worn in
  // Winter mode — by this cat in his ground scenes, and by the Escape Room
  // helper cat (escape.js). Teal-blue knit, darker ribbed band, white pom-pom.
  // It replaced the Santa hat when the Christmas layer was removed
  // (Dec 26, 2026, Matt's direction). Unlike the old hat — a floppy cone whose
  // white brim band kept reading as a visor bar across the cat's face in
  // Matt's smartboard photos — the beanie is a DOME: its mass sits ABOVE the
  // band, on top of the head, and only the snug band touches the crown line.
  BEANIE: `<svg viewBox="0 0 64 44"><circle cx="32" cy="6" r="6.5" fill="#f4f8fb"/><circle cx="29.5" cy="4" r="2.2" fill="#ffffff"/><path d="M9 33 C9 17 20 8 32 8 C44 8 55 17 55 33 Z" fill="#2e7ea6"/><path d="M20 13 L19 31 M32 10 L32 31 M44 13 L45 31" stroke="#256a8c" stroke-width="2.4" opacity=".55" stroke-linecap="round"/><rect x="5" y="31" width="54" height="9.5" rx="4.75" fill="#256a8c"/><path d="M13 33.5 L13 38 M21 33.5 L21 38 M29 33.5 L29 38 M37 33.5 L37 38 M45 33.5 L45 38 M52 33.5 L52 38" stroke="#1d5673" stroke-width="2" stroke-linecap="round"/></svg>`,
  // 🎆 NEW YEAR PARTY HAT: a gold cone hat with a violet sash + band, a pale
  // star and a gold pom-pom (inline SVG), worn in New Year mode only — by
  // this cat in his ground scenes, and by the Escape Room helper cat
  // (escape.js). Added Dec 28, 2026 with the New Year theme. Same seating
  // discipline as the beanie (see the .k-partyhat note in styles.css): the
  // cone's mass sits ABOVE the crown and only the band touches the crown
  // line, so there is no band across the face to read as a visor. Paper and
  // sparkle only — the New Year vocabulary has no drinks in it, ever.
  PARTYHAT: `<svg viewBox="0 0 64 56"><defs><linearGradient id="phg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f2a81d"/></linearGradient></defs><circle cx="32" cy="6" r="6" fill="#ffd23f"/><circle cx="30" cy="4" r="2" fill="#fff3c4"/><path d="M13 44 Q20 22 32 9 Q44 22 51 44 Z" fill="url(#phg)"/><path d="M19.5 33 Q32 27.5 44.5 33 L47 39.5 Q32 34 17 39.5 Z" fill="#7c5cd6" opacity=".92"/><path d="M32 15.5 L33.7 19.8 L38.2 20 L34.9 22.9 L36 27.3 L32 24.9 L28 27.3 L29.1 22.9 L25.8 20 L30.3 19.8 Z" fill="#fff3c4"/><rect x="9" y="42" width="46" height="9.5" rx="4.75" fill="#7c5cd6"/><circle cx="18" cy="46.75" r="1.8" fill="#ffd23f"/><circle cx="32" cy="46.75" r="1.8" fill="#ffd23f"/><circle cx="46" cy="46.75" r="1.8" fill="#ffd23f"/></svg>`,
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
    const faceR = this.facesRight;
    this.curFacing = faceR;
    const calm = document.body.classList.contains('motion-calm');
    const cat = document.createElement('div'); cat.className = 'kitty';
    // the emoji sits in its own .k-emoji span so the coat filter tints the cat only —
    // the beanie lives on .k-body itself and stays teal whatever coat he wears
    cat.innerHTML = `<span class="k-body"><span class="k-emoji" style="filter:${coat.f}">🐈</span></span>`;
    // 🧢 WINTER: in Winter mode he wears his knit beanie in the ground scenes
    // (the vehicle rigs replace innerHTML, so he goes bare-headed up there).
    // The beanie is a child of .k-body — the very element that bobs, tilts and
    // squashes — so beanie and head move as ONE unit (the Dec 22, 2026
    // anchoring rule, learned with the old Santa hat: as a child of .kitty it
    // only shared the flip, while the head bobbed underneath it → it floated
    // and slid).
    // Seating (Dec 26, 2026, first beanie seating): the dome is sized/seated
    // in styles.css (.8em wide, top -.14em, gentle rotate -6deg) so it sits ON
    // TOP of the head — dome mass above the crown, snug band at the crown
    // line, nothing crossing the face. (The Santa hat it replaced kept
    // reading as a visor in Matt's smartboard photos: a floppy cone + a long
    // white brim bar. The beanie is all dome, so there is no brim bar to read
    // that way.) The left offsets below centre the dome over the head end of
    // the emoji for each facing. Matt's smartboard verdict is the real test.
    if (document.body.classList.contains('season-winter')) {
      const h = document.createElement('span');
      h.className = 'k-beanie'; h.innerHTML = this.BEANIE;
      h.style.left = this.facesRight ? '30%' : '2%';
      cat.querySelector('.k-body').appendChild(h);
    }
    // 🎆 NEW YEAR: in New Year mode he wears the gold party hat instead of
    // the beanie — same .k-body anchoring, same left offsets, same seating
    // discipline (cone mass above the crown, band at the crown line).
    if (document.body.classList.contains('season-newyear')) {
      const h = document.createElement('span');
      h.className = 'k-partyhat'; h.innerHTML = this.PARTYHAT;
      h.style.left = this.facesRight ? '30%' : '2%';
      cat.querySelector('.k-body').appendChild(h);
    }
    L.appendChild(cat);
    const alive = () => id === this.run && this.layer;
    const props = [];
    const prop = (cls, html, x) => { const p = document.createElement('div'); p.className = 'k-prop ' + cls; p.innerHTML = html; p.style.left = x + 'px'; L.appendChild(p); props.push(p); return p; };
    // 🚀 vehicle rigs (plane, sled + the winter rides): an inline-SVG vehicle drawn facing right,
    // flipped here to match the cat emoji's own facing (this.facesRight), so nose and cat always
    // point the same way; the .kitty flip in place() then aims the whole rig at the direction of travel.
    const rig = svg => `<span class="k-rig" style="transform:scaleX(${faceR ? 1 : -1})">${svg}</span><span class="k-body" style="filter:${coat.f}">🐈</span>`;
    const PLANE = `<svg viewBox="0 0 132 52"><path d="M15 23 L5 5 L21 5 L29 21 Z" fill="#2f6fd0"/><path d="M6 34 Q8 24 30 21 L88 18 Q112 18 122 26 Q112 33 88 34 L28 36 Q10 36 6 34 Z" fill="#3d8bff"/><ellipse cx="86" cy="19" rx="10" ry="5" fill="#dff1ff"/><path d="M56 30 L44 46 L63 46 L73 31 Z" fill="#2f6fd0"/><circle cx="124" cy="26" r="3.5" fill="#ffd23f"/><g class="k-propeller"><ellipse cx="126" cy="26" rx="3" ry="14" fill="#26324a"/><ellipse cx="126" cy="26" rx="14" ry="3" fill="#26324a" opacity=".5"/></g></svg>`;
    const SLED = `<svg viewBox="0 0 132 44"><path d="M4 37 Q66 43 110 37 Q126 35 125 24" fill="none" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M30 38 L30 29 M66 40 L66 30 M100 37 L100 29" stroke="#8a5a2b" stroke-width="4"/><rect x="16" y="23" width="96" height="6" rx="3" fill="#d23b4e"/><path d="M17 23 L13 9 L23 9 L26 23 Z" fill="#d23b4e"/><circle cx="33" cy="17" r="8" fill="#1fb866"/><path d="M33 9 Q36 3 42 5" fill="none" stroke="#1fb866" stroke-width="3"/></svg>`;
    // ❄️ WINTER props + rides (Dec 26, 2026) — all inline SVG in the same flat style.
    // A rolling snowball (the chase scene scales it up as it rolls):
    const SNOWBALL = `<svg viewBox="0 0 60 60"><circle cx="30" cy="32" r="24" fill="#eef6ff"/><circle cx="30" cy="32" r="24" fill="none" stroke="#c9dff5" stroke-width="2"/><circle cx="21" cy="23" r="6" fill="#ffffff"/><path d="M13 41 Q30 48 47 40" stroke="#c9dff5" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
    // A red cardinal (drawn facing right) for the chase scene:
    const CARDINAL = `<svg viewBox="0 0 64 48"><path d="M16 28 L3 41 L17 38 L24 31 Z" fill="#b81f26"/><path d="M18 15 Q34 4 46 13 Q55 19 51 28 Q45 38 30 37 Q18 35 16 26 Q14 19 18 15 Z" fill="#d7263d"/><path d="M39 11 L51 1 L48 14 Z" fill="#d7263d"/><path d="M23 22 Q32 15 41 20 Q34 29 25 28 Z" fill="#a11622"/><circle cx="42" cy="17" r="2.4" fill="#26324a"/><path d="M50 19 L61 22.5 L50 26 Z" fill="#f5a300"/></svg>`;
    // A wind-blown scarf (teal with cream stripes — pure winter, no holiday colours):
    const SCARF = `<svg viewBox="0 0 84 36"><path d="M4 13 Q16 5 28 12 Q40 19 52 11 Q64 4 78 11 L80 19 Q66 26 53 19 Q41 12 29 19 Q17 26 6 20 Z" fill="#2e7ea6"/><path d="M22 10 L23 21 M58 9 L59 20" stroke="#f4f8fb" stroke-width="3" opacity=".8"/><path d="M74 12 L82 10 M75 18 L83 18 M73 24 L81 26" stroke="#2e7ea6" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    // The winter rides (rigs, drawn facing right like the plane/sled):
    const TUBE = `<svg viewBox="0 0 132 44"><ellipse cx="66" cy="26" rx="60" ry="16" fill="#2f7bff"/><path d="M14 22 Q66 6 118 22" stroke="#ffffff" stroke-width="3" fill="none" opacity=".35"/><ellipse cx="66" cy="25" rx="32" ry="8.5" fill="#0c2c58"/><path d="M20 33 Q66 45 112 33" stroke="#1c56b8" stroke-width="3" fill="none" opacity=".6"/></svg>`;
    const SKIS = `<svg viewBox="0 0 132 36"><path d="M4 25 Q66 31 128 17" stroke="#b03038" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M4 31 Q66 37 128 23" stroke="#d23b4e" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M58 4 L50 27 M86 2 L94 24" stroke="#26324a" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    const BOARD = `<svg viewBox="0 0 132 30"><path d="M6 21 Q66 30 126 19" stroke="#7a4fd1" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="44" y="13" width="13" height="5.5" rx="2.5" fill="#26324a"/><rect x="76" y="11" width="13" height="5.5" rx="2.5" fill="#26324a"/></svg>`;
    const SKATES = `<svg viewBox="0 0 132 30"><path d="M28 26 H60 M72 26 H104" stroke="#b9c6d4" stroke-width="2.5" stroke-linecap="round"/><path d="M34 26 L34 15 Q44 10 49 15 L51 26 Z" fill="#d23b4e"/><path d="M78 26 L78 15 Q88 10 93 15 L95 26 Z" fill="#d23b4e"/></svg>`;
    const PENGUIN = `<svg viewBox="0 0 132 88"><ellipse cx="34" cy="86" rx="11" ry="3.5" fill="#f5a300"/><ellipse cx="98" cy="86" rx="11" ry="3.5" fill="#f5a300"/><path d="M40 34 Q22 48 30 64 L42 56 Q40 44 44 38 Z" fill="#1b2637"/><path d="M92 34 Q110 48 102 64 L90 56 Q92 44 88 38 Z" fill="#1b2637"/><ellipse cx="66" cy="52" rx="30" ry="34" fill="#26324a"/><ellipse cx="66" cy="59" rx="19" ry="25" fill="#f4f8fb"/><circle cx="55" cy="31" r="3.4" fill="#ffffff"/><circle cx="77" cy="31" r="3.4" fill="#ffffff"/><circle cx="55.8" cy="31.5" r="1.8" fill="#26324a"/><circle cx="77.8" cy="31.5" r="1.8" fill="#26324a"/><path d="M59 38 L73 38 L66 45 Z" fill="#f5a300"/></svg>`;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    let x, dir;
    const place = () => { cat.style.setProperty('--kx', x + 'px'); cat.style.setProperty('--dir', faceR ? -dir : dir); };
    // walk/run to a spot at a given speed (px per second) — transform-based, GPU-composited
    const go = async (to, speed = 110, mode = 'walk') => {
      dir = to > x ? -1 : 1; cat.className = 'kitty ' + mode; place();
      const dist = Math.abs(to - x), ms = dist / speed * 1000;
      cat.style.transition = `transform ${ms}ms linear`; void cat.offsetWidth;
      x = to; place(); await sleep(ms);
      cat.style.transition = 'none';
    };
    const pose = (p, ms) => { cat.className = 'kitty ' + p; return sleep(ms); };
    // ✨ Calm motion: a chased prop simply fades in ahead of the cat and fades
    // out again (the cat himself NEVER fades — his opacity is locked at 1).
    const calmPropIn = async (clsName, html, px) => {
      const p = prop(clsName + ' k-calmfade', html, px);
      requestAnimationFrame(() => { p.style.opacity = '1'; });
      await sleep(560); return p;
    };
    const calmPropOut = async p => { p.style.opacity = '0'; await sleep(520); };

    const fromLeft = Math.random() < 0.5, off = 90;
    x = fromLeft ? -off : W + 10; dir = fromLeft ? -1 : 1; place();
    const exit = fromLeft ? W + 20 : -off - 20;
    const mid = Math.round(W * (0.3 + Math.random() * 0.4));
    const corner = fromLeft ? W - 110 : 30;
    // the rotation: the everyday scenes, the plane, and the winter set
    // (Dec 26, 2026: 4 chases + 6 rides joined; the elf chase and the
    // Christmas gift-drop left with the Christmas layer). Roughly even weight.
    const scenes = ['stroll', 'butterfly', 'yarn', 'snack', 'nap', 'stroll', 'plane', 'sled',
      'snowball', 'snowflake', 'cardinal', 'scarf', 'tube', 'ski', 'board', 'skate', 'penguin'];
    const scene = force || scenes[Math.floor(Math.random() * scenes.length)];
    try {
      if (scene === 'stroll') {
        await go(mid, 100); if (!alive()) return;
        await pose('sit', 2200); if (!alive()) return;
        await pose('groom', 2400); if (!alive()) return;
        await go(exit, 120);
      } else if (scene === 'butterfly') {
        const b = prop('k-fly', '🦋', fromLeft ? -40 : W);
        const bdx = fromLeft ? (W + 100) : -(W + 80);
        b.style.transition = 'transform 5.5s linear'; void b.offsetWidth; b.style.transform = `translateX(${bdx}px)`;
        await sleep(700); if (!alive()) return;
        await go(exit, 230, 'run');
      } else if (scene === 'yarn') {
        const yx = mid + (fromLeft ? 60 : -60);
        const y = prop('k-yarn', '🧶', yx);
        await go(mid, 110); if (!alive()) return;
        for (let i = 0; i < 3 && alive(); i++) {
          await pose('bat', 650); if (!alive()) return;
          const nx = yx + (fromLeft ? 1 : -1) * (40 + i * 30);
          y.style.transition = 'transform .7s cubic-bezier(.2,.8,.3,1)';
          y.style.transform = `translateX(${nx - yx}px) rotate(${(fromLeft ? 1 : -1) * 360 * (i + 1)}deg)`;
          await go(nx - (fromLeft ? 60 : -60), 160, 'walk'); if (!alive()) return;
        }
        await pose('sit', 1500); if (!alive()) return;
        y.style.transition = 'transform 1.6s ease-in'; y.style.transform = `translateX(${exit - yx}px) rotate(${(fromLeft ? 1 : -1) * 1800}deg)`;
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
        cat.className = 'kitty nap' + cls;
        for (let i = 0; i < 6 && alive(); i++) { const z = prop('k-z', 'z', corner + 30 + Math.random() * 16); setTimeout(() => z.remove(), 2600); await sleep(1300); }
        if (!alive()) return;
        await pose('stretch', 1300); if (!alive()) return;
        await go(exit, 130);
      } else if (scene === 'snowball') {
        // ⛄ he chases a rolling snowball — it picks up snow (and size) as it goes
        if (calm) {
          const b = await calmPropIn('k-snowball', SNOWBALL, mid + (fromLeft ? 76 : -76)); if (!alive()) return;
          await go(mid, 100); if (!alive()) return;
          await pose('bat', 700); if (!alive()) return;
          await calmPropOut(b); if (!alive()) return;
          await go(exit, 120);
        } else {
          const sx = fromLeft ? 26 : W - 66;
          const b = prop('k-snowball', SNOWBALL, sx);
          const bdx = (exit + (fromLeft ? 90 : -90)) - sx;
          b.style.transition = `transform ${Math.abs(bdx) / 240 * 1000}ms linear`; void b.offsetWidth;
          b.style.transform = `translateX(${bdx}px) rotate(${(fromLeft ? 1 : -1) * 900}deg) scale(1.55)`;
          await sleep(220); if (!alive()) return;
          await go(exit, 228, 'run');
        }
      } else if (scene === 'snowflake') {
        // ❄️ one big snowflake drifts just overhead — he runs along underneath it
        if (calm) {
          const f = await calmPropIn('k-flake', '❄️', mid + (fromLeft ? 60 : -60)); if (!alive()) return;
          await go(mid + (fromLeft ? 8 : -8), 100); if (!alive()) return;
          await pose('sit', 1400); if (!alive()) return;
          await calmPropOut(f); if (!alive()) return;
          await go(exit, 120);
        } else {
          const f = prop('k-flake', '❄️', fromLeft ? -50 : W + 10);
          const fdx = fromLeft ? (W + 110) : -(W + 90);
          f.style.transition = `transform ${Math.abs(fdx) / 165 * 1000}ms linear`; void f.offsetWidth;
          f.style.transform = `translateX(${fdx}px)`;
          await sleep(450); if (!alive()) return;
          await go(exit, 208, 'run');
        }
      } else if (scene === 'cardinal') {
        // 🐦 a red cardinal swoops low across the room and he gives chase
        if (calm) {
          const bd = await calmPropIn('k-bird', CARDINAL, mid + (fromLeft ? 70 : -70)); if (!alive()) return;
          await go(mid, 100); if (!alive()) return;
          await pose('sit', 1400); if (!alive()) return;
          await calmPropOut(bd); if (!alive()) return;
          await go(exit, 120);
        } else {
          const bd = prop('k-bird', CARDINAL, fromLeft ? -50 : W);
          const bdx = fromLeft ? (W + 110) : -(W + 90);
          bd.style.transition = `transform ${Math.abs(bdx) / 250 * 1000}ms linear`; void bd.offsetWidth;
          bd.style.transform = `translateX(${bdx}px) scaleX(${fromLeft ? 1 : -1})`;
          await sleep(600); if (!alive()) return;
          await go(exit, 232, 'run');
        }
      } else if (scene === 'scarf') {
        // 🧣 a scarf blows across the room and he bounds after it
        if (calm) {
          const s = await calmPropIn('k-scarf', SCARF, mid + (fromLeft ? 66 : -66)); if (!alive()) return;
          await go(mid, 100); if (!alive()) return;
          await pose('bat', 700); if (!alive()) return;
          await calmPropOut(s); if (!alive()) return;
          await go(exit, 120);
        } else {
          const s = prop('k-scarf', SCARF, fromLeft ? -70 : W + 10);
          const sdx = fromLeft ? (W + 140) : -(W + 120);
          s.style.transition = `transform ${Math.abs(sdx) / 215 * 1000}ms linear`; void s.offsetWidth;
          s.style.transform = `translateX(${sdx}px) scaleX(${fromLeft ? 1 : -1})`;
          await sleep(550); if (!alive()) return;
          await go(exit, 226, 'run');
        }
      } else if (scene === 'plane') {
        cat.innerHTML = rig(PLANE);   // ✈️ fly-by: higher path (see .kitty.fly), propeller spinning
        await go(exit, 265, 'fly');
      } else if (scene === 'sled') {
        cat.innerHTML = rig(SLED);    // 🛷 sled ride: fast glide along the bottom
        await go(exit, 250, 'sled');
      } else if (scene === 'tube') {
        cat.innerHTML = rig(TUBE);    // 🛟 snow tube: seated in the ring, gliding
        await go(exit, calm ? 140 : 235, 'tube');
      } else if (scene === 'ski') {
        cat.innerHTML = rig(SKIS);    // ⛷️ skiing: skis under his paws, gliding
        await go(exit, calm ? 140 : 240, 'ski');
      } else if (scene === 'board') {
        cat.innerHTML = rig(BOARD);   // 🏂 snowboarding across the bottom
        await go(exit, calm ? 140 : 240, 'board');
      } else if (scene === 'skate') {
        cat.innerHTML = rig(SKATES);  // ⛸️ ice-skating glide, one skate trailing behind
        await go(exit, calm ? 135 : 225, 'skate');
      } else if (scene === 'penguin') {
        cat.innerHTML = rig(PENGUIN); // 🐧 riding a waddling penguin, perched on top
        await go(exit, calm ? 120 : 185, 'penguin');
      }
    } finally {
      if (id === this.run) {
        cat.remove(); props.forEach(p => p.remove()); this.busy = false;
        this.schedule(15000 + Math.random() * 30000);   // next visit in ~15–45 seconds
      }
    }
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && Kitty.layer && !Kitty.busy) Kitty.schedule(3000); });
