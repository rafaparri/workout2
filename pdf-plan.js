/* ==== WO2 PDF BOX ====
   Lee las programaciones semanales en PDF del box (formato «A) CALENTAMIENTO ·
   B) HALTEROFILIA · C) PREPARACIÓN FÍSICA», una página por día) y las convierte
   en un plan de la app con tres apartados por día:
     - 🔥 Calentamiento  → entradas { type:'circuit', section:'warm' }
     - 🏋️ Entreno        → ejercicios normales (section:'main'), % pasados a kg
     - 💪 Post entreno   → entradas { type:'circuit', section:'post' }
   Archivo compartido: WorkOut (ficha del atleta y entreno) y Mi Plan Halterofilia
   (copiado dentro del HTML). */
var WO2PDF_DAYS = { 'LUNES':'L', 'MARTES':'M', 'MIÉRCOLES':'X', 'MIERCOLES':'X', 'JUEVES':'J', 'VIERNES':'V', 'SÁBADO':'S', 'SABADO':'S', 'DOMINGO':'D' };
var WO2PDF_MONTHS = { 'ENERO':1, 'FEBRERO':2, 'MARZO':3, 'ABRIL':4, 'MAYO':5, 'JUNIO':6, 'JULIO':7, 'AGOSTO':8, 'SEPTIEMBRE':9, 'SETIEMBRE':9, 'OCTUBRE':10, 'NOVIEMBRE':11, 'DICIEMBRE':12 };
var WO2PDF_RM_KEYS = [ ['arr','Arrancada'], ['dt','Dos tiempos'], ['sq','Sentadilla trasera'], ['fs','Sentadilla frontal'] ];

// Trozos de texto del PDF con su posición, página a página
async function wo2PdfLines(arrayBuffer){
  const src = arrayBuffer instanceof ArrayBuffer ? new Uint8Array(arrayBuffer.slice(0)) : new Uint8Array(arrayBuffer);
  const doc = await window.pdfjsLib.getDocument({ data: src }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++){
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    pages.push(tc.items.map(it=> ({ s: (it.str || '').replace(/\s+/g,' ').trim(), x: it.transform[4], y: it.transform[5], w: it.width || 0 })).filter(it=> it.s));
  }
  return pages;
}
function wo2PdfIsBox(pages){
  const t = pages.map(p=> p.map(i=> i.s).join(' ')).join(' ').toUpperCase();
  return /A\)\s*CALENTAMIENTO|\bA\)\s/.test(t) && /HALTEROFILIA/.test(t) && /CALENTAMIENTO/.test(t);
}
// Mayúsculas → «Frase normal», respetando siglas
function wo2PdfNice(s){
  const keep = ['DB','KB','TRX','RPE','PM','HSPU','AMRAP','EMOM','RM'];
  let t = String(s).toLowerCase().replace(/\s+/g,' ').trim();
  t = t.replace(/[a-záéíóúñ]+/g, w=> keep.includes(w.toUpperCase()) ? w.toUpperCase() : w);
  t = t.replace(/(\d)x(\d)/g, '$1×$2');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function wo2PdfBase(name){
  const n = name.toLowerCase();
  if (/snatch|arrancada/.test(n)) return 'arr';
  if (/front squat|frontal/.test(n)) return 'fs';
  if (/back squat|sentadilla/.test(n)) return 'sq';
  if (/clean|jerk|push press|dos tiempos|envi[oó]n|cargada/.test(n)) return 'dt';
  return null;
}
function wo2PdfReps(raw){
  const r = String(raw).replace(/[()\s]/g,'');
  if (/^\d+$/.test(r)) return { reps: Number(r), repsParts: null };
  const bits = r.split('+');
  if (bits.length > 1 && bits.every(b=> /^\d+$/.test(b))) return { reps: bits.reduce((a,b)=> a + Number(b), 0), repsParts: bits.map(Number) };
  return { reps: parseInt(r, 10) || null, repsParts: null, repsRaw: raw };
}
// Agrupa una lista de trozos (de arriba abajo) en ejercicios: empieza uno nuevo
// cuando la línea empieza por número; si no, es continuación del anterior.
function wo2PdfItems(list){
  const out = [];
  list.sort((a,b)=> b.y - a.y || a.x - b.x).forEach(it=>{
    if (!out.length || /^\d/.test(it.s)) out.push(it.s); else out[out.length-1] += ' ' + it.s;
  });
  return out.map(wo2PdfNice);
}
function wo2PdfRounds(t, def){
  const T = String(t).toUpperCase();
  const r1 = T.match(/(\d+)\s*RONDAS?/); if (r1) return Number(r1[1]);
  const r2 = T.match(/(\d+)\s*[×X]\s*(\d+)/); if (r2) return Number(r2[1]);
  return def;
}
// Analiza las páginas. rm = { arr, dt, sq, fs } en kg (puede faltar alguno).
function wo2PdfParseBox(pages, rm){
  rm = rm || {};
  const days = {}; const dayDates = {}; let week = null, first = null;
  const now = new Date();
  pages.forEach(items=>{
    const U = it=> it.s.toUpperCase();
    // Día y fecha
    let d = null;
    items.forEach(it=>{
      const mh = U(it).match(/^(LUNES|MARTES|MI[ÉE]RCOLES|JUEVES|VIERNES|S[ÁA]BADO|DOMINGO)\s+(\d{1,2})\s+([A-ZÁÉÍÓÚ]+)/);
      if (mh && !d){
        d = WO2PDF_DAYS[mh[1]] || WO2PDF_DAYS[mh[1].normalize('NFD').replace(/[\u0300-\u036f]/g,'')];
        const mo = WO2PDF_MONTHS[mh[3]];
        if (mo){
          let y = now.getFullYear();
          if (mo <= 2 && now.getMonth() >= 10) y++;
          if (mo >= 11 && now.getMonth() <= 1) y--;
          dayDates[d] = y + '-' + String(mo).padStart(2,'0') + '-' + String(mh[2]).padStart(2,'0');
        }
      }
      const mw = U(it).match(/^SEMANA\s+(\d{1,3})/); if (mw) week = Number(mw[1]);
    });
    if (!d) return;
    const yOf = re=> { const f = items.find(it=> re.test(U(it))); return f ? f.y : null; };
    const yA = yOf(/^A\)$|^A\)\s/), yB = yOf(/^B\)$|^B\)\s/), yC = yOf(/^C\)$|^C\)\s/);
    const yTop = yA != null ? yA + 20 : 9999;
    const inBand = (it, hi, lo)=> it.y < hi && it.y > lo;
    const skip = it=> /^[A-C]\)$/.test(U(it)) || /^(CALENTAMIENTO|HALTEROFILIA|PREPARACI[ÓO]N F[ÍI]SICA|POST ?ENTRENO)$/.test(U(it));
    const out = [];
    // A) Calentamiento
    if (yA != null){
      const band = items.filter(it=> inBand(it, yTop, yB != null ? yB : -1) && !skip(it));
      const rTxt = band.find(it=> /^\d+\s*RONDAS?$/.test(U(it)));
      const rounds = rTxt ? wo2PdfRounds(rTxt.s, 3) : 3;
      const its = band.filter(it=> it !== rTxt);
      out.push({ type:'circuit', section:'warm', title: rounds + ' rondas', rounds, items: wo2PdfItems(its) });
    }
    // B) Halterofilia
    if (yB != null){
      const band = items.filter(it=> inBand(it, yB + 6, yC != null ? yC : -1) && !skip(it));
      const isSet = it=> /\d+(?:[.,]\d+)?\s*%\s*\d+\s*[×xX]/.test(it.s);
      const setRows = [];
      band.filter(isSet).forEach(it=>{
        let r = setRows.find(r=> Math.abs(r.y - it.y) < 8);
        if (!r){ r = { y: it.y, parts: [], names: [] }; setRows.push(r); }
        r.parts.push(it);
      });
      band.filter(it=> !isSet(it)).forEach(it=>{
        if (!setRows.length) return;
        const r = setRows.reduce((a,b)=> Math.abs(b.y - it.y) < Math.abs(a.y - it.y) ? b : a);
        r.names.push(it);
      });
      setRows.sort((a,b)=> b.y - a.y).forEach(r=>{
        const clean = r.names.filter(i=> !/^[\/·|]+$/.test(i.s)).sort((a,b)=> b.y - a.y || a.x - b.x);
        const left = clean.filter(i=> i.x < 330), right = clean.filter(i=> i.x >= 330);
        let head = left[0] ? left[0].s : 'Ejercicio';
        let note = left.slice(1).concat(right).map(i=> i.s).join(' ').replace(/\s*·\s*$/,'').replace(/\s*·\s*/g,' · ');
        const mNote = head.match(/\s(PAUSA|TEMPO|BAJADA|\().*$/i);
        if (mNote){ note = (head.slice(mNote.index).trim() + ' ' + note).trim(); head = head.slice(0, mNote.index).trim(); }
        const txt = r.parts.sort((a,b)=> a.x - b.x).map(i=> i.s).join(' / ').replace(/\s+/g,' ');
        const base = wo2PdfBase(head);
        const re = /(\d+(?:[.,]\d+)?)\s*%\s*(\d+)\s*[×xX]\s*(\(\s*[\d+\s]+\)|\d+(?:\s*\+\s*\d+)*)/g;
        const sets = []; let m;
        while ((m = re.exec(txt))){
          const pct = parseFloat(m[1].replace(',','.'));
          const rp = wo2PdfReps(m[3]);
          const kg = base && rm[base] ? Math.round(rm[base] * pct / 100) : null;
          const s = { kg, pct, series: Number(m[2]), reps: rp.reps, repsParts: rp.repsParts };
          if (rp.repsRaw) s.repsRaw = rp.repsRaw;
          if (kg == null) s.kgRaw = pct + ' %';
          sets.push(s);
        }
        if (!sets.length) return;
        const e = { type:'exercise', code:null, name: wo2PdfNice(head), section:'main', sets };
        if (note) e.note = wo2PdfNice(note.replace(/^\(|\)$/g,''));
        out.push(e);
      });
    }
    // C) Preparación física → post entreno, por columnas C1, C2, C3…
    if (yC != null){
      const band = items.filter(it=> it.y < yC + 6 && !skip(it));
      const heads = band.filter(it=> /^C\d+\s*[·.\-–]/.test(U(it))).sort((a,b)=> a.x - b.x);
      const cols = heads.map(h=> ({ h, c: h.x + h.w / 2, list: [] }));
      const splits = cols.slice(1).map((c, i)=> (cols[i].c + c.c) / 2);
      band.filter(it=> !heads.includes(it)).forEach(it=>{
        if (!cols.length) return;
        let k = 0; while (k < splits.length && it.x >= splits[k] - 60) k++;
        const col = cols[Math.min(k, cols.length - 1)];
        if (it.y < col.h.y) col.list.push(it);
      });
      cols.forEach(c=>{
        const t = c.h.s.replace(/^C(\d+)\s*[·.\-–]\s*/i, '');
        out.push({ type:'circuit', section:'post', title: 'C' + c.h.s.match(/^C(\d+)/i)[1] + ' · ' + wo2PdfNice(t), rounds: wo2PdfRounds(t, 3), items: wo2PdfItems(c.list) });
      });
    }
    days[d] = out;
    if (dayDates[d] && (!first || dayDates[d] < first)) first = dayDates[d];
  });
  const ok = Object.keys(days).length > 0;
  return { ok, days, dayDates, meta: { week, startDate: first || null, source:'pdf-box' }, needsReview: false };
}
// Pide los máximos para pasar % a kg (se recuerdan para la próxima vez)
function wo2PdfAskRM(defaults){
  return new Promise(resolve=>{
    let saved = {}; try{ saved = JSON.parse(localStorage.getItem('wo2_pdf_rm') || '{}'); }catch(e){}
    const v = Object.assign({}, saved, defaults || {});
    const bg = document.createElement('div');
    bg.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;';
    const box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:520px;background:var(--t-surface,#161d27);color:var(--t-text,#e8eef4);border-radius:22px 22px 0 0;padding:22px 18px 28px;font-family:inherit;max-height:92vh;overflow:auto;';
    box.innerHTML = '<div style="font-size:22px;font-weight:900;margin-bottom:6px">Máximos para pasar % a kilos</div>' +
      '<div style="font-size:16px;color:var(--t-muted,#b2bfcc);margin-bottom:14px;line-height:1.4">El PDF trae porcentajes. Con estos máximos se calculan los kilos de cada peso. Se recuerdan para la próxima semana.</div>';
    const inputs = {};
    WO2PDF_RM_KEYS.forEach(([k, label])=>{
      const row = document.createElement('label');
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0;font-size:18px;font-weight:800;';
      row.textContent = label;
      const inp = document.createElement('input'); inp.type = 'number'; inp.inputMode = 'decimal'; inp.min = '0'; inp.step = '0.5';
      inp.value = v[k] != null ? v[k] : ''; inp.placeholder = 'kg';
      inp.style.cssText = 'width:110px;min-height:50px;font-size:20px;font-weight:800;text-align:center;border-radius:12px;border:2px solid var(--t-edge,#33435a);background:var(--t-surface2,#1b2430);color:inherit;';
      inputs[k] = inp; row.appendChild(inp); box.appendChild(row);
    });
    const ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'Calcular y subir';
    ok.style.cssText = 'width:100%;min-height:54px;margin-top:14px;border:0;border-radius:14px;background:var(--t-accent,#34d1c4);color:var(--t-ink,#06201d);font-size:18px;font-weight:900;cursor:pointer;';
    ok.onclick = ()=>{
      const rm = {};
      Object.keys(inputs).forEach(k=>{ const n = parseFloat(String(inputs[k].value).replace(',','.')); if (n > 0) rm[k] = n; });
      try{ localStorage.setItem('wo2_pdf_rm', JSON.stringify(rm)); }catch(e){}
      bg.remove(); resolve(rm);
    };
    box.appendChild(ok);
    bg.appendChild(box); document.body.appendChild(bg);
  });
}
// Punto de entrada: devuelve el resultado listo, o null si el PDF no es de este formato
async function wo2TryBoxPdf(arrayBuffer, rmDefaults){
  if (!window.pdfjsLib) return null;
  const pages = await wo2PdfLines(arrayBuffer);
  if (!wo2PdfIsBox(pages)) return null;
  const rm = await wo2PdfAskRM(rmDefaults);
  return wo2PdfParseBox(pages, rm);
}
