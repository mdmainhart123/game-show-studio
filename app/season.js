// ❄️ SEASONAL THEMES — an additive layer on top of the Classic / Playful looks.
// Modes: Auto · Winter · Party Time · Cozy Cats · Off.
// OFF BY DEFAULT in spirit: with the mode Off (or this file removed), the app is
// exactly the app of Dec 21, 2026 — every seasonal style in styles.css is keyed
// off the body classes this file sets (season-winter / season-newyear /
// season-cats), and this file changes nothing else. The mode is Matt's in-room
// failsafe switch: Settings → Every game → ❄️ Seasonal theme, or the ❄ header
// button (tap to cycle).
// Persisted in localStorage key 'gss-season'. Auto = 🥳 Party Time at every
// date (Jan 1, 2027 — see autoResolved()).
// (Dec 26, 2026: the Christmas layer — the old 'xmas' mode, its red/green
// dressing and its Dec 26 cutoff — was removed at Matt's direction. A stored
// 'xmas' preference now reads as Winter; see pref().)
// (Dec 28, 2026: the 🎆 New Year mode joined the picker at Matt's direction —
// an ADDITIONAL mode; Winter, Cozy Cats, Off and Auto's meaning are unchanged.
// New Year = midnight-navy + gold dressing, falling confetti (confetti.js —
// snow never falls in this mode), a sparkle band on the home cards instead of
// snow caps, and a gold party hat on the cats instead of the beanie.)
// (Jan 1, 2027: Matt renamed the mode 🥳 Party Time and held the season flip —
// the look is a party, not a holiday. The internal id stays 'newyear' so every
// stored preference keeps working; only the label, icon and banner changed.
// Auto, which was going to hand over to Winter on Jan 3, 2027, now resolves to
// Party Time at all dates until Matt says otherwise.)
const Season = {
  KEY: 'gss-season',
  MODES: ['auto', 'winter', 'newyear', 'cats', 'off'],
  LABEL: { auto: '✨ Auto (seasonal)', winter: '❄️ Winter', newyear: '🥳 Party Time', cats: '🐾 Cozy Cats', off: 'Off' },
  ICON: { auto: '❄️', winter: '❄️', newyear: '🥳', cats: '🐾', off: '❄️' },
  _resolved: null, _wired: false,

  // the saved preference ('auto' unless Matt picked something). A stored
  // 'xmas' from before the Christmas layer was removed migrates to Winter.
  pref() {
    try { const v = localStorage.getItem(this.KEY); if (v === 'xmas') return 'winter'; return this.MODES.includes(v) ? v : 'auto'; } catch (e) { return 'auto'; }
  },
  // what the preference means right now: 'winter' | 'newyear' | 'cats' | 'off'
  // what Auto means right now, whoever is asking: 🥳 Party Time at every
  // date. (Was: New Year through Jan 2, 2027, then Winter — Matt held the
  // flip and renamed the mode on Jan 1, 2027.)
  autoResolved() { return 'newyear'; },
  resolved() {
    const p = this.pref();
    return p === 'auto' ? this.autoResolved() : p;
  },
  // the Settings picker's Auto entry, naming what Auto resolves to right now
  autoLabel() { return `✨ Auto — ${this.LABEL[this.autoResolved()]}`; },
  set(mode, silent) {
    if (!this.MODES.includes(mode)) return;
    try { localStorage.setItem(this.KEY, mode); } catch (e) {}
    this.apply(true);
    if (!silent && typeof toast === 'function') {
      toast(mode === 'auto'
        ? `${this.ICON[this.resolved()]} Seasonal theme: Auto — showing ${this.LABEL[this.resolved()]}`
        : `${this.ICON[mode]} Seasonal theme: ${this.LABEL[mode]}`);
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
    b.classList.toggle('season-newyear', r === 'newyear');
    b.classList.toggle('season-cats', r === 'cats');
    b.dataset.season = r;
    // ❄️ snow: Winter gets the richer seasonal snowfall; Cozy Cats / Off
    // hand the snow layer back to Matt's own Falling snow setting.
    // 🥳 Party Time is the exception: snow NEVER falls in that mode (confetti
    // takes the sky instead), whatever the Falling snow setting says.
    if (typeof Snow !== 'undefined') {
      if (r === 'winter') { Snow.boost = true; Snow.set(true); }
      else if (r === 'newyear') { Snow.boost = false; Snow.set(false); }
      else { Snow.boost = false; Snow.set(!!(typeof App !== 'undefined' && App.data && App.data.settings.snow)); }
    }
    // 🥳 confetti: Party Time mode only — it never falls in any other mode.
    if (typeof Confetti !== 'undefined') Confetti.set(r === 'newyear');
    // header button face follows the mode
    const btn = document.getElementById('seasonBtn');
    if (btn) {
      btn.textContent = this.ICON[this.pref() === 'auto' ? this.resolved() : this.pref()];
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
