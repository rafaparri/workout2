// WorkOut 2.0 — Calendario oficial en vista de calendario (app del atleta).
// WO2OfCal.mount(contenedor, { esc, range, today, mine(o) → {label, open()} | null, notMine(o) → texto })
// Usa window.WO2_OFICIAL (calendario-oficial.js). Filtros: categoría (absolutos,
// másters, jornadas de liga…), sexo y dónde; vista calendario o lista; ventana con el detalle.
(function(){
  const CAT_TXT = { menores:'Sub-15/17/18', junior:'Júnior', sub23:'Sub-23', absoluto:'Absoluto', master:'Máster', tecnica:'Técnica' };
  const SCOPE_TXT = { and:'Andalucía', es:'España', int:'Internacional' };
  const SEX_TXT = { FM:'Femenino y masculino', F:'Femenino', M:'Masculino' };
  const ST = { cat:'all', sex:'all', scope:'all', view:'cal', month:null };
  const CSS = `
  .ocw .fRow{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:8px 0; }
  .ocw .fRow .lbl{ font-size:15px; font-weight:800; color:var(--muted); min-width:84px; }
  .ocw .fBtn{ min-height:46px; padding:0 16px; border-radius:999px; border:2px solid var(--t-edge, var(--surface-3)); background:transparent; color:var(--chalk); font-weight:800; font-size:16px; cursor:pointer; }
  .ocw .fBtn.on{ background:var(--t-accent); border-color:var(--t-accent); color:var(--t-ink, #000); }
  .ocw .ofCal{ background:var(--surface); border:1px solid var(--surface-3); border-radius:20px; padding:12px; margin:14px 0; }
  .ocw .ofNav{ display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; }
  .ocw .ofNav h2{ margin:0; font-size:22px; color:var(--chalk); }
  .ocw .ofNav button{ min-width:52px; min-height:48px; border-radius:14px; border:2px solid var(--t-edge, var(--surface-3)); background:transparent; color:var(--chalk); font-weight:900; font-size:20px; cursor:pointer; }
  .ocw .ofGrid{ display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:4px; }
  .ocw .ofDow{ text-align:center; font-weight:800; font-size:13px; color:var(--muted); padding:4px 0; }
  .ocw .ofDay{ min-height:54px; border-radius:12px; background:var(--surface-2); border:1px solid var(--surface-3); padding:5px; display:flex; flex-direction:column; gap:3px; text-align:left; color:var(--chalk); min-width:0; font:inherit; }
  .ocw .ofDay.out{ opacity:.35; } .ocw .ofDay.has{ cursor:pointer; border-color:var(--t-accent); }
  .ocw .ofDay.today{ outline:3px solid var(--t-accent); outline-offset:-2px; }
  .ocw .ofDay .num{ font-weight:900; font-size:16px; }
  .ocw .ofChip{ display:none; border-radius:6px; padding:3px 6px; font-size:13px; font-weight:800; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#fff; background:var(--c); }
  .ocw .ofDots{ display:flex; gap:3px; flex-wrap:wrap; } .ocw .ofDots i{ width:13px; height:13px; border-radius:50%; background:var(--c); display:block; }
  .ocw .ofDay.me{ box-shadow:inset 0 0 0 3px #f2c230; }
  @media (min-width:701px){ .ocw .ofChip{ display:block; } .ocw .ofDots{ display:none; } .ocw .ofDay{ min-height:92px; } }
  .ocw .ofLeg{ display:flex; flex-wrap:wrap; gap:12px; margin-top:10px; font-size:15px; font-weight:700; color:var(--muted); }
  .ocw .ofLeg i{ display:inline-block; width:12px; height:12px; border-radius:50%; background:var(--c); margin-right:6px; vertical-align:-1px; }
  .ocw .ofList{ margin-top:14px; display:grid; gap:10px; }
  .ocw .ofItem{ display:flex; gap:12px; align-items:center; text-align:left; background:var(--surface-2); border:1px solid var(--surface-3); border-left:6px solid var(--c); border-radius:14px; padding:12px 14px; color:var(--chalk); cursor:pointer; width:100%; font:inherit; }
  .ocw .ofItem b{ display:block; font-size:17px; } .ocw .ofItem small{ display:block; color:var(--muted); font-size:15px; margin-top:2px; }
  .ocw .ofItem .dt{ min-width:66px; font-weight:900; font-size:15px; color:var(--t-accent2, var(--t-accent)); }
  .ocw .ofItem .me{ color:#f2c230; font-weight:900; font-size:14px; }
  .ocw .empty{ color:var(--muted); font-size:16px; padding:14px 4px; }
  .ofm{ position:fixed; inset:0; z-index:9500; background:rgba(0,0,0,.6); display:flex; align-items:flex-end; justify-content:center; }
  .ofm .box{ position:relative; width:100%; max-width:560px; max-height:90vh; overflow:auto; background:var(--surface); color:var(--chalk); border-radius:22px 22px 0 0; padding:24px 20px calc(24px + env(safe-area-inset-bottom,0px)); }
  @media (min-width:701px){ .ofm{ align-items:center; } .ofm .box{ border-radius:22px; } }
  .ofm .x{ position:absolute; top:12px; right:12px; width:46px; height:46px; border-radius:50%; border:2px solid var(--t-edge, var(--surface-3)); background:transparent; color:var(--chalk); font-size:20px; cursor:pointer; }
  .ofm h3{ margin:0 48px 8px 0; font-size:24px; line-height:1.15; }
  .ofm .k{ font-weight:900; font-size:14px; letter-spacing:.06em; text-transform:uppercase; margin-bottom:4px; }
  .ofm .row{ display:flex; gap:10px; margin:8px 0; font-size:17px; } .ofm .row b{ min-width:92px; color:var(--muted); font-size:15px; padding-top:2px; }
  .ofm .act{ width:100%; min-height:52px; margin-top:14px; border-radius:14px; border:0; background:var(--t-accent); color:var(--t-ink,#000); font-weight:900; font-size:17px; cursor:pointer; }
  .ofm .hint{ margin-top:14px; padding:12px 14px; border-radius:12px; background:var(--surface-2); color:var(--muted); font-size:16px; line-height:1.4; }
  .ofm .ofList{ display:grid; gap:10px; margin-top:10px; }
  .ofm .ofItem{ display:block; text-align:left; background:var(--surface-2); border:1px solid var(--surface-3); border-left:6px solid var(--c); border-radius:14px; padding:12px 14px; color:var(--chalk); cursor:pointer; width:100%; font:inherit; }
  .ofm .ofItem b{ display:block; font-size:17px; } .ofm .ofItem small{ display:block; color:var(--muted); font-size:15px; margin-top:2px; }
  `;
  function css(){ if (document.getElementById('ocwCss')) return; const s = document.createElement('style'); s.id = 'ocwCss'; s.textContent = CSS; document.head.appendChild(s); }
  const isLiga = o=> /liga/i.test(o.name || '') || /liga/.test(o.id || '');
  const color = o=> isLiga(o) ? '#d9822b' : (o.cats || []).includes('master') ? '#8e5bd6' : o.scope === 'int' ? '#2f9e5b' : o.scope === 'and' ? '#c24d7f' : '#2f6fb3';
  const short = o=> (o.name || '').replace(/^(Campeonato|Cto\.?) (de |del )?/i,'').replace(/Jornada Liga de Clubes/i,'Jornada Liga');
  const ymd = d=> d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');

  function mount(box, opt){
    css();
    const esc = opt.esc, range = opt.range, today = opt.today();
    box.innerHTML = ''; box.classList.add('ocw');
    const filters = document.createElement('div'); box.appendChild(filters);
    const body = document.createElement('div'); box.appendChild(body);
    const row = (label, key, opts)=>{
      const r = document.createElement('div'); r.className = 'fRow';
      r.innerHTML = '<span class="lbl">' + label + '</span>';
      opts.forEach(([v, t])=>{
        const b = document.createElement('button'); b.type = 'button'; b.className = 'fBtn' + (ST[key] === v ? ' on' : ''); b.textContent = t;
        b.setAttribute('aria-pressed', ST[key] === v ? 'true' : 'false');
        b.onclick = ()=>{ ST[key] = v; draw(); };
        r.appendChild(b);
      });
      filters.appendChild(r);
    };
    function draw(){
      filters.innerHTML = ''; body.innerHTML = '';
      row('Ver', 'view', [['cal','📅 Calendario'],['list','☰ Lista']]);
      row('Categoría', 'cat', [['all','Todas'],['absoluto','Absolutos'],['master','Másters'],['liga','Jornadas de liga'],['junior','Júnior / Sub-23'],['menores','Sub-15/17/18'],['tecnica','Técnica']]);
      row('Sexo', 'sex', [['all','Todos'],['F','Femenino'],['M','Masculino']]);
      row('Dónde', 'scope', [['all','Todas'],['and','Andalucía'],['es','España'],['int','Internacional']]);
      const list = (window.WO2_OFICIAL || []).filter(o=>
        (o.endDate || o.startDate) >= today &&
        (ST.cat === 'all' || (ST.cat === 'liga' ? isLiga(o) : ((o.cats || []).includes(ST.cat) || (ST.cat === 'junior' && (o.cats || []).includes('sub23'))))) &&
        (ST.sex === 'all' || (o.sex || 'FM').indexOf(ST.sex) >= 0) &&
        (ST.scope === 'all' || o.scope === ST.scope || (ST.scope === 'es' && o.scope === 'and'))
      ).sort((a,b)=> a.startDate < b.startDate ? -1 : 1);
      if (ST.view === 'cal') drawCal(list); else drawList(list, body);
      const src = document.createElement('div'); src.className = 'empty'; src.style.fontSize = '14px';
      src.textContent = 'Calendarios de la FAH, la RFEH, el Comité Máster, la EWF y la IWF, revisados el ' + (window.WO2_OFICIAL_ACTUALIZADO || '') + '. Las fechas pueden cambiar.';
      body.appendChild(src);
    }
    function item(o, withDate){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ofItem'; b.style.setProperty('--c', color(o));
      const me = opt.mine && opt.mine(o);
      b.innerHTML = (withDate ? '<span class="dt">' + esc(range(o.startDate, o.endDate)) + '</span>' : '') +
        '<span style="flex:1;min-width:0"><b>' + esc(o.name) + '</b><small>' + (withDate ? '' : esc(range(o.startDate, o.endDate)) + ' · ') + esc(o.place) + '</small>' +
        (me ? '<span class="me">★ Estás apuntado</span>' : '') + '</span>';
      b.onclick = ()=> show(o);
      return b;
    }
    function drawList(list, into){
      const l = document.createElement('div'); l.className = 'ofList';
      if (!list.length) l.innerHTML = '<div class="empty">No hay competiciones con esos filtros.</div>';
      list.forEach(o=> l.appendChild(item(o, true)));
      into.appendChild(l);
    }
    function drawCal(list){
      if (!ST.month){ const f = list[0] && list[0].startDate > today ? list[0].startDate : today; ST.month = f.slice(0,7); }
      const [Y, M] = ST.month.split('-').map(Number);
      const first = new Date(Y, M-1, 1);
      const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
      const on = d=> list.filter(o=> o.startDate <= d && (o.endDate || o.startDate) >= d);
      const wrap = document.createElement('div'); wrap.className = 'ofCal';
      let title = first.toLocaleDateString('es-ES', { month:'long', year:'numeric' }); title = title.charAt(0).toUpperCase() + title.slice(1);
      const nav = document.createElement('div'); nav.className = 'ofNav';
      const prev = document.createElement('button'); prev.type = 'button'; prev.textContent = '‹'; prev.setAttribute('aria-label','Mes anterior');
      const next = document.createElement('button'); next.type = 'button'; next.textContent = '›'; next.setAttribute('aria-label','Mes siguiente');
      const h = document.createElement('h2'); h.textContent = title;
      nav.appendChild(prev); nav.appendChild(h); nav.appendChild(next); wrap.appendChild(nav);
      const move = n=>{ const d = new Date(Y, M-1+n, 1); ST.month = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); draw(); };
      prev.onclick = ()=> move(-1); next.onclick = ()=> move(1);
      const grid = document.createElement('div'); grid.className = 'ofGrid';
      ['L','M','X','J','V','S','D'].forEach(x=> grid.insertAdjacentHTML('beforeend', '<div class="ofDow">' + x + '</div>'));
      for (let i = 0; i < 42; i++){
        const d = new Date(start); d.setDate(start.getDate() + i);
        if (i >= 35 && d.getMonth() !== M-1) break;
        const key = ymd(d), evs = on(key);
        const mine = evs.some(o=> opt.mine && opt.mine(o));
        const cell = document.createElement('button'); cell.type = 'button';
        cell.className = 'ofDay' + (d.getMonth() !== M-1 ? ' out' : '') + (evs.length ? ' has' : '') + (key === today ? ' today' : '') + (mine ? ' me' : '');
        cell.innerHTML = '<span class="num">' + d.getDate() + '</span>' +
          evs.slice(0,3).map(o=> '<span class="ofChip" style="--c:' + color(o) + '">' + esc(short(o)) + '</span>').join('') +
          (evs.length > 3 ? '<span class="ofChip" style="--c:#667">+' + (evs.length - 3) + '</span>' : '') +
          '<span class="ofDots">' + evs.map(o=> '<i style="--c:' + color(o) + '"></i>').join('') + '</span>';
        if (evs.length){
          cell.setAttribute('aria-label', d.getDate() + ': ' + evs.map(o=> o.name).join(', '));
          cell.onclick = ()=> evs.length === 1 ? show(evs[0]) : showDay(key, evs);
        } else cell.disabled = true;
        grid.appendChild(cell);
      }
      wrap.appendChild(grid);
      wrap.insertAdjacentHTML('beforeend', '<div class="ofLeg"><span><i style="--c:#2f6fb3"></i>España</span><span><i style="--c:#c24d7f"></i>Andalucía</span><span><i style="--c:#2f9e5b"></i>Internacional</span><span><i style="--c:#8e5bd6"></i>Máster</span><span><i style="--c:#d9822b"></i>Jornada de liga</span><span><i style="--c:#f2c230"></i>Estás apuntado</span></div>');
      const mk = ST.month;
      const monthEvs = list.filter(o=> o.startDate.slice(0,7) <= mk && (o.endDate || o.startDate).slice(0,7) >= mk);
      if (monthEvs.length) drawList(monthEvs, wrap);
      else wrap.insertAdjacentHTML('beforeend', '<div class="empty">Este mes no hay competiciones con esos filtros.</div>');
      body.appendChild(wrap);
    }
    function modal(build){
      const bg = document.createElement('div'); bg.className = 'ofm'; bg.setAttribute('role','dialog'); bg.setAttribute('aria-modal','true');
      const bx = document.createElement('div'); bx.className = 'box';
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '✕'; x.setAttribute('aria-label','Cerrar');
      const close = ()=>{ bg.remove(); document.removeEventListener('keydown', onKey); };
      const onKey = e=>{ if (e.key === 'Escape') close(); };
      x.onclick = close; bg.onclick = e=>{ if (e.target === bg) close(); };
      document.addEventListener('keydown', onKey);
      bx.appendChild(x); build(bx, close); bg.appendChild(bx); document.body.appendChild(bg); x.focus();
    }
    function show(o){
      modal((bx, close)=>{
        const r = (k, v)=> v ? '<div class="row"><b>' + k + '</b><span>' + esc(v) + '</span></div>' : '';
        bx.insertAdjacentHTML('beforeend', '<div class="k" style="color:' + color(o) + '">' + esc(isLiga(o) ? 'Jornada de liga' : (SCOPE_TXT[o.scope] || '')) + '</div><h3>' + esc(o.name) + '</h3>' +
          r('Fechas', range(o.startDate, o.endDate)) + r('Lugar', o.place) + r('Organiza', o.org) +
          r('Categorías', (o.cats || []).map(k=> CAT_TXT[k] || k).join(', ')) + r('Sexo', SEX_TXT[o.sex || 'FM']) + r('Nota', o.note || ''));
        const me = opt.mine && opt.mine(o);
        if (me){
          const b = document.createElement('button'); b.type = 'button'; b.className = 'act'; b.textContent = '★ ' + me.label;
          b.onclick = ()=>{ close(); me.open(); }; bx.appendChild(b);
        } else if (opt.notMine){
          const hnt = document.createElement('div'); hnt.className = 'hint'; hnt.textContent = opt.notMine(o); bx.appendChild(hnt);
        }
      });
    }
    function showDay(key, evs){
      modal((bx, close)=>{
        const h = document.createElement('h3'); h.textContent = new Date(key + 'T12:00:00').toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long' });
        bx.appendChild(h);
        const l = document.createElement('div'); l.className = 'ofList';
        evs.forEach(o=>{ const b = item(o, false); b.onclick = ()=>{ close(); show(o); }; l.appendChild(b); });
        bx.appendChild(l);
      });
    }
    draw();
  }
  window.WO2OfCal = { mount };
})();
