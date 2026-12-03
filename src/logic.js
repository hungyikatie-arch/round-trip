// Pure helpers: pricing, distance estimates, request parsing, matching, dates.
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const NEEDS = ['Arm support', 'Walker', 'Wheelchair', 'Quiet ride'];
export const STAGES = ['Confirmed', 'On the way', 'At the door', 'Riding', 'Arrived'];
export const RATE = 3, FEE = 2.5, SUB = 20, ROAD = 1.3;

export const fare = m => m * RATE + FEE;
export const legs = r => (r.ret ? 2 : 1);
export const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2).replace('.00', '');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = n => String(n).padStart(2, '0');
export const fmtT = t => { let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + pad(m) + ' ' + ap; };
export const addMin = (t, k) => { const [h, m] = t.split(':').map(Number); const x = (h * 60 + m + k + 1440) % 1440; return pad(Math.floor(x / 60)) + ':' + pad(x % 60); };
export const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const DOW = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5 };
export const short = s => String(s).split(',')[0];
export const sortRides = list => [...list].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.time.localeCompare(b.time));

// Approximate map points for the Charlottesville area: [name, lat, lon, other words that match]
export const PLACES = [
  ['UVA Hospital, Main entrance', 38.0313, -78.4996, ['uva hospital', 'uva health', 'university hospital', 'uva medical']],
  ["UVA Battle Building (children's clinics)", 38.0336, -78.4986, ['battle building', 'childrens hospital', "children's hospital"]],
  ['Sentara Martha Jefferson Hospital', 38.0247, -78.4427, ['martha jefferson', 'sentara']],
  ['Charlottesville Albemarle Airport', 38.1386, -78.4529, ['airport', ' cho ']],
  ['Downtown Mall', 38.0302, -78.4807, ['downtown']],
  ['Barracks Road Shopping Center', 38.0496, -78.5038, ['barracks road shopping']],
  ['Fashion Square Mall', 38.0778, -78.4775, ['fashion square']],
  ['Charlottesville', 38.0293, -78.4767, ['cville', 'charlottesvile', 'charlottsville']],
  ['Crozet', 38.0693, -78.7006, []], ['Earlysville', 38.1546, -78.4597, []], ['Keswick', 38.0337, -78.3497, []],
  ['Scottsville', 37.7985, -78.4914, []], ['Palmyra', 37.8579, -78.2653, []], ['Ruckersville', 38.2335, -78.3692, ['greene county']],
  ['Stanardsville', 38.2971, -78.4400, []], ['Gordonsville', 38.1374, -78.1878, []], ['Louisa', 38.0251, -78.0039, []],
  ['Goochland', 37.6843, -77.8853, []], ['Waynesboro', 38.0685, -78.8895, []], ['Zion Crossroads', 37.9846, -78.1594, []]];
export const SUGGESTED = PLACES.slice(0, 7).map(p => p[0]);
const ZIPS = { 22901: [38.090, -78.560], 22902: [38.000, -78.470], 22903: [38.020, -78.520], 22911: [38.100, -78.420], 22932: [38.069, -78.700], 22936: [38.155, -78.460], 22947: [38.034, -78.350], 22968: [38.234, -78.369], 22973: [38.297, -78.440], 24590: [37.799, -78.491], 22963: [37.858, -78.265], 23063: [37.684, -77.885], 22942: [38.137, -78.188], 23093: [38.025, -78.004] };
// Approximate midpoints of main Charlottesville streets, used when an address has no town or ZIP.
const STREETS = [[[' w main', ' west main'], 38.0320, -78.4930, 'W Main St'], [[' e main', ' east main', ' main st'], 38.0302, -78.4807, 'E Main St'],
  [[' emmet'], 38.0450, -78.5030, 'Emmet St'], [[' rio rd', ' rio road'], 38.0800, -78.4700, 'Rio Rd'], [[' preston ave'], 38.0370, -78.4900, 'Preston Ave'],
  [[' jefferson park', ' jpa '], 38.0250, -78.5060, 'Jefferson Park Ave'], [[' ivy rd', ' ivy road'], 38.0390, -78.5250, 'Ivy Rd'], [[' barracks rd', ' barracks road'], 38.0500, -78.5100, 'Barracks Rd'],
  [[' hydraulic'], 38.0600, -78.4950, 'Hydraulic Rd'], [[' seminole', ' route 29', ' us 29', ' us-29', ' rt 29'], 38.0800, -78.4780, 'Seminole Trail (US 29)'],
  [[' richmond rd', ' pantops'], 38.0280, -78.4400, 'Richmond Rd / Pantops'], [[' 5th st', ' fifth st'], 38.0100, -78.5000, '5th St'],
  [[' avon st'], 38.0100, -78.4750, 'Avon St'], [[' cherry ave'], 38.0250, -78.4950, 'Cherry Ave'], [[' rugby rd', ' rugby road'], 38.0430, -78.5000, 'Rugby Rd'],
  [[' university ave'], 38.0350, -78.5000, 'University Ave'], [[' market st'], 38.0310, -78.4810, 'Market St'], [[' high st'], 38.0330, -78.4760, 'High St'],
  [[' monticello ave'], 38.0230, -78.4730, 'Monticello Ave'], [[' old lynchburg'], 38.0000, -78.5100, 'Old Lynchburg Rd'], [[' stony point'], 38.0750, -78.4300, 'Stony Point Rd'],
  [[' hillsdale'], 38.0650, -78.4850, 'Hillsdale Dr'], [[' greenbrier'], 38.0650, -78.4750, 'Greenbrier Dr'], [[' commonwealth dr'], 38.0630, -78.4900, 'Commonwealth Dr'],
  [[' park st'], 38.0400, -78.4750, 'Park St'], [[' ridge st'], 38.0250, -78.4860, 'Ridge St']];

const words = p => [p[0].toLowerCase(), ...p[3]];
export function locate(text) {
  const t = ' ' + String(text).toLowerCase() + ' ';
  for (const p of PLACES.slice(0, 7)) if (words(p).some(w => t.includes(w))) return { lat: p[1], lon: p[2], via: p[0] };
  const z = t.match(/\b(2\d{4})\b/); if (z && ZIPS[z[1]]) return { lat: ZIPS[z[1]][0], lon: ZIPS[z[1]][1], via: 'ZIP ' + z[1] };
  for (const p of PLACES.slice(8)) if (words(p).some(w => t.includes(w))) return { lat: p[1], lon: p[2], via: p[0] };
  const n = t.replace(/[.,]/g, ' ').replace(/\s+/g, ' ');
  for (const [ws, lat, lon, name] of STREETS) if (ws.some(w => n.includes(w))) return { lat, lon, via: name };
  const c = PLACES[7];
  if (words(c).some(w => t.includes(w)) || /\b\d+[a-z]?\s+\S.*\b(st|street|rd|road|ave|avenue|dr|drive|ln|lane|blvd|ct|court|way|pl|place|pike|hwy|cir|circle|ter|trl|pkwy)\b/.test(n))
    return { lat: c[1], lon: c[2], via: 'Charlottesville (assumed)' };
  return null;
}
function hav(a, b) { const R = 3958.8, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dn = r(b.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
export function estimateMiles(a, b) {
  const pa = locate(a), pb = locate(b); if (!pa || !pb) return null;
  return { miles: Math.max(1, Math.round(hav(pa, pb) * ROAD * 2) / 2), note: pa.via + ' to ' + pb.via };
}

// Matching
export const morning = t => +t.split(':')[0] < 12;
export const fits = (d, r) => d.avail === 'Any weekday' || (d.avail === 'Weekday mornings') === morning(r.time);
export function score(d, needs, rides) {
  const need = needs.length ? needs.filter(n => (d.assist || []).includes(n)).length / needs.length : 1;
  const sch = rides.length ? rides.filter(r => fits(d, r)).length / rides.length : 1;
  return Math.round((need * 0.6 + sch * 0.4) * 100);
}
export function rank(drivers, needs, rides) {
  return drivers.map(d => ({ d, s: score(d, needs, rides) })).sort((a, b) => b.s - a.s || (b.d.rating || 0) - (a.d.rating || 0));
}

// Turns a spoken or typed request into a booking.
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, noon: 12 };
export function parseRequest(text, home) {
  const raw = String(text);
  const t = ' ' + raw.toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon)\b/g, w => NUM[w]) + ' ';
  const out = { days: [], time: '09:00', pickup: home || '', destination: '', roundTrip: !/one[- ]way/.test(t), needs: [], sameDriver: /same|regular|familiar|new people|strangers/.test(t), appointment: false };
  const map = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri' };
  if (/weekday|every day|each day|daily|monday (through|to|-) friday/.test(t)) out.days = [...DAYS];
  else for (const [k, v] of Object.entries(map)) if (new RegExp('\\b' + k).test(t)) out.days.push(v);
  const tm = t.match(/(?:at|around|by|for)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|in the morning|in the afternoon)?/) || t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)/);
  if (tm) {
    let h = +tm[1]; const ap = (tm[3] || '').replace(/[.\s]/g, '');
    if ((ap.startsWith('p') || ap.includes('afternoon')) && h < 12) h += 12;
    if (!ap && h < 7) h += 12;
    if (ap.startsWith('a') && h === 12) h = 0;
    if (h < 24) out.time = pad(h) + ':' + (tm[2] || '00');
  }
  if (/appointment|therapy|\bpt\b|doctor|visit|class|clinic/.test(t)) { out.appointment = true; out.time = addMin(out.time, -30); }
  const fm = raw.match(/\bfrom\s+(.+?)(?=\s+(?:to|at|every|on|each|by|around)\b|[.;!?]|$)/i);
  if (fm && !/^(my )?home$/i.test(fm[1].trim())) out.pickup = fm[1].trim();
  const tom = raw.match(/\bto\s+(?:the\s+)?(.+?)(?=\s+(?:from|at|every|on|each|by|around)\b|[.;!?]|$)/i);
  const hit = PLACES.slice(0, 7).find(p => words(p).some(w => t.includes(w)));
  if (hit) out.destination = hit[0];
  else if (tom && locate(tom[1])) out.destination = tom[1].trim();
  if (/walker|cane|walking/.test(t)) out.needs.push('Walker');
  if (/\barm\b|balance|steady|help (getting|walking)|unsteady|walker|cane/.test(t)) out.needs.push('Arm support');
  if (/wheelchair|\bchair\b/.test(t)) out.needs.push('Wheelchair');
  if (/quiet|nervous|anxious|autism|autistic|sensory|calm|new people|strangers/.test(t)) out.needs.push('Quiet ride');
  out.needs = [...new Set(out.needs)];
  return out;
}

// Sample driver profiles for the pilot. Ratings, counts and feedback are sample figures.
export const PILOT_DRIVERS = {
  clyde: { name: 'Clyde', photo: 'img/clyde.jpg', assist: ['Arm support', 'Walker', 'Quiet ride'], avail: 'Weekday mornings', years: 22, rating: 4.93, rides: 1240,
    bio: 'Retired delivery driver who knows every back road in Albemarle County. Prefers a calm car and the same riders each week.',
    training: ['Background and driving record checked', 'Assistance basics: arm support, walkers', 'First aid and CPR'], langs: 'English, Spanish',
    comp: [{ label: 'On time', n: 112 }, { label: 'Patient and helpful', n: 64 }, { label: 'Great conversation', n: 38 }, { label: 'Calm, quiet ride', n: 57 }],
    fb: [{ quote: 'Clyde waited while my dad got settled with his walker. No rush at all.', who: 'Parent of a rider' }, { quote: 'Always ten minutes early. My son knows his car now.', who: 'Caregiver' }, { quote: 'Quiet ride, careful driving, walked me to the front desk.', who: 'Rider' }] },
  smith: { name: 'Smith', photo: 'img/smith.jpg', assist: ['Arm support', 'Walker', 'Wheelchair', 'Quiet ride'], avail: 'Any weekday', years: 35, rating: 4.97, rides: 2860,
    bio: 'Has driven people around Charlottesville for decades. Comfortable with wheelchairs, oxygen and any medical needs.',
    training: ['Background and driving record checked', 'Wheelchair transfers and securement', 'First aid and CPR'], langs: 'English',
    comp: [{ label: 'Excellent service', n: 150 }, { label: 'Above and beyond', n: 41 }, { label: 'Patient and helpful', n: 97 }, { label: 'Great conversation', n: 88 }],
    fb: [{ quote: 'Helped my mother with her wheelchair at both ends. Treated her like family.', who: 'Daughter of a rider' }, { quote: 'Knows the hospital entrances better than I do.', who: 'Rider' }, { quote: 'Calm and kind. We ask for him by name.', who: 'Parent' }] },
  alana: { name: 'Alana', photo: 'img/alana.jpg', assist: ['Arm support'], avail: 'Weekday afternoons', years: 5, rating: 4.90, rides: 310,
    bio: 'UVA fourth-year studying nursing. Drives afternoon rides around classes and loves chatting with riders.',
    training: ['Background and driving record checked', 'Assistance basics: arm support'], langs: 'English, Korean',
    comp: [{ label: 'Great conversation', n: 52 }, { label: 'Friendly', n: 47 }, { label: 'On time', n: 39 }, { label: 'Clean car', n: 22 }],
    fb: [{ quote: 'Alana made my daughter laugh the whole way to therapy.', who: 'Parent' }, { quote: 'Super friendly and on time every week.', who: 'Rider' }, { quote: 'Texted me when we arrived, every single time.', who: 'Caregiver' }] } };
