#!/usr/bin/env python3
"""Juntar dos archivos de la MISMA semana en un solo plan.

- Al subir un archivo, si ya hay una semana con el mismo número (o la última
  subida es reciente), pregunta si es la misma semana y añade los días nuevos.
- En «Semanas anteriores», botón 🔗 para juntar una semana ya subida con otra
  (mueve también lo marcado: pesos hechos, notas, tiempos, no hecho…).
Uso: python3 patch_original_juntar.py ruta/mi-plan-halterofilia.html
"""
import sys

path = sys.argv[1]
h = open(path, encoding='utf-8').read()
MARK = '/* ==== WO2 JUNTAR SEMANAS ==== */'

JS = MARK + r'''
// En WorkOut las semanas son del entrenador (se guardan en su ficha): allí se
// juntan al subirlas desde la ficha del atleta, no aquí.
function wo2IsWorkOut(){ try{ return typeof WO2 !== 'undefined' && !!WO2; }catch(e){ return true; } }
function wo2ExOnly(entries){ return (entries || []).filter(e=> e && e.type === 'exercise'); }
function wo2PlanExDays(p){ return DAY_ORDER.filter(d=> wo2ExOnly(p.days && p.days[d]).length); }
function wo2DaySig(entries){
  return JSON.stringify(wo2ExOnly(entries).map(e=> [e.code == null ? null : String(e.code), (e.name || '').toLowerCase(),
    (e.sets || []).map(s=> [s.kg, s.series, s.reps])]));
}
function wo2DayStores(){
  const out = [state.checks || {}, state.seriesProgress || {}, state.notes || {}];
  const x = state.wo2x || {};
  Object.keys(x).forEach(k=>{ if (x[k] && typeof x[k] === 'object' && !Array.isArray(x[k])) out.push(x[k]); });
  return out;
}
function wo2DayHasMarks(planId, d){
  const a = planId + '|' + d, b = a + '|';
  return wo2DayStores().some(st=> Object.keys(st).some(k=> (k === a || k.startsWith(b)) && st[k]));
}
// Pasa todo lo guardado del día d del plan origen al plan destino
function wo2RekeyDay(fromId, toId, d){
  const a = fromId + '|' + d, b = a + '|';
  wo2DayStores().forEach(st=>{
    Object.keys(st).forEach(k=>{
      if (k === a || k.startsWith(b)){ st[toId + '|' + d + k.slice(a.length)] = st[k]; delete st[k]; }
    });
  });
}
function wo2ClearDay(planId, d){
  const a = planId + '|' + d, b = a + '|';
  wo2DayStores().forEach(st=> Object.keys(st).forEach(k=>{ if (k === a || k.startsWith(b)) delete st[k]; }));
}
// Junta los días con ejercicios de src dentro de target.
// srcId: si src es un plan ya guardado, se mueven también sus marcas.
function wo2MergeDaysInto(target, src, srcId){
  const r = { added:[], replaced:[], same:[], kept:[] };
  target.days = target.days || {};
  DAY_ORDER.forEach(d=>{
    const se = src.days && src.days[d];
    if (!wo2ExOnly(se).length) return;
    const te = target.days[d];
    const copy = ()=>{
      target.days[d] = JSON.parse(JSON.stringify(se));
      if (src.dayDates && src.dayDates[d]){ target.dayDates = target.dayDates || {}; target.dayDates[d] = src.dayDates[d]; }
    };
    if (!wo2ExOnly(te).length){
      copy(); if (srcId) wo2RekeyDay(srcId, target.id, d); r.added.push(d);
    } else if (wo2DaySig(te) === wo2DaySig(se)){
      if (srcId && !wo2DayHasMarks(target.id, d) && wo2DayHasMarks(srcId, d)) wo2RekeyDay(srcId, target.id, d);
      r.same.push(d);
    } else if (wo2DayHasMarks(target.id, d)){
      r.kept.push(d);
    } else {
      wo2ClearDay(target.id, d); copy(); if (srcId) wo2RekeyDay(srcId, target.id, d); r.replaced.push(d);
    }
  });
  if (src.needsReview && (r.added.length || r.replaced.length)) target.needsReview = true;
  target.meta = target.meta || {};
  Object.keys(src.meta || {}).forEach(k=>{ if (target.meta[k] == null && src.meta[k] != null) target.meta[k] = src.meta[k]; });
  return r;
}
function wo2PlanLabel(p){
  const wk = p.meta && p.meta.week != null ? 'Semana ' + p.meta.week : (p.customName || 'Plan');
  return wk + ' (subida el ' + new Date(p.uploadedAt).toLocaleDateString('es-ES', {day:'numeric', month:'numeric'}) + ')';
}
function wo2DaysTxt(ds){ return ds.map(d=> DAY_NAMES[d]).join(', '); }
function wo2MergeReport(target, r, after){
  wo2Modal('Semana ampliada', (body, close)=>{
    const p = document.createElement('div'); p.className = 'wo2-lbl'; p.style.cssText = 'font-size:17px;line-height:1.5;text-transform:none;';
    const lines = [];
    if (r.added.length) lines.push('✅ Añadido: <b>' + wo2DaysTxt(r.added) + '</b>');
    if (r.replaced.length) lines.push('🔄 Actualizado (no tenía nada marcado): <b>' + wo2DaysTxt(r.replaced) + '</b>');
    if (r.same.length) lines.push('= Ya estaba igual: ' + wo2DaysTxt(r.same));
    if (r.kept.length) lines.push('⚠️ No cambiado porque ya tenía pesos marcados: <b>' + wo2DaysTxt(r.kept) + '</b>. Si el entrenador lo ha cambiado, edítalo a mano.');
    if (!lines.length) lines.push('El archivo no traía ningún día nuevo.');
    p.innerHTML = 'Todo queda en <b>' + wo2Esc(wo2PlanLabel(target)) + '</b>.<br><br>' + lines.join('<br>');
    body.appendChild(p);
    const ok = document.createElement('button'); ok.className = 'wo2-save'; ok.textContent = 'Vale';
    ok.onclick = close; body.appendChild(ok);
    if (after) after(body, close);
  });
}
// Al subir: si es la misma semana que una ya subida, la AMPLÍA sola
// (sin crear otra). Se puede deshacer desde el aviso.
function wo2MergeTarget(newPlan){
  if (!state.plans || !state.plans.length || !wo2PlanExDays(newPlan).length) return null;
  const sorted = [...state.plans].sort((a,b)=> b.uploadedAt - a.uploadedAt);
  const wk = newPlan.meta && newPlan.meta.week;
  if (wk != null){
    const same = sorted.find(p=> p.meta && p.meta.week === wk);
    if (same) return same;
  }
  const last = sorted[0];
  const lastWk = last.meta && last.meta.week;
  if (wk != null && lastWk != null && wk !== lastWk) return null;   // otra semana
  if (Date.now() - last.uploadedAt > 10 * 86400000) return null;
  // Sin número de semana: solo si no choca con días ya entrenados distintos
  const clash = wo2PlanExDays(newPlan).some(d=> wo2ExOnly(last.days && last.days[d]).length &&
    wo2DaySig(last.days[d]) !== wo2DaySig(newPlan.days[d]) && wo2DayHasMarks(last.id, d));
  return clash ? null : last;
}
function wo2OfferMerge(newPlan, addNew){
  if (typeof wo2Modal !== 'function' || wo2IsWorkOut()) return false;
  const target = wo2MergeTarget(newPlan);
  if (!target) return false;
  const snap = JSON.stringify({ days: target.days, dayDates: target.dayDates || null, meta: target.meta, needsReview: !!target.needsReview });
  const r = wo2MergeDaysInto(target, newPlan, null);
  persistUserData();
  state.activePlanId = target.id;
  state.activeDay = (r.added[0] || r.replaced[0] || state.activeDay || null);
  state.error = null;
  state.reviewDismissed = !target.needsReview;
  render();
  wo2MergeReport(target, r, (body, close)=>{
    const no = document.createElement('button'); no.className = 'wo2-link';
    no.style.cssText = 'display:block;margin:16px auto 0;font-size:15px;';
    no.textContent = 'Me he equivocado: era otra semana distinta';
    no.onclick = ()=>{
      const o = JSON.parse(snap);
      target.days = o.days; target.meta = o.meta; target.needsReview = o.needsReview;
      if (o.dayDates) target.dayDates = o.dayDates; else delete target.dayDates;
      close(); addNew();
    };
    body.appendChild(no);
  });
  return true;
}
// Arreglo automático: si hay dos semanas con el mismo número subidas con
// menos de 10 días de diferencia y la más nueva no tiene nada marcado,
// la nueva se junta en la de antes (no se pierde nada).
function wo2HealDup(){
  if (wo2IsWorkOut()) return;
  try{
    const byAge = [...(state.plans || [])].sort((a,b)=> a.uploadedAt - b.uploadedAt);
    let changed = null;
    byAge.forEach(nw=>{
      if (!state.plans.includes(nw) || !nw.meta || nw.meta.week == null) return;
      const old = byAge.find(o=> o !== nw && state.plans.includes(o) && o.meta && o.meta.week === nw.meta.week &&
        o.uploadedAt < nw.uploadedAt && nw.uploadedAt - o.uploadedAt < 10 * 86400000);
      if (!old) return;
      if (DAY_ORDER.some(d=> wo2DayHasMarks(nw.id, d))) return;
      const r = wo2MergeDaysInto(old, nw, nw.id);
      if (!r.kept.length) state.plans = state.plans.filter(x=> x.id !== nw.id);
      if (state.activePlanId === nw.id) state.activePlanId = old.id;
      changed = { old, r };
    });
    if (changed){ persistUserData(); render(); wo2MergeReport(changed.old, changed.r); }
  }catch(e){ console.warn('wo2HealDup', e); }
}
// Desde «Semanas anteriores»: juntar la semana src dentro de otra
function wo2AskJoinPlan(src){
  const others = [...state.plans].filter(p=> p.id !== src.id).sort((a,b)=> b.uploadedAt - a.uploadedAt);
  if (!others.length) return;
  wo2Modal('Juntar con otra semana', (body, close)=>{
    const p = document.createElement('div'); p.className = 'wo2-lbl'; p.style.cssText = 'font-size:17px;line-height:1.5;text-transform:none;';
    p.innerHTML = 'Los días de <b>' + wo2Esc(wo2PlanLabel(src)) + '</b> (' + (wo2DaysTxt(wo2PlanExDays(src)) || 'sin ejercicios') +
      ') pasan, con todo lo marcado, a la semana que elijas:';
    body.appendChild(p);
    others.slice(0, 8).forEach(t=>{
      const b = document.createElement('button'); b.className = 'wo2-save'; b.style.marginTop = '10px';
      b.textContent = wo2PlanLabel(t) + ' · ' + (wo2DaysTxt(wo2PlanExDays(t)) || 'vacía');
      b.onclick = ()=>{
        close();
        const r = wo2MergeDaysInto(t, src, src.id);
        // Si no ha quedado nada sin pasar, la semana duplicada se quita
        if (!r.kept.length){
          state.plans = state.plans.filter(x=> x.id !== src.id);
          wo2DayStores().forEach(st=> Object.keys(st).forEach(k=>{ if (k.startsWith(src.id + '|')) delete st[k]; }));
        }
        persistUserData();
        state.activePlanId = t.id; state.activeDay = null; state.showHistory = false;
        state.reviewDismissed = !t.needsReview;
        render();
        wo2MergeReport(t, r);
      };
      body.appendChild(b);
    });
  });
}
'''

if MARK in h:
    a = h.index(MARK)
    b = h.index('function handleFile(file){', a)
    h = h[:a] + JS + '\n' + h[b:]
else:
    h = h.replace('function handleFile(file){', JS + '\nfunction handleFile(file){', 1)

OLD = '''      const plan = { id, meta, days: result.days, uploadedAt: Date.now(), needsReview: !!result.needsReview };
      state.plans.push(plan);
      persistUserData();
      state.activePlanId = id;
      state.activeDay = null;
      state.error = null;
      state.reviewDismissed = false;
      render();'''
NEW = '''      const plan = { id, meta, days: result.days, uploadedAt: Date.now(), needsReview: !!result.needsReview };
      const addNew = ()=>{
        state.plans.push(plan);
        persistUserData();
        state.activePlanId = id;
        state.activeDay = null;
        state.error = null;
        state.reviewDismissed = false;
        render();
      };
      if (typeof wo2OfferMerge === 'function' && wo2OfferMerge(plan, addNew)) return;
      addNew();'''
if 'wo2OfferMerge(plan, addNew)' not in h:
    assert h.count(OLD) == 1, 'handleFile no encontrado'
    h = h.replace(OLD, NEW)

OLDB = '''      btns.appendChild(renBtn);
      const delBtn = el('button', null, '🗑');'''
NEWB = '''      btns.appendChild(renBtn);
      if (state.plans.length > 1 && !(typeof wo2IsWorkOut === 'function' && wo2IsWorkOut())){
        const joinBtn = el('button', null, '🔗');
        joinBtn.title = 'Juntar con otra semana';
        joinBtn.style.cssText = 'background:none;border:1px solid var(--surface-3);color:var(--muted);width:34px;height:34px;border-radius:8px;cursor:pointer;flex-shrink:0;font-size:14px;';
        joinBtn.onclick = (e)=>{ e.stopPropagation(); wo2AskJoinPlan(p); };
        btns.appendChild(joinBtn);
      }
      const delBtn = el('button', null, '🗑');'''
if 'wo2AskJoinPlan(p)' not in h:
    assert h.count(OLDB) == 1, 'botones historial no encontrados'
    h = h.replace(OLDB, NEWB)

OLDR = "function renderApp(plan){\n"
if 'wo2HealDup, 400' not in h:
    assert h.count(OLDR) == 1
    h = h.replace(OLDR, OLDR + "  if (!window._wo2Healed && typeof wo2HealDup === 'function'){ window._wo2Healed = 1; setTimeout(wo2HealDup, 400); }\n")

open(path, 'w', encoding='utf-8').write(h)
print('ok')
