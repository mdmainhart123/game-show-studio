// ❄️ SEASONAL THEMES — an additive layer on top of the Classic / Playful looks.
// Modes: Auto · Winter · Cozy Cats · Off.
// OFF BY DEFAULT in spirit: with the mode Off (or this file removed), the app is
// exactly the app of Dec 21, 2026 — every seasonal style in styles.css is keyed
// off the body classes this file sets (season-winter / season-cats),
// and this file changes nothing else. The mode is Matt's in-room failsafe switch:
// Settings → Every game → ❄️ Seasonal theme, or the ❄ header button (tap to cycle).
// Persisted in localStorage key 'gss-season'. Auto = Winter.
// (Dec 26, 2026: the Christmas layer — the old 'xmas' mode, its red/green
// dressing and its Dec 26 cutoff — was removed at Matt's direction. A stored
// 'xmas' preference now reads as Winter; see pref().)
const Season = {
  KEY: 'gss-season',
  MODES: ['auto', 'winter', 'cats', 'off'],
  LABEL: { auto: '✨ Auto (seasonal)', winter: '❄️ Winter', cats: '🐾 Cozy Cats', off: 'Off' },
  ICON: { auto: '❄️', winter: '❄️', cats: '🐾', off: '❄️' },
  _resolved: null, _wired: false,

  // the saved preference ('auto' unless Matt picked something). A stored
  // 'xmas' from before the Christmas layer was removed migrates to Winter.
  pref() {
    try { const v = localStorage.getItem(this.KEY); if (v === 'xmas') return 'winter'; return this.MODES.includes(v) ? v : 'auto'; } catch (e) { return 'auto'; }
  },
  // what the preference means right now: 'winter' | 'cats' | 'off'
  resolved() {
    const p = this.pref();
    return p === 'auto' ? 'winter' : p;
  },
  set(mode, silent) {
    if (!this.MODES.includes(mode)) return;
    try { localStorage.setItem(this.KEY, mode); } catch (e) {}
    this.apply(true);
    if (!silent && typeof toast === 'function') {
      toast(mode === 'auto'
        ? `❄️ Seasonal theme: Auto — showing ${this.LABEL[this.resolved()]}`
        : `❄️ Seasonal theme: ${this.LABEL[mode]}`);
    }
  },
  cycle() { const next = this.MODES[(this.MODES.indexOf(this.pref()) + 1) % this.MODES.length]; this.set(next); },

  apply(animate) {
    const r = this.resolved();
    this._resolved = r;
    const b = document.body;
    if (animate) { b.classList.add('season-switch'); setTimeout(() => b.classList.remove('season-switch'), 750); }
    b.classList.toggle('season-winter', r === 'winter');
    b.classList.remove('season-xmas');   // the Christmas class is retired (Dec 26, 2026) — never set again
    b.classList.toggle('season-cats', r === 'cats');
    b.dataset.season = r;
    // ❄️ snow: Winter gets the richer seasonal snowfall; anything else
    // hands the snow layer back to Matt's own Falling snow setting.
    if (typeof Snow !== 'undefined') {
      if (r === 'winter') { Snow.boost = true; Snow.set(true); }
      else { Snow.boost = false; Snow.set(!!(typeof App !== 'undefined' && App.data && App.data.settings.snow)); }
    }
    // header button face follows the mode
    const btn = document.getElementById('seasonBtn');
    if (btn) {
      btn.textContent = this.ICON[this.pref()];
      btn.title = `Seasonal theme: ${this.LABEL[this.pref()]} — tap to change`;
      btn.classList.toggle('off', this.pref() === 'off');
    }
    // keep an open Settings screen's picker in step
    const sel = document.getElementById('sSeason');
    if (sel && sel.value !== this.pref()) sel.value = this.pref();
  },

  init() {
    if (this._wired) { this.apply(false); return; }
    this._wired = true;
    const btn = document.getElementById('seasonBtn');
    if (btn) btn.addEventListener('click', e => { e.stopPropagation(); this.cycle(); });
    this.apply(false);
  },
};
