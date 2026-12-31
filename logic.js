// Reine Funktionen ohne Oberfläche, geprüft in test.html
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
export const num = s => parseFloat(String(s).trim().replace(',', '.'));
const pos = v => Number.isFinite(+v) && +v > 0 ? +v : 0;

// "8.432", "8.432,6", "8432,6" und "8432.0" kommen je nach iPhone-Sprache vor
export function parseSteps(text) {
  const t = String(text).trim();
  if (/^\d{1,3}([.,\s]\d{3})+$/.test(t)) return +t.replace(/\D/g, '');
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) return Math.round(num(t.replace(/\./g, '')));
  return /^\d+([.,]\d+)?$/.test(t) ? Math.round(num(t)) : NaN;
}

// Kurzbefehl liefert je Tag eine Zeile "2026-12-27 8432". Der älteste Tag ist nur angebrochen und fällt weg.
export function parseHealth(text, today) {
  const days = String(text).split('\n').map(l => l.trim().match(/^(\d{4}-\d\d-\d\d)\s+([\d.,\s]*\d)/)).filter(Boolean)
    .map(m => [m[1], parseSteps(m[2])]).filter(([k, n]) => k <= today && n <= 200000).sort();
  if (days.length) return Object.fromEntries(days.slice(days.length > 1 ? 1 : 0));
  const n = parseSteps(text);
  return n <= 200000 ? { [today]: n } : null;
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = key => new Date(key + 'T12:00');
export function shiftDay(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

// Nährwerte (kcal, p, c, f) gelten immer pro 100 g, g ist die Menge
export const total = items => items.reduce((t, i) => {
  for (const k of ['kcal', 'p', 'c', 'f']) t[k] += i[k] * i.g / 100;
  return t;
}, { kcal: 0, p: 0, c: 0, f: 0 });

const mean = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
// Schnitt aus dem Tag und den sechs Tagen davor, nur über Tage mit Wert
export const avg7 = (weights, key) => mean(Array.from({ length: 7 }, (_, i) => weights[shiftDay(key, -i)]).filter(Boolean));
// Wochen von Montag bis Sonntag, neueste zuerst. Das Essen von heute zählt erst morgen, weil der Tag noch läuft.
export function weeks(S, today, count) {
  const monday = shiftDay(today, -((toDate(today).getDay() + 6) % 7));
  const week = from => {
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(from, i)), food = days.filter(k => k < today && S.days[k]?.food.length).map(k => total(S.days[k].food));
    return { from, to: days[6], kg: mean(days.map(k => S.weights[k]).filter(Boolean)), n: food.length, kcal: mean(food.map(f => f.kcal)), p: mean(food.map(f => f.p)) };
  };
  const all = Array.from({ length: count + 1 }, (_, i) => week(shiftDay(monday, -7 * i)));
  return all.slice(0, count).map((w, i) => ({ ...w, diff: w.kg && all[i + 1].kg ? w.kg - all[i + 1].kg : null })).filter(w => w.kg || w.n);
}

// Wochenbericht: eine Zeile je Tag, Durchschnitte nur über Tage mit Wert
export function report(S, from, to) {
  const rows = [];
  for (let k = from; k <= to; k = shiftDay(k, 1)) rows.push({ key: k, kg: S.weights[k] || 0, steps: S.days[k]?.steps || 0, sport: (S.days[k]?.sport || []).map(s => s.name) });
  const avg = f => { const v = rows.map(r => r[f]).filter(Boolean); return v.length ? v.reduce((a, b) => a + b) / v.length : 0; };
  return { rows, kg: avg('kg'), steps: avg('steps'), sport: rows.reduce((n, r) => n + r.sport.length, 0) };
}
// Der gemerkte Zeitraum rückt jede Woche von selbst weiter
export function nextRange(r, today) {
  if (!r) return { from: shiftDay(today, -7), to: shiftDay(today, -1) };
  while (shiftDay(r.to, 7) <= today) r = { from: shiftDay(r.from, 7), to: shiftDay(r.to, 7) };
  return r;
}

// Grobe Schätzung: rund 0,55 kcal je kg Körpergewicht und 1000 Schritte
export const stepKcal = (steps, kg) => steps * kg * 0.00055;

// Produktkategorie zu Lebensmittelgruppe, falls der Name allein nichts verrät ("Fuet")
const CATS = [['W', /en:(sausages|cured-sausages|hams|cold-cuts|salamis|prepared-meats|charcuteries)\b/], ['Z', /en:cheeses/], ['B', /en:breads/], ['D', /en:(cakes|pastries|biscuits)/], ['S', /en:(candies|chocolates|confectioneries)/],
  ['X', /en:(meals|pizzas|soups)/], ['N', /en:beverages/], ['M', /en:(yogurts|dairies|desserts)/], ['T', /en:(fishes|seafood)/], ['V', /en:meats/], ['Q', /en:fats/], ['R', /en:(sauces|condiments)/]];
export function fromOff(p) {
  const n = p.nutriments || {};
  const kj = n['energy-kj_100g'] ?? n.energy_100g;
  const kcal = n['energy-kcal_100g'] ?? (kj == null ? undefined : kj / 4.184);
  const brand = String([].concat(p.brands || [])[0] || '').split(',')[0].replace(/^\w\w:/, '');
  const name = p.product_name_de || p.product_name || '';
  const piece = pos(p.serving_quantity), unit = /scheibe|slice/i.test(p.serving_size) ? 'Scheibe' : /stück|riegel|piece|keks|waffel/i.test(p.serving_size) ? 'Stück' : 'Portion';
  const tags = [].concat(p.categories_tags || []).join(' '), cat = CATS.find(([, re]) => re.test(tags))?.[0];
  return {
    name: [name, brand].filter(Boolean).join(', '), code: String(p.code || ''),
    kcal: kcal == null ? null : Math.round(pos(kcal) * 10) / 10, p: pos(n.proteins_100g), c: pos(n.carbohydrates_100g), f: pos(n.fat_100g),
    g: 100, ...(piece && { piece, unit }), ...(cat && { cat }),
  };
}

const item = i => ({
  id: String(i.id || uid()), name: String(i.name || 'Ohne Namen'),
  kcal: pos(i.kcal), p: pos(i.p), c: pos(i.c), f: pos(i.f), g: pos(i.g) || 100,
  ...(pos(i.piece) && { piece: pos(i.piece) }), ...(i.pcs != null && { pcs: !!i.pcs && pos(i.piece) > 0 }),
  ...(i.unit && { unit: String(i.unit) }), ...(i.por && { por: true }), ...(i.quick && { quick: true }), ...(i.cat && { cat: String(i.cat) }), ...(i.code && { code: String(i.code) }), ...(i.meal != null && { meal: Math.min(3, Math.floor(pos(i.meal))) }),
});
const list = (a, fn) => Array.isArray(a) ? a.filter(x => x && typeof x === 'object').map(fn) : [];
const dated = (o, fn) => Object.fromEntries(Object.entries(o || {})
  .filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && v).map(([k, v]) => [k, fn(v)]));

// ---------- Training ----------
const orNull = v => v == null || v === '' || !(+v >= 0) || !Number.isFinite(+v) ? null : +v;
const isDate = k => /^\d{4}-\d\d-\d\d$/.test(k);
const word = (v, or) => String(v || or).slice(0, 80);
function cleanGym(x) {
  const sessions = {};
  for (const [id, s] of Object.entries(x?.sessions || {})) {
    if (!s || !s.plan || !(s.start || isDate(s.date))) continue;
    sessions[id] = {
      plan: String(s.plan), planName: word(s.planName, 'Training'), date: s.start ? '' : s.date, ...(s.start && { start: true }), ...(s.done && { done: true }),
      entries: Object.fromEntries(Object.entries(s.entries || {}).filter(([, e]) => e).map(([k, e]) => [k, {
        name: word(e.name, 'Übung'), target: pos(e.target) || 12, sets: list(e.sets, t => ({ w: orNull(t.w), r: orNull(t.r) })), ...(orNull(e.bumped) != null && { bumped: +e.bumped }),
      }])),
    };
  }
  return {
    plans: list(x?.plans, p => ({
      id: String(p.id || uid()), name: word(p.name, 'Plan'), icon: word(p.icon, 'brust'),
      exercises: list(p.exercises, e => ({ id: String(e.id || uid()), name: word(e.name, 'Übung'), sets: Math.min(8, Math.max(1, Math.round(pos(e.sets)))), target: pos(e.target) || 12, block: String(e.block || '').slice(0, 40), weights: Array.isArray(e.weights) ? e.weights.map(orNull) : [] })),
    })), sessions,
    hangs: list(x?.hangs, h => ({ id: String(h.id || uid()), date: h.date, s: Math.round(pos(h.s)) })).filter(h => isDate(h.date) && h.s),
  };
}
// Bis vier unter dem Ziel ist rot, ab dem Ziel grün, dazwischen gelb. Bei hohen Zielen ist der Spielraum fünf.
export const repLevel = (r, target) => r == null ? '' : r >= target ? 'g' : r <= target - (target >= 15 ? 5 : 4) ? 'r' : 'y';
export const gymSets = e => e.sets.map((s, i) => ({ ...s, n: i + 1 })).filter(s => s.r != null);
export const hasReps = s => Object.values(s.entries).some(e => gymSets(e).length);
// Alle Trainings mit Einträgen, Startwerte zuerst. Vergangene zählen auch, wenn "Beenden" vergessen wurde.
export const gymDone = (gym, today) => Object.entries(gym.sessions).map(([id, s]) => ({ id, ...s }))
  .filter(s => hasReps(s) && (s.start || s.done || s.date < today)).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
export function gymSeries(gym, ex, today, from = '') {
  return gymDone(gym, today).filter(s => !from || s.date >= from).map(s => {
    const sets = s.entries[ex] ? gymSets(s.entries[ex]) : [];
    if (!sets.length) return null;
    const w = Math.max(...sets.map(x => x.w || 0));
    return { date: s.date, w, top: Math.max(...sets.filter(x => (x.w || 0) === w).map(x => x.r)), reps: sets.map(x => x.r), vol: sets.reduce((n, x) => n + (x.w || 0) * x.r, 0) };
  }).filter(Boolean);
}

// Baut den Datenbestand sauber neu auf, auch aus fremden Sicherungsdateien
export function clean(x) {
  if (!x || typeof x !== 'object' || !x.goals || !x.days) throw Error('Keine Trackeat-Daten');
  const goals = {}, r = x.report, isDay = k => /^\d{4}-\d\d-\d\d$/.test(k);
  for (const k of ['kcal', 'p', 'c', 'f', 'water', 'steps', 'weight']) goals[k] = pos(x.goals[k]);
  return {
    goals, foods: list(x.foods, item),
    meals: list(x.meals, m => ({ id: String(m.id || uid()), name: String(m.name || 'Mahlzeit'), items: list(m.items, item) })),
    days: dated(x.days, d => ({
      food: list(d.food, i => item({ ...i, meal: i.meal ?? 0 })), water: pos(d.water), steps: pos(d.steps), ...(pos(d.km) && { km: pos(d.km) }),
      sport: list(d.sport, s => ({ id: String(s.id || uid()), name: String(s.name || 'Sport'), kcal: pos(s.kcal) })),
    })),
    weights: dated(x.weights, pos), gym: cleanGym(x.gym),
    ...(r && isDay(r.from) && isDay(r.to) && r.from <= r.to && { report: { from: r.from, to: r.to } }),
    backup: /^\d{4}-\d\d-\d\d$/.test(x.backup) ? x.backup : '',
  };
}
