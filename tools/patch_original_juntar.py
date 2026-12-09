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
  wo2Modal('Semana juntada', (body, close)=>{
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
    if (after) after();
  });
}
// Al subir: si parece la misma semana que una ya subida, pregunta.
// Devuelve true si se encarga él (y no hay que crear plan nuevo todavía).
function wo2OfferMerge(newPlan, addNew){
  if (typeof wo2Modal !== 'function' || !state.plans || !state.plans.length) return false;
  if (!wo2PlanExDays(newPlan).length) return false;
  const sorted = [...state.plans].sort((a,b)=> b.uploadedAt - a.uploadedAt);
  const wk = newPlan.meta && newPlan.meta.week;
  let target = wk != null ? sorted.find(p=> p.meta && p.meta.week === wk) : null;
  if (!target && Date.now() - sorted[0].uploadedAt < 10 * 86400000) target = sorted[0];
  if (!target) return false;
  wo2Modal('¿Es de la misma semana?', (body, close)=>{
    const p = document.createElement('div'); p.className = 'wo2-lbl'; p.style.cssText = 'font-size:17px;line-height:1.5;text-transform:none;';
    p.innerHTML = 'Ya tienes subida la <b>' + wo2Esc(wo2PlanLabel(target)) + '</b> con: <b>' + (wo2DaysTxt(wo2PlanExDays(target)) || 'nada') + '</b>.<br>' +
      'Este archivo trae: <b>' + wo2DaysTxt(wo2PlanExDays(newPlan)) + '</b>.';
    body.appendChild(p);
    const yes = document.createElement('button'); yes.className = 'wo2-save';
    yes.textContent = '🔗 Sí, añadir a esa semana';
    yes.onclick = ()=>{
      close();
      const r = wo2MergeDaysInto(target, newPlan, null);
      persistUserData();
      state.activePlanId = target.id;
      state.activeDay = (r.added[0] || r.replaced[0] || null);
      state.error = null;
      state.reviewDismissed = !target.needsReview;
      render();
      wo2MergeReport(target, r);
    };
    body.appendChild(yes);
    const no = document.createElement('button'); no.className = 'wo2-save';
    no.style.cssText = 'margin-top:12px;background:var(--surface-2);color:var(--chalk);border:2px solid var(--surface-3);';
    no.textContent = 'No, es una semana nueva';
    no.onclick = ()=>{ close(); addNew(); };
    body.appendChild(no);
  });
  return true;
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
      if (state.plans.length > 1){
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

open(path, 'w', encoding='utf-8').write(h)
print('ok')
