// ❄ Gentle falling snow (Settings → Every game → Falling snow). A see-through layer on top of the
// whole app that never blocks a click. Few, slow, soft flakes so it never gets in the way of reading.
//
// ❄️ SEASON SOFT SNOW (Dec 22, 2026 — Matt's smartboard photo: the boosted winter snowfall
// plastered the Escape Room with a dense, even field of small hard dots that read as
// static/starfield noise over the room art). When Season sets Snow.boost (Winter),
// start() now builds SOFT snow instead:
//   • two depth layers — far flakes (58%: r .9–2.2, opacity .20–.35, slow) and near
//     flakes (42%: r 2.4–5.6, opacity .40–.70) — was one uniform layer at opacity .45–.90;
//   • flakes are pre-rendered radial-gradient sprites (soft edges) drawn with drawImage
//     — no per-frame shadowBlur, and far fewer animated elements on the smartboard;
//   • a position-based opacity falloff (zone) keeps the centre of the play area
//     a little thinner — full strength only near the top and the side edges;
//   • every flake always falls and sways, with varied speeds and sway amplitudes,
//     so nothing ever sits still like a star.
// PREVALENCE (Dec 26, 2026 — Matt: the Dec 22 softening overshot; the snow read
// too weak on his smartboard, "more prevalent" but NOT back to the old field):
// count is now min(64, area ÷ 19000) ≈ 60 flakes at 1586×721 (Dec 22: min(48,
// area ÷ 34000) ≈ 34; the pre-fix field was cap 150, area ÷ 11000 ≈ 104), the
// layer opacities above were lifted, and the centre-thinning floor rose from
// .25× to .45×. Sprites, depth layers and drift/sway are unchanged.
// PREVALENCE ROUND 2 (Dec 26, 2026, later — Matt, reviewing staging: "Snow is
// still weak"): count min(88, area ÷ 13500) ≈ 85 flakes at 1586×721 (still
// under the old 104 field), near flakes bigger (r 2.4–5.6) and brighter
// (opacity .40–.70), far opacity .20–.35, centre-thinning floor .45× → .60×.
// Sprites, depth layers and drift/sway STILL unchanged — presence only.
// With boost off (seasonal theme Off / Cozy Cats — snow from Matt's own Falling snow
// setting) the flakes are the ORIGINAL ones below, parameter for parameter, so that
// behaviour is exactly as it was before the seasonal system existed.
const Snow = {
  cv: null, raf: 0, flakes: [], boost: false, // ❄️ SEASON: Season sets boost for a richer winter snowfall
  soft: false, sprites: [], // soft = the boost treatment, captured at start() so a mid-session mode change can't mix flake styles
  set(on) { on ? this.start() : this.stop(); },
  // Soft flake sprites: white core fading to a transparent edge, rendered once at
  // start() in three sizes and scaled by drawImage — softness without shadowBlur cost.
  makeSprites() {
    this.sprites = [3, 5, 8].map(R => {
      const s = document.createElement('canvas'); s.width = s.height = R * 2;
      const g = s.getContext('2d');
      const grad = g.createRadialGradient(R, R, 0, R, R, R);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(.5, 'rgba(255,255,255,.5)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, R * 2, R * 2);
      return s;
    });
  },
  start() {
    if (this.cv) return;
    const cv = this.cv = document.createElement('canvas');
    cv.id = 'snowLayer'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    this.soft = this.boost;
    if (this.soft) this.makeSprites();
    const countFor = () => Math.round(this.soft
      ? Math.min(88, innerWidth * innerHeight / 13500)   // ❄️ soft snow: ≈85 flakes at 1586×721 (Dec 26 prevalence round 2)
      : Math.min(90, innerWidth * innerHeight / 16000)); // original Falling-snow count, untouched
    const mk = (y) => {
      if (!this.soft) return { x: Math.random() * innerWidth, y: y ?? Math.random() * innerHeight, r: 1.2 + Math.random() * 2.8,
        vy: 0.35 + Math.random() * 0.7, sway: Math.random() * Math.PI * 2, sw: 0.006 + Math.random() * 0.012, amp: 0.35, a: 0.45 + Math.random() * 0.45 };
      const near = Math.random() < 0.42;
      const r = near ? 2.4 + Math.random() * 3.2 : 0.9 + Math.random() * 1.3;
      return { x: Math.random() * innerWidth, y: y ?? Math.random() * innerHeight, r,
        vy: near ? 0.55 + Math.random() * 0.6 : 0.25 + Math.random() * 0.3,
        sway: Math.random() * Math.PI * 2, sw: 0.006 + Math.random() * 0.014, amp: 0.2 + Math.random() * 0.5,
        a: near ? 0.40 + Math.random() * 0.30 : 0.20 + Math.random() * 0.15,
        sp: near ? (r < 3.4 ? 1 : 2) : (r < 1.5 ? 0 : 1) };
    };
    // 📐 fit sizes the canvas — and, since Jan 1, 2027, keeps the SKY matched
    // to the window too (the same fix confetti.js got the same day). The
    // flakes are scattered from innerWidth/innerHeight and the count comes
    // from the window's area, so after a resize that followed start() (the
    // ⛶ fullscreen button, maximising the window, a resolution change) the
    // snow used to keep falling at the OLD, smaller count — the spread
    // self-healed as flakes recycled, but the density never recovered (at
    // 1586×721 it stayed at the ~28 flakes of a 760×500 start instead of
    // ~85). On a real size change, re-scatter the flakes across the new
    // viewport and top the count up (or trim it down) to the new size's
    // number. Flake look, depth layers, speeds and the Calm gate unchanged.
    const fit = () => {
      const r = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
      const changed = cv.width !== Math.floor(W * r) || cv.height !== Math.floor(H * r);
      cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
      if (changed && this.flakes && this.flakes.length) {
        const n = countFor();
        while (this.flakes.length < n) this.flakes.push(mk());
        if (this.flakes.length > n) this.flakes.length = n;
        for (const f of this.flakes) { f.x = Math.random() * W; f.y = Math.random() * H; }
      }
    };
    fit(); this.onResize = fit; addEventListener('resize', fit);
    this.flakes = Array.from({ length: countFor() }, () => mk());
    // ❄️ soft-snow readability falloff: full strength at the top and side edges,
    // floor .60 over the centre of the play area where the game lives
    // (Dec 26, 2026: floor raised .25 → .45 in the first prevalence bump, then
    // .45 → .60 in round 2 — see header).
    const zone = (x, y) => {
      const cx = Math.abs(x / innerWidth - .5) * 2; // 0 at centre → 1 at the side edges
      const top = 1 - y / innerHeight;              // 1 at the top → 0 at the bottom
      const m = Math.max(cx, top);
      return .60 + .40 * m * m;
    };
    let last = performance.now();
    const tick = (t) => {
      const dt = Math.min(3, (t - last) / 16.7); last = t;
      // ❄️ SEASON / ✨ Calm motion: in a winter theme, snow settles to a near-static
      // drift (the OS reduce-motion setting reaches here via App.calm() → body.motion-calm).
      // Gated on season-winter so that with the seasonal theme Off, snow behaves
      // exactly as it did before the seasonal system existed.
      const k = document.body.classList.contains('motion-calm') && document.body.classList.contains('season-winter') ? 0.1 : 1;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const f of this.flakes) {
        f.y += f.vy * dt * k; f.sway += f.sw * dt * k; f.x += Math.sin(f.sway) * f.amp * dt * k;
        if (f.y > innerHeight + 6) Object.assign(f, mk(-6));
        if (f.x < -6) f.x = innerWidth + 6; else if (f.x > innerWidth + 6) f.x = -6;
      }
      if (this.soft) {
        for (const f of this.flakes) {
          ctx.globalAlpha = Math.max(0, Math.min(1, f.a * zone(f.x, f.y)));
          ctx.drawImage(this.sprites[f.sp], f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
        }
        ctx.globalAlpha = 1;
      } else {
        for (const f of this.flakes) {
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${f.a})`; ctx.fill();
        }
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  stop() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (this.onResize) removeEventListener('resize', this.onResize);
    this.cv?.remove(); this.cv = null; this.flakes = [];
    this.sprites = []; this.soft = false;
  },
};
