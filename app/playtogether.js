// 🌐 Play Together (beta) — SANDBOX PROTOTYPE, Jan 1, 2027.
// Online multiplayer on top of Remote (remote.js): the host device runs the
// game and is the source of truth; players join from their own devices with a
// room code and vote on their phones. First game: 🧐 Myth or Fact?, reusing
// the exact same fact-checked statements as the on-board game (GS_ACTIVITIES).
// Nothing here touches the existing games — if Remote fails, this feature
// simply reports it and every other screen works as before.
const PT_POINTS = 100;
const ptCats = () => [...new Set(window.GS_ACTIVITIES.myths.map(m => m.cat))].sort((a, b) => a.localeCompare(b));

// ---------------------------------------------------------------
App.screens.playTogether = (el) => {
  el.innerHTML = `
    <div class="setup">
      <h1>🌐 Play Together <span class="beta-badge">BETA</span></h1>
      <div class="panel">
        <p style="font-size:20px;margin:0 0 6px">Play <b>🧐 Myth or Fact?</b> with everyone on their own phone — in the room or across town.</p>
        <p style="font-size:17px;margin:0;opacity:.85">One person hosts on the big screen. Everyone else joins with a short room code and votes FACT or MYTH from their phone.</p>
      </div>
      <div class="pt-choice">
        <button class="btn xl pink" id="ptHostBtn">📺 Host a game</button>
        <button class="btn xl" id="ptJoinBtn">📱 Join a game</button>
      </div>
      <p class="hint" style="text-align:center">Prototype: hosting uses a free public relay. If it can't be reached, the room opens in same-device test mode (another tab of this browser) instead.</p>
    </div>`;
  $('#ptHostBtn', el).onclick = () => { Sfx.click(); App.show('ptHost'); };
  $('#ptJoinBtn', el).onclick = () => { Sfx.click(); App.show('ptJoin'); };
};

// ---------------------------------------------------------------
App.screens.ptHost = (el) => {
  let alive = true, room = null;
  let phase = 'starting'; // starting | lobby | ask | reveal | over
  let deck = [], idx = 0, votes = new Map(), eligible = new Set();
  const scores = new Map(); // playerId -> points (kept host-side, survives away/leave display)

  const scoreOf = id => scores.get(id) || 0;
  const roster = () => (room ? room.players() : []).map(p => ({ id: p.id, name: p.name, away: p.away, score: scoreOf(p.id) }));
  const board = () => roster().sort((a, b) => b.score - a.score);

  function stateFor(pid) {
    const base = { t: 'state', phase, players: roster() };
    if (phase === 'lobby') return { ...base, code: room.code };
    if (phase === 'ask') {
      const m = deck[idx];
      return { ...base, round: idx + 1, total: deck.length, cat: m.cat, statement: m.s, voted: votes.size, eligibleIds: [...eligible] };
    }
    if (phase === 'reveal') {
      const m = deck[idx];
      return { ...base, round: idx + 1, total: deck.length, cat: m.cat, statement: m.s, correct: m.fact, why: m.why,
        results: [...eligible].map(id => { const p = roster().find(r => r.id === id); const v = votes.get(id); const ok = v === m.fact;
          return { id, name: p ? p.name : 'Player', vote: v, ok, points: ok ? PT_POINTS : 0, score: scoreOf(id) }; }) };
    }
    if (phase === 'over') return { ...base, scoreboard: board() };
    return base;
  }
  const broadcastState = () => { if (room) room.broadcast(stateFor()); };
  const sendStateTo = id => { if (room) room.sendTo(id, stateFor(id)); };

  function render() {
    if (!alive) return;
    if (phase === 'starting') {
      el.innerHTML = `<div class="setup"><h1>🌐 Play Together</h1><div class="panel pt-center"><p style="font-size:22px">Opening your room…</p></div></div>`;
      return;
    }
    if (phase === 'lobby') return renderLobby();
    if (phase === 'ask') return renderAsk();
    if (phase === 'reveal') return renderReveal();
    if (phase === 'over') return renderOver();
  }

  function renderLobby() {
    const ps = roster(), cats = ptCats();
    el.innerHTML = `
      <div class="setup pt-host">
        <h1>🌐 Play Together — Lobby</h1>
        <div class="panel pt-center">
          <div class="pt-joinline">Players: open <b>Game Show Studio</b>, tap <b>🌐 Play Together → 📱 Join</b>, and enter:</div>
          <div class="pt-code">${esc(room.code)}</div>
          ${room.transport === 'local'
            ? `<div class="pt-warn">⚠️ Test mode: the relay couldn't be reached, so this room only works in <b>another tab of this browser</b>.</div>`
            : `<div class="pt-ok">Connected online — players can join from any device. 📶</div>`}
        </div>
        <div class="panel">
          <div class="pt-ptitle">Players (${ps.length})</div>
          ${ps.length ? `<div class="pt-players">${ps.map(p => `<span class="chip pt-chip ${p.away ? 'away' : ''}">${esc(p.name)}${p.away ? ' · away' : ''}</span>`).join('')}</div>`
            : `<p class="pt-none">Nobody yet — the game can start once at least one player joins.</p>`}
          <div class="field-row">
            <label class="field"><span>Topic</span><select class="input" id="ptCat">
              <option value="mix">🎲 Mix of everything</option>
              ${cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label>
            <label class="field"><span>How many?</span><select class="input" id="ptN">
              ${[5, 10, 15].map(n => `<option value="${n}" ${n === 10 ? 'selected' : ''}>${n} statements</option>`).join('')}
              <option value="0">All of them</option></select></label>
          </div>
        </div>
        <button class="btn xl pink" id="ptStart" ${ps.length ? '' : 'disabled'}>Start the game ▶</button>
        <button class="btn ghost" id="ptQuit">✖ Close the room</button>
      </div>`;
    $('#ptStart', el).onclick = () => {
      if (!room || !room.players().length) return;
      const cat = $('#ptCat', el).value, n = +$('#ptN', el).value;
      const pool = window.GS_ACTIVITIES.myths.filter(m => cat === 'mix' || m.cat === cat);
      deck = Cycles.draw('mythfact', cat, pool, n || pool.length);
      idx = 0; scores.clear(); room.players().forEach(p => scores.set(p.id, 0));
      Sfx.click(); startRound();
    };
    $('#ptQuit', el).onclick = () => { Sfx.click(); endRoom(); App.show('playTogether'); };
  }

  function startRound() {
    votes = new Map();
    eligible = new Set(room.players().filter(p => !p.away).map(p => p.id));
    phase = 'ask';
    broadcastState(); render();
  }

  function renderAsk() {
    const m = deck[idx], ps = roster();
    const f = [...votes.values()].filter(v => v === true).length, my = votes.size - f;
    const eCount = eligible.size;
    el.innerHTML = `
      <div class="mf pt-host">
        <div class="dr-top"><span class="dr-count">${idx + 1} of ${deck.length}</span><div class="spacer"></div><span class="pill">${esc(m.cat)}</span></div>
        <div class="mf-card in"><span class="mf-ask">Myth or Fact?</span><div class="mf-s">${esc(m.s)}</div></div>
        <div class="pt-bars">
          <div class="pt-bar fact"><span class="pt-bar-n">✔ FACT</span><div class="pt-track"><div class="pt-fill fact" style="width:${eCount ? (f / eCount) * 100 : 0}%"></div></div><b>${f}</b></div>
          <div class="pt-bar myth"><span class="pt-bar-n">✖ MYTH</span><div class="pt-track"><div class="pt-fill myth" style="width:${eCount ? (my / eCount) * 100 : 0}%"></div></div><b>${my}</b></div>
          <div class="pt-voted">${votes.size} of ${eCount} players in · ${ps.filter(p => p.away).length ? ps.filter(p => p.away).map(p => esc(p.name) + ' (away)').join(', ') : 'everyone connected'}</div>
        </div>
        <div class="mf-acts">
          <button class="btn lg pink" id="ptReveal">Reveal the answer 👀</button>
          <button class="btn ghost" id="ptEnd">✖ End game</button>
        </div>
      </div>`;
    $('#ptReveal', el).onclick = () => { Sfx.click(); reveal(); };
    $('#ptEnd', el).onclick = () => { Sfx.click(); endRoom(); App.show('playTogether'); };
  }

  function reveal() {
    const m = deck[idx];
    votes.forEach((v, id) => { if (v === m.fact) scores.set(id, scoreOf(id) + PT_POINTS); });
    phase = 'reveal';
    broadcastState(); render();
  }

  function renderReveal() {
    const m = deck[idx], st = stateFor();
    const last = idx + 1 >= deck.length;
    el.innerHTML = `
      <div class="mf pt-host">
        <div class="dr-top"><span class="dr-count">${idx + 1} of ${deck.length}</span><div class="spacer"></div><span class="pill">${esc(m.cat)}</span></div>
        <div class="mf-card reveal ${m.fact ? 'is-fact' : 'is-myth'}">
          <div class="mf-stamp">${m.fact ? '✅ FACT!' : '🧐 MYTH!'}</div>
          <div class="mf-s small">${esc(m.s)}</div>
          <div class="mf-why">💡 ${esc(m.why)}</div>
        </div>
        <div class="panel pt-results">
          ${st.results.length ? st.results.map(r => `<div class="pt-result ${r.ok ? 'ok' : 'no'}"><b>${esc(r.name)}</b><span>said ${r.vote === undefined ? '— no vote —' : r.vote ? '✔ FACT' : '✖ MYTH'}</span><span class="pt-pts">${r.ok ? `✓ +${PT_POINTS}` : '✗'}</span></div>`).join('') : '<p class="pt-none">No votes this round.</p>'}
        </div>
        <div class="pt-scores">${board().map(p => `<span class="chip pt-chip ${p.away ? 'away' : ''}">${esc(p.name)} · ${p.score}</span>`).join('')}</div>
        <div class="mf-acts">
          <button class="btn lg pink" id="ptNext">${last ? 'Final scores 🏁' : 'Next statement ▶'}</button>
          <button class="btn ghost" id="ptEnd">✖ End game</button>
        </div>
      </div>`;
    $('#ptNext', el).onclick = () => { Sfx.click(); if (last) { phase = 'over'; broadcastState(); render(); if (typeof confetti === 'function') confetti(2000); } else { idx++; startRound(); } };
    $('#ptEnd', el).onclick = () => { Sfx.click(); endRoom(); App.show('playTogether'); };
  }

  function renderOver() {
    const b = board();
    el.innerHTML = `
      <div class="setup pt-host">
        <h1>🏁 Final scores</h1>
        <div class="panel">
          ${b.length ? b.map((p, i) => `<div class="pt-result ${i === 0 ? 'ok' : ''}"><b>${i + 1}. ${esc(p.name)}</b><span class="pt-pts">${p.score} pts</span></div>`).join('') : '<p class="pt-none">No players left in the room.</p>'}
        </div>
        <button class="btn xl pink" id="ptAgain">Back to the lobby ▶</button>
        <button class="btn ghost" id="ptQuit2">✖ Close the room</button>
      </div>`;
    $('#ptAgain', el).onclick = () => { Sfx.click(); phase = 'lobby'; broadcastState(); render(); };
    $('#ptQuit2', el).onclick = () => { Sfx.click(); endRoom(); App.show('playTogether'); };
  }

  function endRoom() {
    if (room) { try { room.broadcast({ t: 'end' }); } catch (e) {} room.close(); room = null; }
  }

  render();
  Remote.host().then(r => {
    if (!alive) { r.close(); return; }
    room = r;
    r.onJoin(p => { scores.set(p.id, scoreOf(p.id)); if (phase === 'lobby' || phase === 'over') { broadcastState(); render(); } else sendStateTo(p.id); });
    r.onLeave(() => { if (phase === 'lobby' || phase === 'over') { broadcastState(); render(); } else if (phase === 'ask' || phase === 'reveal') { broadcastState(); if (phase === 'reveal') render(); } });
    r.onAway(() => { broadcastState(); if (phase === 'lobby' || phase === 'ask') render(); });
    r.onBack(() => { broadcastState(); if (phase === 'lobby' || phase === 'ask') render(); });
    r.onAction((pid, data) => {
      if (!data) return;
      if (data.t === 'sync') { sendStateTo(pid); return; }
      if (data.t !== 'vote' || phase !== 'ask') return;
      if (!eligible.has(pid) || votes.has(pid)) return;
      votes.set(pid, !!data.value);
      renderAsk();
      broadcastState();
    });
    phase = 'lobby';
    render();
  }).catch(() => {
    if (!alive) return;
    el.innerHTML = `<div class="setup"><h1>🌐 Play Together</h1><div class="panel pt-center">
      <p style="font-size:21px">Sorry — a room couldn't be opened just now.</p>
      <p>Check the internet connection and try again. Every other game still works as normal.</p></div>
      <button class="btn xl pink" id="ptBack">◀ Back</button></div>`;
    $('#ptBack', el).onclick = () => App.show('playTogether');
  });

  return () => { alive = false; endRoom(); };
};

// ---------------------------------------------------------------
App.screens.ptJoin = (el) => {
  el.innerHTML = `
    <div class="setup">
      <h1>📱 Join a game</h1>
      <div class="panel">
        <label class="field"><span>Room code (on the host screen)</span>
          <input class="input pt-codein" id="ptCode" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="ABCD"></label>
        <label class="field"><span>Your name</span>
          <input class="input" id="ptName" maxlength="20" autocomplete="off" placeholder="e.g. Sam"></label>
        <p class="pt-err" id="ptErr" hidden></p>
      </div>
      <button class="btn xl pink" id="ptGo">Join the game ▶</button>
      <button class="btn ghost" id="ptCancel">◀ Back</button>
    </div>`;
  const err = $('#ptErr', el), go = $('#ptGo', el);
  $('#ptCancel', el).onclick = () => App.show('playTogether');
  go.onclick = async () => {
    const code = $('#ptCode', el).value, name = $('#ptName', el).value.trim();
    err.hidden = true;
    if (!Remote._normCode(code)) { err.textContent = 'Enter the room code from the host screen.'; err.hidden = false; return; }
    if (!name) { err.textContent = 'Add your name so the host can cheer for you!'; err.hidden = false; return; }
    go.disabled = true; go.textContent = 'Joining…';
    try {
      const link = await Remote.join(code, name, {});
      App.show('ptPlay', link);
    } catch (e) {
      go.disabled = false; go.textContent = 'Join the game ▶';
      err.textContent = (e && e.message) || 'Could not join — check the code and try again.';
      err.hidden = false;
    }
  };
};

// ---------------------------------------------------------------
App.screens.ptPlay = (el, link) => {
  let alive = true, state = null, myVote = null, lastRound = 0, closedReason = null;

  function render() {
    if (!alive) return;
    if (closedReason) {
      el.innerHTML = `<div class="setup pt-player"><h1>${closedReason === 'ended' ? '👋 Game over' : '📡 Connection lost'}</h1>
        <div class="panel pt-center"><p style="font-size:21px">${closedReason === 'ended' ? 'The host ended the game. Thanks for playing!' : 'The connection to the host was lost.'}</p></div>
        <button class="btn xl pink" id="ptHome2">◀ Back to Play Together</button></div>`;
      $('#ptHome2', el).onclick = () => App.show('playTogether');
      return;
    }
    if (!state || state.phase === 'lobby') {
      el.innerHTML = `<div class="setup pt-player"><h1>🎉 You're in, ${esc(link.name)}!</h1>
        <div class="panel pt-center"><p style="font-size:21px">Waiting for the host to start…</p>
        ${state && state.players ? `<div class="pt-players">${state.players.map(p => `<span class="chip pt-chip ${p.away ? 'away' : ''}">${esc(p.name)}</span>`).join('')}</div>` : ''}</div></div>`;
      return;
    }
    if (state.phase === 'ask') {
      const spectating = !(state.eligibleIds || []).includes(link.id);
      if (state.round !== lastRound) { myVote = null; lastRound = state.round; }
      el.innerHTML = `<div class="mf pt-player">
        <div class="dr-top"><span class="dr-count">Round ${state.round} of ${state.total}</span><div class="spacer"></div><span class="pill">${esc(state.cat || '')}</span></div>
        <div class="mf-card in"><span class="mf-ask">Myth or Fact?</span><div class="mf-s">${esc(state.statement)}</div></div>
        ${spectating ? `<div class="panel pt-center"><p style="font-size:20px">👀 You joined mid-game — watch this round. You're playing from the next one!</p></div>`
          : myVote === null ? `<div class="mf-acts pt-vote">
              <button class="mf-btn myth" id="ptMyth">✖ MYTH</button>
              <button class="mf-btn fact" id="ptFact">✔ FACT</button></div>`
          : `<div class="panel pt-center"><p style="font-size:22px">🔒 Locked in: <b>${myVote ? '✔ FACT' : '✖ MYTH'}</b></p><p>Waiting for the reveal…</p></div>`}
      </div>`;
      const f = $('#ptFact', el), m = $('#ptMyth', el);
      if (f) f.onclick = () => vote(true);
      if (m) m.onclick = () => vote(false);
      return;
    }
    if (state.phase === 'reveal') {
      const mine = (state.results || []).find(r => r.id === link.id);
      const wasIn = (state.results || []).some(r => r.id === link.id);
      el.innerHTML = `<div class="mf pt-player">
        <div class="mf-card reveal ${state.correct ? 'is-fact' : 'is-myth'}">
          <div class="mf-stamp">${state.correct ? '✅ FACT!' : '🧐 MYTH!'}</div>
          <div class="mf-s small">${esc(state.statement)}</div>
          <div class="mf-why">💡 ${esc(state.why)}</div>
        </div>
        <div class="panel pt-center">
          ${mine ? (mine.vote === undefined
            ? `<p style="font-size:21px">No vote from you that round — jump in on the next one!</p>`
            : mine.ok ? `<p style="font-size:24px">🎉 You got it! +${PT_POINTS}</p>` : `<p style="font-size:24px">Not this time — good guess!</p>`)
          : `<p style="font-size:21px">👀 You watched that round.</p>`}
          <p style="font-size:19px">Your score: <b>${mine ? mine.score : (state.players.find(p => p.id === link.id) || {}).score ?? 0}</b></p>
        </div></div>`;
      return;
    }
    if (state.phase === 'over') {
      const me = (state.scoreboard || []).find(p => p.id === link.id);
      el.innerHTML = `<div class="setup pt-player"><h1>🏁 Final scores</h1>
        <div class="panel">
          ${(state.scoreboard || []).map((p, i) => `<div class="pt-result ${p.id === link.id ? 'ok' : ''}"><b>${i + 1}. ${esc(p.name)}${p.id === link.id ? ' (you)' : ''}</b><span class="pt-pts">${p.score} pts</span></div>`).join('')}
        </div>
        <p class="pt-center" style="font-size:20px">${me ? `You finished with <b>${me.score}</b> points. 🎉` : 'Thanks for playing! 🎉'}</p>
        <button class="btn xl pink" id="ptHome3">◀ Back to Play Together</button></div>`;
      $('#ptHome3', el).onclick = () => App.show('playTogether');
      return;
    }
  }
  function vote(v) {
    if (myVote !== null) return;
    myVote = v; Sfx.click();
    link.send({ t: 'vote', value: v });
    render();
  }

  // Take over the link's callbacks (the join screen connected with none).
  link._rebind({
    onMessage(msg) {
      if (!alive || !msg) return;
      if (msg.t === 'end') { closedReason = 'ended'; render(); return; }
      if (msg.t === 'state') { state = msg; render(); }
    },
    onClose(reason) { if (!alive) return; if (reason !== 'left') { closedReason = reason === 'ended' ? 'ended' : 'lost'; render(); } },
  });
  try { link.send({ t: 'sync' }); } catch (e) {}
  render();
  return () => { alive = false; try { link.close(); } catch (e) {} };
};
