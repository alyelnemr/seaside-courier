/* The job picker, and the police officer job: five criminals to catch in every shift. */
(() => {
const N = window.CourierNet, T = window.THREE; if (!N || !T) return;
const {me, S, Batch, SPEC, own, rc, bc} = N, $ = i => document.getElementById(i), W = '#f4f6fb', any = a => a[Math.floor(Math.random() * a.length)];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
N.police = false; N.wanted = false;

/* ---------- police car ---------- */
SPEC.police = {name: 'Police Cruiser', top: 44, acc: 22, eye: 1.05, fast: 1};
const red = new T.MeshBasicMaterial({color: '#ff2a2a'}), blue = new T.MeshBasicMaterial({color: '#2a5bff'}), make = N.makeCar;
N.makeCar = (k, c) => {
  const g = make(k, c); if (k !== 'police') return g;
  const b = new Batch(); for (const s of [-1, 1]) { b.box(s * 1.02, .36, .1, .02, .3, 1.7, '#1d3fae'); b.box(s * 1.035, .46, .1, .02, .1, .8, '#ffffff'); } b.box(0, 1.18, .45, 1.1, .05, .32, '#1b1a24'); g.add(b.mesh(N.flatMat));
  for (const [x, m] of [[-.3, red], [.3, blue]]) { const l = new T.Mesh(new T.BoxGeometry(.46, .16, .26), m); l.position.set(x, 1.3, .45); g.add(l); } return g;
};
function dress() { const k = N.police ? 'police' : 'sedan', c = N.police ? W : '#ffc93c'; if (own.kind === k) return; N.drop(own.g); Object.assign(own, {kind: k, col: c, spec: SPEC[k], g: N.makeCar(k, c)}); }

/* ---------- choosing a job ---------- */
const box = document.createElement('div'); box.id = 'jobs'; box.hidden = true;
box.innerHTML = `<style>#jobs{position:fixed;inset:0;z-index:6;background:#1d1420d9;display:grid;place-content:center;justify-items:center;gap:18px;padding:16px;overflow:auto}
#jobs h2{color:#fff4e2;font-size:clamp(28px,5vw,42px);text-align:center}#jobs .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:14px;width:min(620px,92vw)}
#jobs .two button{text-align:left;padding:20px;border-radius:20px;font-weight:600;line-height:1.4;color:#fff}#jobs .two b{display:block;font:400 26px "Titan One",Nunito,sans-serif;margin-bottom:6px}#jCourier{background:#d9442f}#jPolice{background:#1d3fae}</style>
<h2>What job do you want?</h2><div class="two"><button id="jCourier"><b>Courier</b>Fetch parcels from the shops and bring 5 orders to people’s doors.</button><button id="jPolice"><b>Police officer</b>Drive a police car, chase thieves and arrest 5 criminals.</button></div><button id="jBack">Back</button>`;
document.body.append(box);
let ok = false;
const choose = p => { N.police = p; N.wanted = false; dress(); ok = true; };
N.pick = () => { if (ok) { ok = false; return false; } box.hidden = false; $('jCourier').focus(); return true; };
for (const [i, p] of [['jCourier', false], ['jPolice', true]]) $(i).onclick = () => { choose(p); box.hidden = true; $('go').click(); };
$('jBack').onclick = () => { box.hidden = true; };
const boss = new T.Group();                             // at home, before the next shift
N.ask = i => {
  if (ok) { ok = false; return false; } const r = N.room(); if (!r) return false; r.g.add(boss); boss.position.set(me.x, 0, me.z);
  const go = p => [p ? 'Police officer' : 'Courier', () => { N.hush(); clear(); choose(p); N.home.acts[i].act(); }];
  N.chat(boss, 'Next shift', 'What job do you want this time?', [go(false), go(true), ['Not yet', () => N.hush()]]); return true;
};

/* ---------- criminals ---------- */
let th = null; const held = [];
const tip = new T.Mesh(new T.ConeGeometry(.45, .9, 4).rotateX(Math.PI), new T.MeshBasicMaterial({color: '#ff2a2a', fog: false})); tip.visible = false; S.add(tip);
function figure() {
  if (window.LOOKS) { const q = window.LOOKS.person({thief: 1, cl: '#22202a', look: 'stripes', pants: '#34435a'}); q.g.userData.L = q.L; S.add(q.g); return q.g; }
  const g = new T.Group(), b = new Batch(), skin = any(['#f2c29a', '#c98a5e', '#8a5638']);
  for (let i = 0; i < 6; i++) b.box(0, .82 + i * .103, 0, .47 + i * .01, .103, .29, i % 2 ? '#f4f4f4' : '#22202a');
  b.box(0, 1.44, 0, .14, .1, .14, skin); b.box(0, 1.5, 0, .28, .3, .28, skin); b.box(0, 1.7, 0, .31, .12, .31, '#22202a'); b.box(0, 1.61, -.02, .3, .08, .28, '#22202a');
  for (const e of [-1, 1]) b.box(e * .07, 1.63, -.165, .05, .04, .01, '#ffffff'); g.add(b.mesh(N.flatMat));
  const limb = (x, y, w, h, c) => { const q = new Batch(); q.box(0, -h, 0, w, h, w, c); const m = q.mesh(N.flatMat); m.position.set(x, y, 0); g.add(m); return m; };
  g.userData.L = [limb(-.12, .84, .18, .84, '#34435a'), limb(.12, .84, .18, .84, '#34435a'), limb(-.33, 1.42, .13, .6, '#22202a'), limb(.33, 1.42, .13, .6, '#22202a')]; S.add(g); return g;
}
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/* where to run next: usually the way that leads away from you */
function next(t) {
  const o = [], add = q => { if (!t.was || q.x !== t.was.x || q.z !== t.was.z) o.push(q); }, h = t.at;
  if (t.car) DIR.forEach(([a, b], d) => { const i = h.i + a, j = h.j + b; if (i >= 0 && i <= 7 && j >= 0 && j <= 7 && d !== (h.d + 2) % 4) o.push({i, j, d, x: rc(i) - b * 3.3, z: rc(j) + a * 3.3}); });
  else { const c = (i, j, a, b) => { if (i >= 0 && i < 7 && j >= 0 && j < 7) add({i, j, a, b, x: bc(i) + a * 19.1, z: bc(j) + b * 19.1}); }; c(h.i, h.j, -h.a, h.b); c(h.i, h.j, h.a, -h.b); c(h.i + h.a, h.j, -h.a, h.b); c(h.i, h.j + h.b, h.a, -h.b); }
  t.was = h; t.at = o.sort((p, q) => q.s - p.s)[0]; let best = -1; for (const q of o) { const s = far(q, me) + Math.random() * 26; if (s > best) { best = s; t.at = q; } }
}
function clear() { for (const t of [th, ...held]) if (t) { N.drop(t.g); if (t.ride) N.drop(t.ride); } th = null; held.length = 0; tip.visible = false; }
N.job = () => {
  if (!N.police) { clear(); return false; }
  const n = N.count(), car = n % 2 === 1 || n === 4, at = N.room() ? N.room().door : me; let p, tries = 0;
  do { p = car ? {i: Math.floor(Math.random() * 8), j: Math.floor(Math.random() * 8), d: 0} : {i: Math.floor(Math.random() * 7), j: Math.floor(Math.random() * 7), a: any([-1, 1]), b: any([-1, 1])}; p.x = car ? rc(p.i) : bc(p.i) + p.a * 19.1; p.z = car ? rc(p.j) : bc(p.j) + p.b * 19.1; } while ((far(p, at) < 65 || far(p, at) > 130) && ++tries < 300);
  const kind = any(['razor', 'comet', 'night', 'sunray']), col = any(['#1b1a24', '#7a1f2b', '#3b2a66']);
  th = {car, at: p, was: null, x: p.x, z: p.z, yaw: 0, v: 0, m: 0, ram: 0, stun: 0, step: 0, phase: 'run', speed: car ? 14 + n * 1.3 : 5.7 + n * .25, g: figure(), ride: car ? N.makeCar(kind, col) : null, what: car ? 'driving a stolen ' + SPEC[kind].name : 'on foot in a striped shirt', name: '', shop: ''};
  th.g.visible = !car; next(th); N.setJob({got: false, from: th, to: th}); N.parcel.visible = false; card(); return true;
};
function card() {
  const t = th; $('jobA').textContent = t.car ? 'Catch the car thief' : 'Catch the pickpocket';
  $('jobB').textContent = t.phase === 'out' ? 'Get out of your car and walk up to arrest them' : t.m > .02 ? 'Stay close! ' + Math.round(Math.min(1, t.m) * 100) + '%' : `Case ${N.count() + 1} of 5: ${t.what}`;
}
function arrest() {
  const t = th, n = N.count(), pay = 30 + n * 6 + (t.car ? 12 : 0); th = null; t.t = 4; held.push(t); tip.visible = false;
  N.say(any(['“OK, OK, you got me!”', '“I was only borrowing it!”', '“You’re too fast!”']) + ` +$${pay} and 45 more seconds`, 2.4); [523, 659, 784, 1046].forEach((f, i) => N.tone(f, .25, 'triangle', .13, i * .09)); N.done(pay, 45);
}
const legs = (g, a, up) => { const L = g.userData.L; L[0].rotation.x = a; L[1].rotation.x = -a; L[2].rotation.x = up ? 2.9 : -a; L[3].rotation.x = up ? 2.9 : a; };
function chase(dt) {
  const t = th, d = far(t, me); t.ram -= dt; t.stun = Math.max(0, t.stun - dt);
  if (t.phase === 'run') {
    const dx = t.at.x - t.x, dz = t.at.z - t.z; if (Math.hypot(dx, dz) < (t.car ? 6.5 : .7)) next(t);
    const turn = wrap(Math.atan2(-(t.at.x - t.x), -(t.at.z - t.z)) - t.yaw), want = t.stun ? 0 : t.speed * (d > 70 ? .65 : 1) * (1 - .6 * Math.min(1, Math.abs(turn) / 1.2));
    t.yaw += clamp(turn, -(t.car ? 2.8 : 9) * dt, (t.car ? 2.8 : 9) * dt); t.v += clamp(want - t.v, -30 * dt, 14 * dt); t.x -= Math.sin(t.yaw) * t.v * dt; t.z -= Math.cos(t.yaw) * t.v * dt;
    if (t.car) { N.push(t, 1.1); if (d < 11) t.m += dt / 2.4; else t.m = Math.max(0, t.m - dt * .2); if (d < 4.2 && me.inCar && t.ram <= 0) { t.ram = .9; t.m += .3; N.smack(.4); N.tone(80, .2, 'sawtooth', .14); } if (t.m >= 1) { t.phase = 'stop'; N.say('They are pulling over!', 1.6); } }
    else if (!me.inCar && !N.room() && d < 1.8) { arrest(); return; }
  } else if (t.phase === 'stop') { t.v = Math.max(0, t.v - 16 * dt); t.x -= Math.sin(t.yaw) * t.v * dt; t.z -= Math.cos(t.yaw) * t.v * dt; N.push(t, 1.1); if (!t.v) { t.phase = 'out'; t.cx = t.x; t.cz = t.z; const s = wrap(Math.atan2(-(me.x - t.x), -(me.z - t.z)) - t.yaw) > 0 ? -1 : 1; t.x += Math.cos(t.yaw) * s * 1.9; t.z -= Math.sin(t.yaw) * s * 1.9; t.g.visible = true; } }
  else if (!me.inCar && !N.room() && d < 2.4) { arrest(); return; }
  t.step += t.v * dt * 1.5;
  if (t.ride) { const o = t.phase === 'out'; t.ride.position.set(o ? t.cx : t.x, N.groundY(t.x, t.z) * .5, o ? t.cz : t.z); t.ride.rotation.y = t.yaw; }
  t.g.position.set(t.x, N.groundY(t.x, t.z), t.z); t.g.rotation.y = t.phase === 'out' ? Math.atan2(t.x - me.x, t.z - me.z) : t.yaw; legs(t.g, t.phase === 'run' && !t.car ? Math.sin(t.step) * .9 * Math.min(1, t.v / 4) : 0, t.phase === 'out');
  tip.visible = true; tip.position.set(t.x, (t.car && t.phase !== 'out' ? 3 : 2.9) + Math.sin(performance.now() / 250) * .15, t.z); tip.rotation.y += dt * 2;
}

/* ---------- catching other players who steal cars ---------- */
const mates = () => { const l = N.players ? N.players() : []; return l.filter(p => p.s && p.s.l === 2 && p.s.d < 0 && p.s.q === 0); };
const near = new Map();
function friends(dt) {
  if (N.room()) return; for (const p of mates()) { let c = near.get(p.id) || 0; if (c < 0) c = Math.min(0, c + dt); else if (far(p, me) < 6) c += dt; else c = Math.max(0, c - dt);
    if (c > 1.5) { c = -8; N.emit({t: 'slap', to: p.id, c: 1}); N.pay(20); N.say('You arrested ' + p.name + '! +$20', 2); N.tone(784, .2, 'triangle', .13); } near.set(p.id, c); }
}
N.busted = name => {
  if (!N.wanted || N.police || N.mode() !== 'play') return; N.wanted = false; const f = Math.min(20, N.earned()), c = N.car(); if (f) N.pay(-f);
  if (me.inCar) { c.v = 0; me.inCar = false; for (const s of [-1, 1]) { const o = {x: c.x + s * Math.cos(c.yaw) * 2, z: c.z - s * Math.sin(c.yaw) * 2}; if (!N.push(o, .45)) { me.x = o.x; me.z = o.z; break; } } me.yaw += c.yaw; me.y = me.vx = me.vz = 0; }
  N.say(`${name} arrested you for stealing a car!${f ? ' -$' + f : ''}`, 3); N.tone(200, .4, 'sawtooth', .12);
};

/* ---------- joining the game loop ---------- */
const frame = N.frame, list = N.mates, slap = N.slap, talk = N.talk; let wail = 0, clock = 0;
N.mates = () => [...(list ? list() : []), ...(th && th.g.visible && !N.room() && N.mode() === 'play' ? [{g: th.g, mate: 'thief', kind: 'mate'}] : [])];
N.slap = o => { if (o.mate !== 'thief') { slap(o); return; } th.stun = 2.5; th.v = 0; N.say('“Ow! That’s police brutality!”', 1.4); };
N.talk = o => { if (o.mate !== 'thief') { talk(o); return; } N.chat(o.g, 'Thief', any(['You’ll never catch me, officer!', 'It wasn’t me! It was my twin brother!']), [['Stop right there!', () => N.hush()]]); };
N.frame = dt => {
  if (frame) frame(dt); clock += dt; const f = Math.floor(clock * 6) % 2; red.color.set(f ? '#ff2a2a' : '#5a0f14'); blue.color.set(f ? '#101f5a' : '#3a78ff');
  for (let i = held.length; i--;) { const t = held[i]; t.t -= dt; legs(t.g, 0, true); if (t.t <= 0) { N.drop(t.g); if (t.ride) N.drop(t.ride); held.splice(i, 1); } }
  if (N.mode() !== 'play') { tip.visible = false; return; } if (!N.police) return;
  if (N.off()) { if (th) clear(); return; } N.beacon.position.y = -500; N.wanted = false; const r = N.room();
  if (th && !(r && r.home)) { chase(dt); if (th) card(); } friends(dt);
  if (me.inCar && N.car() === own && Math.abs(own.v) > 6 && (wail -= dt) <= 0) { wail = .42; N.tone(f ? 760 : 580, .4, 'triangle', .035); }
};
window.__police = {thief: () => th};
})();
