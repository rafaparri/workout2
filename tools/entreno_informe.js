// ===== Cronómetro del entreno + informe semanal por tablas =====
// Tiempos: state.wo2x.times['planId|día'] = { end, ex: { idx: { start, end, auto } } }
//  · Cada movimiento tiene «▶ Iniciar». El entreno empieza con el primer movimiento
//    iniciado y termina al resolver (marcar o «no hecho») la última serie del día.
//  · Si se marca una serie sin haber pulsado «Iniciar», el movimiento se inicia solo.

function wo2Times(){ const x = wo2X(); if (!x.times || typeof x.times !== 'object') x.times = {}; return x.times; }
function wo2TDay(plan, d, create){
  const t = wo2Times(), k = plan.id + '|' + d;
  if (!t[k] && create) t[k] = { end:null, ex:{} };
  if (t[k] && !t[k].ex) t[k].ex = {};
  return t[k] || null;
}
function wo2ExIdxList(plan, d){
  const out = []; (plan.days[d] || []).forEach((e, i)=>{ if (e.type === 'exercise') out.push(i); }); return out;
}
function wo2SetResolved(plan, d, i, si){
  const k = checkKey(plan, d, i, si);
  return !!(state.checks[k] || wo2SetOff(k));
}
function wo2ExResolved(plan, d, i){
  const e = plan.days[d][i]; if (!e || !e.sets || !e.sets.length) return false;
  return e.sets.every((s, si)=> wo2SetResolved(plan, d, i, si));
}
function wo2ExTouched(plan, d, i){
  const e = plan.days[d][i]; if (!e || !e.sets) return false;
  return e.sets.some((s, si)=> wo2SetResolved(plan, d, i, si));
}
function wo2ExStart(plan, d, i){
  if (!wo2CanEdit()) return;
  const t = wo2TDay(plan, d, true);
  t.ex[i] = { start: Date.now() };
  wo2Save(); render();
}
// ✎ Corregir a mano la hora de inicio y de fin de un movimiento
function wo2ExEdit(plan, d, i){
  if (!wo2CanEdit()) return;
  const t = wo2TDay(plan, d, false), x = t && t.ex[i]; if (!x || !x.start) return;
  const ex = wo2ExDuration(plan, d, i);
  const parse = (txt, base)=>{
    const m = /^\s*(\d{1,2})[:.,h ]?(\d{2})\s*$/.exec(String(txt || ''));
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    const dt = new Date(base); dt.setHours(+m[1], +m[2], 0, 0); return dt.getTime();
  };
  const a = prompt('Hora a la que EMPEZASTE este movimiento (por ejemplo 18:05):', wo2Hm(x.start));
  if (a === null) return;
  const st = parse(a, x.start); if (!st){ alert('No entiendo esa hora. Escríbela así: 18:05'); return; }
  const b = prompt('Hora a la que TERMINASTE (la última serie), por ejemplo 18:23:', ex && ex.end ? wo2Hm(ex.end) : wo2Hm(st + 18 * 60000));
  if (b === null) return;
  let en = parse(b, st); if (!en){ alert('No entiendo esa hora. Escríbela así: 18:23'); return; }
  if (en < st) en += 24 * 3600000;   // pasó de medianoche
  x.start = st; x.end = en; x.manual = true; x.auto = false;
  const idxs = wo2ExIdxList(plan, d), exs = idxs.map(k=> t.ex[k]).filter(y=> y && y.start);
  const all = idxs.every(k=> wo2ExResolved(plan, d, k) || (t.ex[k] && t.ex[k].manual && t.ex[k].end));
  t.end = all && exs.length ? Math.max.apply(null, exs.map(y=> y.end || y.start)) : null;
  wo2Save(); render();
}
function wo2ExReset(plan, d, i){
  if (!wo2CanEdit()) return;
  if (!confirm('¿Volver a poner a cero el tiempo de este movimiento?')) return;
  const t = wo2TDay(plan, d, false); if (!t) return;
  delete t.ex[i]; t.end = null;
  wo2Save(); render();
}
// Hora a la que se marcó cada serie: state.wo2x.markAt[clave de la serie] = ms
// (0 = marcada antes de existir este registro, hora desconocida).
function wo2Marks(){ const x = wo2X(); if (!x.markAt || typeof x.markAt !== 'object') x.markAt = {}; return x.markAt; }
// Al pintar: las series que ya estaban marcadas no reciben la hora de ahora
function wo2PrimeMarks(plan, d, i){
  const e = plan.days[d] && plan.days[d][i]; if (!e || !e.sets) return;
  const mk = wo2Marks();
  e.sets.forEach((s, si)=>{ const k = checkKey(plan, d, i, si); if (wo2SetResolved(plan, d, i, si) && mk[k] === undefined) mk[k] = 0; });
}
// Última serie marcada de un movimiento (0 si no se sabe)
function wo2LastMark(plan, d, i){
  const e = plan.days[d] && plan.days[d][i]; if (!e || !e.sets) return 0;
  const mk = wo2Marks(); let m = 0;
  e.sets.forEach((s, si)=>{ const v = mk[checkKey(plan, d, i, si)]; if (v > m) m = v; });
  return m;
}
const WO2T_IDLE = 45 * 60000;   // sin marcar nada en 45 min: el movimiento se da por terminado
// Se ejecuta antes de cada guardado: anota la hora de las series que se acaban
// de marcar, inicia solo lo que se marcó sin «Iniciar» y cierra movimientos y
// entreno con la hora de la ÚLTIMA SERIE (no con la hora del guardado: una nota
// o un comentario escritos después no cambian nada).
function wo2TimeSync(){
  if (!state || !state.plans) return;
  const plan = state.plans.find(p=> p.id === state.activePlanId); if (!plan) return;
  const days = new Set();
  if (state.activeDay) days.add(state.activeDay);
  if (state.activeDay) wo2MovedInto(plan, state.activeDay).forEach(s=> days.add(s));
  if (state.flashcard && state.flashcard.day) days.add(state.flashcard.day);
  const now = Date.now(), mk = wo2Marks();
  days.forEach(d=>{
    const idxs = wo2ExIdxList(plan, d); if (!idxs.length) return;
    idxs.forEach(i=>{
      const e = plan.days[d][i];
      (e.sets || []).forEach((s, si)=>{
        const k = checkKey(plan, d, i, si);
        if (wo2SetResolved(plan, d, i, si)){ if (mk[k] === undefined) mk[k] = now; }
        else if (mk[k] !== undefined) delete mk[k];
      });
      const sk = plan.id + '|' + d + '|' + i, cnt = wo2ResolvedCount(plan, d, i), prev = WO2T_SNAP[sk];
      WO2T_SNAP[sk] = cnt;
      let t = wo2TDay(plan, d, false);
      // Se marcó la primera serie sin haber pulsado «Iniciar»: empieza ahora
      if (prev === 0 && cnt > 0 && !(t && t.ex[i] && t.ex[i].start)){ t = wo2TDay(plan, d, true); t.ex[i] = { start: now, auto: true }; }
      const cur = t && t.ex[i];
      if (!cur || !cur.start || cur.manual) return;
      if (wo2ExResolved(plan, d, i)){
        const lm = wo2LastMark(plan, d, i);
        if (lm > 0) cur.end = Math.max(lm, cur.start);
        else if (!cur.end) cur.end = now;
      } else if (cur.end) delete cur.end;
    });
    const t = wo2TDay(plan, d, false); if (!t) return;
    const exs = idxs.map(i=> t.ex[i]).filter(x=> x && x.start);
    const all = idxs.every(i=> wo2ExResolved(plan, d, i) || (t.ex[i] && t.ex[i].manual && t.ex[i].end));
    if (all && exs.length) t.end = Math.max.apply(null, exs.map(x=> x.end || x.start));
    else t.end = null;
  });
}
// Series resueltas de cada movimiento la última vez que se vio en pantalla
var WO2T_SNAP = {};
function wo2ResolvedCount(plan, d, i){
  const e = plan.days[d][i]; if (!e || !e.sets) return 0;
  return e.sets.filter((s, si)=> wo2SetResolved(plan, d, i, si)).length;
}
// Se engancha al guardado cuando la app ya ha cargado (persistUserData se define después)
function wo2HookPersist(){
  if (typeof persistUserData !== 'function' || persistUserData.wo2t) return;
  const orig = persistUserData;
  persistUserData = function(){ try{ wo2TimeSync(); }catch(e){} return orig.apply(this, arguments); };
  persistUserData.wo2t = true;
}
document.addEventListener('DOMContentLoaded', wo2HookPersist);

function wo2Dur(ms){
  if (ms == null || ms < 0) return '';
  const m = Math.round(ms / 60000);
  if (m < 1) return 'menos de 1 min';
  const h = Math.floor(m / 60), mm = m % 60;
  return h ? (h + ' h ' + String(mm).padStart(2,'0') + ' min') : (mm + ' min');
}
function wo2Clock(ms){
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return (h ? h + ':' + String(m).padStart(2,'0') : m) + ':' + String(ss).padStart(2,'0');
}
function wo2Hm(ts){ return new Date(ts).toLocaleTimeString('es-ES', { hour:'2-digit', minute:'2-digit' }); }
// Duración del entreno de un día: { start, end, ms, running }
function wo2DayDuration(plan, d){
  const t = wo2TDay(plan, d, false); if (!t) return null;
  const starts = Object.values(t.ex || {}).map(x=> x && x.start).filter(Boolean);
  if (!starts.length) return null;
  const start = Math.min.apply(null, starts);
  if (t.end) return { start, end: t.end, ms: t.end - start, running: false };
  // No se marcaron todos los movimientos: si lleva rato parado, acaba en lo último hecho
  let last = start;
  wo2ExIdxList(plan, d).forEach(i=>{ const x = t.ex[i]; if (x && x.start) last = Math.max(last, x.end || 0, x.start, wo2LastMark(plan, d, i)); });
  if (Date.now() - last > WO2T_IDLE) return { start, end: last, ms: last - start, running: false, partial: true };
  return { start, end: null, ms: Date.now() - start, running: true };
}
function wo2ExDuration(plan, d, i){
  const t = wo2TDay(plan, d, false); const x = t && t.ex && t.ex[i];
  if (!x || !x.start) return null;
  if (x.end) return { start: x.start, end: x.end, ms: x.end - x.start, running: false, auto: !!x.auto, manual: !!x.manual };
  const lm = wo2LastMark(plan, d, i);
  if (lm && Date.now() - lm > WO2T_IDLE) return { start: x.start, end: lm, ms: lm - x.start, running: false, auto: !!x.auto, partial: true };
  return { start: x.start, end: null, ms: Date.now() - x.start, running: true, auto: !!x.auto };
}

// ---------- En pantalla ----------
function wo2ExTimerRow(card, plan, d, i){
  const sk = plan.id + '|' + d + '|' + i;
  wo2PrimeMarks(plan, d, i);
  if (WO2T_SNAP[sk] === undefined) WO2T_SNAP[sk] = wo2ResolvedCount(plan, d, i);
  const ex = wo2ExDuration(plan, d, i);
  const row = document.createElement('div');
  row.className = 'wo2-extimer';
  row.onclick = (e)=> e.stopPropagation();
  if (!ex){
    if (!wo2CanEdit()) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wo2-exstart';
    b.textContent = '▶ Iniciar movimiento';
    b.onclick = (e)=>{ e.stopPropagation(); wo2ExStart(plan, d, i); };
    row.appendChild(b);
  } else {
    const s = document.createElement('span');
    if (ex.running){ s.className = 'wo2-exrun'; s.dataset.wo2tStart = ex.start; s.textContent = '⏱ En curso · ' + wo2Clock(ex.ms); }
    else { s.className = 'wo2-exdone'; s.textContent = (ex.partial ? '⏸ Parado tras ' : '✓ Hecho en ') + wo2Dur(ex.ms) + ' (' + wo2Hm(ex.start) + ' → ' + wo2Hm(ex.end) + ')'; }
    row.appendChild(s);
    if (wo2CanEdit()){
      const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'wo2-exreset'; ed.textContent = '✎';
      ed.setAttribute('aria-label', 'Corregir las horas de este movimiento');
      ed.onclick = (e)=>{ e.stopPropagation(); wo2ExEdit(plan, d, i); };
      row.appendChild(ed);
      const r = document.createElement('button'); r.type = 'button'; r.className = 'wo2-exreset'; r.textContent = '↺';
      r.setAttribute('aria-label', 'Poner a cero el tiempo de este movimiento');
      r.onclick = (e)=>{ e.stopPropagation(); wo2ExReset(plan, d, i); };
      row.appendChild(r);
    }
  }
  card.appendChild(row);
}
function wo2DayTimer(section, plan, d){
  const dd = wo2DayDuration(plan, d);
  const box = document.createElement('div'); box.className = 'wo2-daytimer';
  if (!dd){
    if (!wo2CanEdit() || !wo2ExIdxList(plan, d).length) return;
    box.classList.add('idle');
    box.textContent = '⏱ Pulsa «▶ Iniciar movimiento» en el primer ejercicio para cronometrar el entreno.';
  } else if (dd.running){
    box.innerHTML = '⏱ Entreno en curso · <b data-wo2t-start="' + dd.start + '">' + wo2Clock(dd.ms) + '</b> <span>(desde las ' + wo2Hm(dd.start) + ')</span>';
  } else {
    box.classList.add('done');
    box.innerHTML = '⏱ ' + (dd.partial ? 'Entreno (sin terminar de marcar)' : 'Entreno completado') + ' en <b>' + wo2Dur(dd.ms) + '</b> <span>(' + wo2Hm(dd.start) + ' → ' + wo2Hm(dd.end) + ')</span>';
  }
  section.appendChild(box);
}
setInterval(()=>{
  document.querySelectorAll('[data-wo2t-start]').forEach(n=>{
    const ms = Date.now() - Number(n.dataset.wo2tStart);
    n.textContent = (n.classList.contains('wo2-exrun') ? '⏱ En curso · ' : '') + wo2Clock(ms);
  });
}, 1000);

// ---------- Informe diario: duración ----------
function wo2TimeDecorate(plan, d, data){
  const dd = wo2DayDuration(plan, d);
  data.durationTxt = dd ? (dd.running ? 'En curso (' + wo2Dur(dd.ms) + ')' : wo2Dur(dd.ms)) : null;
  data.durationRange = dd ? (wo2Hm(dd.start) + ' → ' + (dd.end ? wo2Hm(dd.end) : 'en curso')) : '';
  const idxs = wo2ExIdxList(plan, d);
  (data.exLines || []).forEach((l, n)=>{
    const ex = idxs[n] != null ? wo2ExDuration(plan, d, idxs[n]) : null;
    if (ex && !ex.running) l.name += ' (' + wo2Dur(ex.ms) + ')';
  });
}

// ---------- Datos de la semana ----------
const WO2_RATING_TXT = { 1:'Muy mal', 2:'Mal', 3:'Regular', 4:'Bien', 5:'Muy bien' };
function wo2RepsNum(s){
  if (s.repsParts && s.repsParts.length) return s.repsParts.reduce((a,b)=> a + (Number(b)||0), 0);
  const raw = s.reps != null ? s.reps : s.repsRaw;
  if (raw == null) return 0;
  return String(raw).split('+').reduce((a,b)=> a + (parseFloat(String(b).replace(',', '.')) || 0), 0);
}
// Series, repeticiones y kilos realmente hechos de un peso (lo marcado; «no hecho» descuenta)
function wo2SetDone(plan, d, i, si){
  const e = plan.days[d][i], s = e.sets[si], k = checkKey(plan, d, i, si);
  const r = normalizeCheck(state.checks[k]), off = wo2SetOff(k);
  let series = Number(s.series) || 1, reps = wo2RepsNum(s);
  if (off){
    if (off.mode === 'series') series = Math.max(0, series - (Number(off.series) || 0));
    else if (off.mode === 'reps') reps = Number(off.reps) || 0;
    else { series = 0; }
  } else if (r === null) series = 0;
  const kg = Number(s.kg) || 0;
  let ton = kg * series * reps, totReps = series * reps;
  if (s.cluster && series > 0){
    const c = s.cluster, cs = Number(c.series) || 1, cr = wo2RepsNum(c);
    ton += (Number(c.kg) || 0) * cs * cr; totReps += cs * cr;
  }
  return { series, reps: totReps, ton };
}
function wo2ExName(e){
  const n = e.name || (typeof DICT !== 'undefined' && DICT[e.code]) || ('Código ' + e.code);
  return (typeof wo2WithCode === 'function' && (e.name || DICT[e.code])) ? wo2WithCode(n, e) : n;
}
function wo2SetResultTxt(plan, d, i, si){
  const k = checkKey(plan, d, i, si), off = wo2SetOff(k);
  if (off) return (typeof wo2OffLabel === 'function' ? wo2OffLabel(off) : 'No hecho') + ' — ' + wo2ReasonText(off);
  const r = normalizeCheck(state.checks[k]);
  return r ? (WO2_RATING_TXT[r] + ' (' + r + '/5)') : 'Sin marcar';
}
function wo2WeekData(plan){
  const days = [], byMove = {};
  let sTot = 0, sDone = 0, ton = 0, ratings = [], rpes = [], timeMs = 0, trained = 0, planned = 0;
  DAY_ORDER.forEach(d=>{
    const own = wo2ExIdxList(plan, d);
    const moved = wo2MovedTo(plan, d);
    const off = wo2DayOff(plan, d);
    const into = wo2MovedInto(plan, d);
    if (!own.length && !into.length) return;
    if (own.length) planned++;
    const blocks = []; let dTon = 0; const dRat = [];
    const srcs = (moved ? [] : [d]).concat(into);
    srcs.forEach(sd=>{
      wo2ExIdxList(plan, sd).forEach(i=>{
        const e = plan.days[sd][i];
        const rows = e.sets.map((s, si)=>{
          sTot++;
          const offO = wo2SetOff(checkKey(plan, sd, i, si));
          const dn = wo2SetDone(plan, sd, i, si);
          // Hecha solo si se hizo algo (un «no hecho» completo no cuenta aunque tuviera valoración)
          const r0 = normalizeCheck(state.checks[checkKey(plan, sd, i, si)]);
          const r = offO && offO.mode === 'all' ? null : r0;
          if (r && dn.series > 0) sDone++;
          else if (offO && offO.mode !== 'all' && dn.series > 0) sDone++;
          if (r){ ratings.push(r); dRat.push(r); }
          ton += dn.ton; dTon += dn.ton;
          const key = e.code != null ? 'c' + e.code : 'n' + (e.name || '');
          if (!byMove[key]) byMove[key] = { name: wo2ExName(e), series:0, reps:0, ton:0 };
          byMove[key].series += dn.series; byMove[key].reps += dn.reps; byMove[key].ton += dn.ton;
          return { kg: kgDisplayText(s), sr: (s.series || '?') + ' × ' + repDisplayText(s) + (s.cluster ? ' + ' + kgDisplayText(s.cluster) + ' × ' + (s.cluster.series||'?') + ' × ' + repDisplayText(s.cluster) : ''), res: wo2SetResultTxt(plan, sd, i, si), rating: r, off: !!offO, added: !!s.added };
        });
        const note = normalizeNote(state.notes[noteKey(plan, sd, i)]).text;
        const ex = wo2ExDuration(plan, sd, i);
        blocks.push({ name: wo2ExName(e), rows, note, dur: ex && !ex.running ? wo2Dur(ex.ms) : '', from: sd !== d ? sd : null });
      });
    });
    const n = normalizeNote(state.notes[noteKey(plan, d)]);
    const dd = wo2DayDuration(plan, d);
    if (dd && !dd.running) timeMs += dd.ms;
    if (n.rpe != null) rpes.push(n.rpe);
    const anyDone = blocks.some(b=> b.rows.some(r=> r.rating || r.off));
    const dTot = blocks.reduce((a,b)=> a + b.rows.length, 0), dOk = blocks.reduce((a,b)=> a + b.rows.filter(r=> r.rating && !r.off).length, 0);
    if (anyDone) trained++;
    const ms = plan.dayDates && plan.dayDates[d];
    let dateStr = '';
    if (ms) dateStr = new Date(ms).toLocaleDateString('es-ES', { day:'2-digit', month:'2-digit', year:'numeric' });
    else if (typeof wo2DayDate === 'function'){ const x = wo2DayDate(plan, d); if (x) dateStr = x.toLocaleDateString('es-ES', { day:'2-digit', month:'2-digit', year:'numeric' }); }
    const vids = (typeof WO2 !== 'undefined' && WO2.videos) ? WO2.videos.filter(v=> v.planId === plan.id && srcs.indexOf(v.day) >= 0) : [];
    days.push({ d, name: DAY_NAMES[d], dateStr, blocks, off, movedTo: moved, dTot, dOk, note: n.text, rpe: n.rpe, feeling: n.feeling, dur: dd, vids, ton: Math.round(dTon), avg: dRat.length ? dRat.reduce((a,b)=>a+b,0)/dRat.length : null });
  });
  const moves = Object.values(byMove).filter(m=> m.series > 0).sort((a,b)=> b.ton - a.ton);
  const avg = ratings.length ? ratings.reduce((a,b)=>a+b,0) / ratings.length : null;
  const avgRpe = rpes.length ? rpes.reduce((a,b)=>a+b,0) / rpes.length : null;
  return { plan, days, moves, sTot, sDone, ton: Math.round(ton), avg, avgRpe, timeMs, trained, planned };
}
function wo2VideoLink(v, title){
  if (typeof wo2VideoPage === 'function') return wo2VideoPage(v, title);
  return v.link;
}

// ---------- Incidencias: lo que no se hizo ----------
function wo2WeekIssues(W){
  const out = [];
  W.days.forEach(D=>{
    if (D.movedTo || !D.blocks.length) return;
    if (D.off){ out.push({ day: D.name, what: 'Día no entrenado', why: wo2ReasonText(D.off), kind:'off' }); return; }
    const trained = D.blocks.some(b=> b.rows.some(r=> r.rating || r.off));
    D.blocks.forEach(b=> b.rows.forEach(r=>{
      if (r.off) out.push({ day: D.name, what: b.name + ' · ' + r.kg + ' ' + r.sr, why: (r.added ? 'Añadido · ' : '') + r.res, kind:'off' });
      else if (!r.rating && trained) out.push({ day: D.name, what: b.name + ' · ' + r.kg + ' ' + r.sr, why: 'Sin marcar (¿no hecho?)', kind:'unmarked' });
      else if (r.added) out.push({ day: D.name, what: b.name + ' · ' + r.kg + ' ' + r.sr, why: 'AÑADIDO · ' + r.res, kind:'added' });
    }));
  });
  if (typeof wo2WeekCompIssues === 'function'){ try{ wo2WeekCompIssues(W).forEach(it=> out.push(it)); }catch(e){} }
  return out;
}

// ---------- Texto (copiar / compartir) ----------
function wo2WeekText(plan, memoText){
  const W = wo2WeekData(plan), L = [];
  const wk = plan.meta && plan.meta.week != null ? 'Semana ' + plan.meta.week : 'Programación semanal';
  L.push('INFORME SEMANAL — ' + wk);
  L.push('Atleta: ' + getActiveUser().name);
  L.push('Días entrenados: ' + W.trained + '/' + W.planned + ' · Series hechas: ' + W.sDone + '/' + W.sTot + ' · Tonelaje: ' + W.ton + ' kg' + (W.timeMs ? ' · Tiempo total: ' + wo2Dur(W.timeMs) : ''));
  const ISS = wo2WeekIssues(W);
  L.push('');
  const NEG = ISS.filter(it=> it.kind !== 'added'), ADD = ISS.filter(it=> it.kind === 'added');
  if (NEG.length){ L.push('⚠ LO QUE NO SE HIZO:'); NEG.forEach(it=> L.push('  · ' + it.day + ' — ' + it.what + ' → ' + it.why)); }
  else L.push('✓ Se hizo todo lo programado.');
  if (ADD.length){ L.push('+ AÑADIDO A LO PROGRAMADO:'); ADD.forEach(it=> L.push('  · ' + it.day + ' — ' + it.what + ' → ' + it.why.replace('AÑADIDO · ', ''))); }
  W.days.forEach(D=>{
    L.push('');
    L.push('=== ' + D.name.toUpperCase() + (D.dateStr ? ' · ' + D.dateStr : '') + (D.dur ? ' · Duración: ' + (D.dur.running ? 'en curso' : wo2Dur(D.dur.ms) + ' (' + wo2Hm(D.dur.start) + '–' + wo2Hm(D.dur.end) + ')') : '') + ' ===');
    if (D.movedTo){ L.push('Entreno pasado al ' + DAY_NAMES[D.movedTo] + '.'); return; }
    if (D.off) L.push('NO ENTRENADO — ' + wo2ReasonText(D.off));
    D.blocks.forEach(b=>{
      L.push('• ' + b.name + (b.from ? ' [traído del ' + DAY_NAMES[b.from] + ']' : '') + (b.dur ? ' — ' + b.dur : ''));
      b.rows.forEach(r=> L.push('    ' + r.kg + '  ' + r.sr + '  →  ' + r.res));
      if (b.note) L.push('    Nota: ' + b.note);
    });
    const bits = [];
    if (D.rpe != null) bits.push('RPE ' + D.rpe + '/10');
    if (D.feeling) bits.push('Sensación: ' + stripEmojiForPDF(feelingLabel(D.feeling)));
    if (bits.length) L.push(bits.join(' · '));
    if (D.note) L.push('Nota del día: ' + D.note);
    D.vids.forEach(v=>{ L.push('Vídeo: ' + wo2VideoLink(v, v.label)); if (v.analysis && v.analysis.text) L.push('Análisis de técnica (IA):\n' + v.analysis.text); });
  });
  L.push('');
  L.push('SENSACIÓN GENERAL DE LA SEMANA');
  L.push('Valoración media de los pesos: ' + (W.avg != null ? W.avg.toFixed(1) + '/5 (' + WO2_RATING_TXT[Math.round(W.avg)] + ')' : 'sin datos') + (W.avgRpe != null ? ' · RPE medio: ' + W.avgRpe.toFixed(1) + '/10' : ''));
  if (plan.weekComment) L.push('Comentario del atleta: ' + plan.weekComment);
  L.push('');
  L.push('TONELAJE POR MOVIMIENTO');
  W.moves.forEach(m=> L.push('- ' + m.name + ': ' + Math.round(m.ton) + ' kg (' + m.series + ' series, ' + m.reps + ' repeticiones)'));
  L.push('TOTAL: ' + W.ton + ' kg');
  L.push(''); L.push('LECTURA DEL ENTRENADOR:'); L.push(wo2WeekReading(W));
  return L.join('\n');
}


// ---------- Evolución por movimiento (lo hecho, por fecha) ----------
function wo2PlanTime(p){
  const ds = p && p.dayDates ? Object.values(p.dayDates).map(v=> typeof v === 'number' ? v : Date.parse(v)).filter(v=> isFinite(v) && v > 0) : [];
  return ds.length ? Math.min.apply(null, ds) : (p && p.uploadedAt) || 0;
}
function wo2MoveKey(e){ return String(wo2ExName(e) || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
// Peso máximo hecho de un movimiento (clave) en una semana; null si no se hizo
function wo2DoneMax(p, key){
  let mx = null, src = null; const rs = [];
  DAY_ORDER.forEach(d=>{
    if (!p.days || !p.days[d]) return;
    p.days[d].forEach((e, i)=>{
      if (!e || e.type !== 'exercise' || wo2MoveKey(e) !== key) return;
      (e.sets || []).forEach((s, si)=>{
        const r = normalizeCheck(state.checks[checkKey(p, d, i, si)]);
        if (r) rs.push(r);
        const kg = Number(s.kg);
        if (!kg || wo2SetDone(p, d, i, si).series <= 0) return;
        if (mx === null || kg > mx){ mx = kg; src = { day: DAY_NAMES[d], sr: (s.series || '?') + '×' + repDisplayText(s), r }; }
      });
    });
  });
  return mx === null ? null : { kg: mx, avg: rs.length ? rs.reduce((a,b)=>a+b,0) / rs.length : null, src };
}
function wo2Evolution(plan, W){
  const t0 = wo2PlanTime(plan);
  const plans = (state.plans || []).filter(p=> p.id === plan.id || wo2PlanTime(p) <= t0)
    .sort((a,b)=> wo2PlanTime(a) - wo2PlanTime(b) || (a.uploadedAt || 0) - (b.uploadedAt || 0));
  const keys = [], names = {};
  DAY_ORDER.forEach(d=> (plan.days[d] || []).forEach(e=>{
    if (!e || e.type !== 'exercise') return;
    const k = wo2MoveKey(e); if (!names[k]){ names[k] = wo2ExName(e); keys.push(k); }
  }));
  const order = W.moves.map(m=> String(m.name).toLowerCase().replace(/\s+/g, ' ').trim());
  const pos = (k)=>{ const i = order.indexOf(k); return i < 0 ? 99 : i; };
  keys.sort((a,b)=> pos(a) - pos(b));
  const out = [];
  keys.forEach(k=>{
    const pts = [];
    plans.forEach(p=>{
      const r = wo2DoneMax(p, k); if (!r) return;
      const t = wo2PlanTime(p);
      pts.push({ kg: r.kg, avg: r.avg, src: r.src, current: p.id === plan.id,
        label: p.meta && p.meta.week != null ? 'S' + p.meta.week : '·',
        date: t ? new Date(t).toLocaleDateString('es-ES', { day:'2-digit', month:'2-digit' }) : '' });
    });
    const last = pts.slice(-8);
    if (last.length >= 2) out.push({ name: names[k], points: last });
  });
  return out.slice(0, 8);
}
// Lectura del entrenador con los mismos datos del informe
function wo2WeekReading(W){
  const L = [];
  L.push(W.trained + ' de ' + W.planned + ' días entrenados, ' + W.sDone + ' de ' + W.sTot + ' series resueltas (' + (W.sTot ? Math.round(100 * W.sDone / W.sTot) : 0) + '%), ' + W.ton.toLocaleString('es-ES') + ' kg de tonelaje.');
  if (W.avg != null) L.push('Valoración media ' + W.avg.toFixed(1) + '/5.');
  if (W.avgRpe != null) L.push('RPE medio ' + W.avgRpe.toFixed(1) + '/10.');
  if (W.timeMs) L.push('Tiempo total de entreno ' + wo2Dur(W.timeMs) + '.');
  const watch = [];
  W.days.forEach(D=>{
    if (D.movedTo || !D.blocks.length) return;
    const why = [];
    if (D.off) why.push('no entrenado');
    if (D.rpe != null && D.rpe >= 9) why.push('RPE ' + D.rpe);
    if (D.feeling === 'mal') why.push('sensación mala');
    if (D.avg != null && D.avg < 3) why.push('valoración ' + D.avg.toFixed(1));
    const offN = D.blocks.reduce((a,b)=> a + b.rows.filter(r=> r.off).length, 0);
    if (offN) why.push(offN + (offN === 1 ? ' peso sin hacer' : ' pesos sin hacer'));
    const trainedD = D.blocks.some(b=> b.rows.some(r=> r.rating || r.off));
    const unN = trainedD ? D.blocks.reduce((a,b)=> a + b.rows.filter(r=> !r.off && !r.rating).length, 0) : 0;
    if (unN) why.push(unN + (unN === 1 ? ' peso sin marcar' : ' pesos sin marcar'));
    if (why.length) watch.push(D.name + ' (' + why.join(', ') + ')');
  });
  L.push(watch.length ? 'A vigilar: ' + watch.join('; ') + '.' : 'Sin días a vigilar esta semana.');
  return L.join(' ');
}

// ---------- PDF ----------
function wo2WeekPDF(plan, memoText){
  const W = wo2WeekData(plan);
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit:'mm', format:'a4' });
  const pageW = doc.internal.pageSize.getWidth(), pageH = doc.internal.pageSize.getHeight();
  const mX = 14, cW = pageW - mX*2;
  let y = 0;
  const T = (s)=> stripEmojiForPDF(String(s == null ? '' : s));
  function brk(need){ if (y + need > pageH - 14){ doc.addPage(); y = 16; return true; } return false; }

  // Cabecera
  doc.setFillColor(32,36,46); doc.rect(0,0,pageW,34,'F');
  const logoAR = 1035/622, logoH = 18, logoW = logoH*logoAR;
  try{ doc.addImage('data:image/png;base64,' + RPT_LOGO_FIGURE_B64, 'PNG', mX, 8, logoW, logoH); }catch(e){}
  const tx = mX + logoW + 6;
  doc.setTextColor(201,154,46); doc.setFont('helvetica','bold'); doc.setFontSize(17);
  doc.text('INFORME SEMANAL DE ENTRENO', tx, 14);
  doc.setFont('helvetica','normal'); doc.setFontSize(10.5); doc.setTextColor(230,230,230);
  const wk = plan.meta && plan.meta.week != null ? 'Semana ' + plan.meta.week : 'Programación semanal';
  const firstDate = (W.days.find(D=> D.dateStr) || {}).dateStr, lastDate = (W.days.slice().reverse().find(D=> D.dateStr) || {}).dateStr;
  doc.text(T(wk + (firstDate ? '  ·  ' + firstDate + (lastDate && lastDate !== firstDate ? ' – ' + lastDate : '') : '')), tx, 21);
  doc.text(T('Atleta: ' + getActiveUser().name), tx, 27.5);
  y = 42;

  // Resumen
  const boxes = [
    ['Días entrenados', W.trained + ' de ' + W.planned],
    ['Series hechas', W.sDone + ' de ' + W.sTot + (W.sTot ? ' (' + Math.round(100*W.sDone/W.sTot) + '%)' : '')],
    ['Tonelaje total', W.ton.toLocaleString('es-ES') + ' kg'],
    ['Tiempo de entreno', W.timeMs ? wo2Dur(W.timeMs) : '—'],
    ['Valoración media', W.avg != null ? W.avg.toFixed(1) + '/5' : '—']
  ];
  const bw = cW / boxes.length;
  boxes.forEach((b, n)=>{
    const x = mX + n*bw;
    doc.setFillColor(244,245,247); doc.roundedRect(x + 1, y, bw - 2, 16, 2, 2, 'F');
    doc.setFont('helvetica','normal'); doc.setFontSize(7.5); doc.setTextColor(120,120,120);
    doc.text(b[0].toUpperCase(), x + 4, y + 5.5);
    doc.setFont('helvetica','bold'); doc.setFontSize(11.5); doc.setTextColor(25,25,25);
    doc.text(T(b[1]), x + 4, y + 12.5);
  });
  y += 23;

  // Tabla genérica
  function table(cols, rows, opt){
    opt = opt || {};
    const fs = 8.6, lh = 3.7, pad = 1.8;
    doc.setFontSize(fs);
    function header(){
      doc.setFillColor(32,36,46); doc.rect(mX, y, cW, 7, 'F');
      doc.setFont('helvetica','bold'); doc.setFontSize(8); doc.setTextColor(255,255,255);
      let x = mX; cols.forEach(c=>{ doc.text(c.t, x + pad, y + 4.8); x += c.w; });
      y += 7; doc.setFontSize(fs);
    }
    header();
    let shade = false, lastGroup = null;
    rows.forEach(r=>{
      if (r.group !== lastGroup){ shade = !shade; lastGroup = r.group; }
      const cells = r.cells.map((v, n)=> doc.splitTextToSize(T(v), cols[n].w - pad*2));
      const lines = Math.max.apply(null, cells.map(c=> c.length || 1));
      const h = lines * lh + pad*1.6;
      if (brk(h)) header();
      if (shade){ doc.setFillColor(248,248,250); doc.rect(mX, y, cW, h, 'F'); }
      doc.setDrawColor(228,228,232); doc.line(mX, y + h, mX + cW, y + h);
      let x = mX;
      cells.forEach((c, n)=>{
        const st = (r.styles && r.styles[n]) || {};
        doc.setFont('helvetica', st.bold ? 'bold' : 'normal');
        doc.setTextColor.apply(doc, st.color || [35,35,35]);
        c.forEach((line, k)=> doc.text(line, x + pad, y + pad + 2.6 + k*lh));
        x += cols[n].w;
      });
      y += h;
    });
    y += 3;
  }
  const RC = { 1:[200,70,40], 2:[214,110,30], 3:[47,111,228], 4:[47,111,228], 5:[80,110,25] };

  // Lo que no se hizo (antes del detalle de los días, para que se vea)
  const ISS = wo2WeekIssues(W);
  {
    brk(18);
    const h = 9 + Math.max(1, ISS.length) * 5.4 + 3;
    const neg = ISS.some(it=> it.kind !== 'added');
    doc.setFillColor.apply(doc, neg ? [253,236,234] : ISS.length ? [234,241,252] : [234,245,236]);
    doc.setDrawColor.apply(doc, neg ? [200,60,60] : ISS.length ? [47,111,228] : [80,140,90]);
    doc.roundedRect(mX, y, cW, h, 2, 2, 'FD');
    doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.setTextColor.apply(doc, neg ? [170,40,40] : ISS.length ? [40,90,190] : [50,110,60]);
    doc.text(T(ISS.length ? 'CAMBIOS SOBRE LO PROGRAMADO: NO HECHO, SIN MARCAR Y AÑADIDO' : 'SE HIZO TODO LO PROGRAMADO'), mX + 4, y + 6.5);
    let yy = y + 12;
    ISS.forEach(it=>{
      doc.setFont('helvetica','bold'); doc.setFontSize(9.5); doc.setTextColor(40,40,40);
      const head = T(it.day + ' · ');
      doc.text(head, mX + 4, yy);
      const w0 = doc.getTextWidth(head);
      doc.setFont('helvetica','normal');
      const rest = doc.splitTextToSize(T(it.what + '  →  '), cW - 70 - w0)[0];
      doc.text(rest, mX + 5.5 + w0, yy);
      doc.setFont('helvetica','bold'); doc.setTextColor.apply(doc, it.kind === 'unmarked' ? [214,110,30] : it.kind === 'added' ? [40,90,190] : [200,60,60]);
      doc.text(doc.splitTextToSize(T(it.why), 64)[0], pageW - mX - 4, yy, { align:'right' });
      yy += 5.4;
    });
    y += h + 5;
  }

  // Días
  W.days.forEach(D=>{
    brk(22);
    doc.setFillColor(201,154,46); doc.rect(mX, y, 2.2, 8, 'F');
    doc.setFont('helvetica','bold'); doc.setFontSize(12.5); doc.setTextColor(25,25,25);
    doc.text(T(D.name.toUpperCase() + (D.dateStr ? '  ·  ' + D.dateStr : '')), mX + 5, y + 6);
    const dayTrained = !D.off && D.blocks.some(b=> b.rows.some(r=> r.rating || r.off));
    if (dayTrained && D.dTot){ doc.setFont('helvetica','bold'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, D.dOk < D.dTot ? [200,60,60] : [50,110,60]);
      doc.text(T('Hecho: ' + D.dOk + ' de ' + D.dTot + ' pesos (' + Math.round(100 * D.dOk / D.dTot) + '%)'), pageW - mX, y + 11.5, { align:'right' }); }
    doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(80,80,80);
    const durTxt = D.dur ? ('Duración: ' + (D.dur.running ? 'en curso' : wo2Dur(D.dur.ms) + '  (' + wo2Hm(D.dur.start) + ' - ' + wo2Hm(D.dur.end) + ')')) : (D.blocks.length && !D.off && !D.movedTo ? 'Duración: sin cronometrar' : '');
    if (durTxt) doc.text(T(durTxt), pageW - mX, y + 6, { align:'right' });
    y += (dayTrained && D.dTot) ? 15 : 11;
    if (D.movedTo){
      doc.setFontSize(10); doc.setTextColor(90,90,90);
      doc.text(T('Entreno pasado al ' + DAY_NAMES[D.movedTo] + ' (aparece en ese día).'), mX + 5, y); y += 8; return;
    }
    if (D.off){
      doc.setFont('helvetica','bold'); doc.setFontSize(10); doc.setTextColor(200,60,60);
      doc.text(T('NO ENTRENADO — ' + wo2ReasonText(D.off)), mX + 5, y); y += 7;
    }
    if (D.blocks.length){
      const cols = [ { t:'MOVIMIENTO', w:52 }, { t:'PESO', w:20 }, { t:'SERIES × REPS', w:30 }, { t:'RESULTADO', w:44 }, { t:'NOTAS', w:cW-146 } ];
      const rows = [];
      D.blocks.forEach((b, bi)=>{
        b.rows.forEach((r, ri)=>{
          rows.push({
            group: bi,
            cells: [ ri === 0 ? b.name + (b.from ? '\n(del ' + DAY_NAMES[b.from] + ')' : '') + (b.dur ? '\nTiempo: ' + b.dur : '') : '', r.kg + (r.added ? ' (+)' : ''), r.sr + (r.added ? '\nAÑADIDO' : ''), (!r.off && !r.rating && dayTrained ? 'SIN MARCAR (¿no hecho?)' : r.res), ri === 0 ? (b.note || '') : '' ],
            styles: [ { bold:true }, { bold:true }, {}, { color: r.off ? [200,60,60] : (r.rating ? RC[r.rating] : (dayTrained ? [214,110,30] : [150,150,150])), bold: !!(r.off || r.rating || dayTrained) }, { color:[90,90,90] } ]
          });
        });
      });
      table(cols, rows);
    }
    const bits = [];
    if (D.rpe != null) bits.push('RPE ' + D.rpe + '/10');
    if (D.feeling) bits.push('Sensación: ' + feelingLabel(D.feeling));
    if (bits.length || D.note){
      doc.setFontSize(9.5); doc.setTextColor(50,50,50);
      if (bits.length){ brk(6); doc.setFont('helvetica','bold'); doc.text(T(bits.join('   ·   ')), mX + 2, y); y += 5; }
      if (D.note){
        doc.setFont('helvetica','normal');
        doc.splitTextToSize(T('Nota del día: ' + D.note), cW - 4).forEach(l=>{ brk(5); doc.text(l, mX + 2, y); y += 4.6; });
      }
    }
    if (D.vids.length){
      doc.setFontSize(9.5);
      D.vids.forEach(v=>{
        brk(6);
        doc.setFont('helvetica','normal'); doc.setTextColor(50,50,50);
        const lbl = T('Vídeo · ' + (v.label || 'serie') + ' · ' + wo2Hm(v.createdAt || Date.now()));
        doc.text(lbl, mX + 2, y);
        doc.setTextColor(30,100,200); doc.setFont('helvetica','bold');
        doc.textWithLink('Ver vídeo', mX + 4 + doc.getTextWidth(lbl), y, { url: wo2VideoLink(v, v.label) });
        y += 5;
        if (v.analysis && v.analysis.text){
          doc.setFont('helvetica','normal'); doc.setFontSize(8.8); doc.setTextColor(70,70,70);
          doc.splitTextToSize(T('Análisis de técnica (IA): ' + v.analysis.text), cW - 10).forEach(l=>{ brk(4.6); doc.text(l, mX + 6, y); y += 4.2; });
          doc.setFontSize(9.5); y += 1.5;
          const FR = (typeof window !== 'undefined' && window.WO2_FRAMES) ? window.WO2_FRAMES[v.id] : null;
          if (FR && FR.img){
            const iw = Math.min(cW - 12, 125), ih = iw * (FR.h || 1) / (FR.w || 1);
            brk(ih + 8);
            doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(120,120,120);
            doc.text(T('Fotogramas analizados (el número de cada uno es el que cita el análisis):'), mX + 6, y + 2); y += 4;
            try{ doc.addImage(FR.img, 'JPEG', mX + 6, y, iw, ih); y += ih + 4; }catch(e){}
          }
        }
      });
    }
    y += 5;
  });

  // Sensación general
  y += 3; brk(30);
  doc.setFont('helvetica','bold'); doc.setFontSize(12.5); doc.setTextColor(201,154,46);
  doc.text('SENSACIÓN GENERAL DE LA SEMANA', mX, y); y += 7;
  doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.setTextColor(35,35,35);
  const sens = [
    'Valoración media de los pesos: ' + (W.avg != null ? W.avg.toFixed(1) + '/5 (' + WO2_RATING_TXT[Math.round(W.avg)] + ')' : 'sin datos'),
    'RPE medio: ' + (W.avgRpe != null ? W.avgRpe.toFixed(1) + '/10' : 'sin registrar'),
    'Sensación por día: ' + (W.days.filter(D=> D.feeling).map(D=> D.name + ' ' + T(feelingLabel(D.feeling))).join(' · ') || 'sin registrar')
  ];
  const offDays = W.days.filter(D=> D.off);
  if (offDays.length) sens.push('Días no entrenados: ' + offDays.map(D=> D.name + ' (' + wo2ReasonText(D.off) + ')').join(' · '));
  if (plan.weekComment) sens.push('Comentario del atleta: ' + plan.weekComment);
  sens.forEach(s=> doc.splitTextToSize(T(s), cW).forEach(l=>{ brk(5.5); doc.text(l, mX, y); y += 5.2; }));
  y += 5;

  // Tonelaje por movimiento
  brk(24);
  doc.setFont('helvetica','bold'); doc.setFontSize(12.5); doc.setTextColor(201,154,46);
  doc.text('TONELAJE POR MOVIMIENTO', mX, y); y += 5;
  const mrows = W.moves.map((m, n)=>({ group:n, cells:[ m.name, String(m.series), String(m.reps), Math.round(m.ton).toLocaleString('es-ES') + ' kg' ], styles:[ {bold:true}, {}, {}, {bold:true} ] }));
  mrows.push({ group:'t', cells:[ 'TOTAL', String(W.moves.reduce((a,m)=>a+m.series,0)), String(W.moves.reduce((a,m)=>a+m.reps,0)), W.ton.toLocaleString('es-ES') + ' kg' ], styles:[ {bold:true}, {bold:true}, {bold:true}, {bold:true, color:[201,154,46]} ] });
  table([ { t:'MOVIMIENTO', w:90 }, { t:'SERIES', w:28 }, { t:'REPETICIONES', w:32 }, { t:'TONELAJE', w:cW-150 } ], mrows);

  // ---------- Gráficas ----------
  function chartBox(x, yT, w, h, title, right){
    doc.setDrawColor(222,224,228); doc.setLineWidth(0.3); doc.roundedRect(x, yT, w, h, 2, 2, 'S');
    doc.setFont('helvetica','bold'); doc.setFontSize(9.5); doc.setTextColor(35,35,35);
    doc.text(T(title), x + 4, yT + 6.5);
    if (right){ doc.setFontSize(9); doc.setTextColor(201,154,46); doc.text(T(right), x + w - 4, yT + 6.5, { align:'right' }); }
  }
  // Barras verticales: items = [{ label, value, txt, color }]
  function barChart(x, yT, w, h, title, items, right){
    chartBox(x, yT, w, h, title, right);
    const top = yT + 15, bottom = yT + h - 8, ch = bottom - top;
    const max = Math.max.apply(null, items.map(it=> it.value).concat([0])) || 1;
    const n = items.length || 1, slot = (w - 8) / n, bw = Math.min(14, slot * 0.6);
    doc.setDrawColor(200,200,205); doc.line(x + 4, bottom, x + w - 4, bottom);
    items.forEach((it, k)=>{
      const cx = x + 4 + slot * k + slot / 2;
      const bh = it.value > 0 ? Math.max(0.8, ch * it.value / max) : 0;
      if (bh){ doc.setFillColor.apply(doc, it.color || [201,154,46]); doc.rect(cx - bw/2, bottom - bh, bw, bh, 'F'); }
      doc.setFont('helvetica','bold'); doc.setFontSize(7.2); doc.setTextColor(40,40,40);
      doc.text(T(it.txt), cx, bottom - bh - 1.5, { align:'center' });
      doc.setFont('helvetica','normal'); doc.setFontSize(7.5); doc.setTextColor(110,110,110);
      doc.text(T(it.label), cx, bottom + 4.5, { align:'center' });
    });
  }
  const RCOL = (avg)=> avg == null ? [160,160,165] : RC[Math.round(avg)] || [160,160,165];
  const tDays = W.days.filter(D=> !D.movedTo && D.blocks.length);
  const short = (D)=> D.name.slice(0,3);
  const graphs = tDays.length || W.moves.length;
  if (graphs){
    y += 4; brk(70);
    doc.setFont('helvetica','bold'); doc.setFontSize(12.5); doc.setTextColor(201,154,46);
    doc.text('GRÁFICAS DE LA SEMANA', mX, y); y += 4;
    const gw = (cW - 6) / 2, gh = 56;
    if (tDays.length){
      brk(gh + 4);
      barChart(mX, y, gw, gh, 'Tonelaje por día (kg)',
        tDays.map(D=>({ label: short(D), value: D.ton, txt: D.ton ? D.ton.toLocaleString('es-ES') : (D.off ? 'no' : '0'), color:[201,154,46] })),
        W.ton.toLocaleString('es-ES') + ' kg');
      barChart(mX + gw + 6, y, gw, gh, 'Duración del entreno (min)',
        tDays.map(D=>{ const m = D.dur && !D.dur.running ? Math.round(D.dur.ms / 60000) : 0; return { label: short(D), value: m, txt: m ? String(m) : '—', color:[63,111,159] }; }),
        W.timeMs ? wo2Dur(W.timeMs) : '');
      y += gh + 5;
      brk(gh + 4);
      barChart(mX, y, gw, gh, 'Valoración media por día (1-5)',
        tDays.map(D=>({ label: short(D), value: D.avg || 0, txt: D.avg != null ? D.avg.toFixed(1) : '—', color: RCOL(D.avg) })),
        W.avg != null ? W.avg.toFixed(1) + '/5' : '');
      const rp = tDays.map(D=>({ label: short(D), value: D.rpe || 0, txt: D.rpe != null ? String(D.rpe) : '—', color: D.rpe == null ? [160,160,165] : D.rpe >= 9 ? [200,70,40] : D.rpe >= 7 ? [214,110,30] : [80,110,25] }));
      barChart(mX + gw + 6, y, gw, gh, 'RPE por día (1-10)', rp, W.avgRpe != null ? 'media ' + W.avgRpe.toFixed(1) : '');
      y += gh + 5;
    }
    // Tonelaje por movimiento: barras horizontales
    if (W.moves.length){
      const mv = W.moves.slice(0, 12), rowH = 6.2, hh = 14 + mv.length * rowH;
      brk(hh + 4);
      chartBox(mX, y, cW, hh, 'Tonelaje por movimiento (kg)', W.ton.toLocaleString('es-ES') + ' kg');
      const lw = 62, bx = mX + 4 + lw, bwMax = cW - lw - 30;
      const max = Math.max.apply(null, mv.map(m=> m.ton)) || 1;
      mv.forEach((m, k)=>{
        const yy = y + 12 + k * rowH;
        doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(50,50,50);
        doc.text(doc.splitTextToSize(T(m.name), lw - 2)[0], mX + 4, yy + 3.6);
        doc.setFillColor(201,154,46); doc.rect(bx, yy + 0.6, Math.max(0.8, bwMax * m.ton / max), rowH - 2, 'F');
        doc.setFont('helvetica','bold'); doc.setTextColor(35,35,35);
        doc.text(Math.round(m.ton).toLocaleString('es-ES') + ' kg', bx + Math.max(0.8, bwMax * m.ton / max) + 2, yy + 3.6);
      });
      y += hh + 5;
    }
  }
  // Evolución: peso MÁXIMO HECHO de cada movimiento de esta semana en las
  // semanas anteriores (por fecha, no por número de semana), lo marcado de verdad.
  const EV = wo2Evolution(plan, W);
  if (EV.length){
    y += 2; brk(26 + Math.max(50, 20 + EV[0].points.length * 5.2) + 4);
    doc.setFont('helvetica','bold'); doc.setFontSize(12.5); doc.setTextColor(201,154,46);
    doc.text('EVOLUCIÓN DE CADA MOVIMIENTO', mX, y); y += 2;
    doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(110,110,110);
    doc.splitTextToSize(T('Peso máximo HECHO (marcado) cada semana en los movimientos de esta semana, hasta 8 semanas atrás, ordenadas por fecha. A la derecha, el día y la serie de la que sale cada peso, para comprobarlo. Color del punto = valoración media de ese movimiento esa semana.'), cW).forEach(l=>{ doc.text(l, mX, y + 4); y += 3.8; });
    y += 4;
    EV.forEach((mc)=>{
      const pts = mc.points, kgs = pts.map(p=> p.kg);
      const gh = Math.max(50, 16 + pts.length * 5.2 + 4);
      brk(gh + 4);
      const mn = Math.min.apply(null, kgs), mxk = Math.max.apply(null, kgs), rg = (mxk - mn) || 1;
      chartBox(mX, y, cW, gh, mc.name, 'máx ' + mxk + ' kg');
      // Gráfica (izquierda)
      const gwid = cW * 0.52;
      const pl = mX + 9, pr = mX + gwid - 6, pt = y + 16, pb = y + gh - 12;
      doc.setDrawColor(235,235,238); doc.line(pl, pb, pr, pb); doc.line(pl, pt, pr, pt);
      const cs = pts.map((p, i)=>({ x: pts.length > 1 ? pl + (pr - pl) * i / (pts.length - 1) : (pl + pr) / 2, y: pb - (p.kg - mn) / rg * (pb - pt), p }));
      doc.setDrawColor(63,111,159); doc.setLineWidth(0.6);
      for (let i = 0; i < cs.length - 1; i++) doc.line(cs[i].x, cs[i].y, cs[i+1].x, cs[i+1].y);
      doc.setLineWidth(0.3);
      cs.forEach(c=>{
        doc.setFillColor.apply(doc, RCOL(c.p.avg)); doc.circle(c.x, c.y, c.p.current ? 2 : 1.5, 'F');
        doc.setFont('helvetica','bold'); doc.setFontSize(6.8); doc.setTextColor(40,40,40);
        doc.text(String(c.p.kg), c.x, c.y - 2.6, { align:'center' });
        const g = c.p.current ? 40 : 120;
        doc.setFont('helvetica', c.p.current ? 'bold' : 'normal'); doc.setFontSize(6.8); doc.setTextColor(g, g, g);
        doc.text(T(c.p.label), c.x, y + gh - 6.5, { align:'center' });
        doc.setFont('helvetica','normal'); doc.setFontSize(6); doc.setTextColor(140,140,140);
        doc.text(T(c.p.date), c.x, y + gh - 3.2, { align:'center' });
      });
      // De dónde sale cada punto (derecha)
      const lx = mX + gwid + 2;
      doc.setDrawColor(230,230,233); doc.line(lx - 2, y + 10, lx - 2, y + gh - 3);
      doc.setFont('helvetica','bold'); doc.setFontSize(7.5); doc.setTextColor(110,110,110);
      doc.text('SEMANA', lx + 1, y + 13); doc.text('PESO', lx + 31, y + 13); doc.text(T('DÍA Y SERIE'), lx + 46, y + 13);
      pts.forEach((p, i)=>{
        const yy = y + 18.5 + i * 5.2;
        doc.setFont('helvetica', p.current ? 'bold' : 'normal'); doc.setFontSize(8.3); doc.setTextColor(40,40,40);
        doc.text(T(p.label + ' · ' + p.date), lx + 1, yy);
        doc.setFont('helvetica','bold');
        doc.text(p.kg + ' kg', lx + 31, yy);
        doc.setFont('helvetica','normal'); doc.setTextColor(90,90,90);
        const sr = p.src ? p.src.day + ' · ' + p.src.sr + (p.src.r ? ' · ' + p.src.r + '/5' : '') : '';
        doc.text(doc.splitTextToSize(T(sr), cW - gwid - 46)[0] || '', lx + 46, yy);
      });
      y += gh + 5;
    });
  }

  memoText = wo2WeekReading(W);
  if (memoText){
    y += 6; brk(16);
    doc.setFont('helvetica','bold'); doc.setFontSize(12.5); doc.setTextColor(201,154,46);
    doc.text('LECTURA DEL ENTRENADOR', mX, y); y += 6;
    doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.setTextColor(35,35,35);
    doc.splitTextToSize(T(memoText), cW).forEach(l=>{ brk(5.5); doc.text(l, mX, y); y += 5.2; });
  }

  const pc = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pc; i++){
    doc.setPage(i); doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(160,160,160);
    doc.text('Generado el ' + new Date().toLocaleDateString('es-ES') + '   ·   página ' + i + ' de ' + pc, mX, pageH - 7);
  }
  const fileWeek = (plan.meta && plan.meta.week != null) ? ('semana' + plan.meta.week) : 'programacion';
  doc.save('informe-semanal-' + fileWeek + '.pdf');
}

// ===== «Terminar ejercicio»: ¿qué pasa con los pesos que quedan sin marcar? =====
function wo2StopExercise(plan, day, exIdx, entry, goLast){
  const left = [];
  (entry.sets || []).forEach((s, si)=>{ if (!wo2SetResolved(plan, day, exIdx, si)) left.push(si); });
  if (!left.length || typeof wo2Modal !== 'function' || !wo2CanEdit()){ goLast(); return; }
  wo2Modal('Terminar ejercicio', (body, close)=>{
    const p = document.createElement('div'); p.className = 'wo2-lbl';
    p.textContent = 'Quedan ' + left.length + (left.length === 1 ? ' peso sin marcar: ' : ' pesos sin marcar: ') + left.map(si=> kgDisplayText(entry.sets[si])).join(', ') + '. ¿Los dejas sin hacer?';
    body.appendChild(p);
    const get = wo2ReasonPicker(body, { reason: null });
    const yes = document.createElement('button'); yes.className = 'wo2-save'; yes.textContent = 'Sí, no los hice (se marcan como «no hecho»)';
    yes.onclick = ()=>{
      const r = get();
      left.forEach(si=>{ wo2X().setOff[checkKey(plan, day, exIdx, si)] = Object.assign({ mode:'all', at: Date.now() }, r); });
      try{ recordDayDate(plan, day); }catch(e){}
      wo2Save(); close(); goLast();
    };
    body.appendChild(yes);
    const no = document.createElement('button'); no.className = 'wo2-link'; no.textContent = 'No, los hice: los marcaré después';
    no.onclick = ()=>{ close(); goLast(); };
    body.appendChild(no);
  });
}
