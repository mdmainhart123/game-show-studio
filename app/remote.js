// 🌐 Remote — transport-agnostic sync for Play Together (SANDBOX PROTOTYPE, Jan 1, 2027).
// A tiny message pipe with a star topology: one HOST runs the game and is the
// single source of truth; PLAYERS join by room code and send actions; the host
// broadcasts state snapshots back. Game code (playtogether.js) only ever talks
// to this interface, so a production backend (Firebase) can replace the
// transports later without touching any game code.
//
//   const room = await Remote.host({ onJoin, onLeave, onAway, onBack, onAction });
//   room.code · room.transport · room.players() · room.broadcast(data)
//   room.sendTo(playerId, data) · room.close()
//
//   const link = await Remote.join(code, name, { onMessage, onClose });
//   link.id · link.name (final, de-duplicated) · link.transport
//   link.send(action) · link.close()
//
// Transports, tried in order:
//   1. 'peerjs' — PeerJS over the free public PeerJS cloud broker. The library
//      is LAZY-LOADED from CDN only when Play Together is opened; nothing else
//      in the app depends on it. The room code is embedded in the host's peer
//      id ('gsspt-<code>'), so a code is all a player needs. Prototype-grade:
//      the public broker is a free community service, not an SLA backend.
//   2. 'local' — BroadcastChannel loopback: host and players in different tabs
//      of the SAME browser/device. Automatic fallback when the broker/CDN is
//      unreachable, and what the test harness drives. (A harness may inject
//      window.__GSSBusFactory to bridge several simulated devices.)
// If every transport fails, host()/join() reject and the app behaves exactly
// as it did before Play Together existed — no other screen is affected.
window.Remote = (() => {
  const PEER_PREFIX = 'gsspt-';
  const PEER_CDN = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L — easy to read aloud
  const config = { pingMs: 4000, awayMs: 11000, peerLoadMs: 8000, peerOpenMs: 9000, joinMs: 6000 };
  let preference = 'auto'; // 'auto' | 'peerjs' | 'local' (harness pins 'local')

  const newCode = () => Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
  const newId = () => 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  // De-duplicate display names on the host: Sam, Sam 2, Sam 3…
  function dedupeName(taken, name) {
    const base = String(name || '').trim().slice(0, 20) || 'Player';
    if (!taken.has(base.toLowerCase())) return base;
    for (let n = 2; n < 100; n++) { const c = `${base} ${n}`; if (!taken.has(c.toLowerCase())) return c; }
    return base + ' ' + newId().slice(1, 4);
  }

  // ---------------------------------------------------------------
  // Shared host-side room logic (registry, heartbeat, presence).
  // A transport supplies: sendTo(id, env), broadcast(env), teardown().
  // Envelopes on the wire: { sys:'join'|'welcome'|'ping'|'bye'|'host-ping'|'host-bye', ... }
  // or { app: <anything> } for game messages.
  // ---------------------------------------------------------------
  function makeHostRoom(code, transportName, wire) {
    const players = new Map(); // id -> { id, name, away, lastSeen }
    const handlers = { join: [], leave: [], away: [], back: [], action: [] };
    const fire = (k, ...a) => handlers[k].forEach(fn => { try { fn(...a); } catch (e) {} });
    let closed = false;

    const sweep = setInterval(() => {
      const now = Date.now();
      players.forEach(p => {
        const away = now - p.lastSeen > config.awayMs;
        if (away !== p.away) { p.away = away; fire(away ? 'away' : 'back', { ...p }); }
      });
    }, Math.max(500, config.pingMs / 2));
    const hostPing = setInterval(() => wire.broadcast({ sys: 'host-ping' }), config.pingMs);

    const room = {
      code, transport: transportName,
      players: () => [...players.values()].map(p => ({ ...p })),
      onJoin: fn => handlers.join.push(fn), onLeave: fn => handlers.leave.push(fn),
      onAway: fn => handlers.away.push(fn), onBack: fn => handlers.back.push(fn),
      onAction: fn => handlers.action.push(fn),
      broadcast: data => { if (!closed) wire.broadcast({ app: data }); },
      sendTo: (id, data) => { if (!closed) wire.sendTo(id, { app: data }); },
      close() {
        if (closed) return; closed = true;
        clearInterval(sweep); clearInterval(hostPing);
        try { wire.broadcast({ sys: 'host-bye' }); } catch (e) {}
        try { wire.teardown(); } catch (e) {}
      },
      // transport entry points
      _join(id, name) {
        if (closed) return null;
        const taken = new Set([...players.values()].map(p => p.name.toLowerCase()));
        const finalName = dedupeName(taken, name);
        const p = { id, name: finalName, away: false, lastSeen: Date.now() };
        players.set(id, p);
        fire('join', { ...p });
        return finalName;
      },
      _leave(id, silent) {
        const p = players.get(id); if (!p) return;
        players.delete(id); if (!silent) fire('leave', { ...p });
      },
      _seen(id) { const p = players.get(id); if (p) { p.lastSeen = Date.now(); if (p.away) { p.away = false; fire('back', { ...p }); } } },
      _action(id, data) { if (players.has(id)) { room._seen(id); fire('action', id, data); } },
    };
    return room;
  }

  // Shared player-side link logic. A transport supplies: sendRaw(env), teardown().
  // Handlers live on link._handlers and can be rebound (link._rebind) — the join
  // screen connects first, then the play screen takes over the callbacks.
  function makePlayerLink(id, name, transportName, wire, handlers) {
    let closed = false, lastHostSeen = Date.now();
    const link = {
      id, name, transport: transportName, _handlers: handlers || {},
      _rebind(h) { link._handlers = h || {}; },
      send(action) { if (!closed) wire.sendRaw({ app: action }); },
      close() { if (closed) return; try { wire.sendRaw({ sys: 'bye' }); } catch (e) {} done('left'); },
      _hostSeen() { lastHostSeen = Date.now(); },
      _hostBye() { done('ended'); },
      _fail() { done('lost'); },
      _deliver(data) { link._hostSeen(); if (link._handlers.onMessage) link._handlers.onMessage(data); },
    };
    const done = (reason) => { if (closed) return; closed = true; clearInterval(ping); clearInterval(watch); try { wire.teardown(); } catch (e) {} if (link._handlers.onClose) link._handlers.onClose(reason); };
    const ping = setInterval(() => { try { wire.sendRaw({ sys: 'ping' }); } catch (e) {} }, config.pingMs);
    const watch = setInterval(() => { if (Date.now() - lastHostSeen > config.awayMs * 1.6) done('lost'); }, Math.max(500, config.pingMs / 2));
    return link;
  }

  // ---------------------------------------------------------------
  // Transport 2 — local loopback (BroadcastChannel / injected bus)
  // One channel per room: 'gss-pt-<code>'. Envelopes carry { from, to }.
  // ---------------------------------------------------------------
  function localEndpoint(channelName) {
    if (typeof window.__GSSBusFactory === 'function') return window.__GSSBusFactory(channelName);
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(channelName);
      return { post: d => { try { bc.postMessage(d); } catch (e) {} }, onMessage: fn => { bc.onmessage = e => fn(e.data); }, close: () => { try { bc.close(); } catch (e) {} } };
    }
    // Last resort: same-page registry (host + players in one page share it).
    const reg = (window.__GSSLocalRooms ||= new Map());
    if (!reg.has(channelName)) reg.set(channelName, new Set());
    const peers = reg.get(channelName);
    const ep = { post(d) { if (!peers.has(ep)) return; peers.forEach(o => { if (o !== ep) setTimeout(() => o._deliver && o._deliver(d), 0); }); }, onMessage(fn) { ep._deliver = fn; }, close() { peers.delete(ep); } };
    peers.add(ep);
    return ep;
  }

  function localHost(code) {
    return new Promise(resolve => {
      const ep = localEndpoint('gss-pt-' + code);
      let room;
      const wire = {
        broadcast: env => ep.post({ from: 'host', to: 'all', env }),
        sendTo: (id, env) => ep.post({ from: 'host', to: id, env }),
        teardown: () => ep.close(),
      };
      room = makeHostRoom(code, 'local', wire);
      ep.onMessage(msg => {
        if (!msg || msg.to !== 'host') return;
        const env = msg.env || {};
        if (env.sys === 'join') {
          const finalName = room._join(msg.from, env.name);
          if (finalName) ep.post({ from: 'host', to: msg.from, env: { sys: 'welcome', name: finalName } });
        }
        else if (env.sys === 'ping') room._seen(msg.from);
        else if (env.sys === 'bye') room._leave(msg.from);
        else if ('app' in env) room._action(msg.from, env.app);
      });
      resolve(room);
    });
  }

  function localJoin(code, name, handlers) {
    return new Promise((resolve, reject) => {
      const id = newId();
      const ep = localEndpoint('gss-pt-' + code);
      let settled = false;
      const timer = setTimeout(() => { if (!settled) { settled = true; ep.close(); reject(new Error('No room with that code on this device.')); } }, config.joinMs);
      const wire = { sendRaw: env => ep.post({ from: id, to: 'host', env }), teardown: () => ep.close() };
      let link = null;
      ep.onMessage(msg => {
        if (!msg || msg.from !== 'host' || (msg.to !== id && msg.to !== 'all')) return;
        const env = msg.env || {};
        if (env.sys === 'welcome' && !settled) {
          settled = true; clearTimeout(timer);
          link = makePlayerLink(id, env.name, 'local', wire, handlers);
          resolve(link);
        } else if (!link) return;
        else if (env.sys === 'host-ping') link._hostSeen();
        else if (env.sys === 'host-bye') link._hostBye();
        else if ('app' in env) link._deliver(env.app);
      });
      ep.post({ from: id, to: 'host', env: { sys: 'join', name } });
    });
  }

  // ---------------------------------------------------------------
  // Transport 1 — PeerJS cloud broker (lazy-loaded)
  // ---------------------------------------------------------------
  let peerLibPromise = null;
  function loadPeerLib() {
    if (window.Peer) return Promise.resolve();
    if (peerLibPromise) return peerLibPromise;
    peerLibPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      const timer = setTimeout(() => reject(new Error('PeerJS CDN timed out')), config.peerLoadMs);
      s.src = PEER_CDN; s.async = true;
      s.onload = () => { clearTimeout(timer); window.Peer ? resolve() : reject(new Error('PeerJS failed to load')); };
      s.onerror = () => { clearTimeout(timer); reject(new Error('PeerJS CDN unreachable')); };
      document.head.appendChild(s);
    });
    peerLibPromise.catch(() => { peerLibPromise = null; });
    return peerLibPromise;
  }

  function peerHost(code) {
    return loadPeerLib().then(() => new Promise((resolve, reject) => {
      const peer = new window.Peer(PEER_PREFIX + code.toLowerCase());
      const conns = new Map(); // playerId -> conn
      let settled = false;
      const timer = setTimeout(() => { if (!settled) { settled = true; try { peer.destroy(); } catch (e) {} reject(new Error('PeerJS broker did not respond')); } }, config.peerOpenMs);
      const wire = {
        broadcast: env => conns.forEach(c => { try { c.open && c.send(env); } catch (e) {} }),
        sendTo: (id, env) => { const c = conns.get(id); try { c && c.open && c.send(env); } catch (e) {} },
        teardown: () => { conns.forEach(c => { try { c.close(); } catch (e) {} }); try { peer.destroy(); } catch (e) {} },
      };
      const room = makeHostRoom(code, 'peerjs', wire);
      peer.on('open', () => { if (!settled) { settled = true; clearTimeout(timer); resolve(room); } });
      peer.on('error', err => {
        if (!settled) { settled = true; clearTimeout(timer); try { peer.destroy(); } catch (e) {} reject(err); }
      });
      peer.on('connection', conn => {
        const pid = conn.peer;
        conn.on('data', env => {
          if (!env) return;
          if (env.sys === 'join') {
            conns.set(pid, conn);
            const finalName = room._join(pid, env.name);
            if (finalName) wire.sendTo(pid, { sys: 'welcome', name: finalName });
            else { try { conn.close(); } catch (e) {} }
          }
          else if (env.sys === 'ping') room._seen(pid);
          else if (env.sys === 'bye') { room._leave(pid); conns.delete(pid); }
          else if ('app' in env) room._action(pid, env.app);
        });
        conn.on('close', () => { room._leave(pid); conns.delete(pid); });
        conn.on('error', () => { room._leave(pid); conns.delete(pid); });
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    }));
  }

  function peerJoin(code, name, handlers) {
    return loadPeerLib().then(() => new Promise((resolve, reject) => {
      const peer = new window.Peer();
      let settled = false, link = null;
      const fail = (msg) => { if (!settled) { settled = true; clearTimeout(timer); try { peer.destroy(); } catch (e) {} reject(new Error(msg)); } };
      const timer = setTimeout(() => fail('Could not reach that room — check the code.'), config.peerOpenMs + config.joinMs);
      peer.on('error', err => {
        if (link) { link._fail(); return; }
        fail(err && err.type === 'peer-unavailable' ? 'No room with that code.' : 'Connection problem — try again.');
      });
      peer.on('open', () => {
        const conn = peer.connect(PEER_PREFIX + code.toLowerCase(), { reliable: true });
        const wire = { sendRaw: env => { try { conn.open && conn.send(env); } catch (e) {} }, teardown: () => { try { conn.close(); } catch (e) {} try { peer.destroy(); } catch (e) {} } };
        conn.on('open', () => conn.send({ sys: 'join', name }));
        conn.on('data', env => {
          if (!env) return;
          if (env.sys === 'welcome' && !settled) {
            settled = true; clearTimeout(timer);
            link = makePlayerLink(conn.peer, env.name, 'peerjs', wire, handlers);
            resolve(link);
          } else if (!link) return;
          else if (env.sys === 'host-ping') link._hostSeen();
          else if (env.sys === 'host-bye') link._hostBye();
          else if ('app' in env) link._deliver(env.app);
        });
        conn.on('close', () => { if (link) link._fail(); });
      });
    }));
  }

  // ---------------------------------------------------------------
  // Public API — try PeerJS first (real remote play), fall back to
  // local loopback (same-device tabs) so the feature never hard-fails.
  // ---------------------------------------------------------------
  async function host(handlers) {
    void handlers;
    if (preference !== 'local') {
      for (let attempt = 0; attempt < 2; attempt++) {
        try { return await peerHost(newCode()); }
        catch (e) { if (e && e.type !== 'unavailable-id') break; /* code collision: one retry with a fresh code */ }
      }
    }
    return localHost(newCode());
  }

  async function join(code, name, handlers) {
    const c = normCode(code);
    if (!c) throw new Error('Enter the room code from the host screen.');
    if (preference !== 'local') {
      try { return await peerJoin(c, name, handlers); } catch (e) { /* fall through to local */ }
    }
    return localJoin(c, name, handlers);
  }

  return { host, join, config, _setPreference: p => { preference = p; }, _normCode: normCode };
})();
