import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, updateDoc, addDoc, deleteDoc, collection, query, where, onSnapshot, serverTimestamp, writeBatch, arrayUnion, arrayRemove } from 'firebase/firestore';
import { DAYS, NEEDS, STAGES, RATE, FEE, SUB, fare, legs, money, esc, fmtT, addMin, dkey, fromKey, today0, DOW, short, sortRides, SUGGESTED, estimateMiles, fits, score, rank, parseRequest, PILOT_DRIVERS } from './logic.js';

const $ = s => document.querySelector(s);
const app = $('#app'), nav = $('#tabs');
const cfg = window.FIREBASE_CONFIG;
let auth, db;
const S = { user: null, prof: null, drivers: [], rides: [], users: [], ratings: [], route: '', subs: [], calOff: 0, selDay: null, plan: null, msg: '' };

/* ---------- start ---------- */
if (!cfg || !cfg.apiKey) {
  app.innerHTML = `<section class="pad"><div class="card"><h2>Almost ready</h2><p>This copy of Round Trip isn't connected to its database yet. Paste your Firebase settings into <code>firebase-config.js</code> and reload.</p></div></section>`;
} else {
  const fb = initializeApp(cfg);
  auth = getAuth(fb); db = getFirestore(fb);
  if (cfg.useEmulator) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  onAuthStateChanged(auth, onAuth);
  addEventListener('hashchange', () => { S.route = location.hash.slice(2); render(); });
}

function clearSubs() { S.subs.forEach(u => u()); S.subs = []; }
function onAuth(u) {
  clearSubs(); S.user = u; S.prof = null; S.drivers = []; S.rides = []; S.users = []; S.ratings = [];
  if (!u) { S.route = location.hash.startsWith('#/signup') ? 'signup' : 'login'; render(); return; }
  app.innerHTML = '<section class="pad"><p class="m">Loading your account…</p></section>';
  S.subs.push(onSnapshot(doc(db, 'users', u.uid), snap => {
    const first = !S.prof;
    S.prof = snap.exists() ? snap.data() : null;
    if (!S.prof) return;
    if (first || S.prof.role !== S.lastRole || S.prof.driverId !== S.lastDriver) { S.lastRole = S.prof.role; S.lastDriver = S.prof.driverId; subscribeData(); }
    render();
  }, err => fail(err)));
}
function subscribeData() {
  S.subs.splice(1).forEach(u => u());
  const p = S.prof, uid = S.user.uid;
  const live = (q, key) => S.subs.push(onSnapshot(q, snap => { S[key] = snap.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, err => fail(err)));
  live(collection(db, 'drivers'), 'drivers');
  if (p.role === 'rider') { live(query(collection(db, 'rides'), where('riderUid', '==', uid)), 'rides'); live(query(collection(db, 'ratings'), where('riderUid', '==', uid)), 'ratings'); }
  if (p.role === 'driver' && p.driverId) live(query(collection(db, 'rides'), where('crew', 'array-contains', p.driverId)), 'rides');
  if (p.role === 'admin') { live(collection(db, 'rides'), 'rides'); live(collection(db, 'users'), 'users'); }
  const home = { rider: 'home', driver: 'today', admin: 'rides' }[p.role];
  const valid = TABS[p.role].map(t => t[0]);
  S.route = valid.includes(location.hash.slice(2)) ? location.hash.slice(2) : home;
}
function fail(err) { console.error(err); toast(err.code === 'permission-denied' ? 'You don\'t have access to that.' : 'Something went wrong. Check your connection and try again.'); }
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3500); }

/* ---------- helpers ---------- */
const drv = id => S.drivers.find(d => d.id === id);
const activeDrivers = () => S.drivers.filter(d => d.active !== false);
const av = (d, sz = 28) => d && d.photo ? `<img class="av" src="${esc(d.photo)}" alt="" style="width:${sz}px;height:${sz}px">` : `<span class="av" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .45)}px">${esc((d && d.name || '?')[0])}</span>`;
const effDriver = r => { const m = drv(r.driverId); if (m && fits(m, r)) return m; return drv(r.backupId) || m; };
const T0 = () => today0();
function occOn(date, rides = S.rides) {
  if (date < T0()) return [];
  const k = dkey(date);
  return sortRides(rides.filter(r => r.active !== false && DOW[r.day] === date.getDay())).map(r => ({ r, k, skip: (r.skips || []).includes(k) }));
}
function upcoming(n, rides) { const out = []; for (let i = 0; i < 120 && out.length < n; i++) { const d = T0(); d.setDate(d.getDate() + i); occOn(d, rides).filter(o => !o.skip).forEach(o => out.length < n && out.push(o)); } return out; }
const dateLong = k => fromKey(k).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const dateShort = k => fromKey(k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/* ---------- navigation ---------- */
const TABS = {
  rider: [['home', 'Home', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'], ['calendar', 'Calendar', 'M4 5h16v15H4zM4 9h16M9 3v4M15 3v4'], ['book', 'Book', 'M12 5v14M5 12h14'], ['drivers', 'Drivers', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0'], ['account', 'Account', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4z']],
  driver: [['today', 'Today', 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z'], ['schedule', 'Schedule', 'M4 5h16v15H4zM4 9h16M9 3v4M15 3v4'], ['profile', 'Profile', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0'], ['account', 'Account', 'M4 6h16M4 12h16M4 18h16']],
  admin: [['rides', 'Rides', 'M4 5h16v15H4zM4 9h16'], ['team', 'Drivers', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0'], ['people', 'People', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-5-6'], ['account', 'Account', 'M4 6h16M4 12h16M4 18h16']] };
function renderNav() {
  const p = S.prof; if (!p || (p.role === 'driver' && !p.driverId)) { nav.hidden = true; return; }
  nav.hidden = false;
  nav.innerHTML = TABS[p.role].map(([id, label, d]) => `<a href="#/${id}" class="${S.route === id ? 'on' : ''}" aria-current="${S.route === id ? 'page' : 'false'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg><span>${label}</span></a>`).join('');
}

function render() {
  if (!auth) return;
  const p = S.prof;
  $('#hdr-sub').textContent = !S.user ? '' : !p ? '' : p.role === 'admin' ? 'Team' : p.role === 'driver' ? 'Driver' : (p.name || '');
  if (!S.user) { nav.hidden = true; app.innerHTML = S.route === 'signup' ? signupView() : loginView(); return; }
  if (!p) return;
  renderNav();
  if (p.role === 'driver' && !p.driverId) { app.innerHTML = pendingView(); return; }
  const views = { rider: { home: riderHome, calendar: calendarView, book: bookView, drivers: driversView, account: accountView },
    driver: { today: driverToday, schedule: driverSchedule, profile: driverProfile, account: accountView },
    admin: { rides: adminRides, team: adminDrivers, people: adminPeople, account: accountView } }[p.role];
  const fn = views[S.route] || Object.values(views)[0];
  const keep = document.activeElement && document.activeElement.id && app.contains(document.activeElement) ? { id: document.activeElement.id, v: document.activeElement.value, s: document.activeElement.selectionStart } : null;
  if (S.route === 'book' && $('#aitext')) { S.draft = $('#aitext').value; S.form = readForm(); }
  app.innerHTML = fn();
  if (S.route === 'home') drawMaps();
  if (S.route === 'book') afterBook();
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus(); try { el.setSelectionRange(keep.s, keep.s); } catch (e) { } } }
}

/* ---------- sign in / sign up ---------- */
function loginView() {
  return `<section class="pad narrow"><div class="card">
  <h2>Sign in</h2><p class="hint">Riders, families and drivers all sign in here.</p>
  <form id="f-login"><label>Email<input id="l-email" type="email" autocomplete="username" required></label>
  <label>Password<input id="l-pass" type="password" autocomplete="current-password" required></label>
  <p class="err" id="l-err" aria-live="polite"></p><button class="b" type="submit">Sign in</button></form>
  <div class="row between" style="margin-top:14px"><button class="x" data-act="reset">Forgot password?</button><a href="#/signup">Create an account</a></div></div></section>`;
}
function signupView() {
  return `<section class="pad narrow"><div class="card">
  <h2>Create your account</h2><p class="hint">Families book rides for a rider. Drivers are approved by the Round Trip team before they get rides.</p>
  <form id="f-signup">
  <div class="seg" role="radiogroup" aria-label="Account type"><label><input type="radio" name="role" value="rider" checked><span>Rider or family</span></label><label><input type="radio" name="role" value="driver"><span>Driver</span></label></div>
  <label>Your name<input id="s-name" autocomplete="name" required></label>
  <label>Mobile number<input id="s-phone" type="tel" autocomplete="tel" placeholder="434-555-0100" required></label>
  <label>Email<input id="s-email" type="email" autocomplete="username" required></label>
  <label>Password<input id="s-pass" type="password" autocomplete="new-password" minlength="8" required><span class="m">At least 8 characters</span></label>
  <p class="err" id="s-err" aria-live="polite"></p><button class="b" type="submit">Create account</button></form>
  <p style="margin-top:14px">Already have an account? <a href="#/login">Sign in</a></p></div></section>`;
}
const authMsg = e => ({ 'auth/invalid-credential': 'That email and password don\'t match.', 'auth/wrong-password': 'That email and password don\'t match.', 'auth/user-not-found': 'No account with that email.', 'auth/email-already-in-use': 'There\'s already an account with that email. Try signing in.', 'auth/weak-password': 'Use a password of at least 8 characters.', 'auth/invalid-email': 'That email address doesn\'t look right.', 'auth/too-many-requests': 'Too many tries. Wait a minute and try again.' }[e.code] || 'Couldn\'t sign in. Check your connection and try again.');
function pendingView() {
  return `<section class="pad narrow"><div class="card"><h2>Thanks for signing up, ${esc(S.prof.name)}</h2>
  <p>The Round Trip team will check your background and driving record, then connect your profile. You'll see your rides here once you're approved.</p>
  <button class="b ghost" data-act="signout">Sign out</button></div></section>`;
}

/* ---------- rider: home ---------- */
function riderHome() {
  const next = upcoming(1)[0];
  const week = sortRides(S.rides.filter(r => r.active !== false));
  return `<section class="pad">
  ${next ? liveCard(next) : `<div class="card"><h2>Welcome, ${esc(S.prof.name)}</h2><p>You don't have any rides booked yet.</p><a class="b" href="#/book">Book your first ride</a></div>`}
  <div class="card"><h2>This week</h2><p class="hint">Booked once, repeats every week.</p>
  <ul class="list">${week.map(r => { const d = effDriver(r); return `<li><div class="t">${fmtT(r.time)}<small>${r.day}</small></div>
    <div><div class="d">${esc(r.dest)}</div><div class="m">${d ? av(d, 22) + esc(d.name) + (d.id !== r.driverId ? ' (backup)' : '') : 'Finding a driver'} · ${r.miles} mi${r.ret ? ' · return included' : ''}</div></div>
    <div class="price">${money(fare(r.miles) * legs(r))}<br><button class="x" data-act="cancel" data-id="${r.id}">Cancel</button></div></li>`; }).join('') || '<li><div></div><div class="m">Nothing booked.</div><div></div></li>'}
  ${week.length ? `<li><div class="t" style="font-size:16px">Week</div><div class="m">${week.reduce((s, r) => s + legs(r), 0)} rides, same price every week</div><div class="price">${money(week.reduce((s, r) => s + fare(r.miles) * legs(r), 0))}</div></li>` : ''}</ul></div></section>`;
}
function liveCard({ r, k }) {
  const d = effDriver(r), isToday = k === dkey(T0());
  const stage = isToday && r.live && r.live.date === k ? r.live.stage : 0;
  const arr = fmtT(addMin(r.time, -20));
  const name = d ? d.name : 'Your driver';
  const msgs = [`${name} is confirmed for ${dateShort(k)} at ${fmtT(r.time)}. Fixed price ${money(fare(r.miles))}.`, `${name} is on the way.`, `${name} is at the door.`, `Picked up. Heading straight to ${short(r.dest)}.`, `Dropped off at ${short(r.dest)}.${r.ret ? ' ' + name + ' comes back for the ride home.' : ''}`];
  const rated = S.ratings.some(x => x.rideId === r.id && x.date === k);
  return `<div class="card live"><div class="row between"><h2>${isToday ? 'Today' : dateShort(k)} · ${fmtT(r.time)}</h2><span class="pill ${stage > 0 && stage < 4 ? 'on' : ''}">${STAGES[stage]}</span></div>
  <p class="hint">${d ? av(d, 32) + `<b>${esc(d.name)}</b> · ` : ''}arrives about ${arr} · ${money(fare(r.miles))} fixed</p>
  <div class="fig"><svg class="map" data-stage="${stage}" data-a="${esc(short(r.pickup))}" data-b="${esc(short(r.dest))}" data-d="${esc(name)}" data-mi="${r.miles}" role="img" aria-label="Route to ${esc(short(r.dest))}"></svg></div>
  <ol class="steps">${STAGES.map((s, i) => `<li class="${i < stage ? 'done' : i === stage ? 'now' : ''}">${s}</li>`).join('')}</ol>
  <div class="texts">${msgs.slice(0, stage + 1).map(t => `<div class="sms">${esc(t)}</div>`).reverse().join('')}</div>
  ${isToday ? '<p class="m">Updates appear here live as your driver taps them.</p>' : ''}
  ${stage === 4 && !rated && d ? `<div class="row"><span>Rate ${esc(d.name)}:</span><span class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-act="rate" data-n="${n}" data-id="${r.id}" data-k="${k}" aria-label="${n} stars">★</button>`).join('')}</span></div>` : ''}
  ${rated ? '<p class="ok">Thanks for rating this ride.</p>' : ''}</div>`;
}
function drawMaps() {
  document.querySelectorAll('svg.map').forEach(s => {
    const draw = () => {
      const W = s.clientWidth, H = s.clientHeight; if (!W) return; const L = 24, R = W - 24, st = +s.dataset.stage;
      const p = `M${L},${H * .78} C${W * .22},${H * .78} ${W * .22},${H * .55} ${W * .36},${H * .55} S${W * .62},${H * .2} ${R},${H * .28}`;
      s.innerHTML = `<path d="${p}" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round"/><path class="rt" d="${p}" fill="none" stroke="var(--co)" stroke-width="5" stroke-dasharray="1 10" stroke-linecap="round"/>`;
      const path = s.querySelector('.rt'), len = path.getTotalLength(), pt = f => path.getPointAtLength(len * f);
      const done = [0, .18, .36, .68, 1][st];
      s.insertAdjacentHTML('beforeend', `<path d="${p}" fill="none" stroke="var(--co)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${len * done} ${len}"/>`);
      [[0, s.dataset.d + "'s start", 'var(--mut)'], [.36, s.dataset.a, 'var(--co)'], [1, s.dataset.b, 'var(--acc)']].forEach(([f, t, c], i) => {
        const q = pt(f), anchor = i === 0 ? 'start' : i === 2 ? 'end' : 'middle', ty = i === 2 ? q.y - 22 : q.y + 30;
        const label = W < 480 && t.length > 14 ? t.slice(0, 13) + '…' : t;
        s.insertAdjacentHTML('beforeend', `<circle cx="${q.x}" cy="${q.y}" r="9" fill="var(--panel)" stroke="${c}" stroke-width="4"/><text x="${i === 0 ? q.x - 8 : i === 2 ? q.x + 8 : q.x}" y="${ty}" text-anchor="${anchor}">${esc(label)}</text>`);
      });
      const c = pt(done);
      s.insertAdjacentHTML('beforeend', `<g transform="translate(${c.x},${c.y})"><rect x="-20" y="-13" width="40" height="22" rx="7" fill="var(--acc)"/><rect x="-12" y="-9" width="24" height="8" rx="2" fill="#fff" opacity=".85"/><circle cx="-11" cy="10" r="4.5" fill="var(--ink)"/><circle cx="11" cy="10" r="4.5" fill="var(--ink)"/></g><text x="${L}" y="22">Direct route, ${esc(s.dataset.mi)} mi · no shared stops</text>`);
    };
    new ResizeObserver(draw).observe(s); draw();
  });
}

/* ---------- rider: calendar ---------- */
function calendarView() {
  if (!S.selDay) { const n = upcoming(1)[0]; S.selDay = n ? n.k : dkey(T0()); }
  const t0 = T0(), first = new Date(t0.getFullYear(), t0.getMonth() + S.calOff, 1);
  const lead = (first.getDay() + 6) % 7, days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('') + '<div class="day out"></div>'.repeat(lead);
  let n = 0, cost = 0, sk = 0;
  for (let d = 1; d <= days; d++) {
    const dt = new Date(first.getFullYear(), first.getMonth(), d), k = dkey(dt), oc = occOn(dt);
    oc.forEach(o => { if (o.skip) sk++; else { n += legs(o.r); cost += fare(o.r.miles) * legs(o.r); } });
    cells += `<button class="day${dt < t0 ? ' past' : ''}${+dt === +t0 ? ' today' : ''}${k === S.selDay ? ' sel' : ''}" data-act="day" data-k="${k}" ${dt < t0 ? 'disabled' : ''} aria-label="${esc(dateLong(k))}${oc.length ? ', ' + oc.length + ' rides' : ''}"><span class="n">${d}</span>${oc.map(o => `<span class="chip${o.skip ? ' sk' : ''}">${fmtT(o.r.time).replace(':00', '').replace(' ', '')} ${esc(short(o.r.dest))}</span>`).join('')}<span class="dots">${oc.filter(o => !o.skip).map(() => '<i></i>').join('')}</span></button>`;
  }
  const oc = occOn(fromKey(S.selDay));
  return `<section class="pad"><div class="card"><div class="row between"><h2>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
  <div class="row"><button class="navb" data-act="cal" data-d="-1" ${S.calOff <= 0 ? 'disabled' : ''} aria-label="Previous month">‹</button><button class="navb" data-act="cal" data-d="1" aria-label="Next month">›</button></div></div>
  <div class="mgrid">${cells}</div><div class="calsum"><span><b>${n}</b> rides this month</span><span><b>${money(cost)}</b> total, fixed</span>${sk ? `<span><b>${sk}</b> skipped</span>` : ''}</div></div>
  <div class="card"><h2>${dateLong(S.selDay)}</h2><p class="hint">${oc.length ? 'Your driver confirms the night before.' : 'Nothing booked.'}</p>
  <ul class="list">${oc.map(({ r, k, skip }) => { const d = effDriver(r); return `<li class="${skip ? 'skipped' : ''}"><div class="t">${fmtT(r.time)}</div>
   <div><div class="d">${esc(r.dest)}</div><div class="m">${d ? av(d, 22) + esc(d.name) + ' arrives about ' + fmtT(addMin(r.time, -20)) : 'Driver being matched'} at ${esc(r.pickup)}</div>
   ${r.ret ? `<div class="m">Ride home around ${fmtT(addMin(r.time, 120))}</div>` : ''}<div class="m">${skip ? 'Skipped. Your driver can see this.' : money(fare(r.miles) * legs(r)) + ' fixed' + (r.ret ? ' for both ways' : '')}</div></div>
   <button class="b ghost sm" data-act="skip" data-id="${r.id}" data-k="${k}" data-on="${skip ? 0 : 1}">${skip ? 'Restore' : 'Skip date'}</button></li>`; }).join('') || '<li><div></div><div><a href="#/book">Book a ride</a></div><div></div></li>'}</ul></div></section>`;
}

/* ---------- rider: book ---------- */
function bookView() {
  const p = S.prof, f = S.form || {};
  return `<section class="pad"><div class="card ai"><h2>Tell us what you need</h2>
  <p class="hint">${hasSpeech() ? 'Tap the microphone and say it, or type it.' : 'Type it in your own words.'} We set up the rides and match the best driver.</p>
  <div class="airow">${hasSpeech() ? `<button class="mic" id="mic" data-act="mic" aria-label="Speak your request"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>` : ''}
  <textarea id="aitext" aria-label="Your ride request" placeholder="For example: Mom has physical therapy at Sentara Martha Jefferson every Monday and Wednesday at 10. She uses a walker.">${esc(S.draft || '')}</textarea></div>
  <div class="row" style="margin-top:12px"><button class="b" data-act="assist">Set up my rides</button><span class="m" id="aistat" aria-live="polite"></span></div>
  <div id="aires">${S.plan ? planCard() : ''}</div></div>
  <div class="card"><h2>Or book it yourself</h2><p class="hint">Miles are worked out from the addresses.</p>
  <form id="f-book"><div><label>Days</label><div class="days">${DAYS.map(d => `<label><input type="checkbox" name="day" value="${d}" ${(f.days || []).includes(d) ? 'checked' : ''}>${d}</label>`).join('')}</div></div>
  <label>Pickup<input id="b-pickup" list="places" autocomplete="off" value="${esc(f.pickup ?? p.home ?? '')}" required></label>
  <label>Destination<input id="b-dest" list="places" autocomplete="off" value="${esc(f.dest || '')}" placeholder="Any address or place" required></label>
  <div class="f2"><label>Pickup time<input id="b-time" type="time" value="${esc(f.time || '09:00')}" required></label><div><label>Distance</label><div class="dist" id="dist"></div></div></div>
  <label class="check"><input type="checkbox" id="b-ret" ${f.ret === false ? '' : 'checked'}> Round trip: book the ride home too</label>
  <div class="meter" id="meter"></div>
  <button class="b" type="submit">Book weekly ride</button></form></div></section>`;
}
function readForm() { if (!$('#f-book')) return S.form || {}; return { days: [...document.querySelectorAll('#f-book [name=day]:checked')].map(i => i.value), pickup: $('#b-pickup').value, dest: $('#b-dest').value, time: $('#b-time').value, ret: $('#b-ret').checked }; }
function afterBook() { updateFare(); }
function updateFare() {
  const f = readForm(), d = f.pickup && f.dest ? estimateMiles(f.pickup, f.dest) : null;
  const dist = $('#dist'), meter = $('#meter'); if (!dist) return;
  dist.innerHTML = !f.pickup || !f.dest ? '<span class="m">Enter both addresses</span>' : d ? `<b>${d.miles} mi</b> <span class="m">${esc(d.note)}</span>` : '<span class="err">Couldn\'t place that. Add a street, town or ZIP.</span>';
  if (!d) { meter.innerHTML = '<div class="m">$3 a mile plus a $2.50 booking fee. The price you book is the price you pay.</div>'; return; }
  const one = fare(d.miles), n = f.days.length;
  meter.innerHTML = `<div class="row between"><span>Each ride</span><b class="big">${money(one)}</b></div><div class="m">${d.miles} mi × $3 + $2.50 booking fee · driver keeps ${money(d.miles * RATE)}</div>${n ? `<div class="row between" style="margin-top:6px"><span>Each week, ${n} day${n > 1 ? 's' : ''}${f.ret ? ' round trip' : ''}</span><b>${money(one * (f.ret ? 2 : 1) * n)}</b></div>` : ''}`;
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const hasSpeech = () => !!SR;
let rec = null;
function toggleMic() {
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = true;
  const base = ''; let finalText = '';
  rec.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '; else interim += e.results[i][0].transcript; } $('#aitext').value = (base + finalText + interim).trim(); };
  rec.onstart = () => { $('#mic').classList.add('on'); $('#aistat').textContent = 'Listening… tap again when you\'re done.'; };
  rec.onerror = e => { $('#aistat').textContent = e.error === 'not-allowed' ? 'Microphone blocked. Allow it in your browser settings, or type instead.' : 'Didn\'t catch that. Try again or type it.'; };
  rec.onend = () => { rec = null; const m = $('#mic'); if (m) m.classList.remove('on'); if ($('#aitext').value.trim()) runAssistant(); else $('#aistat').textContent = ''; };
  try { rec.start(); } catch (e) { rec = null; }
}
function runAssistant() {
  const text = $('#aitext').value.trim(); S.draft = text;
  if (!text) { $('#aistat').textContent = 'Say or type what you need first.'; return; }
  const p = parseRequest(text, S.prof.home || '');
  if (!p.days.length || !p.destination || !p.pickup) {
    S.plan = null;
    const missing = [!p.days.length && 'which days', !p.destination && 'where to go', !p.pickup && 'where to pick you up'].filter(Boolean);
    $('#aires').innerHTML = `<div class="aires"><p class="err" style="margin:0">I couldn't tell ${missing.join(' or ')}. Try something like "every Tuesday at 9 from 853 W Main St to UVA Hospital".${!p.pickup ? ' You can also save your home address under Account.' : ''}</p></div>`; return;
  }
  const d = estimateMiles(p.pickup, p.destination);
  const needs = [...new Set([...(S.prof.needs || []), ...p.needs])];
  const rides = p.days.map(day => ({ day, time: p.time }));
  const ranked = rank(activeDrivers(), needs, rides);
  S.plan = { p, d, needs, best: ranked[0] && ranked[0].d, backup: ranked[1] && ranked[1].d, sc: ranked[0] && ranked[0].s };
  $('#aistat').textContent = '';
  $('#aires').innerHTML = planCard();
}
function planCard() {
  const { p, d, needs, best, backup, sc } = S.plan, one = d ? fare(d.miles) : null;
  const rides = p.days.map(day => ({ day, time: p.time }));
  const why = best ? [...needs.filter(n => best.assist.includes(n)).map(n => 'Can help with ' + n.toLowerCase()),
    rides.every(r => fits(best, r)) ? `Free ${best.avail.toLowerCase()}, which covers ${fmtT(p.time)}` : `Free ${best.avail.toLowerCase()}${backup ? '; ' + backup.name + ' covers the other times' : ''}`,
    best.rating ? `Rated ${best.rating.toFixed(2)} over ${best.years} years of driving` : '', p.sameDriver ? 'The same driver every week, as you asked' : ''].filter(Boolean) : [];
  const missing = best ? needs.filter(n => !best.assist.includes(n)) : [];
  return `<div class="aires"><dl><dt>Days</dt><dd>${p.days.join(', ')}, every week</dd><dt>Pickup</dt><dd>${fmtT(p.time)}${p.appointment ? ' (30 min before your appointment)' : ''} at ${esc(p.pickup)}</dd>
  <dt>To</dt><dd>${esc(p.destination)}${p.roundTrip ? ' and back' : ''}</dd><dt>Distance</dt><dd>${d ? `${d.miles} mi one way <span class="m">(${esc(d.note)})</span>` : '<span class="err">Couldn\'t place the address</span>'}</dd>
  <dt>Needs</dt><dd>${needs.join(', ') || 'None mentioned'}</dd><dt>Price</dt><dd>${one ? `${money(one)} a ride, ${money(one * (p.roundTrip ? 2 : 1) * p.days.length)} a week` : 'Set once the address is placed'}</dd></dl>
  ${best ? `<div class="best">${av(best, 56)}<div><b>Best match: ${esc(best.name)}</b> · ${sc}% match<ul>${why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
  ${missing.length ? `<p class="err" style="margin:6px 0 0">No driver covers ${missing.join(', ').toLowerCase()} yet. We'll find one.</p>` : ''}
  <button class="x" data-act="prof" data-id="${best.id}">View ${esc(best.name)}'s profile</button>${backup ? `<div class="m">Backup: ${esc(backup.name)}</div>` : ''}</div></div>` : '<p class="err">No drivers are available yet. The team will match you.</p>'}
  <div class="row"><button class="b" data-act="bookplan" ${d ? '' : 'disabled'}>Book these rides${best ? ' with ' + esc(best.name) : ''}</button><button class="b ghost" data-act="planform">Edit in the form</button></div></div>`;
}
async function createRides({ days, time, pickup, dest, miles, ret, needs, driver, backup }) {
  const batch = writeBatch(db);
  days.forEach(day => {
    const ref = doc(collection(db, 'rides'));
    batch.set(ref, { riderUid: S.user.uid, riderName: S.prof.name || '', riderPhone: S.prof.phone || '', needs, day, time, pickup, dest, miles, ret,
      driverId: driver ? driver.id : null, backupId: backup ? backup.id : null, crew: [driver && driver.id, backup && backup.id].filter(Boolean), skips: [], active: true, createdAt: serverTimestamp() });
  });
  if (JSON.stringify(needs) !== JSON.stringify(S.prof.needs || [])) batch.update(doc(db, 'users', S.user.uid), { needs });
  await batch.commit();
}

/* ---------- rider: drivers ---------- */
function driversView() {
  const needs = S.prof.needs || [], rides = S.rides.filter(r => r.active !== false), mine = new Set(rides.map(r => r.driverId));
  const list = rank(activeDrivers(), needs, rides);
  return `<section class="pad"><div class="card"><h2>Your drivers</h2><p class="hint">Matched on your needs and schedule. Not a fit? Pick someone else and we move your rides.</p>
  <label>Rider needs</label><div class="chips">${NEEDS.map(n => `<label><input type="checkbox" data-act="need" value="${n}" ${needs.includes(n) ? 'checked' : ''}>${n}</label>`).join('')}</div></div>
  <div class="drivers">${list.map(({ d, s }) => `<div class="drv ${mine.has(d.id) ? 'sel' : ''}"><div class="drvtop">${av(d, 64)}<div><h3>${esc(d.name)}</h3><div class="m">${d.years || '–'} yrs driving · ★ ${(d.rating || 0).toFixed(2)} · ${(d.rides || 0).toLocaleString()} rides</div></div></div>
   <div class="row between"><span>${mine.has(d.id) ? '<b>Your regular driver</b>' : 'Available'}</span><b>${s}% match</b></div><div class="score"><i style="width:${s}%"></i></div>
   <ul>${needs.map(n => d.assist.includes(n) ? `<li class="ok">${n}</li>` : `<li class="err">No ${n.toLowerCase()}</li>`).join('')}<li>${esc(d.avail)}</li></ul>
   <div class="row"><button class="b ghost sm" data-act="prof" data-id="${d.id}">View profile</button>${rides.length && !mine.has(d.id) ? `<button class="b ghost sm" data-act="pick" data-id="${d.id}">Make my regular driver</button>` : ''}</div></div>`).join('') || '<div class="card"><p>No drivers yet.</p></div>'}</div></section>`;
}
function profileHtml(d, forRider = true) {
  const pf = d, rides = S.rides.filter(r => r.active !== false && r.driverId === d.id);
  return `<div class="phead">${av(d, 112)}<div><h2 style="font-size:30px;margin:0">${esc(d.name)}</h2>
   <div class="pstats"><div><b>${d.years || '–'}</b><span>years driving</span></div><div><b>★ ${(d.rating || 0).toFixed(2)}</b><span>rating</span></div><div><b>${(d.rides || 0).toLocaleString()}</b><span>rides given</span></div></div></div></div>
  ${pf.bio ? `<p>${esc(pf.bio)}</p>` : ''}
  ${(pf.training || []).length ? `<h3>Checked and trained</h3><ul class="checks">${pf.training.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  <h3>Can help with</h3><div class="tags">${d.assist.map(a => `<span class="pill">${esc(a)}</span>`).join('')}<span class="pill">${esc(d.avail)}</span>${pf.langs ? `<span class="pill">Speaks ${esc(pf.langs)}</span>` : ''}</div>
  ${(pf.comp || []).length ? `<h3>What riders say most</h3><div class="comps">${pf.comp.map(c => `<div><b>${c.n}</b><span>${esc(c.label)}</span></div>`).join('')}</div>` : ''}
  ${(pf.fb || []).length ? `<h3>Recent feedback</h3>${pf.fb.map(f => `<blockquote>"${esc(f.quote)}"<cite>${esc(f.who)}</cite></blockquote>`).join('')}` : ''}
  ${forRider && rides.length ? `<p class="m">Drives your ${rides.map(r => r.day + ' ' + fmtT(r.time)).join(', ')} rides.</p>` : ''}
  ${pf.sample ? '<p class="note">Ratings, ride counts and feedback on pilot profiles are sample figures.</p>' : ''}`;
}
function openProfile(id) {
  const d = drv(id); if (!d) return;
  const rider = S.prof.role === 'rider', mine = S.rides.some(r => r.driverId === id);
  $('#modal-body').innerHTML = profileHtml(d, rider) + `<div class="row" style="margin-top:14px">${rider && S.rides.length && !mine ? `<button class="b" data-act="pick" data-id="${id}" data-close="1">Make ${esc(d.name)} my regular driver</button>` : ''}<button class="b ghost" data-act="close">Close</button></div>`;
  const m = $('#modal'); try { m.showModal(); } catch (e) { m.setAttribute('open', ''); }
}
async function pickDriver(id) {
  const rides = S.rides.filter(r => r.active !== false);
  const others = rank(activeDrivers().filter(d => d.id !== id), S.prof.needs || [], rides);
  const backupId = others[0] ? others[0].d.id : null, batch = writeBatch(db);
  rides.forEach(r => batch.update(doc(db, 'rides', r.id), { driverId: id, backupId, crew: [id, backupId].filter(Boolean) }));
  await batch.commit(); toast(`${drv(id).name} is now your regular driver.`);
}

/* ---------- account ---------- */
function accountView() {
  const p = S.prof;
  return `<section class="pad narrow"><div class="card"><h2>Account</h2><p class="hint">Signed in as ${esc(S.user.email)} · ${p.role === 'admin' ? 'Round Trip team' : p.role === 'driver' ? 'Driver' : 'Rider or family'}</p>
  <form id="f-acct"><label>Name<input id="a-name" value="${esc(p.name || '')}" required></label><label>Mobile number<input id="a-phone" type="tel" value="${esc(p.phone || '')}"></label>
  ${p.role === 'rider' ? `<label>Home address (default pickup)<input id="a-home" list="places" value="${esc(p.home || '')}" placeholder="853 W Main St, Charlottesville"></label>` : ''}
  <button class="b" type="submit">Save</button></form></div>
  <div class="card"><h2>Put Round Trip on your phone</h2><p><b>iPhone:</b> in Safari, tap the Share button, then <b>Add to Home Screen</b>.</p><p><b>Android:</b> in Chrome, tap the ⋮ menu, then <b>Install app</b> or <b>Add to Home screen</b>.</p></div>
  <button class="b ghost wide" data-act="signout">Sign out</button></section>`;
}

/* ---------- driver ---------- */
const myId = () => S.prof.driverId;
function myOccurrences(k) { const date = fromKey(k); return occOn(date).filter(o => { const e = effDriver(o.r); return e && e.id === myId(); }); }
function driverToday() {
  const k = dkey(T0()), list = myOccurrences(k), me = drv(myId());
  const nextDays = []; for (let i = 1; i < 8; i++) { const d = T0(); d.setDate(d.getDate() + i); const o = myOccurrences(dkey(d)); if (o.length) nextDays.push([dkey(d), o]); }
  return `<section class="pad"><div class="row" style="gap:12px;margin-bottom:12px">${av(me, 48)}<div><h2 style="margin:0">Hi, ${esc(me ? me.name : S.prof.name)}</h2><div class="m">${dateLong(k)}</div></div></div>
  ${list.length ? list.map(({ r, skip }) => { const st = r.live && r.live.date === k ? r.live.stage : 0; return `<div class="card ${skip ? 'skipped' : ''}">
    <div class="row between"><h2>${fmtT(r.time)} · ${esc(r.riderName || 'Rider')}</h2><span class="pill ${st > 0 && st < 4 ? 'on' : ''}">${skip ? 'Skipped today' : STAGES[st]}</span></div>
    <p><b>Pick up:</b> ${esc(r.pickup)}<br><b>Drop off:</b> ${esc(r.dest)}${r.ret ? `<br><b>Ride home:</b> around ${fmtT(addMin(r.time, 120))}` : ''}</p>
    <p class="m">${(r.needs || []).length ? 'Needs: ' + esc(r.needs.join(', ')) : 'No assistance needed'} · ${r.miles} mi · you keep ${money(r.miles * RATE * legs(r))}</p>
    ${r.riderPhone ? `<p><a class="b ghost sm" href="tel:${esc(r.riderPhone)}">Call ${esc(r.riderPhone)}</a> <a class="b ghost sm" href="sms:${esc(r.riderPhone)}">Text</a></p>` : ''}
    ${skip ? '' : st < 4 ? `<button class="b wide" data-act="stage" data-id="${r.id}" data-n="${st + 1}">${['I\'m on my way', 'I\'m at the door', 'Rider picked up', 'Rider dropped off'][st]}</button>${st ? `<button class="x" data-act="stage" data-id="${r.id}" data-n="${st - 1}" style="margin-top:8px">Undo</button>` : ''}` : '<p class="ok">Done. Nice work.</p>'}</div>`; }).join('')
    : '<div class="card"><h2>No rides today</h2><p class="m">Enjoy the day off.</p></div>'}
  <div class="card"><h2>Coming up</h2><ul class="list">${nextDays.map(([dk, o]) => o.map(({ r, skip }) => `<li class="${skip ? 'skipped' : ''}"><div class="t" style="font-size:16px">${dateShort(dk)}</div><div><div class="d">${fmtT(r.time)} · ${esc(r.riderName || 'Rider')}</div><div class="m">${esc(short(r.pickup))} to ${esc(short(r.dest))}${skip ? ' · skipped' : ''}</div></div><div></div></li>`).join('')).join('') || '<li><div></div><div class="m">Nothing in the next week.</div><div></div></li>'}</ul></div></section>`;
}
function driverSchedule() {
  const mine = sortRides(S.rides.filter(r => r.active !== false && effDriver(r) && effDriver(r).id === myId()));
  const backupFor = sortRides(S.rides.filter(r => r.active !== false && r.backupId === myId() && !mine.includes(r)));
  const wk = mine.reduce((s, r) => s + r.miles * RATE * legs(r), 0);
  return `<section class="pad"><div class="stats"><div class="stat"><b>${money(wk)}</b><span>fares you keep each week</span></div><div class="stat"><b>${mine.reduce((s, r) => s + legs(r), 0)}</b><span>rides a week</span></div><div class="stat"><b>${money(wk * 52 / 12 - SUB)}</b><span>a month after the $20 plan</span></div></div>
  <div class="card"><h2>Your weekly rides</h2><p class="hint">Same riders, same times, every week.</p><ul class="list">${mine.map(r => `<li><div class="t">${fmtT(r.time)}<small>${r.day}</small></div><div><div class="d">${esc(r.riderName || 'Rider')}: ${esc(short(r.dest))}</div><div class="m">From ${esc(r.pickup)} · ${r.miles} mi${r.ret ? ' · round trip' : ''}</div></div><div class="price">${money(r.miles * RATE * legs(r))}</div></li>`).join('') || '<li><div></div><div class="m">No rides yet.</div><div></div></li>'}</ul></div>
  ${backupFor.length ? `<div class="card"><h2>You're the backup for</h2><ul class="list">${backupFor.map(r => `<li><div class="t">${fmtT(r.time)}<small>${r.day}</small></div><div><div class="d">${esc(r.riderName || 'Rider')}</div><div class="m">${esc(short(r.pickup))} to ${esc(short(r.dest))}</div></div><div></div></li>`).join('')}</ul></div>` : ''}</section>`;
}
function driverProfile() {
  const d = drv(myId()); if (!d) return '<section class="pad"><div class="card"><p>Profile not found. Ask the Round Trip team.</p></div></section>';
  return `<section class="pad"><div class="card"><h2>What riders see</h2>${profileHtml(d, false)}</div>
  <div class="card"><h2>Your comfort level</h2><p class="hint">You're only matched with riders whose needs you can help with.</p>
  <div class="chips">${NEEDS.map(n => `<label><input type="checkbox" data-act="assist" value="${n}" ${d.assist.includes(n) ? 'checked' : ''}>${n}</label>`).join('')}</div>
  <label style="margin-top:12px">Available<select id="d-avail" data-act="avail">${['Weekday mornings', 'Weekday afternoons', 'Any weekday'].map(o => `<option ${o === d.avail ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
  <form id="f-bio"><label>About you<textarea id="d-bio">${esc(d.bio || '')}</textarea></label><button class="b ghost" type="submit">Save</button></form></div></section>`;
}

/* ---------- admin ---------- */
function adminRides() {
  const list = sortRides(S.rides.filter(r => r.active !== false));
  const drivers = activeDrivers();
  return `<section class="pad"><div class="stats"><div class="stat"><b>${new Set(list.map(r => r.riderUid)).size}</b><span>riders</span></div><div class="stat"><b>${list.reduce((s, r) => s + legs(r), 0)}</b><span>rides a week</span></div><div class="stat"><b>${money(list.reduce((s, r) => s + FEE * legs(r), 0) * 52 / 12 + drivers.filter(d => d.uid).length * SUB)}</b><span>Round Trip revenue a month</span></div></div>
  <div class="card"><h2>All weekly rides</h2><div class="scroll"><table><thead><tr><th>When</th><th>Rider</th><th>Route</th><th>Driver</th><th>Backup</th></tr></thead><tbody>
  ${list.map(r => `<tr><td class="nw">${r.day} ${fmtT(r.time)}</td><td>${esc(r.riderName)}<div class="m">${esc(r.riderPhone || '')}</div></td><td>${esc(short(r.pickup))} → ${esc(short(r.dest))}<div class="m">${r.miles} mi · ${money(fare(r.miles) * legs(r))}/wk${(r.needs || []).length ? ' · ' + esc(r.needs.join(', ')) : ''}</div></td>
   <td><select data-act="assign" data-id="${r.id}" data-f="driverId"><option value="">None</option>${drivers.map(d => `<option value="${d.id}" ${d.id === r.driverId ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></td>
   <td><select data-act="assign" data-id="${r.id}" data-f="backupId"><option value="">None</option>${drivers.map(d => `<option value="${d.id}" ${d.id === r.backupId ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></td></tr>`).join('') || '<tr><td colspan="5" class="m">No rides booked yet.</td></tr>'}
  </tbody></table></div></div></section>`;
}
function adminDrivers() {
  return `<section class="pad"><div class="card"><div class="row between"><h2>Driver profiles</h2>${S.drivers.length ? '' : '<button class="b" data-act="seed">Add the pilot drivers (Clyde, Smith, Alana)</button>'}</div>
  <p class="hint">A profile is what riders see. Connect it to a driver's account under People once they sign up.</p>
  <div class="drivers">${S.drivers.map(d => `<div class="drv"><div class="drvtop">${av(d, 56)}<div><h3>${esc(d.name)}</h3><div class="m">${esc(d.avail)} · ${d.uid ? 'Account connected' : 'No account connected'}</div></div></div>
   <div class="m">${esc(d.assist.join(', '))}</div><div class="row"><button class="b ghost sm" data-act="prof" data-id="${d.id}">View</button><button class="b ghost sm" data-act="toggle" data-id="${d.id}">${d.active === false ? 'Reactivate' : 'Pause'}</button></div></div>`).join('')}</div></div>
  <div class="card"><h2>Add a driver profile</h2><form id="f-newdrv"><label>Name<input id="n-name" required></label>
  <label>Available<select id="n-avail"><option>Weekday mornings</option><option>Weekday afternoons</option><option>Any weekday</option></select></label>
  <label>Years driving<input id="n-years" type="number" min="0" max="70" value="5"></label>
  <div><label>Can help with</label><div class="chips">${NEEDS.map(n => `<label><input type="checkbox" name="n-assist" value="${n}">${n}</label>`).join('')}</div></div>
  <label>About<textarea id="n-bio"></textarea></label><button class="b" type="submit">Add driver</button></form></div></section>`;
}
function adminPeople() {
  const pending = S.users.filter(u => u.role === 'driver' && !u.driverId), free = S.drivers.filter(d => !d.uid);
  return `<section class="pad">${pending.length ? `<div class="card"><h2>Drivers waiting for approval</h2><p class="hint">Check their background and driving record first, then connect them to a profile.</p><ul class="list">${pending.map(u => `<li><div class="t" style="font-size:16px">${esc(u.name)}</div><div><div class="m">${esc(u.email)} · ${esc(u.phone || '')}</div></div>
   <div><select data-act="link" data-uid="${u.id}"><option value="">Connect to…</option>${free.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></div></li>`).join('')}</ul></div>` : ''}
  <div class="card"><h2>Everyone</h2><div class="scroll"><table><thead><tr><th>Name</th><th>Contact</th><th>Role</th></tr></thead><tbody>${S.users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}<div class="m">${esc(u.phone || '')}</div></td>
   <td><select data-act="role" data-uid="${u.id}" ${u.id === S.user.uid ? 'disabled' : ''}>${['rider', 'driver', 'admin'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${{ rider: 'Rider or family', driver: 'Driver', admin: 'Team' }[r]}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div></div></section>`;
}

/* ---------- events ---------- */
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  try {
    if (f.id === 'f-login') {
      $('#l-err').textContent = '';
      await signInWithEmailAndPassword(auth, $('#l-email').value.trim(), $('#l-pass').value).catch(err => { $('#l-err').textContent = authMsg(err); });
    } else if (f.id === 'f-signup') {
      $('#s-err').textContent = '';
      const role = f.querySelector('[name=role]:checked').value, name = $('#s-name').value.trim(), phone = $('#s-phone').value.trim(), email = $('#s-email').value.trim();
      let cred; try { cred = await createUserWithEmailAndPassword(auth, email, $('#s-pass').value); } catch (err) { $('#s-err').textContent = authMsg(err); return; }
      await setDoc(doc(db, 'users', cred.user.uid), { role, name, phone, email, needs: [], createdAt: serverTimestamp() });
      location.hash = '#/';
    } else if (f.id === 'f-book') {
      const v = readForm(), d = estimateMiles(v.pickup, v.dest);
      if (!v.days.length) return toast('Pick at least one day.');
      if (!d) return toast('We couldn\'t place one of the addresses.');
      const needs = S.prof.needs || [], ranked = rank(activeDrivers(), needs, v.days.map(day => ({ day, time: v.time })));
      await createRides({ days: v.days, time: v.time, pickup: v.pickup.trim(), dest: v.dest.trim(), miles: d.miles, ret: v.ret, needs, driver: ranked[0] && ranked[0].d, backup: ranked[1] && ranked[1].d });
      S.form = null; toast(`Booked ${v.days.join(', ')} at ${fmtT(v.time)}, every week.`); location.hash = '#/calendar';
    } else if (f.id === 'f-acct') {
      const up = { name: $('#a-name').value.trim(), phone: $('#a-phone').value.trim() }; if ($('#a-home')) up.home = $('#a-home').value.trim();
      await updateDoc(doc(db, 'users', S.user.uid), up); toast('Saved.');
    } else if (f.id === 'f-bio') { await updateDoc(doc(db, 'drivers', myId()), { bio: $('#d-bio').value.trim() }); toast('Saved.'); }
    else if (f.id === 'f-newdrv') {
      await addDoc(collection(db, 'drivers'), { name: $('#n-name').value.trim(), avail: $('#n-avail').value, years: +$('#n-years').value || 0, rating: 5, rides: 0, assist: [...f.querySelectorAll('[name=n-assist]:checked')].map(i => i.value), bio: $('#n-bio').value.trim(), training: ['Background and driving record checked'], active: true, uid: null, createdAt: serverTimestamp() });
      f.reset(); toast('Driver added.');
    }
  } catch (err) { fail(err); }
});
document.addEventListener('input', e => { if (e.target.closest('#f-book')) updateFare(); });
document.addEventListener('change', async e => {
  const t = e.target, act = t.dataset.act;
  try {
    if (t.closest('#f-book')) updateFare();
    if (act === 'need') { await updateDoc(doc(db, 'users', S.user.uid), { needs: [...document.querySelectorAll('[data-act=need]:checked')].map(i => i.value) }); }
    else if (act === 'assist') { await updateDoc(doc(db, 'drivers', myId()), { assist: [...document.querySelectorAll('[data-act=assist]:checked')].map(i => i.value) }); }
    else if (act === 'avail') { await updateDoc(doc(db, 'drivers', myId()), { avail: t.value }); }
    else if (act === 'assign') { const r = S.rides.find(x => x.id === t.dataset.id), up = { [t.dataset.f]: t.value || null }; const nr = { ...r, ...up }; up.crew = [nr.driverId, nr.backupId].filter(Boolean); await updateDoc(doc(db, 'rides', r.id), up); toast('Updated.'); }
    else if (act === 'link' && t.value) { const b = writeBatch(db), u = S.users.find(x => x.id === t.dataset.uid); b.update(doc(db, 'users', u.id), { driverId: t.value }); b.update(doc(db, 'drivers', t.value), { uid: u.id, email: u.email }); await b.commit(); toast(`${u.name} is connected and can see their rides.`); }
    else if (act === 'role') { await updateDoc(doc(db, 'users', t.dataset.uid), { role: t.value }); toast('Role updated.'); }
  } catch (err) { fail(err); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]'); if (!t || t.tagName === 'INPUT' || t.tagName === 'SELECT') return;
  const act = t.dataset.act;
  try {
    if (act === 'signout') { clearSubs(); await signOut(auth); location.hash = '#/login'; }
    else if (act === 'reset') { const em = $('#l-email').value.trim(); if (!em) { $('#l-err').textContent = 'Type your email above first.'; return; } await sendPasswordResetEmail(auth, em).catch(() => { }); $('#l-err').textContent = 'If that email has an account, a reset link is on its way.'; }
    else if (act === 'cal') { S.calOff = Math.max(0, S.calOff + +t.dataset.d); render(); }
    else if (act === 'day') { S.selDay = t.dataset.k; render(); }
    else if (act === 'skip') { await updateDoc(doc(db, 'rides', t.dataset.id), { skips: t.dataset.on === '1' ? arrayUnion(t.dataset.k) : arrayRemove(t.dataset.k) }); }
    else if (act === 'cancel') { if (t.dataset.sure) { await updateDoc(doc(db, 'rides', t.dataset.id), { active: false }); toast('Ride cancelled.'); } else { t.dataset.sure = '1'; t.textContent = 'Tap to confirm'; } }
    else if (act === 'mic') toggleMic();
    else if (act === 'assist') runAssistant();
    else if (act === 'bookplan' && S.plan) { const { p, d, needs, best, backup } = S.plan; t.disabled = true; await createRides({ days: p.days, time: p.time, pickup: p.pickup, dest: p.destination, miles: d.miles, ret: p.roundTrip, needs, driver: best, backup }); S.plan = null; S.draft = ''; toast(`Booked ${p.days.join(', ')} at ${fmtT(p.time)}${best ? ' with ' + best.name : ''}.`); S.selDay = null; location.hash = '#/calendar'; }
    else if (act === 'planform' && S.plan) { const { p } = S.plan; S.form = { days: p.days, pickup: p.pickup, dest: p.destination, time: p.time, ret: p.roundTrip }; S.plan = null; render(); $('#f-book').scrollIntoView({ behavior: 'smooth' }); }
    else if (act === 'prof') openProfile(t.dataset.id);
    else if (act === 'close') $('#modal').close();
    else if (act === 'pick') { if (t.dataset.close) $('#modal').close(); await pickDriver(t.dataset.id); }
    else if (act === 'rate') { await addDoc(collection(db, 'ratings'), { rideId: t.dataset.id, date: t.dataset.k, riderUid: S.user.uid, driverId: effDriver(S.rides.find(r => r.id === t.dataset.id)).id, stars: +t.dataset.n, createdAt: serverTimestamp() }); toast('Thanks for the rating.'); }
    else if (act === 'stage') { await updateDoc(doc(db, 'rides', t.dataset.id), { live: { date: dkey(T0()), stage: +t.dataset.n, at: Date.now() } }); }
    else if (act === 'seed') { const b = writeBatch(db); Object.entries(PILOT_DRIVERS).forEach(([id, d]) => b.set(doc(db, 'drivers', id), { ...d, active: true, sample: true, uid: null, createdAt: serverTimestamp() })); await b.commit(); toast('Pilot drivers added.'); }
    else if (act === 'toggle') { const d = drv(t.dataset.id); await updateDoc(doc(db, 'drivers', d.id), { active: d.active === false }); }
  } catch (err) { fail(err); }
});
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') e.target.close(); });
$('#places').innerHTML = SUGGESTED.map(p => `<option value="${esc(p)}">`).join('');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
