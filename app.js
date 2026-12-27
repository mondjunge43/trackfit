import { uid, esc, num, dayKey, toDate, shiftDay, total, avg7, weeks, stepKcal, fromOff, clean } from './logic.js';
import basics from './basics.js';
import fastfood from './fastfood.js';
import { portions } from './portions.js';
import { createGym } from './gym.js';

const $ = s => document.querySelector(s);
// Interner Speichername, bleibt unverändert, damit vorhandene Einträge gefunden werden
const KEY = 'trackeat';
// Bei jeder Änderung an der App hier und in version.txt dieselbe neue Nummer eintragen
const VERSION = '10';
const MEALS = ['Frühstück', 'Mittagessen', 'Abendessen', 'Snacks'];
const OFF_FIELDS = 'code,product_name,product_name_de,brands,serving_quantity,serving_size,categories_tags,nutriments';
const INT = 'inputmode="numeric" pattern="[0-9]+" title="Bitte eine ganze Zahl ohne Punkt eingeben" autocomplete="off"';
const DEC = 'inputmode="decimal" pattern="[0-9]+([.,][0-9]+)?" title="Bitte eine Zahl eingeben" autocomplete="off"';
const KM = 60; // kcal je gelaufenem Kilometer
const fmt = (n, d = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: d });
const kg = n => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nice = (key, o = { day: 'numeric', month: 'short', year: 'numeric' }) => toDate(key).toLocaleDateString('de-DE', o);

// ---------- Speicher ----------
// shortcut: localStorage fasst rund 5 MB, bei mehreren Jahren Daten auf IndexedDB wechseln
const empty = () => clean({ goals: {}, days: {} });
function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return empty();
  try { return clean(JSON.parse(raw)); } catch {
    localStorage.setItem(KEY + '-defekt', raw);
    return empty();
  }
}
let S = load(), today = dayKey(), day = today, tab = 'today', range = 90;
const dayOf = key => S.days[key] || { food: [], water: 0, steps: 0, sport: [] };
const edit = key => S.days[key] ||= dayOf(key);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

// Jede Änderung wird sofort gespeichert. Klappt das nicht, gilt der alte Stand und es gibt eine Meldung.
function mutate(fn, msg) {
  const before = JSON.stringify(S);
  fn();
  try { save(); } catch {
    S = JSON.parse(before);
    render();
    toast('Nicht gespeichert: Der Speicher ist voll oder gesperrt.');
    return false;
  }
  render();
  // Ein altes „Rückgängig“ würde diese Änderung sonst mit zurücknehmen
  msg ? toast(msg, before) : $('#toast').replaceChildren();
  return true;
}
let toastTimer, undoState;
function toast(msg, undo) {
  undoState = undo;
  $('#toast').innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Rückgängig</button>' : ''}`;
  // Ein offener Dialog liegt über allem, deshalb wandert die Meldung hinein
  ($('#sheet').open ? $('#sheet') : document.body).append($('#toast'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').replaceChildren(), 6000);
}

// ---------- Training (gym.js) ----------
const gym = createGym({
  get S() { return S; }, get today() { return today; }, save, mutate, edit, toast,
  render: (...a) => render(...a), sheet: (...a) => sheet(...a), close: () => close(), ask: (...a) => ask(...a), sendFile: f => sendFile(f),
});
// Einmal pro Woche ans Sichern erinnern
const backupDue = () => Object.keys(S.days).some(k => k <= shiftDay(today, -7)) && (!S.backup || S.backup <= shiftDay(today, -7));

// ---------- Ansichten ----------
const qty = x => x.por ? `${fmt(x.g / 100, 2)} × Portion` : x.pcs ? `${fmt(x.g / x.piece, 2)} × ${esc(x.unit || 'Stück')}, ${fmt(x.g, 1)} g` : `${fmt(x.g, 1)} g`;
const bar = (v, goal) => `<div class="bar" aria-hidden="true"><i style="width:${goal ? Math.min(100, v / goal * 100) : 0}%"></i></div>`;
// Bogen über 240 Grad, die Perle sitzt am aktuellen Wert
// Der grüne Innenbogen belohnt nur das Laufen (voll bei 10 km) und verrechnet nichts mit dem Essen
const gauge = (v, goal, km = 0) => {
  const part = goal ? Math.min(1, v / goal) : 0, a = (210 - part * 240) * Math.PI / 180, arc = 'd="M37.4 215A130 130 0 1 1 262.6 215" pathLength="100"', inner = 'd="M51.3 207A114 114 0 1 1 248.7 207" pathLength="100"';
  return `<svg class="gauge" viewBox="0 0 300 236" aria-hidden="true"><defs><linearGradient id="red"><stop stop-color="#8f0013"/><stop offset="1" stop-color="#ff3246"/></linearGradient></defs>
    <path class="track" ${arc}/>${km ? `<path class="ran-track" ${inner}/><path class="ran" ${inner} stroke-dasharray="${Math.min(1, km / 10) * 100} 200"/>` : ''}${part ? `<path class="fill" ${arc} stroke-dasharray="${part * 100} 200"/><circle cx="${150 + 130 * Math.cos(a)}" cy="${150 - 130 * Math.sin(a)}" r="5"/>` : ''}</svg>`;
};
const lastWeight = key => S.weights[Object.keys(S.weights).filter(k => k <= key).sort().pop()];

// Sonnenaufgang, Sonne, Mond, Apfel
const ICONS = ['M3 18h18M6.500 14a5.500 5.500 0 0 1 11 0M12 3v3M4 7l1.800 1.800M20 7l-1.800 1.800', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500', 'M12 7.500c-2-1.500-7-1-7 5 0 4 2.500 8 4.700 8 1 0 1.300-.6 2.300-.6s1.300.6 2.300.6c2.200 0 4.700-4 4.700-8 0-6-5-6.500-7-5M12 7.500c0-2 1-4 3-4.500'];
const unfolded = new Set(); // aufgeklappte Mahlzeiten, zu Beginn sind alle zu
function viewToday() {
  const d = dayOf(day), t = total(d.food), G = S.goals, left = Math.round(G.kcal - t.kcal), ran = Math.round((d.km || 0) * KM), w = lastWeight(day);
  const label = day === today ? 'Heute' : day === shiftDay(today, -1) ? 'Gestern' : nice(day, { weekday: 'short', day: 'numeric', month: 'long' });
  const burned = (w ? stepKcal(d.steps, w) : 0) + d.sport.reduce((s, x) => s + x.kcal, 0);
  const macro = (n, k) => `<div><small>${n}</small><b>${fmt(t[k])} g</b>${G[k] ? `<small>von ${fmt(G[k])} g</small>${bar(t[k], G[k])}` : ''}</div>`;
  const of = (v, goal, unit = '') => `<b>${v}<small>${goal ? ` von ${goal}` : ''}${unit}</small></b>`;
  return `<header class="band">
    <div class="days"><button data-act="day" data-n="-1" aria-label="Tag zurück">‹</button><h1>${label}</h1>
      <button data-act="day" data-n="1" aria-label="Tag vor" ${day >= today ? 'disabled' : ''}>›</button></div>
    <div class="dial">${gauge(t.kcal, G.kcal, d.km)}<div class="left">${fmt(Math.abs(left))}<span>kcal ${left < 0 ? 'über dem Ziel' : 'übrig'}</span>${ran ? `<em>${fmt(ran)} kcal erlaufen</em>` : ''}</div><p>${fmt(t.kcal)} von ${fmt(G.kcal)}</p></div>
    <div class="macros">${macro('Eiweiß', 'p')}${macro('Kohlenhydrate', 'c')}${macro('Fett', 'f')}</div></header>
  <div class="wrap">${backupDue() ? `<section><div class="head"><h2>Zeit zum Sichern</h2><button class="btn main" data-act="export">Sichern</button></div><small>${S.backup ? `Zuletzt am ${nice(S.backup)}` : 'Noch keine Sicherung'}</small></section>` : ''}<section class="meals"><h2>Mahlzeiten</h2>
  ${MEALS.map((m, i) => {
    const items = d.food.filter(x => x.meal === i);
    const name = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[i]}"/></svg><span>${m}<small>${items.length ? `${fmt(total(items).kcal)} kcal` : 'Noch nichts eingetragen'}</small></span>`;
    return `<div class="meal${unfolded.has(i) ? ' open' : ''}"><div class="head">
      ${items.length ? `<button class="fold" data-act="fold" data-meal="${i}" aria-expanded="${unfolded.has(i)}">${name}<i class="chev"></i></button>` : `<div class="fold">${name}</div>`}
      <button class="plus" data-act="add" data-meal="${i}" aria-label="${m}: Essen eintragen"></button></div>
      ${items.length ? `<div class="items"><div>${items.map(x => `<button class="row" data-act="entry" data-id="${esc(x.id)}"><span>${esc(x.name)}<small>${qty(x)}</small></span><b>${fmt(total([x]).kcal)} kcal</b></button>`).join('')}
      ${items.length > 1 ? `<button class="link" data-act="saveMeal" data-meal="${i}">Als eigene Mahlzeit speichern</button>` : ''}</div></div>` : ''}</div>`;
  }).join('')}</section>
  <section><div class="head"><h2>Gewicht</h2>${S.weights[day] ? of(kg(S.weights[day]), '', ' kg') : ''}</div>
    ${S.weights[day] ? '' : `<form class="quick" data-form="weight"><input type="hidden" name="date" value="${day}"><input name="kg" required ${DEC} placeholder="${w ? `zuletzt ${kg(w)} kg` : 'in kg'}" aria-label="Gewicht in kg"><button class="btn">Speichern</button></form>`}</section>
  <section><div class="head"><h2>Wasser</h2>${of(fmt(d.water / 1000, 2), G.water && fmt(G.water / 1000, 2), ' l')}</div>${G.water ? bar(d.water, G.water) : ''}
    <div class="acts"><button class="btn" data-act="water" data-n="-250" ${d.water ? '' : 'disabled'} aria-label="250 ml abziehen">− 250</button><button class="btn" data-act="water" data-n="250">+ 250 ml</button><button class="btn" data-act="water" data-n="500">+ 500 ml</button></div></section>
  <section><div class="head"><h2>Schritte</h2>${of(fmt(d.steps), G.steps && fmt(G.steps))}</div>${G.steps ? bar(d.steps, G.steps) : ''}
${d.steps ? '<div class="acts"><button class="btn" data-act="steps">Ändern</button></div>' : `<form class="quick" data-form="steps"><input name="steps" required ${INT} placeholder="Anzahl" aria-label="Schritte an diesem Tag"><button class="btn">Speichern</button></form>`}</section>
  <section><div class="head"><h2>Laufen</h2>${ran ? of(fmt(d.km, 2), '', ' km') : ''}</div>
    ${ran ? `<p class="ran-text">${fmt(ran)} kcal erlaufen</p><div class="acts"><button class="btn" data-act="km">Ändern</button></div>` : `<form class="quick" data-form="km"><input name="km" required ${DEC} placeholder="in km" aria-label="Gelaufene Kilometer"><button class="btn">Speichern</button></form>`}</section>
  <section><div class="head"><h2>Training</h2><button class="plus" data-act="sport" aria-label="Training eintragen"></button></div>
    ${d.sport.map(x => `<div class="row"><span>${esc(x.name)}${x.kcal ? `<small>${fmt(x.kcal)} kcal</small>` : ''}</span><button class="link" data-act="delSport" data-id="${esc(x.id)}" aria-label="${esc(x.name)} löschen">Löschen</button></div>`).join('')}
    ${burned ? `<small>Rund ${fmt(burned)} kcal durch Schritte und Training verbrannt. Zählt nicht zum Tagesbudget.</small>` : ''}
    ${d.steps && !w ? '<small>Trage dein Gewicht ein, dann schätzt die App den Verbrauch deiner Schritte.</small>' : ''}</section></div>`;
}

function viewWeight() {
  const keys = Object.keys(S.weights).sort(), last = S.weights[keys.at(-1)], goal = S.goals.weight, diff = last - goal;
  return `<header class="band"><h1>Gewicht</h1>${last ? `<div class="left">${kg(last)}<span>kg</span></div>
    <p>${goal ? (Math.abs(diff) < .05 ? 'Zielgewicht erreicht' : `${kg(Math.abs(diff))} kg ${diff > 0 ? 'über' : 'unter'} deinem Ziel von ${kg(goal)} kg`) : `Zuletzt am ${nice(keys.at(-1))}`}</p>` : '<p>Trage dein erstes Gewicht ein.</p>'}</header>
  <div class="wrap"><section><form data-form="weight"><div class="two"><label>Gewicht in kg<input name="kg" required ${DEC}></label>
    <label>Datum<input name="date" type="date" required max="${today}" value="${today}"></label></div><div class="acts"><button class="btn main">Speichern</button></div></form></section>
  ${keys.length > 1 ? `<section><div class="head"><h2>Verlauf</h2><div class="seg">${[[30, '30 Tage'], [90, '90 Tage'], [0, 'Alle']].map(([n, l]) => `<button data-act="range" data-n="${n}" aria-pressed="${range === n}">${l}</button>`).join('')}</div></div>
    <div id="chart"></div><small id="chart-read" role="status"></small><br><small>Linie: Schnitt über 7 Tage. Punkte: einzelne Tage.</small></section>` : ''}
  ${weekSection()}
  ${keys.length ? `<section><h2>Einträge</h2>${keys.reverse().map(k => `<div class="row"><span>${kg(S.weights[k])} kg<small>${nice(k)}</small></span><button class="link" data-act="delWeight" data-id="${k}" aria-label="Gewicht vom ${nice(k)} löschen">Löschen</button></div>`).join('')}</section>` : ''}</div>`;
}

function weekSection() {
  const list = weeks(S, today, 8);
  if (!list.length) return '';
  return `<section><h2>Wochenschnitt</h2>${list.map((w, i) => {
    const d = w.diff == null ? null : Math.round(w.diff * 10) / 10;
    return `<div class="row week"><span>${i || w.to < today ? `${nice(w.from, { day: 'numeric', month: 'short' })} bis ${nice(w.to, { day: 'numeric', month: 'short' })}` : 'Diese Woche'}<small>${w.n ? `${fmt(w.kcal)} kcal, ${fmt(w.p)} g Eiweiß am Tag` : 'Kein Essen eingetragen'}</small></span><b>${w.kg ? kg(w.kg) + ' kg' : '–'}${d == null ? '' : `<small>${d > 0 ? '+ ' : d < 0 ? '− ' : '± '}${kg(Math.abs(d))} kg</small>`}</b></div>`;
  }).join('')}<small>Der Unterschied gilt zur Vorwoche. Das Essen von heute zählt ab morgen mit.</small></section>`;
}
function drawChart() {
  const box = $('#chart');
  if (!box) return;
  const from = range ? shiftDay(today, -range) : '', pts = Object.entries(S.weights).filter(([k]) => k >= from).sort();
  if (!pts.length) { $('#chart-read').textContent = 'Keine Einträge in diesem Zeitraum.'; return; }
  const W = box.clientWidth, H = 220, goal = S.goals.weight, vals = pts.map(p => p[1]).concat(goal || []);
  const lo = Math.floor(Math.min(...vals) - .5), hi = Math.ceil(Math.max(...vals) + .5), t0 = +toDate(pts[0][0]), t1 = +toDate(pts.at(-1)[0]);
  const x = k => t1 === t0 ? W / 2 : 38 + (toDate(k) - t0) / (t1 - t0) * (W - 48), y = v => 12 + (hi - v) / (hi - lo) * (H - 44);
  const xy = pts.map(([k, v]) => [x(k), y(v)]), short = k => nice(k, { day: 'numeric', month: 'short' });
  const grid = [lo, (lo + hi) / 2, hi].map(v => `<line x1="38" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="0" y="${y(v) + 4}">${fmt(v, 1)}</text>`).join('');
  box.innerHTML = `<svg role="img" aria-label="Gewichtsverlauf von ${kg(pts[0][1])} auf ${kg(pts.at(-1)[1])} kg">${grid}
    ${goal ? `<line x1="38" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--dim)" stroke-width="1.500" stroke-dasharray="5 5"/><text x="${W}" y="${y(goal) - 6}" text-anchor="end">Ziel</text>` : ''}
    ${xy.map(([a, b]) => `<circle class="day" cx="${a}" cy="${b}" r="2.500"/>`).join('')}<polyline points="${pts.map(([k]) => [x(k), y(avg7(S.weights, k))]).join(' ')}" stroke="var(--ink)" stroke-width="2.500"/><circle class="pick" r="6" fill="var(--red)" stroke="var(--bg)"/>
    <text x="38" y="${H - 6}">${short(pts[0][0])}</text>${t1 > t0 ? `<text x="${W}" y="${H - 6}" text-anchor="end">${short(pts.at(-1)[0])}</text>` : ''}</svg>`;
  const pick = i => {
    const c = box.querySelector('.pick');
    c.setAttribute('cx', xy[i][0]); c.setAttribute('cy', xy[i][1]);
    $('#chart-read').textContent = `${nice(pts[i][0])}: ${kg(pts[i][1])} kg, Schnitt ${kg(avg7(S.weights, pts[i][0]))} kg`;
  };
  pick(pts.length - 1);
  box.onpointermove = box.onpointerdown = e => {
    const px = e.clientX - box.getBoundingClientRect().left;
    pick(xy.reduce((b, p, i) => Math.abs(p[0] - px) < Math.abs(xy[b][0] - px) ? i : b, 0));
  };
}

function viewMore() {
  const G = S.goals, saved = [...S.meals.map(m => ({ ...m, kind: 'meals', sub: `Mahlzeit, ${fmt(total(m.items).kcal)} kcal` })), ...S.foods.map(f => ({ ...f, kind: 'foods', sub: `${fmt(f.kcal)} kcal pro 100 g` }))];
  return `<header class="band"><h1>Einstellungen</h1></header><div class="wrap">
  <section><h2>Deine Ziele</h2>${goalForm()}</section>
  <section><h2>Eigene Lebensmittel und Mahlzeiten</h2>${saved.map(x => `<div class="row"><span>${esc(x.name)}<small>${x.sub}</small></span><button class="link" data-act="delSaved" data-kind="${x.kind}" data-id="${esc(x.id)}" aria-label="${esc(x.name)} löschen">Löschen</button></div>`).join('') || '<p class="dim">Noch nichts gespeichert.</p>'}</section>
  <section><h2>Sicherung</h2><p class="dim">Deine Einträge liegen nur auf diesem Gerät. Sichere sie regelmäßig, zum Beispiel in „Dateien“. Letzte Sicherung: ${S.backup ? nice(S.backup) : 'noch keine'}.</p>
    <div class="acts"><button class="btn main" data-act="export">Sichern</button><button class="btn" data-act="import">Wiederherstellen</button></div><input id="file" type="file" accept=".json,application/json" hidden></section>
  <section><div class="head"><h2>Version ${VERSION}</h2><button class="link" data-act="update">Nach Update suchen</button></div></section>
  <section><small>Lebensmittel: Max Rubner-Institut (2025), <a href="https://doi.org/10.25826/Data20251217-134202-0">Bundeslebensmittelschlüssel 4.0</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.de">CC BY 4.0</a>, auf Kalorien und Makros gekürzt. Produkte: <a href="https://de.openfoodfacts.org">Open Food Facts</a>, ODbL. McDonald’s und Burger King: Angaben der Ketten je Portion, Stand Oktober 2026. Portionsgewichte sind Durchschnittswerte, zum Teil nach USDA FoodData Central.</small></section></div>`;
}
const goalForm = () => {
  const f = (k, l, a) => `<label>${l}<input name="${k}" ${a} value="${S.goals[k] ? String(S.goals[k]).replace('.', ',') : ''}"></label>`;
  return `<form data-form="goals">${f('kcal', 'Kalorien pro Tag (kcal)', INT + ' required')}<div class="two">${f('p', 'Eiweiß (g)', INT)}${f('c', 'Kohlenhydrate (g)', INT)}${f('f', 'Fett (g)', INT)}${f('water', 'Wasser (ml)', INT)}${f('steps', 'Schritte', INT)}${f('weight', 'Zielgewicht (kg)', DEC)}</div>
    <div class="acts"><button class="btn main">Ziele speichern</button></div></form>`;
};

function render() {
  if (!S.goals.kcal) {
    $('#tabs').hidden = true;
    $('#main').innerHTML = `<header class="band"><h1>TrackFit</h1><p>Lege deine Tagesziele fest. Nur die Kalorien sind Pflicht, alles lässt sich später ändern.</p></header>
      <div class="wrap"><section>${goalForm()}</section><section><button class="link" data-act="import">Sicherung wiederherstellen</button><input id="file" type="file" accept=".json,application/json" hidden></section></div>`;
    return;
  }
  gym.sync();
  $('#tabs').hidden = tab === 'gym' && gym.busy();
  $('#main').innerHTML = { today: viewToday, gym: gym.html, weight: viewWeight, more: viewMore }[tab]();
  for (const b of document.querySelectorAll('#tabs button')) b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  drawChart();
  if (tab === 'gym') gym.after();
}

// ---------- Dialoge ----------
let stopCamera = () => {}, view = 0, meal = 0, hits = [], online = [], picked, entryId;
function sheet(title, html, tall) {
  stopCamera();
  view++;
  const s = $('#sheet');
  document.body.append($('#toast'));
  s.className = tall ? 'tall' : '';
  s.innerHTML = `<div class="head"><h2 id="sheet-title" tabindex="-1" autofocus>${esc(title)}</h2><button class="link" data-act="close">Schließen</button></div>${html}`;
  if (!s.open) s.showModal();
  s.scrollTop = 0;
}
$('#sheet').addEventListener('close', () => { stopCamera(); view++; document.body.append($('#toast')); });

function sheetAdd() {
  online = [];
  sheet(MEALS[meal], `<form class="search" data-form="search"><input id="q" type="search" enterkeyhint="search" placeholder="Lebensmittel suchen" aria-label="Lebensmittel suchen" autocomplete="off"></form>
    <div class="acts" style="margin-top:0"><button class="btn main" data-act="scan">Barcode scannen</button><button class="btn" data-act="quick">Schnelleingabe</button><button class="btn" data-act="newFood">Selbst anlegen</button></div><div id="hits"></div>`, true);
  loadFoods();
  $('#q').oninput = () => { view++; online = []; showHits(); };
  showHits();
}
// Lädt nach dem ersten Bild, damit die App sofort startet
let foods = [];
const key = x => x.key ||= `${x.name} ${x.name.replace(/\s/g, '')}`.toLowerCase();
async function loadFoods() {
  if (foods.length) return;
  try {
    const r = await fetch('foods.txt');
    if (!r.ok) throw Error(r.status);
    foods = (await r.text()).split('\n').map(l => { const [cat, name, kcal, p, c, f] = l.split('|'); return { cat, name, kcal: +kcal, p: +p, c: +c, f: +f, g: 100 }; });
    if ($('#q')?.value) showHits();
  } catch { } // ohne Netz beim allerersten Start: nächster Versuch beim Öffnen der Suche
}
function showHits(note = '') {
  const q = $('#q').value.trim().toLowerCase(), words = q.split(/\s+/), seen = new Set();
  // "Tomaten" soll auch "Tomate roh" finden
  const has = (k, w) => k.includes(w) || (w.length > 4 && /n$/.test(w) && k.includes(w.replace(/e?n$/, '')));
  const match = x => { const k = x.key || `${x.name} ${x.name.replace(/\s/g, '')}`.toLowerCase(); return words.every(w => has(k, w)); };
  const rank = x => { const k = key(x), w = words[0].replace(/(?<=.{4})e?n$/, ''); return (k.startsWith(w) ? 0 : k.includes(' ' + w) ? 100 : 200) + (/ roh$/.test(x.name) ? 0 : 5) + x.name.length; };
  const fresh = x => { const k = `${x.name}|${x.kcal}`; return !seen.has(k) && seen.add(k); };
  const recent = Object.keys(S.days).sort().reverse().slice(0, 60).flatMap(k => S.days[k].food.filter(x => !x.id.startsWith('gym-') && x.name !== QUICK).reverse());
  const groups = [
    ['Eigene Mahlzeiten', S.meals.filter(match)],
    ['Zuletzt gegessen', recent.filter(match).filter(fresh).slice(0, q ? 5 : 20)],
    ['Eigene Lebensmittel', S.foods.filter(match).filter(fresh)],
    ['Produkte', online.filter(fresh)],
    ['Lebensmittel', q ? [...basics.filter(match).slice(0, 8), ...foods.filter(x => match(x) && !basics.some(b => b.name === x.name)).sort((a, b) => rank(a) - rank(b)).slice(0, 40)].filter(fresh) : []],
  ];
  // Nur die Kette gesucht ("mecces"): Reihenfolge der Karte behalten, Burger zuerst
  const chain = q && fastfood.filter(match), named = chain && chain.some(x => words.every(w => has(x.name.split(', ')[0].toLowerCase(), w)));
  // Einfache Lebensmittel wie "Banane" stehen vor dem Milchshake
  if (q) groups.splice(basics.some(match) ? groups.length : groups.length - 1, 0, ['McDonald’s und Burger King', (named ? chain.sort((a, b) => rank(a) - rank(b)) : chain).filter(fresh)]);
  hits = groups.flatMap(g => g[1]);
  let i = 0;
  const more = q && !online.length ? `<div class="acts"><button class="btn" data-act="online">„${esc(q)}“ in Packungen suchen</button></div>` : '';
  $('#hits').innerHTML = (note ? `<p class="dim" style="padding:14px 0" role="status">${note}</p>` : more)
    + groups.filter(g => g[1].length).map(([t, a]) => `<h3>${t}</h3>${a.map(x => `<button class="row" data-act="pick" data-i="${i++}"><span>${esc(x.name)}<small>${x.items ? x.items.length + ' Zutaten, sofort eintragen' : `${fmt(x.kcal)} kcal pro ${x.por ? 'Portion' : '100 g'}`}</small></span>${x.items ? `<b>${fmt(total(x.items).kcal)} kcal</b>` : ''}</button>`).join('')}`).join('')
    + (!q && !hits.length ? '<p class="dim" style="padding:20px 0">Tippe einen Namen ein oder scanne eine Packung. Was du einträgst, erscheint beim nächsten Mal hier.</p>' : '');
}
async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok && r.status !== 404) throw Error(r.status);
  return r.json();
}
async function searchOnline() {
  // Sonderzeichen sind in der Suche von Open Food Facts Steuerzeichen
  const q = $('#q').value.replace(/[^\p{L}\p{N}%, ]/gu, ' ').trim();
  if (!q) return;
  $('#q').blur();
  const v = ++view;
  online = [];
  showHits('Suche läuft …');
  try {
    const get = extra => getJson('https://search.openfoodfacts.org/search?' + new URLSearchParams({ q: q + extra, langs: 'de', page_size: 25, fields: OFF_FIELDS }));
    let r = await get(' countries:"en:germany"');
    if (!r.hits?.length) r = await get('');
    if (v !== view) return;
    online = (r.hits || []).map(fromOff).filter(x => x.name && x.kcal != null);
    showHits(online.length ? '' : 'Kein Produkt gefunden. Du kannst es selbst anlegen.');
  } catch { if (v === view) showHits('Die Produktsuche ist gerade nicht erreichbar. Prüfe deine Internetverbindung.'); }
}

function sheetAmount(x, id) {
  const known = x.por ? [{ unit: 'Portion', g: 100, std: true }] : portions(x), sizes = x.piece && !known.some(p => p.g === x.piece) ? [{ unit: x.unit || 'Stück', g: x.piece }, ...known] : known;
  // Schon einmal gewählt: dieselbe Größe. Sonst die Angabe der Packung (z. B. Scheibe), dann der übliche Wert.
  const size = x.pcs === false ? null : x.pcs || (x.piece && x.unit !== 'Portion') ? sizes.find(p => p.g === x.piece) : known.find(p => p.std) || sizes[0];
  picked = { ...x, sizes, pcs: !!size, g: x.pcs == null && size ? size.g : x.g || 100, ...(size && { piece: size.g, unit: size.unit }) }; entryId = id;
  sheet(x.name, `${x.por ? '<p class="dim">Werte für eine ganze Portion</p>' : `<div class="chips" role="group" aria-label="Größe">${sizes.map((p, i) => `<button data-act="size" data-i="${i}">${esc(p.unit)}<small>${fmt(p.g, 1)} g</small></button>`).join('')}<button data-act="size" data-i="-1">Gramm<small>frei</small></button></div>`}
    <form data-form="amount"><div id="fields"></div><div id="sum"></div><div class="acts">${id ? '<button type="button" class="btn" data-act="delEntry">Löschen</button>' : ''}<button class="btn main">${id ? 'Speichern' : 'Eintragen'}</button></div></form>
    ${id || x.por ? '' : '<div class="acts"><button class="link" data-act="fix">Nährwerte oder Stückgewicht anpassen</button></div>'}`);
  amountFields();
}
function amountFields() {
  const { sizes, pcs, piece, unit, g } = picked, val = n => String(Math.round(n * 100) / 100).replace('.', ',');
  for (const b of document.querySelectorAll('#sheet .chips button')) { const p = sizes[b.dataset.i]; b.setAttribute('aria-pressed', p ? pcs && p.g === piece && p.unit === unit : !pcs); }
  $('#fields').innerHTML = pcs
    ? `<div class="step"><button type="button" data-act="count" data-n="-1" aria-label="Weniger">−</button><input name="n" required ${DEC} value="${val(g / piece)}" aria-label="Anzahl"><button type="button" data-act="count" data-n="1" aria-label="Mehr">+</button></div>`
    : `<label>Menge in g oder ml<input name="g" required ${DEC} value="${val(g)}"></label>`;
  const show = () => {
    const n = num($('#fields input').value) || 0;
    picked.g = picked.pcs ? n * picked.piece : n;
    const t = total([picked]);
    $('#sum').innerHTML = `<div class="big">${fmt(t.kcal)} <span>kcal${picked.pcs && !picked.por ? ` aus ${fmt(picked.g, 1)} g` : ''}</span></div><p class="dim">${fmt(t.p, 1)} g Eiweiß, ${fmt(t.c, 1)} g Kohlenhydrate, ${fmt(t.f, 1)} g Fett</p>`;
  };
  $('#fields').oninput = show;
  show();
  // Die Tastatur soll nur aufgehen, wenn wirklich getippt werden muss
  if (!pcs) { $('#fields input').focus(); $('#fields input').select(); }
}
// Nur kcal oder Makros eintippen, ohne ein Lebensmittel zu suchen
const QUICK = 'Schnelleintrag';
function sheetQuick(x) {
  entryId = x?.id;
  const k = x ? x.g / 100 : 1, f = (n, l) => `<label>${l}<input name="${n}" ${DEC} value="${x && x[n] ? String(Math.round(x[n] * k * 10) / 10).replace('.', ',') : ''}"></label>`;
  sheet('Schnelleingabe', `<form data-form="quick">${f('kcal', 'Kalorien (kcal)')}<div class="two">${f('p', 'Eiweiß (g)')}${f('c', 'Kohlenhydrate (g)')}</div><div class="two">${f('f', 'Fett (g)')}<label>Name (optional)<input name="name" maxlength="80" autocomplete="off" placeholder="z. B. Pizza" value="${x && x.name !== QUICK ? esc(x.name) : ''}"></label></div>
    <p class="dim" id="quick-note" style="margin-top:14px"></p><div class="acts">${x ? '<button type="button" class="btn" data-act="delEntry">Löschen</button>' : ''}<button class="btn main">${x ? 'Speichern' : 'Eintragen'}</button></div></form>`);
  const form = $('#sheet form'), note = () => {
    const kcal = macroKcal(Object.fromEntries(new FormData(form)));
    $('#quick-note').textContent = !form.kcal.value && kcal ? `Aus deinen Makros berechnet: ${fmt(kcal)} kcal` : 'Kalorien oder Makros reichen. Fehlen die Kalorien, rechnet die App sie aus.';
  };
  form.oninput = note;
  note();
  if (!x) form.kcal.focus();
}
const macroKcal = f => Math.round((num(f.p) || 0) * 4 + (num(f.c) || 0) * 4 + (num(f.f) || 0) * 9);
function sheetFood(x = {}, note = '') {
  picked = x;
  const f = (k, l, a) => `<label>${l}<input name="${k}" ${a} value="${x[k] == null ? '' : esc(String(x[k]).replace('.', ','))}"></label>`;
  sheet('Eigenes Lebensmittel', `${note ? `<p class="dim">${note}</p>` : ''}<form data-form="food">${f('name', 'Name', 'required maxlength="80" autocomplete="off"')}<h3>Nährwerte pro 100 g oder ml</h3>
    <div class="two">${f('kcal', 'Kalorien (kcal)', DEC + ' required')}${f('p', 'Eiweiß (g)', DEC)}${f('c', 'Kohlenhydrate (g)', DEC)}${f('f', 'Fett (g)', DEC)}</div>${f('piece', 'Gewicht pro Stück oder Scheibe in g (optional)', DEC)}<div class="acts"><button class="btn main">Speichern und Menge wählen</button></div></form>`);
}

let zxing;
const loadZxing = () => zxing ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), {
  src: 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js', integrity: 'sha256-18yPad1wvc86wAya5XK/KsufQTK6N5xy34QuTbkYZS0=', crossOrigin: 'anonymous',
  onload: () => ok(window.ZXing), onerror: () => { zxing = null; no(Error('Scanner')); },
})));
async function sheetScan() {
  sheet('Barcode scannen', `<video playsinline muted></video><p class="dim" id="scan-note" role="status">Kamera startet …</p>
    <form data-form="code"><label>Oder Nummer eintippen<input name="code" required inputmode="numeric" pattern="[0-9]{8,14}" title="8 bis 14 Ziffern" autocomplete="off"></label><div class="acts"><button class="btn">Produkt suchen</button></div></form>`);
  const v = view;
  try {
    const Z = await loadZxing();
    if (v !== view) return;
    const F = Z.BarcodeFormat, reader = new Z.MultiFormatReader(), video = $('#sheet video');
    reader.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E]], [Z.DecodeHintType.TRY_HARDER, true]]));
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
    const stop = () => stream.getTracks().forEach(t => t.stop());
    if (v !== view) return stop();
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    const timer = setInterval(() => {
      if (!video.videoWidth) return;
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      let code;
      try { code = reader.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)))).getText(); } catch { return; } // kein Code im Bild
      lookup(code);
    }, 200);
    stopCamera = () => { clearInterval(timer); stop(); stopCamera = () => {}; };
    video.srcObject = stream;
    await video.play();
    if (v !== view) return;
    $('#scan-note').textContent = 'Halte den Strichcode ruhig ins Bild.';
  } catch {
    if (v !== view) return;
    stopCamera();
    $('#scan-note').textContent = 'Kamera oder Scanner nicht verfügbar. Erlaube den Kamerazugriff und prüfe deine Internetverbindung, oder tippe die Nummer ein.';
  }
}
async function lookup(code) {
  stopCamera();
  const own = S.foods.find(f => f.code === code);
  if (own) return sheetAmount(own);
  const v = ++view;
  $('#scan-note').textContent = `Suche ${code} …`;
  try {
    const r = await getJson(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
    if (v !== view) return;
    const x = r.product ? { ...fromOff(r.product), code } : { code };
    x.name && x.kcal != null ? sheetAmount(x) : sheetFood(x, 'Zu diesem Barcode fehlen Angaben. Trage sie einmal von der Packung ein, beim nächsten Scan sind sie da.');
  } catch { if (v === view) $('#scan-note').textContent = 'Produkt konnte nicht geladen werden. Prüfe deine Internetverbindung und versuche es erneut.'; }
}

// ---------- Aktionen ----------
const ask = (title, form, fields, btn = 'Speichern') => { sheet(title, `<form data-form="${form}">${fields}<div class="acts"><button class="btn main">${btn}</button></div></form>`); $('#sheet input').focus(); };
const close = () => $('#sheet').close();
const without = (a, id) => a.filter(x => x.id !== id);
const okKg = v => v >= 20 && v <= 400;
async function sendFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt.'); return false; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
const setSteps = n => mutate(() => { edit(day).steps = n; }, 'Schritte gespeichert');

const acts = {
  ...gym.acts,
  tab: d => { tab = d.tab; if (tab === 'gym') gym.home(); render(); scrollTo(0, 0); },
  day: d => { day = shiftDay(day, +d.n); render(); },
  range: d => { range = +d.n; render(); },
  fold: d => {
    const i = +d.meal, open = !unfolded.has(i), b = $(`[data-act=fold][data-meal="${i}"]`);
    unfolded[open ? 'add' : 'delete'](i);
    // Nicht neu zeichnen, sonst fehlt die Bewegung beim Auf- und Zuklappen
    b.closest('.meal').classList.toggle('open', open);
    b.setAttribute('aria-expanded', open);
  },
  close,
  undo: () => { S = JSON.parse(undoState); try { save(); } catch { return toast('Rückgängig hat nicht geklappt.'); } render(); $('#toast').replaceChildren(); },
  add: d => { meal = +d.meal; sheetAdd(); },
  online: searchOnline,
  scan: sheetScan,
  quick: () => sheetQuick(),
  newFood: () => sheetFood({ name: $('#q').value.trim() }),
  fix: () => sheetFood(picked),
  pick: d => {
    const x = hits[d.i];
    if (!x.items) return sheetAmount(x);
    close();
    mutate(() => edit(day).food.push(...x.items.map(i => ({ ...i, id: uid(), meal }))), `${x.name} eingetragen`);
  },
  entry: d => { const x = dayOf(day).food.find(f => f.id === d.id); meal = x.meal; x.quick ? sheetQuick(x) : sheetAmount(x, x.id); },
  size: d => {
    const p = picked.sizes[d.i], n = picked.pcs && picked.g ? picked.g / picked.piece : 1;
    Object.assign(picked, p ? { pcs: true, piece: p.g, unit: p.unit, g: n * p.g } : { pcs: false, g: picked.g || 100 });
    amountFields();
  },
  count: d => {
    const n = picked.g / picked.piece;
    picked.g = picked.piece * (+d.n > 0 ? (n < 1 ? 1 : n + 1) : n > 1 ? Math.max(.5, n - 1) : .5);
    amountFields();
    $(`#fields [data-n="${d.n}"]`).focus();
  },
  delEntry: () => { close(); mutate(() => { edit(day).food = without(edit(day).food, entryId); }, 'Eintrag gelöscht'); },
  saveMeal: d => { meal = +d.meal; ask('Eigene Mahlzeit', 'meal', '<label>Name<input name="name" required maxlength="80" autocomplete="off" placeholder="z. B. Mein Müsli"></label>'); },
  water: d => mutate(() => { edit(day).water = Math.max(0, dayOf(day).water + +d.n); }),
  steps: () => ask('Schritte', 'steps', `<label>Schritte an diesem Tag<input name="steps" required ${INT} value="${dayOf(day).steps || ''}"></label>`),
  km: () => ask('Laufen', 'km', `<label>Gelaufene Kilometer<input name="km" ${DEC} value="${String(dayOf(day).km || '').replace('.', ',')}"></label><p class="dim" style="margin-top:12px">Zum Löschen das Feld leeren.</p>`),
  update: () => update(true),
  sport: () => ask('Training', 'sport', `<label>Art des Trainings<input name="name" required maxlength="80" autocomplete="off" placeholder="z. B. Push, Beine, Laufen"></label><label>Verbrannte Kalorien (optional)<input name="kcal" ${INT}></label>`),
  delSport: d => mutate(() => { edit(day).sport = without(edit(day).sport, d.id); }, 'Training gelöscht'),
  delWeight: d => mutate(() => { delete S.weights[d.id]; }, 'Gewicht gelöscht'),
  delSaved: d => mutate(() => { S[d.kind] = without(S[d.kind], d.id); }, 'Gelöscht'),
  import: () => $('#file').click(),
  export: async () => {
    const file = new File([JSON.stringify({ ...S, backup: today })], `trackfit-${today}.json`, { type: 'application/json' });
    if (await sendFile(file)) mutate(() => { S.backup = today; });
  },
};
const forms = {
  ...gym.forms,
  goals: f => { const first = !S.goals.kcal; if (!+f.kcal) return toast('Bitte ein Kalorienziel über 0 eingeben.'); mutate(() => { for (const k in S.goals) S.goals[k] = num(f[k]) || 0; }, first ? '' : 'Ziele gespeichert'); scrollTo(0, 0); },
  search: searchOnline,
  code: f => lookup(f.code),
  amount: () => {
    const { name, kcal, p, c, f, code, cat, g, piece, pcs, unit, por } = picked, amount = { g, pcs, ...(piece && { piece }), ...(unit && { unit }) };
    if (!g) return toast('Bitte eine Menge über 0 eingeben.');
    close();
    if (entryId) return mutate(() => { Object.assign(edit(day).food.find(x => x.id === entryId), amount); }, 'Menge geändert');
    mutate(() => edit(day).food.push({ id: uid(), name, kcal, p, c, f, ...amount, meal, ...(code && { code }), ...(cat && { cat }), ...(por && { por }) }), `${name} eingetragen`);
  },
  quick: f => {
    const kcal = num(f.kcal) || macroKcal(f);
    if (!kcal) return toast('Bitte Kalorien oder Makros eingeben.');
    const x = { name: f.name.trim() || QUICK, kcal, p: num(f.p) || 0, c: num(f.c) || 0, f: num(f.f) || 0, g: 100, piece: 100, pcs: true, unit: 'Portion', por: true, quick: true };
    close();
    if (entryId) return mutate(() => { Object.assign(edit(day).food.find(o => o.id === entryId), x); }, 'Eintrag geändert');
    mutate(() => edit(day).food.push({ id: uid(), ...x, meal }), `${fmt(kcal)} kcal eingetragen`);
  },
  food: f => {
    const x = { id: uid(), name: f.name.trim(), kcal: num(f.kcal), p: num(f.p) || 0, c: num(f.c) || 0, f: num(f.f) || 0, g: 100, ...(num(f.piece) && { piece: num(f.piece), g: num(f.piece), pcs: true, unit: num(f.piece) === picked.piece && picked.unit || 'Stück' }), ...(picked.code && { code: picked.code }), ...(picked.cat && { cat: picked.cat }) };
    if (mutate(() => { S.foods = S.foods.filter(o => x.code ? o.code !== x.code : o.name !== x.name || o.code).concat(x); })) sheetAmount(x);
  },
  meal: f => { close(); mutate(() => S.meals.push({ id: uid(), name: f.name.trim(), items: dayOf(day).food.filter(x => x.meal === meal).map(({ meal: _, ...x }) => x) }), 'Mahlzeit gespeichert'); },
  steps: f => { if ($('#sheet').open) close(); setSteps(+f.steps); },
  km: f => {
    const n = num(f.km) || 0;
    if (n > 200) return toast('Bitte die Kilometer prüfen.');
    if ($('#sheet').open) close();
    mutate(() => { edit(day).km = n; }, n ? `Stark! ${fmt(n * KM)} kcal erlaufen` : 'Lauf gelöscht');
  },
  sport: f => { close(); mutate(() => edit(day).sport.push({ id: uid(), name: f.name.trim(), kcal: +f.kcal }), 'Training eingetragen'); },
  weight: f => { const v = num(f.kg); okKg(v) ? mutate(() => { S.weights[f.date] = v; }, 'Gewicht gespeichert') : toast('Bitte ein Gewicht zwischen 20 und 400 kg eingeben.'); },
};
addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) acts[b.dataset.act](b.dataset);
  else if (e.target === $('#sheet') && e.clientY < $('#sheet').getBoundingClientRect().top) close();
});
addEventListener('submit', e => { e.preventDefault(); forms[e.target.dataset.form](Object.fromEntries(new FormData(e.target))); });
addEventListener('change', async e => {
  if (e.target.id !== 'file' || !e.target.files[0]) return;
  const file = e.target.files[0];
  e.target.value = '';
  let next;
  try { next = clean(JSON.parse(await file.text())); } catch { return toast('Diese Datei ist keine gültige TrackFit-Sicherung.'); }
  if (Object.keys(S.days).length && !confirm('Alle aktuellen Einträge durch die Sicherung ersetzen?')) return;
  // Eine Sicherung ohne Ziele soll schon eingetragene Ziele nicht löschen
  if (!next.goals.kcal) next.goals = S.goals;
  mutate(() => { S = next; }, 'Sicherung wiederhergestellt');
});
// Zweites Fenster derselben App: dessen Stand übernehmen, statt ihn später zu überschreiben
addEventListener('storage', e => { if (e.key === KEY) { S = load(); render(); } });
// Die App bleibt auf dem iPhone oft über Nacht offen
document.addEventListener('visibilitychange', () => {
  const now = dayKey();
  if (document.hidden) return stopCamera();
  update();
  if (now === today) return;
  if (day === today) day = now;
  today = now;
  render();
});
addEventListener('resize', () => { drawChart(); if (tab === 'gym' && !gym.busy()) gym.after(); });

render();
if (S.goals.kcal && gym.resumable()) { tab = 'gym'; gym.resume(); }
if (localStorage.getItem(KEY + '-defekt') && !S.goals.kcal) toast('Gespeicherte Daten waren unlesbar. Bitte eine Sicherung wiederherstellen.');
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

// Lädt eine neue Version vollständig, legt sie in den Zwischenspeicher und startet die App damit neu
async function update(byHand) {
  try {
    const get = async f => { const r = await fetch(`${f}?neu=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw Error(f); return r; };
    const latest = (await (await get('version.txt')).text()).trim();
    if (latest === VERSION) return byHand && toast('Du hast die neueste Version.');
    if (!byHand && sessionStorage.getItem('update') === latest) return; // nur ein Versuch je Start
    const files = ['./', 'app.js', 'logic.js', 'basics.js', 'fastfood.js', 'portions.js', 'gym.js', 'foods.txt', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
    const got = await Promise.all(files.map(get)), cache = await caches.open('trackfit');
    await Promise.all(files.map((f, i) => cache.put(new URL(f, location.href.split(/[?#]/)[0]).href, got[i])));
    sessionStorage.setItem('update', latest);
    // Nie mitten in einer Eingabe neu laden, dann gilt die neue Version ab dem nächsten Start
    if (byHand || (!(tab === 'gym' && gym.busy()) && !$('#sheet').open && !document.activeElement?.matches('input'))) location.reload();
  } catch { if (byHand) toast('Aktualisieren hat nicht geklappt. Prüfe deine Internetverbindung.'); }
}
update();
loadFoods();
