#!/usr/bin/env python3
"""PDF semanal del box → cada día con tres apartados: Calentamiento, Entreno y
Post entreno.

- Copia pdf-plan.js (lector del PDF) dentro del HTML original.
- handleFile: si el PDF es de ese formato, lo lee con wo2TryBoxPdf.
- Pantalla del día: cabeceras de apartado, tarjetas de circuito con botón por
  ronda (se guarda en wo2x.rounds) y nota/porcentaje en los ejercicios.
Uso: python3 patch_original_pdfbox.py ruta/mi-plan-halterofilia.html
"""
import os, sys

path = sys.argv[1]
h = open(path, encoding='utf-8').read()
here = os.path.dirname(os.path.abspath(__file__))
PDFJS = open(os.path.join(here, '..', 'pdf-plan.js'), encoding='utf-8').read()

MARK = '/* ==== WO2 PDF BOX ===='
END = '/* ==== FIN WO2 PDF BOX ==== */'

UI = r'''
// ---------- Apartados del día: calentamiento · entreno · post entreno ----------
var WO2_SECTIONS = { warm:['🔥','Calentamiento'], main:['🏋️','Entreno'], post:['💪','Post entreno'] };
function wo2DayHasSections(entries){ return (entries || []).some(e=> e && e.type === 'circuit'); }
function wo2SectionOf(e){ return e.type === 'circuit' ? (e.section || 'post') : (e.section || 'main'); }
function wo2RoundsKey(plan, day, idx){ return plan.id + '|' + day + '|' + idx; }
function wo2RoundsGet(plan, day, idx){ const x = wo2X(); x.rounds = x.rounds || {}; return x.rounds[wo2RoundsKey(plan, day, idx)] || []; }
function wo2SectionHeader(key, entries){
  const s = WO2_SECTIONS[key] || WO2_SECTIONS.main;
  const h = document.createElement('div'); h.className = 'wo2-sec';
  let n = '';
  if (key === 'main'){ const k = entries.filter(e=> e.type === 'exercise' && wo2SectionOf(e) === 'main').length; n = k + (k === 1 ? ' ejercicio' : ' ejercicios'); }
  else { const k = entries.filter(e=> e.type === 'circuit' && wo2SectionOf(e) === key).length; n = k + (k === 1 ? ' bloque' : ' bloques'); }
  h.innerHTML = '<span class="wo2-sec-i">' + s[0] + '</span><b>' + s[1] + '</b><em>' + n + '</em>';
  return h;
}
function renderCircuitCard(plan, day, entry, idx){
  const card = el('div','ex-card wo2-circ');
  if (entry.title) card.appendChild(el('div','wo2-circ-t', entry.title));
  (entry.items || []).forEach(t=>{
    const row = el('div','wo2-circ-i');
    const m = String(t).match(/^([\d][\d\/–\-″′".,+]*(?:\s*m\b)?)\s+(.*)$/);
    if (m){ const b = document.createElement('b'); b.textContent = m[1]; row.appendChild(b); row.appendChild(document.createTextNode(' ' + m[2])); }
    else row.textContent = t;
    card.appendChild(row);
  });
  const done = wo2RoundsGet(plan, day, idx);
  const rr = el('div','wo2-rounds');
  const n = Math.max(1, Math.min(12, entry.rounds || 3));
  for (let i = 0; i < n; i++){
    const b = el('button', done[i] ? 'on' : '', 'Ronda ' + (i + 1));
    b.type = 'button';
    b.onclick = ()=>{
      const x = wo2X(); x.rounds = x.rounds || {};
      const k = wo2RoundsKey(plan, day, idx);
      const arr = (x.rounds[k] || []).slice(); arr[i] = !arr[i];
      if (arr.some(Boolean)) x.rounds[k] = arr; else delete x.rounds[k];
      wo2Save(); render();
    };
    rr.appendChild(b);
  }
  card.appendChild(rr);
  const nDone = done.filter(Boolean).length;
  if (nDone) card.appendChild(el('div','wo2-circ-ok', nDone >= n ? '✅ Hecho' : nDone + ' de ' + n + ' rondas'));
  return card;
}
'''

CSS = '''<style>
.wo2-sec{ display:flex; align-items:center; gap:10px; margin:22px 0 10px; padding:12px 14px; border-radius:14px; background:var(--t-accent-soft, rgba(52,209,196,.12)); border:1.5px solid var(--t-accent-edge, var(--t-accent)); }
.wo2-sec-i{ font-size:22px; } .wo2-sec b{ flex:1; font-size:20px; font-weight:900; color:var(--t-text); }
.wo2-sec em{ font-style:normal; font-weight:800; font-size:14px; color:var(--t-accent2, var(--t-accent)); }
.wo2-circ-t{ font-weight:900; font-size:18px; margin-bottom:4px; }
.wo2-circ-i{ padding:9px 0; border-top:1px solid var(--t-line, var(--surface-3)); font-size:17px; line-height:1.35; }
.wo2-circ-t + .wo2-circ-i{ border-top:0; }
.wo2-circ-i b{ color:var(--t-accent2, var(--t-accent)); }
.wo2-rounds{ display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
.wo2-rounds button{ min-width:58px; min-height:46px; padding:0 10px; border-radius:12px; border:2px solid var(--t-edge, var(--surface-3)); background:transparent; color:var(--t-text); font-weight:800; font-size:15px; cursor:pointer; }
.wo2-rounds button.on{ background:var(--t-accent); border-color:var(--t-accent); color:var(--t-ink); }
.wo2-circ-ok{ margin-top:8px; font-weight:800; color:var(--t-good-fg, var(--t-good)); }
.wo2-exnote{ margin-top:4px; font-size:15px; font-weight:700; color:var(--t-muted); }
</style>
'''

block = MARK + ' */\n' + PDFJS.split('*/', 1)[1] + UI + '\n' + END + '\n'
if MARK in h:
    a = h.index(MARK); b = h.index(END, a) + len(END) + 1
    h = h[:a] + block + h[b:]
else:
    h = h.replace('async function parsePdf(arrayBuffer){', block + 'async function parsePdf(arrayBuffer){', 1)

if '.wo2-sec{' not in h:
    h = h.replace('</head>', CSS + '</head>', 1)

# handleFile: probar primero el formato del box
OLD = '''      } else if (isPdf){
        result = await parsePdf(buf);'''
NEW = '''      } else if (isPdf){
        result = (typeof wo2TryBoxPdf === 'function' ? await wo2TryBoxPdf(buf) : null) || await parsePdf(buf);'''
if 'wo2TryBoxPdf(buf)' not in h:
    assert h.count(OLD) == 1, 'handleFile pdf'
    h = h.replace(OLD, NEW)
OLD = "      const plan = { id, meta, days: result.days, uploadedAt: Date.now(), needsReview: !!result.needsReview };\n      const addNew"
NEW = "      const plan = { id, meta, days: result.days, uploadedAt: Date.now(), needsReview: !!result.needsReview };\n      if (result.dayDates && Object.keys(result.dayDates).length) plan.dayDates = result.dayDates;\n      const addNew"
if 'plan.dayDates = result.dayDates' not in h:
    assert h.count(OLD) == 1, 'plan dayDates'
    h = h.replace(OLD, NEW)

# Pantalla del día: apartados y circuitos
OLD = '''    (wo2DayHidden(plan, state.activeDay) ? [] : entries).forEach((entry, idx)=>{
      if (entry.type === 'rest'){'''
NEW = '''    const wo2Secs = wo2DayHasSections(entries); let wo2LastSec = null;
    (wo2DayHidden(plan, state.activeDay) ? [] : entries).forEach((entry, idx)=>{
      if (wo2Secs && (entry.type === 'exercise' || entry.type === 'circuit')){
        const sk = wo2SectionOf(entry);
        if (sk !== wo2LastSec){ section.appendChild(wo2SectionHeader(sk, entries)); wo2LastSec = sk; }
      }
      if (entry.type === 'circuit'){
        section.appendChild(renderCircuitCard(plan, state.activeDay, entry, idx));
        return;
      }
      if (entry.type === 'rest'){'''
if 'const wo2Secs = ' not in h:
    assert h.count(OLD) == 1, 'renderDay entries'
    h = h.replace(OLD, NEW)

# Nota del ejercicio (pausa, tempo…) bajo el nombre
OLD = "  info.appendChild(el('div','ex-sub', subBits.join(' · ')));\n  top.appendChild(info);\n  const entryKey = day + '|' + idx;"
NEW = "  info.appendChild(el('div','ex-sub', subBits.join(' · ')));\n  if (entry.note) info.appendChild(el('div','wo2-exnote', '📝 ' + entry.note));\n  top.appendChild(info);\n  const entryKey = day + '|' + idx;"
if "'wo2-exnote', '📝 ' + entry.note" not in h:
    assert h.count(OLD) == 1, 'exnote'
    h = h.replace(OLD, NEW)

open(path, 'w', encoding='utf-8').write(h)
print('ok')
