// WorkOut 2.0 · Competiciones en la app del atleta (lo inserta build_entreno.py).
// Lee sus fichas de competición en  WO2.base/competitions/{compId}  y las
// muestra en el menú «Competiciones» y en el día que compite dentro de su semana.
var WO2_COMPS = { list: [], loaded: false, loading: false };
function wo2LoadComps(force){
  if (!window.WO2C || typeof WO2 === 'undefined' || !WO2.base) return;
  if (WO2_COMPS.loading || (WO2_COMPS.loaded && !force)) return;
  WO2_COMPS.loading = true;
  WO2.base.collection('competitions').get().then(s=>{
    WO2_COMPS.list = s.docs.map(d=> Object.assign({ id:d.id }, d.data()));
    WO2_COMPS.loaded = true; WO2_COMPS.loading = false;
    render();
  }).catch(e=>{ console.warn('competiciones', e); WO2_COMPS.loaded = true; WO2_COMPS.loading = false; });
}
// Competiciones de ese día de la semana (según las fechas de la semana)
function wo2CompsOn(plan, d){
  wo2LoadComps();
  let x = wo2DayDate(plan, d);
  // Semana sin fechas: si es la última semana subida, se supone que es la semana actual
  if (!x && plan && state.plans && state.plans.length){
    const last = state.plans.slice().sort((a,b)=> (a.uploadedAt||0) - (b.uploadedAt||0)).pop();
    if (last && last.id === plan.id){
      const t = new Date(); t.setHours(12,0,0,0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + DAY_ORDER.indexOf(d)); x = t;
    }
  }
  if (!x) return [];
  const iso = WO2C.iso(x);
  return WO2_COMPS.list.filter(c=> (c.day || c.startDate) === iso);
}
// ---------- Competición a la que NO se va (igual que «No entrené este día») ----------
// Se guarda en progress/main → wo2x.compOff[compId] = { reason, text, at }
var WO2_COMP_REASONS = ['Lesión o molestia', 'Enfermedad', 'No llego a la marca', 'Decisión del entrenador', 'Trabajo / estudios', 'Viaje / no puedo ir', 'Motivos personales', 'Otro'];
function wo2CompOffMap(){ const x = wo2X(); if (!x.compOff || typeof x.compOff !== 'object') x.compOff = {}; return x.compOff; }
function wo2CompOff(c){ return (c && wo2CompOffMap()[c.id]) || null; }
function wo2AskCompOff(c){
  const cur = wo2CompOff(c);
  wo2Modal('No participo en ' + (c.name || 'la competición'), (body, close)=>{
    const lbl = document.createElement('div'); lbl.className = 'wo2-lbl'; lbl.textContent = 'Motivo'; body.appendChild(lbl);
    const chips = document.createElement('div'); chips.className = 'wo2-chips';
    let picked = cur && WO2_COMP_REASONS.includes(cur.reason) ? cur.reason : null;
    WO2_COMP_REASONS.forEach(r=>{
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wo2-chip' + (picked === r ? ' on' : ''); b.textContent = r;
      b.onclick = ()=>{ picked = (picked === r) ? null : r; chips.querySelectorAll('.wo2-chip').forEach(x=> x.classList.toggle('on', x.textContent === picked)); };
      chips.appendChild(b);
    });
    body.appendChild(chips);
    const ta = document.createElement('textarea'); ta.className = 'wo2-ta'; ta.placeholder = 'Explícalo si quieres (opcional)…';
    ta.value = (cur && cur.text) || ''; body.appendChild(ta);
    const save = document.createElement('button'); save.className = 'wo2-save'; save.textContent = 'Guardar';
    save.onclick = ()=>{
      wo2CompOffMap()[c.id] = { reason: picked, text: ta.value.trim(), at: Date.now(), name: c.name || '', day: c.day || c.startDate || '' };
      wo2Save(); close(); render();
    };
    body.appendChild(save);
  });
}
function wo2CompOffUndo(c){ delete wo2CompOffMap()[c.id]; wo2Save(); render(); }
// Aviso + botones (dentro de la tarjeta o de la ficha)
function wo2CompOffBox(c){
  const off = wo2CompOff(c);
  const box = document.createElement('div');
  box.style.cssText = 'margin-top:12px;';
  const stop = e=> e.stopPropagation();
  const btn = (txt, fn, strong)=>{
    const b = document.createElement('button'); b.type = 'button'; b.textContent = txt;
    b.style.cssText = 'min-height:48px;padding:0 16px;border-radius:12px;font-weight:800;font-size:16px;cursor:pointer;' +
      (strong ? 'background:var(--surface-2);border:2px solid var(--red,#d9534f);color:var(--red,#d9534f);' : 'background:var(--surface-2);border:2px solid var(--surface-3);color:var(--chalk);');
    b.onclick = e=>{ stop(e); fn(); };
    return b;
  };
  if (off){
    const t = document.createElement('div');
    t.style.cssText = 'border:2px solid var(--red,#d9534f);border-radius:12px;padding:12px;background:rgba(217,83,79,.10);';
    t.innerHTML = '<div style="font-weight:800;font-size:18px;color:var(--red,#d9534f);">🚫 NO PARTICIPO</div>' +
      '<div style="font-size:16px;margin-top:4px;color:var(--chalk);">' + WO2C.esc(wo2ReasonText(off)) + '</div>';
    box.appendChild(t);
    if (wo2CanEdit()){
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-top:10px;';
      row.appendChild(btn('Cambiar motivo', ()=> wo2AskCompOff(c)));
      row.appendChild(btn('Sí participo', ()=> wo2CompOffUndo(c)));
      box.appendChild(row);
    }
  } else if (wo2CanEdit()){
    box.appendChild(btn('🚫 No participo', ()=> wo2AskCompOff(c), true));
  } else return null;
  return box;
}
// Para el informe semanal: competiciones de esa semana a las que no se fue
function wo2WeekCompIssues(W){
  const out = [];
  if (!W || !W.plan || typeof wo2CompsOn !== 'function') return out;
  DAY_ORDER.forEach(d=>{
    wo2CompsOn(W.plan, d).forEach(c=>{
      const off = wo2CompOff(c);
      if (off) out.push({ day: DAY_NAMES[d], what: '🏆 Competición «' + (c.name || '') + '»: NO PARTICIPÓ', why: wo2ReasonText(off), kind:'off' });
    });
  });
  return out;
}
function wo2CompSummaryCard(c, onOpen){
  const card = el('div','ex-card');
  card.style.cssText = 'border:2px solid var(--gold,var(--t-accent)) !important;cursor:pointer;';
  const t = WO2C.total(c.results), g = c.goals || {};
  const when = WO2C.when(c);
  card.innerHTML =
    '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">' +
      '<div style="min-width:0;"><div class="wo2-comp-k" style="font-size:14px;font-weight:800;letter-spacing:.12em;color:var(--t-accent2);">🏆 ' + (when === 'today' ? 'HOY COMPITES' : when === 'next' ? 'COMPETICIÓN' : 'COMPETICIÓN') + '</div>' +
      '<div class="ex-name" style="margin-top:4px;">' + WO2C.esc(c.name || 'Competición') + '</div>' +
      '<div class="ex-sub" style="margin-top:4px;">' + WO2C.esc([WO2C.fmt(c.day || c.startDate, { weekday:'long', day:'numeric', month:'long' }), c.place, c.category].filter(Boolean).join(' · ')) + '</div></div>' +
      (t !== null ? '<div style="text-align:right;flex-shrink:0;"><div style="font-family:ArchivoBlack,sans-serif;font-size:28px;color:var(--t-accent2);">' + t + ' kg</div><div class="ex-sub">total</div></div>' : '') +
    '</div>' +
    '<div style="font-size:16px;color:var(--muted);margin-top:10px;">Objetivo: arrancada <b style="color:var(--chalk)">' + (g.sn || '—') + '</b> · 2T <b style="color:var(--chalk)">' + (g.cj || '—') + '</b> · total <b style="color:var(--chalk)">' + (g.total || '—') + '</b></div>' +
    '<div class="wo2-comp-go" style="margin-top:12px;"><span style="display:inline-flex;align-items:center;min-height:48px;padding:0 16px;border-radius:12px;background:var(--t-accent);color:var(--t-ink);font-weight:800;font-size:16px;">' + (WO2C.hasResults(c.results) ? 'Ver resultados' : 'Anotar resultados') + ' ›</span></div>';
  const off = wo2CompOff(c);
  if (off){
    card.style.cssText = 'border:2px solid var(--red,#d9534f) !important;cursor:pointer;opacity:.92;';
    const k = card.querySelector('.wo2-comp-k'); if (k){ k.textContent = '🚫 NO PARTICIPO'; k.style.color = 'var(--red,#d9534f)'; }
    const go = card.querySelector('.wo2-comp-go'); if (go) go.remove();
  }
  const ob = wo2CompOffBox(c); if (ob) card.appendChild(ob);
  card.onclick = onOpen;
  return card;
}
function wo2CompDayBlock(section, plan, d){
  wo2CompsOn(plan, d).forEach(c=>{
    section.appendChild(wo2CompSummaryCard(c, ()=>{ state.showComps = true; state.compOpen = c.id; render(); }));
  });
}
function wo2RenderCompsScreen(){
  wo2LoadComps();
  const wrap = el('div','app');
  const top = el('div','topbar');
  const row = el('div','topbar-row');
  const left = el('div');
  const open = state.compOpen ? WO2_COMPS.list.find(c=> c.id === state.compOpen) : null;
  left.appendChild(el('div','athlete-name', open ? (open.name || 'Competición') : 'Competiciones'));
  left.appendChild(el('div','meta-line', open ? WO2C.range(open.startDate, open.endDate) + (open.place ? ' · ' + open.place : '') : 'Tu calendario, objetivos y resultados'));
  row.appendChild(left);
  const closeBtn = el('button','tb-btn', open ? '‹ Volver' : '✕ Cerrar');
  closeBtn.onclick = ()=>{ if (state.compOpen){ state.compOpen = null; } else { state.showComps = false; } render(); };
  row.appendChild(closeBtn);
  top.appendChild(row);
  wrap.appendChild(top);
  const section = el('div','day-section');
  section.style.paddingTop = '18px';
  wrap.appendChild(section);

  if (!WO2_COMPS.loaded){ section.appendChild(el('div','empty-day','Cargando…')); return wrap; }

  if (open){
    const info = el('div','ex-card');
    info.innerHTML = '<div class="ex-sub" style="font-size:15px;">Compites el</div>' +
      '<div class="ex-name" style="margin:2px 0 6px;">' + WO2C.esc(WO2C.fmt(open.day || open.startDate)) + '</div>' +
      (open.category ? '<div style="font-size:16px;color:var(--muted);">Categoría: <b style="color:var(--chalk)">' + WO2C.esc(open.category) + '</b></div>' : '') +
      (open.notes ? '<div style="white-space:pre-wrap;margin-top:12px;background:var(--surface-2);border-radius:12px;padding:12px;font-size:16px;line-height:1.5;">' + WO2C.esc(open.notes) + '</div>' : '');
    { const ob = wo2CompOffBox(open); if (ob) info.appendChild(ob); }
    section.appendChild(info);
    const box = el('div'); section.appendChild(box);
    const coach = !!WO2.coachView;
    WO2C.renderEditor(box, open, {
      coach,
      onSave: async (ne)=>{
        const u = getActiveUser();
        const by = { name: coach ? 'Entrenador' : ((u && u.name) || 'Atleta'), role: coach ? 'coach' : 'athlete', uid: (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser.uid : null };
        const upd = coach ? { goals: ne.goals, plan: ne.plan, results: ne.results, updatedBy: by, updatedAt: Date.now() }
                          : { results: ne.results, updatedBy: by, updatedAt: Date.now() };
        await WO2.base.collection('competitions').doc(open.id).update(upd);
        Object.assign(open, upd);
      },
      rmOf: async (code)=>{ const u = getActiveUser(); return WO2C.rmFromProfile(u && u.rms, code); },
      onNewRm: async (code, kg, dayIso)=>{
        const u = getActiveUser(); if (!u) return;
        if (!u.rms) u.rms = {};
        if (!u.rms[code]) u.rms[code] = [];
        u.rms[code].push({ value: kg, date: WO2C.date(dayIso).getTime() });
        u.rms[code].sort((a,b)=> a.date - b.date);
        if (WO2.coachView){
          await WO2.base.collection('progress').doc('profile').set({ rms: u.rms, updatedAt: Date.now() }, { merge:true });
        } else {
          wo2ScheduleProfilePush();
        }
      }
    });
    return wrap;
  }

  // Pestañas: mis competiciones · calendario oficial
  const tabs = el('div'); tabs.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;';
  [['mine','🏆 Mis competiciones'],['cal','📅 Calendario oficial']].forEach(([k, t])=>{
    const on = (state.compsTab || 'mine') === k;
    const b = el('button', null, t); b.type = 'button';
    b.style.cssText = 'flex:1;min-width:150px;min-height:50px;border-radius:14px;font-weight:900;font-size:16px;cursor:pointer;' +
      (on ? 'background:var(--t-accent);color:var(--t-ink);border:2px solid var(--t-accent);' : 'background:transparent;color:var(--chalk);border:2px solid var(--surface-3);');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.onclick = ()=>{ state.compsTab = k; render(); };
    tabs.appendChild(b);
  });
  section.appendChild(tabs);
  if (state.compsTab === 'cal'){
    const box = el('div'); section.appendChild(box);
    if (!window.WO2OfCal || !window.WO2_OFICIAL){ box.appendChild(el('div','empty-day','No se ha podido cargar el calendario oficial. Pulsa «Actualizar».')); return wrap; }
    const norm = x=> String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
    WO2OfCal.mount(box, {
      esc: WO2C.esc, range: WO2C.range, today: WO2C.today,
      mine: o=>{
        const c = WO2_COMPS.list.find(c=> c.officialId === o.id || (norm(c.name) === norm(o.name) && c.startDate === o.startDate));
        return c ? { label: 'Estás apuntado · Ver tus objetivos', open: ()=>{ state.compOpen = c.id; state.compsTab = 'mine'; render(); } } : null;
      },
      notMine: ()=> WO2.coachView ? 'El atleta no está apuntado. Apúntalo desde «Competiciones» en el panel del entrenador.' : 'No estás apuntado. Si quieres ir, díselo a tu entrenador: él te apunta desde su panel.'
    });
    return wrap;
  }
  const t = WO2C.today();
  const next = WO2_COMPS.list.filter(c=> (c.day || c.startDate) >= t).sort((a,b)=> (a.day||a.startDate) < (b.day||b.startDate) ? -1 : 1);
  const past = WO2_COMPS.list.filter(c=> (c.day || c.startDate) < t).sort((a,b)=> (a.day||a.startDate) > (b.day||b.startDate) ? -1 : 1);
  function group(title, list, emptyText){
    const h = el('div','day-heading'); h.appendChild(el('h2', null, title)); section.appendChild(h);
    if (!list.length){ section.appendChild(el('div','empty-day', emptyText)); return; }
    list.forEach(c=> section.appendChild(wo2CompSummaryCard(c, ()=>{ state.compOpen = c.id; render(); })));
  }
  group('Próximas', next, 'No tienes competiciones próximas.');
  if (past.length) group('Pasadas', past, '');
  return wrap;
}
