// ❄ Gentle falling snow (Settings → Every game → Falling snow). A see-through layer on top of the
// whole app that never blocks a click. Few, slow, soft flakes so it never gets in the way of reading.
const Snow = {
  cv: null, raf: 0, flakes: [],
  set(on) { on ? this.start() : this.stop(); },
  start() {
    if (this.cv) return;
    const cv = this.cv = document.createElement('canvas');
    cv.id = 'snowLayer'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    const fit = () => { const r = devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); };
    fit(); this.onResize = fit; addEventListener('resize', fit);
    const n = Math.round(Math.min(90, innerWidth * innerHeight / 16000));
    const mk = (y) => ({ x: Math.random() * innerWidth, y: y ?? Math.random() * innerHeight, r: 1.2 + Math.random() * 2.8,
      vy: 0.35 + Math.random() * 0.7, sway: Math.random() * Math.PI * 2, sw: 0.006 + Math.random() * 0.012, a: 0.45 + Math.random() * 0.45 });
    this.flakes = Array.from({ length: n }, () => mk());
    let last = performance.now();
    const tick = (t) => {
      const dt = Math.min(3, (t - last) / 16.7); last = t;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const f of this.flakes) {
        f.y += f.vy * dt; f.sway += f.sw * dt; f.x += Math.sin(f.sway) * 0.35 * dt;
        if (f.y > innerHeight + 6) Object.assign(f, mk(-6));
        if (f.x < -6) f.x = innerWidth + 6; else if (f.x > innerWidth + 6) f.x = -6;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.a})`; ctx.fill();
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  stop() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (this.onResize) removeEventListener('resize', this.onResize);
    this.cv?.remove(); this.cv = null; this.flakes = [];
  },
};
