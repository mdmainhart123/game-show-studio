// 🐱 COMPANION — the wandering companion is the Cat, always.
// (Dec 26, 2026: the Christmas character companions — Rudolph, the Grinch,
// the Heat/Snow Misers and Charlie in the Box, their signature scenes and
// the Miser duel — were removed at Matt's direction along with the rest of
// the Christmas theme layer, and the Settings picker was retired with
// them: the Cat needs no picker.)
// This file remains as the small interface kitty.js / escape.js / core.js
// already call: activeId() is always 'cat', so the original cat code paths
// run untouched, and a stored 'gss-companion' value naming a removed
// character simply falls back to the Cat — it is never an error.
const Companion = {
  KEY: 'gss-companion',
  ORDER: ['cat'],
  LABEL: { cat: '🐱 Cat' },

  pref() { return 'cat'; },
  activeId() { return 'cat'; },
  isChar() { return false; },
  set(id, silent) { /* only the Cat exists now — nothing to set */ },
  options() { return [['cat', '🐱 Cat']]; },
  // facing is only ever consulted for character companions; the Cat's own
  // facing detection lives in kitty.js. Report "faces right" harmlessly.
  facing(id) { return true; },
  bodyHTML(id) { return `<span class="k-emoji">🐈</span>`; },
};
