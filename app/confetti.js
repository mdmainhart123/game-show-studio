// 🎆 Gentle falling confetti — the 🎆 New Year season's sky (season.js turns it
// on in New Year mode ONLY; it never falls in any other mode, and snow never
// falls while it runs). A see-through layer on top of the whole app that never
// blocks a click, in the same slot as the snow layer (z-index 9000, under the
// cat at 10000) and built to snow.js's conventions: one canvas, transform-free
// per-frame canvas drawing, no shadowBlur, capped piece count so the
// smartboard stays smooth.
//
// Pieces are small paper rectangles (gold / silver / violet — the New Year
// palette; no drinks, no glasses, nothing but paper and sparkle) that flutter:
// each falls, sways, spins, and tumbles (a cos() scaleX so each piece flips
// edge-on and back as it turns, like real paper). Count is
// min(88, area ÷ 13500) ≈ 85 pieces at 1586×721 — the same cap as the winter
// snow boost.
// ✨ Calm motion: with body.motion-calm on (and the New Year theme active),
// pieces settle to a near-static drift at 10% speed — the same gate and the
// same factor snow uses, so the whole sky calms together.
const Confetti = {
  cv: null, raf: 0, pieces: [],
  set(on) { on ? this.start() : this.stop(); },
  start() {
    if (this.cv) return;
    const cv = this.cv = document.createElement('canvas');
    cv.id = 'confettiLayer'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    const COLORS = ['#ffd23f', '#f2b138', '#ffe9a8', '#e8ecf4', '#c9d2e0', '#a78bfa', '#7c5cd6'];
    const mk = (y) => ({
      x: Math.random() * innerWidth, y: y ?? Math.random() * innerHeight,
      w: 5 + Math.random() * 4, h: 8 + Math.random() * 6,
      vy: 0.5 + Math.random() * 0.8,
      sway: Math.random() * Math.PI * 2, sw: 0.008 + Math.random() * 0.016, amp: 0.3 + Math.random() * 0.4,
      rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.06,
      flip: Math.random() * Math.PI * 2, vf: 0.02 + Math.random() * 0.04,
      c: COLORS[Math.floor(Math.random() * COLORS.length)],
      a: 0.75 + Math.random() * 0.25,
    });
    // 📐 fit sizes the canvas — and, since Dec 31, 2026, keeps the SKY matched
    // to the window too. The pieces are scattered from innerWidth/innerHeight
    // and the count comes from the window's area, so after a resize that
    // followed start() (the ⛶ fullscreen button, maximising the window, a
    // resolution change) the confetti used to keep falling inside the OLD
    // window's box at the OLD, smaller count — Matt's "confetti moved to that
    // box" glitch. On a real size change, re-scatter the pieces across the new
    // viewport and top the count up (or trim it down) to the new size's number.
    const fit = () => {
      const r = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
      const changed = cv.width !== Math.floor(W * r) || cv.height !== Math.floor(H * r);
      cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
      if (changed && this.pieces && this.pieces.length) {
        const n = Math.round(Math.min(88, W * H / 13500)); // 🎆 ≈85 pieces at 1586×721 (same cap as snow boost round 2)
        while (this.pieces.length < n) this.pieces.push(mk());
        if (this.pieces.length > n) this.pieces.length = n;
        for (const p of this.pieces) { p.x = Math.random() * W; p.y = Math.random() * H; }
      }
    };
    fit(); this.onResize = fit; addEventListener('resize', fit);
    this.pieces = Array.from({ length: Math.round(Math.min(88, innerWidth * innerHeight / 13500)) }, () => mk());
    let last = performance.now();
    const tick = (t) => {
      const dt = Math.min(3, (t - last) / 16.7); last = t;
      // ✨ Calm motion gate — same convention as snow.js: near-static drift.
      const k = document.body.classList.contains('motion-calm') && document.body.classList.contains('season-newyear') ? 0.1 : 1;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of this.pieces) {
        p.y += p.vy * dt * k; p.sway += p.sw * dt * k; p.x += Math.sin(p.sway) * p.amp * dt * k;
        p.rot += p.vr * dt * k; p.flip += p.vf * dt * k;
        if (p.y > innerHeight + 16) Object.assign(p, mk(-16));
        if (p.x < -16) p.x = innerWidth + 16; else if (p.x > innerWidth + 16) p.x = -16;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.scale(Math.max(0.15, Math.cos(p.flip)), 1); // tumble: edge-on and back
        ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  stop() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (this.onResize) removeEventListener('resize', this.onResize);
    this.cv?.remove(); this.cv = null; this.pieces = [];
  },
};
