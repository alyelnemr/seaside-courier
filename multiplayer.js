/* Play together: one player makes a room, the others join with its code.
   Players connect to each other directly when the network allows it, otherwise through a public
   message relay (scrambled with a key made from the room code). The room's maker passes messages on. */
(() => {
const N = window.CourierNet, T = window.THREE;
if (!N || !T || !/(^|\.)github\.io$|^localhost$/.test(location.hostname)) return;
const {me, S, S2, Batch, flatMat, doors, rides, SPEC} = N, $ = i => document.getElementById(i);
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', SRI = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR';
const PRE = 'seaside-courier-game-1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 8;
const COL = ['#f0533f', '#2f8fd0', '#2fae4e', '#8c5cf0', '#ff8a2a', '#e83e8c', '#18b0c4', '#c4a000'];
const SAY = ['Hi!', 'Follow me!', 'Race you!', 'Nice car!'];
let net = null, peer = null, host = false, up = null, id = 0, code = '', last = 0, wasIn = null;
const mates = new Map(), links = new Map();          // links: the maker's connection to each player
rides.forEach((r, i) => { if (i) r.sid = i; });      // parked cars are shared, your yellow one is yours
const num = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : 0));
const nick = v => String(v || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 12) || 'Player';

/* ---------- menu ---------- */
const box = document.createElement('div');
box.innerHTML = `<style>
#net{margin-top:18px;background:#d8f0ee;border-radius:14px;padding:14px;display:grid;gap:9px}
#net b{font-size:18px}#net input{font:800 16px Nunito,system-ui,sans-serif;min-height:44px;width:100%;border:2px solid #0f7f8c;border-radius:12px;padding:6px 12px;background:#fff;color:#3a1730}
#net .row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}#net button{background:#0f7f8c;color:#fff}#nCode{text-transform:uppercase}
#nRoom .big{font-size:38px;letter-spacing:4px;color:#0f7f8c;user-select:text;-webkit-user-select:text}#nMsg{font-size:15px;min-height:1.4em}
#mates{position:absolute;left:18px;top:92px;font-size:15px;line-height:1.5}#mates i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px}
@media(max-width:640px){#mates{left:12px;top:78px;font-size:13px}}</style>
<div id="net"><b>Play together</b>
<div id="nOut" style="display:grid;gap:9px"><input id="nName" maxlength="12" placeholder="Your nickname" aria-label="Your nickname" autocomplete="off">
<button id="nMake">Make a room</button><div class="row"><input id="nCode" maxlength="6" placeholder="Room code" aria-label="Room code" autocomplete="off"><button id="nJoin">Join</button></div></div>
<div id="nRoom" hidden><div>Room code</div><div class="big" id="nShow"></div><div id="nWho"></div><div class="row" style="margin-top:8px"><button id="nCopy">Copy invite link</button><button id="nLeave">Leave</button></div></div>
<div id="nMsg" role="status"></div></div>`;
$('money').before(box);
const board = document.createElement('div'); board.id = 'mates'; $('hud').append(board);
const msg = t => { $('nMsg').textContent = t; };
try { $('nName').value = localStorage.getItem('seaside-nick') || ''; } catch (e) {}
const inv = location.hash.slice(1).toUpperCase();
if (/^[A-Z2-9]{6}$/.test(inv)) { $('nCode').value = inv; msg('You have an invite. Type a nickname and press Join.'); }
function menu() {
  $('nOut').style.display = code ? 'none' : 'grid'; $('nRoom').hidden = !code; $('nShow').textContent = code;
  $('nWho').textContent = 'In the room: ' + [myName() + ' (you)', ...[...mates.values()].map(p => p.name)].join(', ');
  for (const b of ['nMake', 'nJoin']) $(b).disabled = false;
}
const myName = () => nick($('nName').value);
const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; if (SRI[0] !== '@') { s.integrity = SRI; s.crossOrigin = 'anonymous'; } s.onload = ok; s.onerror = no; document.head.append(s); });

/* ---------- connecting ---------- */
async function open(asHost) {
  const want = $('nCode').value.trim().toUpperCase();
  if (!asHost && !/^[A-Z2-9]{6}$/.test(want)) { msg('Type the 6-character room code first.'); return; }
  try { localStorage.setItem('seaside-nick', myName()); } catch (e) {}
  for (const b of ['nMake', 'nJoin']) $(b).disabled = true;
  msg('Connecting…');
  let direct = true; try { await lib(); } catch (e) { direct = false; }
  const c = asHost ? [...crypto.getRandomValues(new Uint32Array(6))].map(v => ABC[v % ABC.length]).join('') : want;
  host = asHost; const p = peer = direct ? new window.Peer(asHost ? PRE + c : undefined, window.__peerTest || {}) : {on() {}, destroy() {}};
  const slow = setTimeout(() => { if (peer === p && !code) close('Could not connect. Check the code and the internet on both devices, then try again.'); }, 40000);
  const ready = () => { clearTimeout(slow); code = c; last = performance.now(); history.replaceState(null, '', '#' + c); menu(); };
  const made = () => { if (peer === p && host && !code) { id = 0; ready(); msg('Send the code or link to your family. Only people with it can join.'); } };
  const use = l => {                                   // the first route that works, direct or relay, is the one we keep
    if (peer !== p || up) { l.close(); return; } up = l;
    l.on('data', d => { if (peer !== p) return; last = performance.now(); if (d && d.t === 'you') ready(); hear(d); });
    l.on('close', () => { if (peer === p && up === l) close('The room closed. You are back in your own city.'); });
    const hi = () => l.send({t: 'hi', n: myName()}); let n = 0; hi();
    const again = setInterval(() => {                  // no answer: ask again, then start over on a fresh route
      if (peer !== p || up !== l || code) { clearInterval(again); return; } if (++n < 4) { hi(); return; }
      clearInterval(again); up = null; l.close(); if (net) net.stop(); net = null; viaRelay();
    }, 1800);
  };
  const viaRelay = () => { if (peer === p && !up && !net) net = relay(c, host, host ? l => l.on('data', d => greet(l, d)) : use, made); };
  if (host || !direct) viaRelay(); else setTimeout(viaRelay, 3000);
  p.on('open', () => {
    if (peer !== p || code) return; if (host) { made(); return; }
    const d = p.connect(PRE + c, {reliable: true, serialization: 'json'}); d.on('open', () => use(d));
  });
  p.on('connection', c2 => { if (host) c2.on('data', d => greet(c2, d)); });
  p.on('disconnected', () => { if (peer === p && host) setTimeout(() => { if (peer === p && !p.destroyed && p.disconnected) p.reconnect(); }, 3000); });
  p.on('error', e => {
    if (peer !== p || host) return; viaRelay();
    if (e.type === 'peer-unavailable') setTimeout(() => { if (peer === p && !up) close('No room has that code. Check it, and make sure the room is still open.'); }, 8000);
  });
}
/* the relay: public MQTT message servers, used when two devices cannot reach each other */
const RELAYS = window.__relayTest || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
function relay(c, asHost, found, online) {
  const enc = new TextEncoder(), dec = new TextDecoder(), me8 = [...crypto.getRandomValues(new Uint8Array(8))].map(v => v.toString(16).padStart(2, '0')).join('');
  let dead = false, won = false; const all = new Map(), socks = [];
  const str = t => { const b = enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; };
  const pack = (h, body) => { const o = [h]; let n = body.length; do { let b = n % 128; n = n >> 7; if (n) b |= 128; o.push(b); } while (n); const r = new Uint8Array(o.length + body.length); r.set(o); r.set(body, o.length); return r; };
  const hash = t => crypto.subtle.digest('SHA-256', enc.encode(PRE + t + c));
  const secret = (async () => ({top: 'scg1/' + [...new Uint8Array(await hash('topic'))].slice(0, 12).map(v => v.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', await hash('key'), 'AES-GCM', false, ['encrypt', 'decrypt'])}))();
  function link(sock, who) {
    const on = {data: [], close: []}, sent = new Map();
    const l = {open: true, on(e, f) { on[e].push(f); }, fire(e, v) { for (const f of on[e]) f(v); },
      send(m) { if (!l.open) return; if (m.t === 's') { const n = performance.now(), k = m.from || 0; if (n - (sent.get(k) || -1e9) < 150) return; sent.set(k, n); } sock.put(who, {t: 'm', d: m}); },
      close() { if (l.open) { sock.put(who, {t: 'b'}); l.shut(); } }, shut() { if (l.open) { l.open = false; all.delete(sock.url + who); l.fire('close'); } }};
    all.set(sock.url + who, l); return l;
  }
  async function dial(url) {
    const {top, key} = await secret; if (dead) return;
    let ws, buf = new Uint8Array(0), out = Promise.resolve(), into = Promise.resolve(), beat = 0, knock = 0;
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { return; } ws.binaryType = 'arraybuffer';
    const raw = b => { if (ws.readyState === 1) ws.send(b); };
    const sock = {url, put(who, m) { out = out.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12)), x = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, enc.encode(JSON.stringify(m)))), t = str(top + (asHost ? '/c/' : '/h/') + who), b = new Uint8Array(t.length + 12 + x.length);
      b.set(t); b.set(iv, t.length); b.set(x, t.length + 12); raw(pack(0x30, b)); }).catch(() => {}); }};
    const got = (who, m) => {
      if (dead || !m) return; const l = all.get(url + who);
      if (asHost) { if (m.t === 'k') { if (!l && all.size < 40) found(link(sock, who)); sock.put(who, {t: 'o'}); } else if (l && m.t === 'm') l.fire('data', m.d); else if (l && m.t === 'b') l.shut(); }
      else if (m.t === 'o') { if (!won) { won = true; found(link(sock, me8)); } } else if (l && m.t === 'm') l.fire('data', m.d); else if (l && m.t === 'b') l.shut();
    };
    ws.onopen = () => { raw(pack(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('scg' + me8)])); beat = setInterval(() => raw(new Uint8Array([0xc0, 0])), 20000); };
    ws.onmessage = e => {
      const n = new Uint8Array(e.data), j = new Uint8Array(buf.length + n.length); j.set(buf); j.set(n, buf.length); buf = j;
      for (;;) {
        let i = 1, len = 0, sh = 0, b = 128; while (b & 128 && i < buf.length && i < 5) { b = buf[i++]; len += (b & 127) << sh; sh += 7; }
        if (b & 128 || buf.length < i + len) return; const h = buf[0] >> 4, d = buf.slice(i, i + len); buf = buf.slice(i + len);
        if (len > 20000) continue;
        if (h === 2 && d[1] === 0) raw(pack(0x82, [0, 1, ...str(top + (asHost ? '/h/+' : '/c/' + me8)), 0]));
        else if (h === 9 && d[2] < 3) { if (asHost) online(); else { const k = () => { if (won || dead) clearInterval(knock); else sock.put(me8, {t: 'k'}); }; knock = setInterval(k, 1500); k(); } }
        else if (h === 3) { const tl = d[0] << 8 | d[1], who = dec.decode(d.slice(2, 2 + tl)).split('/').pop(), x = d.slice(2 + tl);
          into = into.then(async () => got(who, JSON.parse(dec.decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: x.slice(0, 12)}, key, x.slice(12)))))).catch(() => {}); }
      }
    };
    ws.onclose = () => { clearInterval(beat); clearInterval(knock); if (!dead && (asHost || !won || all.size)) setTimeout(() => dial(url), 2500); };
    sock.ws = ws; socks.push(sock);
  }
  RELAYS.forEach(dial);
  return {stop() { if (dead) return; for (const l of [...all.values()]) l.close(); dead = true; setTimeout(() => socks.forEach(s => s.ws.close()), 400); }};
}
function close(why) {
  const p = peer, n = net; peer = up = net = null; code = ''; host = false; links.clear(); for (const k of [...mates.keys()]) gone(k);
  if (n) n.stop(); if (p) p.destroy(); board.textContent = ''; history.replaceState(null, '', location.pathname); menu(); msg(why || ''); if (why && N.mode() === 'play') N.say(why, 3);
}
/* only the maker of the room runs this */
function greet(c, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hi' && c.pid === undefined) {
    let k = 1; while (mates.has(k)) k++;
    if (k >= MAX) { c.send({t: 'full'}); setTimeout(() => c.close(), 500); return; }
    c.pid = k; const n = nick(d.n), all = [{id: 0, n: myName()}, ...[...mates.values()].map(p => ({id: p.id, n: p.name}))];
    c.you = {t: 'you', id: k, all, cars: rides.filter(r => r.sid).map(r => [r.sid, r.x, r.z, r.yaw, r.taken ? 1 : 0])}; c.send(c.you);
    tell({t: 'in', id: k, n}); links.set(k, c); join(k, n); c.on('close', () => lost(k)); return;
  }
  if (c.pid === undefined || links.get(c.pid) !== c) return;
  if (d.t === 'hi') { c.send(c.you); return; }
  if (['s', 'slap', 'say', 'park'].includes(d.t)) { const m = {...d, from: c.pid}; hear(m, c.pid); if (d.t === 'slap') { const l = links.get(d.to); if (l) l.send(m); } else tell(m, c.pid); }
}
const lost = k => { if (links.delete(k)) { gone(k); tell({t: 'out', id: k}); } };
const tell = (m, not) => { for (const [k, l] of links) if (k !== not && l.open) l.send(m); };
const emit = m => { if (host) { if (m.t === 'slap') { const l = links.get(m.to); if (l) l.send({...m, from: 0}); } else tell({...m, from: 0}); } else if (up && up.open) up.send(m); };
/* everything that arrives is checked before use */
function hear(d) {
  if (!d || typeof d !== 'object') return; const p = mates.get(d.from);
  if (d.t === 's' && p && d.s) { const s = d.s, k = Object.prototype.hasOwnProperty.call(SPEC, s.k) ? s.k : 'sedan'; p.seen = performance.now();
    p.s = {x: num(s.x, -400, 400), y: num(s.y, 0, 9), z: num(s.z, -400, 400), w: num(s.w, -1e4, 1e4), m: !!s.m, k, c: /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : '#ffc93c', s: num(s.s, 0, 99) | 0, d: num(s.d, -1, doors.length - 1) | 0, e: num(s.e, 0, 1e6) | 0, h: !!s.h, b: !!s.b, q: num(s.q, 0, 2) | 0, l: num(s.l, 0, 2) | 0}; }
  else if (d.t === 'you' && !host) { id = num(d.id, 0, MAX) | 0; for (const a of (d.all || []).slice(0, MAX)) join(num(a.id, 0, MAX) | 0, nick(a.n)); for (const c of (d.cars || []).slice(0, 60)) parked(c); msg('You are in! Press the big button to play.'); menu(); }
  else if (d.t === 'in' && !host) join(num(d.id, 0, MAX) | 0, nick(d.n));
  else if (d.t === 'out' && !host) gone(d.id);
  else if (d.t === 'full') close('That room is full. A room holds 8 players.');
  else if (d.t === 'park') parked([d.s, d.x, d.z, d.w, 1]);
  else if (d.t === 'say' && p) { const w = SAY[num(d.i, 0, SAY.length - 1) | 0]; N.say(p.name + ': “' + w + '”', 2.2); N.tone(520, .1, 'triangle', .1); N.tone(700, .12, 'triangle', .1, .1); }
  else if (d.t === 'slap' && d.c && p && d.to === id) { if (N.busted) N.busted(p.name); }
  else if (d.t === 'slap' && p && d.to === id && N.mode() === 'play' && !me.inCar) { const x = me.x - p.x, z = me.z - p.z, l = Math.hypot(x, z) || 1; N.smack(.5); me.vx = x / l * 10; me.vz = z / l * 10; me.vy = 3.2; me.y = .05; N.say(p.name + ' slapped you!', 1.6); }
}
function parked(c) { const r = rides.find(r => r.sid && r.sid === c[0]); if (r && !(me.inCar && N.car() === r)) { r.x = num(c[1], -400, 400); r.z = num(c[2], -400, 400); r.yaw = num(c[3], -1e4, 1e4); if (c[4]) r.taken = true; r.by = 0; } }

/* ---------- the other players ---------- */
function body(col) {
  if (window.LOOKS) { const q = window.LOOKS.person({cl: col, sk: '#e8b088', cap: col, style: 'cap', look: 'hoodie', plain: 1}), k = new Batch(); k.box(0, 1, -.45, .4, .26, .3, '#c98d55'); q.parcel = k.mesh(flatMat); q.g.add(q.parcel); return q; }
  const g = new T.Group(), b = new Batch(), skin = '#e8b088';
  b.box(0, .82, 0, .48, .62, .3, col, {w2: .54}); b.box(0, 1.44, 0, .14, .1, .14, skin); b.box(0, 1.5, 0, .28, .3, .28, skin); b.box(0, 1.72, 0, .33, .1, .33, col); b.box(0, 1.72, -.22, .3, .03, .16, col);
  for (const e of [-1, 1]) b.box(e * .07, 1.63, -.145, .04, .05, .01, '#2a1a20'); b.box(0, 1.555, -.145, .1, .02, .01, '#a5483f'); g.add(b.mesh(flatMat));
  const limb = (x, y, w, h, c) => { const q = new Batch(); q.box(0, -h, 0, w, h, w, c); const m = q.mesh(flatMat); m.position.set(x, y, 0); g.add(m); return m; };
  const L = [limb(-.12, .84, .18, .84, '#34435a'), limb(.12, .84, .18, .84, '#34435a'), limb(-.33, 1.42, .13, .6, col), limb(.33, 1.42, .13, .6, col)];
  const q = new Batch(); q.box(0, 1, -.45, .4, .26, .3, '#c98d55'); const parcel = q.mesh(flatMat); g.add(parcel); return {g, L, parcel};
}
function tag(name, col) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.font = '800 32px Nunito,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = Math.min(250, x.measureText(name).width + 34);
  x.fillStyle = col; x.beginPath(); x.rect(128 - w / 2, 8, w, 48); x.fill(); x.fillStyle = '#fff'; x.fillText(name, 128, 34, 230);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; const s = new T.Sprite(new T.SpriteMaterial({map: t, fog: false, toneMapped: false})); s.scale.set(1.8, .45, 1); return s;
}
function join(k, name) {
  if (k === id || mates.has(k)) return; const col = COL[k % COL.length], b = body(col), t = tag(name, col); S.add(b.g, t);
  mates.set(k, {id: k, name, col, ...b, tag: t, x: 0, z: 0, w: 0, step: 0, s: null, car: null, key: '', seen: performance.now()}); b.g.visible = t.visible = false; menu(); if (code) N.say(name + ' joined', 2);
}
function gone(k) {
  const p = mates.get(k); if (!p) return; mates.delete(k); for (const r of rides) if (r.by === k + 1) r.by = 0;
  for (const o of [p.g, p.tag]) if (o.parent) o.parent.remove(o); N.drop(p.g); p.tag.material.map.dispose(); p.tag.material.dispose(); if (p.car) N.drop(p.car); menu(); if (code) N.say(p.name + ' left', 2);
}
const here = p => { const r = N.room(), s = p.s; return s && s.q !== 2 && (s.d < 0 ? !r : !!r && doors[s.d] === r.door); };
N.mates = () => [...mates.values()].filter(p => here(p) && !p.s.m).map(p => ({g: p.g, mate: p.id, kind: 'mate'}));
N.slap = o => { emit({t: 'slap', to: o.mate}); N.say('You slapped ' + mates.get(o.mate).name + '!', 1.4); };
N.talk = o => { const p = mates.get(o.mate); N.chat(p.g, p.name, 'What do you want to say?', SAY.map((w, i) => [w, () => { emit({t: 'say', i}); N.hush(); N.say('You: “' + w + '”', 1.6); }])); };
N.dots = dot => { for (const p of mates.values()) if (p.s && p.s.q !== 2) { const d = p.s.d < 0 ? p : doors[p.s.d]; dot(d.x, d.z, 9, p.col); } };
N.frame = dt => {
  const r = N.room(), k = 1 - Math.exp(-11 * dt);
  for (const p of mates.values()) {
    const s = p.s; if (!s) continue; const ox = p.x, oz = p.z, on = here(p);
    if (Math.hypot(s.x - p.x, s.z - p.z) > 25 || p.d !== s.d) { p.x = s.x; p.z = s.z; p.w = s.w; p.d = s.d; } else { p.x += (s.x - p.x) * k; p.z += (s.z - p.z) * k; p.w += Math.atan2(Math.sin(s.w - p.w), Math.cos(s.w - p.w)) * k; }
    const scene = r ? S2 : S; if (p.g.parent !== scene) { scene.add(p.g); scene.add(p.tag); }
    const y = (r ? 0 : N.groundY(p.x, p.z)) + s.y; let ride = s.m && s.s ? rides.find(q => q.sid === s.s) : null; if (ride && me.inCar && N.car() === ride) ride = null;
    for (const q of rides) if (q.by === p.id + 1 && q !== ride) q.by = 0;
    if (ride) { ride.by = p.id + 1; ride.taken = true; ride.x = p.x; ride.z = p.z; ride.yaw = p.w; }
    const own = s.m && !ride, key = own ? s.k + s.c : ''; if (key !== p.key) { if (p.car) N.drop(p.car); p.car = own ? N.makeCar(s.k, s.c) : null; p.key = key; }
    if (p.car) { p.car.position.set(p.x, y + (SPEC[s.k].hover ? .3 : 0), p.z); p.car.rotation.y = p.w; p.car.visible = on; }
    p.g.visible = on && !s.m; p.tag.visible = on; p.tag.position.set(p.x, y + (s.m ? SPEC[s.k].eye + 1.3 : 2.15), p.z);
    p.g.position.set(p.x, y, p.z); p.g.rotation.y = p.w; p.step += Math.min(1, Math.hypot(p.x - ox, p.z - oz)) * 2.6;
    const v = Math.min(1, Math.hypot(p.x - ox, p.z - oz) / (dt || 1) / 3), a = Math.sin(p.step) * .6 * v;
    p.L[0].rotation.x = a; p.L[1].rotation.x = -a; p.L[2].rotation.x = s.b ? 1.1 : -a; p.L[3].rotation.x = s.h ? 1.9 : s.b ? 1.1 : a; p.parcel.visible = s.b;
  }
};
setInterval(() => {                                    // about 12 times a second
  if (!code) return; const c = N.car(), r = N.room(), now = performance.now(), m = N.mode(), driving = me.inCar ? c : null;
  if (wasIn && wasIn !== driving && wasIn.sid) emit({t: 'park', s: wasIn.sid, x: wasIn.x, z: wasIn.z, w: wasIn.yaw}); wasIn = driving;
  const f = v => Math.round(v * 100) / 100;
  emit({t: 's', s: {x: f(me.x), y: f(me.y), z: f(me.z), w: f(driving ? c.yaw : me.yaw), m: driving ? 1 : 0, k: c.kind, c: c.col, s: driving && c.sid || 0, d: r ? doors.indexOf(r.door) : -1, e: N.earned(), h: N.swing() > 0 ? 1 : 0, b: N.got() ? 1 : 0, q: m === 'menu' ? 2 : m === 'pause' ? 1 : 0, l: N.police ? 1 : N.wanted ? 2 : 0}});
  if (host) { for (const [k, p] of mates) if (now - p.seen > 20000) { const l = links.get(k); lost(k); if (l) l.close(); } } else if (now - last > 20000) close('The connection to the room was lost. You can join again with the same code.');
}, 80);
setInterval(() => {
  if (!code) return; board.textContent = '';
  for (const [n, c, e, q, l] of [[myName(), '#ffc93c', N.earned(), 0, N.police ? 1 : N.wanted ? 2 : 0], ...[...mates.values()].map(p => [p.name, p.col, p.s ? p.s.e : 0, p.s ? p.s.q : 2, p.s ? p.s.l : 0])].sort((a, b) => b[2] - a[2])) { const d = document.createElement('div'), i = document.createElement('i'); i.style.background = c; d.append(i, `${n} $${e}${l === 1 ? ' police' : l === 2 ? ' WANTED' : ''}${q === 1 ? ' (paused)' : q === 2 ? ' (in the menu)' : ''}`); board.append(d); }
}, 500);
$('nMake').onclick = () => open(true); $('nJoin').onclick = () => open(false); $('nLeave').onclick = () => close('You left the room.');
$('nCopy').onclick = async () => { const l = location.origin + location.pathname + '#' + code; try { await navigator.clipboard.writeText(l); msg('Link copied. Paste it in a message.'); } catch (e) { msg(l); } };
addEventListener('pagehide', () => { if (net) net.stop(); if (peer) peer.destroy(); });
menu(); window.__net = {mates, state: () => ({code, id, host, links: links.size, relay: !!up && !up.peerConnection || [...links.values()].some(l => !l.peerConnection)})}; N.emit = emit; N.players = () => [...mates.values()];
})();
