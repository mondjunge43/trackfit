// Bereich "Training": Pläne, Satz-Ring, Pausentimer und Verlauf. Die Daten liegen in S.gym und damit auch in der Sicherung.
import { uid, esc, num, toDate, shiftDay, repLevel, gymSets, gymSeries, gymDone, hasReps } from './logic.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const LEAD = 5, GRAB = 5; // Dead Hang: Sekunden zum Anhängen und zum Loslassen, bevor gestoppt wird
const PAUSE = 150, TIMER = 'trackeat-pause', SOUND = 'trackeat-ton', TARGETS = [8, 10, 12, 15, 20];
const val = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
const de = (n, d = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: d });
const short = k => k ? toDate(k).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : 'Start';
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PLAY = '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', HOLD = '<path d="M9 5.500v13M15 5.500v13" stroke-width="3"/>', SKIP = '<path d="M5 5l10 7-10 7z" fill="currentColor"/><path d="M19 5.500v13" stroke-width="2.500"/>';
const VOICE = '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/>';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } };

// app: Verbindung zur Haupt-App (S, today, save, mutate, render, sheet, close, toast, sendFile)
export function createGym(app) {
  let view = 'list', plan = null, id = '', editId = '', exId = '', chosen = '', range = 0, manual = '', active = '';
  let hang = { state: 'off' }, awake;
  let timer = { state: 'ready', left: PAUSE, end: 0 }, tick = 0, audio, sound = read(SOUND) !== false;
  const G = () => app.S.gym, plans = () => G().plans, session = () => G().sessions[id];
  const busy = () => view === 'train';
  const sets = p => p.exercises.reduce((n, x) => n + x.sets, 0);
  const lastOf = p => gymDone(G(), app.today).filter(s => s.plan === p.id && s.date).at(-1)?.date;

  // ---------- Übersicht ----------
  function viewList() {
    const last = gymDone(G(), app.today).filter(s => s.date).at(-1);
    return `<header class="band"><h1>Training</h1><p>${last ? `Zuletzt ${esc(last.planName)} am ${short(last.date)}` : 'Wähle einen Plan und leg los.'}</p></header><div class="wrap">
    <section class="meals"><h2>Deine Pläne</h2>${plans().map(p => {
      const d = lastOf(p);
      return `<div class="meal"><button class="fold go" data-act="gymOpen" data-id="${esc(p.id)}"><span>${esc(p.name)}<small>${p.exercises.length} Übungen, ${sets(p)} Sätze</small><small>${d ? `Zuletzt am ${short(d)}` : 'Noch kein Training'}</small></span><i class="chev"></i></button></div>`;
    }).join('') || '<p class="dim">Noch keine Pläne. Lege unten einen an oder stelle deine Sicherung wieder her.</p>'}</section>
    <section><div class="acts" style="margin-top:0"><button class="btn" data-act="gymHist">Verlauf</button><button class="btn" data-act="gymEdit">Pläne bearbeiten</button></div></section></div>`;
  }
  const top = (title, sub, right = '<span style="width:44px"></span>') => `<header class="band slim"><div class="days"><button data-act="gymBack" aria-label="Zurück">‹</button><h1>${title}</h1>${right}</div>${sub ? `<p>${sub}</p>` : ''}</header>`;

  // ---------- Training ----------
  // Gleicht die Einträge von heute mit dem Plan ab: neue Sätze dazu, leere überzählige weg
  function ensure() {
    const s = session();
    for (const x of plan.exercises) {
      const e = s.entries[x.id] ||= { sets: [] };
      e.name = x.name; e.target = x.target;
      while (e.sets.length < x.sets) e.sets.push({ w: x.weights[e.sets.length] ?? x.weights.at(-1) ?? null, r: null });
      if (e.sets.slice(x.sets).every(y => y.r == null)) e.sets.length = x.sets;
    }
  }
  const entry = x => session().entries[x.id];
  const all = () => plan.exercises.flatMap(x => entry(x).sets);
  const green = x => entry(x).sets.length > 0 && entry(x).sets.every(s => repLevel(s.r, x.target) === 'g');
  function open(pid) {
    plan = plans().find(p => p.id === pid);
    if (!plan) return;
    id = `${plan.id}_${app.today}`;
    G().sessions[id] ||= { plan: plan.id, planName: plan.name, date: app.today, entries: {} };
    session().planName = plan.name;
    ensure();
    view = 'train'; manual = active = '';
    const t = read(TIMER);
    timer = t?.id === id && t.state !== 'ready' ? t : { state: 'ready', left: PAUSE, end: 0 };
    keep();
    app.render(); scrollTo(0, 0);
  }
  function viewTrain() {
    const before = gymDone(G(), app.today).filter(s => s.plan === plan.id && s.id !== id).at(-1);
    let block = '';
    const cards = plan.exercises.map(x => {
      const head = (x.block || '') !== block ? (block = x.block || '') && `<h3 class="block">${esc(block)}</h3>` : '';
      return `${head}<section class="ex" data-x="${esc(x.id)}"><div class="head"><h2>${esc(x.name)}</h2><small>Ziel ${x.target} Wdh.</small></div>
      <div class="sets" style="--n:${entry(x).sets.length}"><div class="cap" aria-hidden="true"><i></i><small>kg</small><small>Wdh.</small></div>${entry(x).sets.map((s, i) => `<div><small>Satz ${i + 1}</small>
        <input class="w" data-i="${i}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${val(s.w)}" placeholder="–" aria-label="Gewicht in kg, Satz ${i + 1}">
        <input class="r" data-i="${i}" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${s.r ?? ''}" placeholder="${before?.entries[x.id]?.sets[i]?.r ?? '–'}" aria-label="Wiederholungen, Satz ${i + 1}"></div>`).join('')}</div><div class="up"></div></section>`;
    }).join('');
    const n = all().length, step = 360 / Math.max(1, n), gap = Math.min(5, step * .3);
    const arc = i => { const p = a => [100 + 86 * Math.sin(a * Math.PI / 180), 100 - 86 * Math.cos(a * Math.PI / 180)].map(v => v.toFixed(2)).join(' '); const a = i * step + gap / 2, b = (i + 1) * step - gap / 2; return `d="M${p(a)}A86 86 0 ${b - a > 180 ? 1 : 0} 1 ${p(b)}" pathLength="1"`; };
    const shade = i => { const f = n > 1 ? i / (n - 1) : 1; return `rgb(${[[143, 255], [0, 50], [19, 70]].map(([a, b]) => Math.round(a + (b - a) * f)).join()})`; };
    return `${top(esc(plan.name), '', `<button data-act="gymSound" aria-label="Ton" aria-pressed="${sound}"></button>`)}<div class="wrap training">
    ${cards || '<section><p class="dim">Dieser Plan hat noch keine Übungen.</p></section>'}
    <section id="gym-hang"><h2>Dead Hang</h2><div class="hang-info"></div><div class="acts"><button class="btn" data-act="hangStart">Start</button></div></section>
    <button class="btn" id="gym-end" data-act="gymEnd">Training beenden</button></div>
    <footer class="dock"><div><button data-act="gymSkip" aria-label="Pause überspringen">${svg(SKIP)}</button>
      <div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<path class="track" ${arc(i)}/><path class="seg-fill" ${arc(i)} style="stroke:${shade(i)}"/>`).join('')}
        <circle class="t-track" cx="100" cy="100" r="66"/><circle class="t-fill" cx="100" cy="100" r="66" pathLength="100" transform="rotate(-90 100 100)"/><circle class="pearl" cx="100" cy="34" r="5"/></svg>
        <div class="mid" role="timer"><b></b><span></span></div></div>
      <button data-act="gymPlay"></button></div></footer>
    <div class="hang" role="dialog" aria-label="Dead Hang" hidden></div>`;
  }
  function paintEx(x) {
    const box = $$('.ex').find(c => c.dataset.x === x.id), e = entry(x);
    if (!box) return;
    box.querySelectorAll('.w').forEach((w, i) => { w.dataset.level = repLevel(e.sets[i].r, x.target); });
    const won = green(x), w = x.weights.filter(v => v != null);
    box.querySelector('.up').innerHTML = !won ? '' : e.bumped == null
      ? `<p>Alle Sätze geschafft. Nächstes Mal mehr Gewicht?</p><div class="chips">${[1, 2.5, 5].map(n => `<button data-act="gymUp" data-id="${esc(x.id)}" data-n="${n}">+ ${val(n)} kg</button>`).join('')}<button data-act="gymUp" data-id="${esc(x.id)}" data-n="0">Noch nicht</button></div>`
      : e.bumped > 0 ? `<p>Stark! Nächstes Mal ${Math.min(...w) === Math.max(...w) ? val(w[0]) : `${val(Math.min(...w))} bis ${val(Math.max(...w))}`} kg.</p>` : '';
  }
  function mark(scroll) {
    const free = x => entry(x).sets.some(s => s.r == null), a = plan.exercises.find(x => x.id === manual && free(x)) || plan.exercises.find(free), next = a?.id || '';
    for (const c of $$('.ex')) {
      c.classList.toggle('now', c.dataset.x === next);
      if (scroll && next !== active && c.dataset.x === next) c.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    active = next;
  }
  function paintDial() {
    if (!$('.ring')) return;
    const list = all(), done = list.filter(s => s.r != null).length, full = list.length > 0 && done === list.length, part = timer.left / PAUSE, a = part * 2 * Math.PI;
    $$('.seg-fill').forEach((p, i) => p.classList.toggle('on', i < done));
    $('.ring').classList.toggle('full', full);
    $('.ring').classList.toggle('over', timer.state === 'zero');
    $('.t-fill').style.strokeDasharray = `${part * 100} 200`;
    $('.t-fill').style.opacity = part ? 1 : 0;
    $('.pearl').setAttribute('cx', 100 + 66 * Math.sin(a)); $('.pearl').setAttribute('cy', 100 - 66 * Math.cos(a));
    $('.mid b').textContent = `${Math.floor(timer.left / 60)}:${String(timer.left % 60).padStart(2, '0')}`;
    $('.mid span').textContent = full ? 'Geschafft' : timer.state === 'zero' ? 'Weiter' : `${done} von ${list.length}`;
    const b = $('[data-act=gymPlay]'), run = timer.state === 'run';
    if (b.dataset.run !== String(run)) { b.dataset.run = run; b.innerHTML = svg(run ? HOLD : PLAY); b.setAttribute('aria-label', run ? 'Pause anhalten' : 'Pause starten'); }
    $('[data-act=hangStart]').classList.toggle('main', full && !hungToday());
    $('#gym-end').classList.toggle('main', full && hungToday());
  }
  function paintSound() {
    const b = $('[data-act=gymSound]');
    b.innerHTML = svg(VOICE + (sound ? '<path d="M15.500 9.500c1.300 1.500 1.300 3.500 0 5M18 7c2.700 3 2.700 7 0 10"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'));
    b.setAttribute('aria-pressed', sound);
  }
  // Das Ende steht als Uhrzeit fest, damit die Pause weiterläuft, wenn das iPhone die App im Hintergrund schließt
  const keep = () => write(TIMER, busy() ? { ...timer, id, plan: plan.id } : null);
  const reset = () => { timer = { state: 'ready', left: PAUSE, end: 0 }; keep(); paintDial(); };
  const start = (left = PAUSE) => { timer = { state: 'run', left, end: Date.now() + left * 1000 }; keep(); paintDial(); };
  function step() {
    if (!busy() || timer.state !== 'run') return;
    const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
    if (left === timer.left) return;
    timer.left = left;
    if (!left) { timer.state = 'zero'; keep(); if (Date.now() - timer.end < 5000) beep(); }
    paintDial();
  }
  function beep(tones = [[0, 880], [.35, 880], [.7, 1320]]) {
    try { navigator.vibrate?.(tones.length > 1 ? [300, 150, 300] : 120); } catch { }
    if (!sound || !audio) return;
    try {
      for (const [d, f] of tones) {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
        o.frequency.value = f; o.connect(g).connect(audio.destination);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .25);
        o.start(t); o.stop(t + .3);
      }
    } catch { }
  }
  // Das iPhone erlaubt Ton erst nach einem Tipp
  addEventListener('pointerdown', () => {
    if (!busy() || !sound) return;
    try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); } catch { }
  }, true);

  // Tippen im Training speichert sofort, ohne die Seite neu zu zeichnen
  function store() {
    const s = session(), day = app.S.days[s.date], sid = 'gym-' + s.plan, had = day?.sport.find(x => x.id === sid);
    // Erscheint so auch unter "Heute"
    if (hasReps(s)) { if (!had) app.edit(s.date).sport.push({ id: sid, name: s.planName, kcal: 0 }); } else if (had) day.sport = day.sport.filter(x => x !== had);
    try { app.save(); $('#toast').replaceChildren(); } catch { app.toast('Nicht gespeichert: Der Speicher ist voll oder gesperrt.'); }
  }
  const field = t => { const c = busy() && t.closest?.('.ex'); return c && t.matches('.w, .r') ? { x: plan.exercises.find(x => x.id === c.dataset.x), i: +t.dataset.i, reps: t.matches('.r') } : null; };
  addEventListener('focusin', e => {
    const f = field(e.target);
    if (!f) return;
    e.target.dataset.was = e.target.value;
    manual = f.x.id; mark();
  });
  addEventListener('input', e => {
    const f = field(e.target);
    if (!f) return;
    const s = entry(f.x).sets[f.i], v = num(e.target.value), ok = v >= 0 && v < 1000;
    if (f.reps) s.r = ok ? Math.round(v) : null;
    else if (ok) { s.w = v; while (f.x.weights.length <= f.i) f.x.weights.push(v); f.x.weights[f.i] = v; }
    if (f.reps) { paintEx(f.x); paintDial(); }
    store();
  });
  addEventListener('change', e => {
    const f = field(e.target);
    if (!f) return;
    const s = entry(f.x).sets[f.i], was = e.target.dataset.was;
    e.target.value = f.reps ? s.r ?? '' : val(s.w);
    e.target.dataset.was = e.target.value;
    if (!f.reps || was || s.r == null) return;
    if (all().every(x => x.r != null)) { reset(); $('#gym-hang').scrollIntoView({ block: 'center', behavior: 'smooth' }); } else { start(); mark(true); }
  });

  // ---------- Dead Hang ----------
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const bestHang = () => Math.max(0, ...G().hangs.map(h => h.s)), hungToday = () => G().hangs.some(h => h.date === app.today);
  function paintHang() {
    const b = bestHang(), now = G().hangs.filter(h => h.date === app.today).at(-1);
    $('.hang-info').innerHTML = (b ? `<div class="macros two-up"><div><small>Bestzeit</small><b>${clock(b)}</b></div><div><small>Ziel</small><b>${clock(b + 1)}</b></div></div>` : '<p class="dim">Häng dich beim ersten Mal so lange an die Stange, wie du kannst. Ab dann ist das Ziel immer 1 Sekunde mehr.</p>')
      + (now ? `<p class="ran-text">Heute ${clock(now.s)} geschafft</p>` : '');
    $('[data-act=hangStart]').textContent = now ? 'Noch einmal' : 'Start';
  }
  // Der Bildschirm soll beim Hängen nicht ausgehen
  const wake = async on => { try { if (on) awake = await navigator.wakeLock.request('screen'); else { await awake?.release(); awake = null; } } catch { } };
  function openHang() {
    const box = $('.hang'), h = hang;
    box.hidden = h.state === 'off';
    if (box.hidden) return;
    const acts = { lead: '<button class="btn" data-act="hangOff">Abbrechen</button>', run: '<button class="btn main stop" data-act="hangStop">Stopp</button>',
      done: `<div class="acts"><button class="btn" data-act="hangStart">Noch einmal</button><button class="btn main" data-act="hangOff">Fertig</button></div>${h.id ? '<button class="link" data-act="hangDrop">Zeit nicht speichern</button>' : ''}` }[h.state];
    box.innerHTML = `<h2>Dead Hang</h2><div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="h-track" cx="100" cy="100" r="88"/><circle class="h-fill" cx="100" cy="100" r="88" pathLength="100" transform="rotate(-90 100 100)"/></svg><div class="mid"><b></b><span></span></div></div><p></p><div class="hang-acts">${acts}</div>`;
    paintRun();
  }
  function paintRun() {
    const h = hang, box = $('.hang'), t = (Date.now() - h.from) / 1000, goal = h.goal;
    if (!box || box.hidden) return;
    const set = (big, small, note, part) => { box.querySelector('b').textContent = big; box.querySelector('span').textContent = small; box.querySelector('p').textContent = note; box.querySelector('.h-fill').style.strokeDasharray = `${Math.min(1, part) * 100} 200`; };
    box.classList.toggle('won', !!goal && (h.state === 'run' ? t >= goal : h.state === 'done' && h.s >= goal));
    if (h.state === 'lead') set(Math.ceil(LEAD - t), 'Anhängen', goal ? `Ziel ${clock(goal)}` : 'Gleich geht es los', 1 - t / LEAD);
    if (h.state === 'run') set(clock(Math.floor(t)), goal ? t >= goal ? 'Ziel geschafft!' : `Ziel ${clock(goal)}` : 'Halten!', 'Erst loslassen, dann stoppen. 5 Sekunden werden abgezogen.', goal ? t / goal : 1);
    if (h.state === 'done') set(clock(h.s), 'gehangen', !h.id ? 'Zu kurz, nicht gespeichert.' : !goal ? `Gespeichert. Nächstes Ziel: ${clock(h.s + 1)}` : h.s >= goal ? `Neue Bestzeit! Nächstes Ziel: ${clock(h.s + 1)}` : `Gespeichert. Es fehlten ${goal - h.s} ${goal - h.s === 1 ? 'Sekunde' : 'Sekunden'} zum Ziel.`, goal ? h.s / goal : 1);
  }
  function stepHang() {
    const h = hang;
    if (h.state !== 'lead' && h.state !== 'run') return;
    const t = (Date.now() - h.from) / 1000;
    if (h.state === 'lead' && t >= LEAD) { hang = { ...h, state: 'run', from: h.from + LEAD * 1000 }; beep([[0, 1320]]); return openHang(); }
    if (h.state === 'lead' && Math.ceil(LEAD - t) <= 3 && h.tick !== Math.ceil(LEAD - t)) { h.tick = Math.ceil(LEAD - t); beep([[0, 660]]); }
    if (h.state === 'run' && h.goal && t >= h.goal && !h.rang) { h.rang = true; beep(); }
    paintRun();
  }

  // ---------- Verlauf ----------
  const exercises = () => plans().flatMap(p => p.exercises);
  const points = () => gymSeries(G(), chosen, app.today, range ? shiftDay(app.today, -range) : '');
  function viewHist() {
    if (!exercises().some(x => x.id === chosen)) chosen = exercises()[0]?.id || '';
    const pts = points(), best = pts.reduce((a, p) => !a || p.w > a.w || (p.w === a.w && p.top > a.top) ? p : a, null), up = pts.length ? pts.at(-1).w - pts[0].w : 0, vol = pts.length > 1 && pts[0].vol ? Math.round((pts.at(-1).vol / pts[0].vol - 1) * 100) : null;
    const tile = (n, v, sub) => `<div><small>${n}</small><b>${v}</b><small>${sub || '&nbsp;'}</small></div>`;
    return `${top('Verlauf')}<div class="wrap"><section><label style="margin:0">Übung<select id="gym-pick">${plans().map(p => `<optgroup label="${esc(p.name)}">${p.exercises.map(x => `<option value="${esc(x.id)}"${x.id === chosen ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <div class="seg wide">${[[28, '4 Wochen'], [91, '3 Monate'], [365, '1 Jahr'], [0, 'Alle']].map(([n, l]) => `<button data-act="gymRange" data-n="${n}" aria-pressed="${range === n}">${l}</button>`).join('')}</div>
      ${pts.length ? '<div id="gym-chart"></div><small>Linie: Gewicht. Balken: Wiederholungen im Schnitt.</small>' : '<p class="dim" style="margin-top:14px">Noch keine Einträge in diesem Zeitraum.</p>'}</section>
    ${pts.length ? `<div class="macros">${tile('Bestwert', `${val(best.w)} kg`, `× ${best.top} Wdh.`)}${tile('Steigerung', `${up > 0 ? '+' : ''}${val(up)} kg`, pts[0].w ? `${up > 0 ? '+' : ''}${Math.round(up / pts[0].w * 100)} %` : '')}${tile('Volumen', `${de(pts.at(-1).vol, 0)} kg`, vol == null ? '' : `${vol > 0 ? '+' : ''}${vol} %`)}</div>
    <section><h2>Einheiten</h2>${pts.slice().reverse().map(p => `<div class="row"><span>${val(p.w)} kg<small>${p.date ? toDate(p.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Startwerte'}</small></span><b>${p.reps.join(' · ')} Wdh.</b></div>`).join('')}</section>` : ''}
    ${G().hangs.length ? `<section><div class="head"><h2>Dead Hang</h2><b>${clock(bestHang())}<small> Bestzeit</small></b></div>${G().hangs.slice(-10).reverse().map(h => `<div class="row"><span>${clock(h.s)}<small>${toDate(h.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><button class="link" data-act="hangDel" data-id="${esc(h.id)}" aria-label="${clock(h.s)} löschen">Löschen</button></div>`).join('')}</section>` : ''}
    <section><div class="acts" style="margin-top:0"><button class="btn" data-act="gymCsv">Alle Trainings als Tabelle (CSV)</button></div></section></div>`;
  }
  function chart() {
    const box = $('#gym-chart');
    if (!box) return;
    const pts = points(), W = box.clientWidth, H = 220, ws = pts.map(p => p.w), lo = Math.max(0, Math.floor((Math.min(...ws) - 3) / 5) * 5), hi = Math.ceil((Math.max(...ws) + 3) / 5) * 5;
    const avg = p => p.reps.reduce((a, b) => a + b, 0) / p.reps.length, most = Math.max(20, ...pts.map(avg));
    const slot = (W - 48) / pts.length, x = i => 38 + slot * (i + .5), y = v => 12 + (hi - v) / (hi - lo) * (H - 44), bw = Math.min(30, slot * .5), every = Math.ceil(pts.length / 5);
    box.innerHTML = `<svg role="img" aria-label="Gewicht von ${val(ws[0])} auf ${val(ws.at(-1))} kg">${[lo, (lo + hi) / 2, hi].map(v => `<line x1="38" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="0" y="${y(v) + 4}">${de(v)}</text>`).join('')}
      ${pts.map((p, i) => { const h = avg(p) / most * (H - 44) * .55; return `<rect x="${x(i) - bw / 2}" y="${H - 32 - h}" width="${bw}" height="${h}" rx="${Math.min(6, bw / 2)}" fill="var(--line)" stroke="none"/>${bw > 20 ? `<text x="${x(i)}" y="${H - 38}" text-anchor="middle">${de(avg(p), 0)}</text>` : ''}${(pts.length - 1 - i) % every ? '' : `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${short(p.date)}</text>`}`; }).join('')}
      <polyline points="${pts.map((p, i) => [x(i), y(p.w)]).join(' ')}" stroke="var(--ink)"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.w)}" r="${i === pts.length - 1 ? 6 : 3}" fill="var(--${i === pts.length - 1 ? 'red' : 'ink'})" stroke="none"/>`).join('')}</svg>`;
  }

  // ---------- Pläne bearbeiten ----------
  const edited = () => plans().find(p => p.id === editId), exercise = () => edited().exercises.find(x => x.id === exId);
  function viewEdit() {
    const p = edited();
    return `${top('Pläne bearbeiten')}<div class="wrap"><section><div class="chips" style="margin-top:0">${plans().map(q => `<button data-act="gymPlan" data-id="${esc(q.id)}" aria-pressed="${q.id === editId}">${esc(q.name)}</button>`).join('')}<button data-act="gymNew">+ Neu</button></div></section>
    ${p ? `<section><div class="head"><h2>${esc(p.name)}</h2><button class="link" data-act="gymName">Umbenennen</button></div><small>${p.exercises.length} Übungen, ${sets(p)} Sätze. Tippe auf eine Übung, um sie zu ändern.</small>
      ${p.exercises.map(x => `<button class="row" data-act="gymEx" data-id="${esc(x.id)}"><span>${esc(x.name)}<small>${x.block ? esc(x.block) + ', ' : ''}${x.sets} ${x.sets === 1 ? 'Satz' : 'Sätze'}, Ziel ${x.target} Wdh.</small></span><b>${x.weights.some(v => v != null) ? `${val(Math.max(...x.weights))} kg` : '–'}</b></button>`).join('')}
      <div class="acts"><button class="btn main" data-act="gymEx" data-id="">Übung hinzufügen</button></div><div class="acts"><button class="link" data-act="gymDelPlan">Plan löschen</button></div></section>` : ''}</div>`;
  }
  function sheetEx() {
    const x = exId ? exercise() : { name: '', sets: 3, target: 12, weights: [], block: '' }, w = x.weights[0];
    const pick = (name, list, now) => `<select name="${name}">${[...new Set([...list, now])].sort((a, b) => a - b).map(n => `<option${n === now ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
    app.sheet(exId ? x.name : 'Neue Übung', `<form data-form="gymEx"><label>Name<input name="name" required maxlength="60" autocomplete="off" value="${esc(x.name)}"></label>
      <div class="two"><label>Sätze${pick('sets', [1, 2, 3, 4, 5, 6, 7, 8], x.sets)}</label><label>Ziel (Wdh.)${pick('target', TARGETS, x.target)}</label></div>
      <div class="two"><label>Gewicht in kg<input name="w" inputmode="decimal" autocomplete="off" value="${val(w)}"></label><label>Block (optional)<input name="block" maxlength="40" autocomplete="off" placeholder="z. B. Bauch" value="${esc(x.block)}"></label></div>
      ${exId ? '<div class="acts"><button type="button" class="btn" data-act="gymMove" data-n="-1">Nach oben</button><button type="button" class="btn" data-act="gymMove" data-n="1">Nach unten</button></div>' : ''}
      <div class="acts">${exId ? '<button type="button" class="btn" data-act="gymDelEx">Löschen</button>' : ''}<button class="btn main">Speichern</button></div></form>`);
  }
  addEventListener('change', e => { if (e.target.id === 'gym-pick') { chosen = e.target.value; app.render(); } });

  const go = v => { view = v; keep(); app.render(); scrollTo(0, 0); };
  function leave() {
    // Nur angesehen, nichts eingetragen: keinen leeren Eintrag behalten
    if (session() && !hasReps(session())) { delete G().sessions[id]; try { app.save(); } catch { } }
    go('list');
  }
  return {
    busy,
    home() { if (!busy()) view = 'list'; },
    html: () => ({ list: viewList, train: viewTrain, hist: viewHist, edit: viewEdit })[view](),
    after() {
      clearInterval(tick);
      if (busy()) { ensure(); plan.exercises.forEach(paintEx); mark(); paintSound(); paintDial(); paintHang(); openHang(); tick = setInterval(() => { step(); stepHang(); }, 100); }
      chart();
    },
    // Nach Rückgängig, Wiederherstellen oder Neustart: Verweise auf den neuen Datenbestand holen
    sync() {
      if (!busy()) return;
      plan = plans().find(p => p.id === plan.id);
      if (!plan) { view = 'list'; return; }
      G().sessions[id] ||= { plan: plan.id, planName: plan.name, date: app.today, entries: {} };
      ensure();
    },
    // Hat das iPhone die App mitten im Training beendet, geht es genau dort weiter
    resumable() { const t = read(TIMER); return !!t && t.id === `${t.plan}_${app.today}` && plans().some(p => p.id === t.plan); },
    resume: () => open(read(TIMER).plan),
    acts: {
      gymOpen: d => open(d.id),
      gymBack: () => busy() ? leave() : go('list'),
      gymHist: () => go('hist'),
      gymEdit: () => { editId = edited() ? editId : plans()[0]?.id || ''; go('edit'); },
      gymRange: d => { range = +d.n; app.render(); },
      gymSound: () => { sound = !sound; write(SOUND, sound); paintSound(); },
      hangStart: () => { if (busy()) { reset(); hang = { state: 'lead', from: Date.now(), goal: bestHang() && bestHang() + 1 }; wake(true); openHang(); } },
      hangStop: () => {
        if (hang.state !== 'run') return;
        const s = Math.floor((Date.now() - hang.from) / 1000) - GRAB, hid = s > 0 ? uid() : '';
        hang = { ...hang, state: 'done', s: Math.max(0, s), id: hid };
        wake(false);
        if (hid) { G().hangs.push({ id: hid, date: app.today, s }); store(); }
        paintHang(); paintDial(); openHang();
      },
      hangOff: () => { hang = { state: 'off' }; wake(false); openHang(); },
      hangDrop: () => { G().hangs = G().hangs.filter(h => h.id !== hang.id); store(); hang = { state: 'off' }; paintHang(); paintDial(); openHang(); },
      hangDel: d => app.mutate(() => { G().hangs = G().hangs.filter(h => h.id !== d.id); }, 'Zeit gelöscht'),
      gymSkip: reset,
      gymPlay: () => {
        if (timer.state === 'run') { timer = { ...timer, state: 'hold' }; keep(); paintDial(); } else start(timer.state === 'hold' ? timer.left : PAUSE);
      },
      gymUp: d => {
        const x = plan.exercises.find(y => y.id === d.id), e = entry(x), n = +d.n;
        e.bumped = n;
        if (n) x.weights = e.sets.map(s => s.w == null ? null : Math.round((s.w + n) * 100) / 100);
        store(); paintEx(x);
      },
      gymEnd: () => {
        const list = all(), done = list.filter(s => s.r != null).length;
        app.sheet('Training beenden?', `<p class="dim">${!done ? 'Du hast noch nichts eingetragen. Es wird nichts gespeichert.' : done < list.length ? `Noch ${list.length - done} von ${list.length} Sätzen offen. Deine Einträge bleiben gespeichert.` : 'Alle Sätze geschafft.'}${done && !hungToday() ? ' Der Dead Hang fehlt noch.' : ''}</p><div class="acts"><button class="btn" data-act="close">Weiter trainieren</button><button class="btn main" data-act="gymFinish">Beenden</button></div>`);
      },
      gymFinish: () => {
        const list = all(), done = list.filter(s => s.r != null).length, won = plan.exercises.filter(green).length, up = plan.exercises.filter(x => entry(x).bumped > 0).length;
        app.close();
        if (done) { session().done = true; store(); }
        leave();
        if (done) app.sheet('Training gespeichert', `<div class="big">${done} <span>von ${list.length} Sätzen</span></div><p class="dim">${won} von ${plan.exercises.length} Übungen komplett geschafft${up ? `, ${up}-mal Gewicht erhöht` : ''}.${hungToday() ? ` Dead Hang: ${clock(G().hangs.filter(h => h.date === app.today).at(-1).s)}.` : ''}</p><div class="acts"><button class="btn main" data-act="close">Fertig</button></div>`);
      },
      gymPlan: d => { editId = d.id; app.render(); },
      gymNew: () => { editId = uid(); app.mutate(() => plans().push({ id: editId, name: 'Neuer Plan', icon: 'brust', exercises: [] })); },
      gymName: () => app.ask('Plan umbenennen', 'gymName', `<label>Name<input name="name" required maxlength="40" autocomplete="off" value="${esc(edited().name)}"></label>`),
      gymDelPlan: () => app.mutate(() => { G().plans = plans().filter(p => p.id !== editId); editId = plans()[0]?.id || ''; }, 'Plan gelöscht'),
      gymEx: d => { exId = d.id; sheetEx(); },
      gymDelEx: () => { app.close(); app.mutate(() => { edited().exercises = edited().exercises.filter(x => x.id !== exId); }, 'Übung gelöscht'); },
      gymMove: d => app.mutate(() => {
        const a = edited().exercises, i = a.findIndex(x => x.id === exId), j = i + +d.n;
        if (a[j]) [a[i], a[j]] = [a[j], a[i]];
      }, 'Verschoben'),
      gymCsv: () => {
        const cell = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
        const rows = gymDone(G(), app.today).flatMap(s => Object.values(s.entries).flatMap(e => gymSets(e).map(x => [s.date || 'Start', s.planName, e.name, x.n, val(x.w), x.r, e.target].map(cell).join(';'))));
        app.sendFile(new File(['\ufeff' + ['Datum;Training;Übung;Satz;Gewicht (kg);Wiederholungen;Ziel', ...rows].join('\n')], `training-${app.today}.csv`, { type: 'text/csv' }));
      },
    },
    forms: {
      gymName: f => { app.close(); app.mutate(() => { edited().name = f.name.trim() || 'Plan'; }, 'Gespeichert'); },
      gymEx: f => {
        const w = f.w.trim() ? num(f.w) : null, n = +f.sets;
        if (w != null && !(w >= 0 && w < 1000)) return app.toast('Bitte das Gewicht prüfen.');
        app.close();
        app.mutate(() => {
          const old = exId && exercise(), x = old || { id: `${editId}-${uid()}`, weights: [] };
          // Unterschiedliche Gewichte je Satz bleiben, solange das Feld nicht geändert wurde
          const same = old && (old.weights[0] ?? null) === w;
          x.weights = Array.from({ length: n }, (_, i) => same ? old.weights[i] ?? old.weights.at(-1) ?? null : w);
          Object.assign(x, { name: f.name.trim() || 'Übung', sets: n, target: +f.target, block: f.block.trim() });
          if (!old) edited().exercises.push(x);
        }, 'Übung gespeichert');
      },
    },
  };
}
