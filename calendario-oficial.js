// calendario-oficial.js — Calendario oficial de competiciones (júnior, absoluto y máster).
// Lo usa competiciones.html: el entrenador elige una y la añade a las de su club.
// Fuentes: calendario unificado de la RFEH (fedehalter.org), Comité Español de
// Halterofilia Máster (halterofiliamasters.es), EWF e IWF.
// Para actualizarlo basta con añadir o cambiar filas de la lista.
//   cats: 'menores' (sub-15, sub-17, sub-18), 'junior', 'sub23', 'absoluto', 'master', 'tecnica'
//   sex:  'FM' (femenino y masculino), 'F' o 'M'
//   scope: 'and' (Andalucía · FAH), 'es' (España) o 'int' (internacional)
window.WO2_OFICIAL_ACTUALIZADO = '23 de diciembre de 2026';
// Cambios del calendario oficial (la app avisa al entrenador): { id, date, title, text }
window.WO2_OFICIAL_CAMBIOS = [
  { id:'2026-12-master-2027', date:'23 de diciembre de 2026', title:'Añadido el XII Campeonato de España Máster (Oviedo)',
    text:'Según el calendario del Comité Español de Halterofilia Máster: el XII Campeonato de España Máster será del 30 de abril al 2 de mayo de 2027 en el Polideportivo de Ventanielles (Oviedo). Se añaden también el Europeo Máster 2028 (Azerbaiyán, junio, por confirmar) y el Mundial Máster 2029 (Haugesund, Noruega).' },
  { id:'2026-12-fah-2027', date:'20 de diciembre de 2026', title:'Añadido el calendario 2027 de la Federación Andaluza (FAH)',
    text:'Se añaden los campeonatos de Andalucía 2027 (Máster el 6 de febrero en Málaga; Absoluto y Sub-17 el 3-4 de abril; Técnica por equipos el 12 de junio en San José de la Rinconada; Técnica de dos tiempos el 11 de diciembre en El Ejido) y las demás fechas nacionales e internacionales que recoge la FAH. Los campeonatos de Andalucía Sub-15, Júnior y Sub-18, Técnica de arrancada y Mixto por parejas aún no tienen fecha.' },
  { id:'2026-12-rfeh-2027-v0', date:'1 de diciembre de 2026', title:'Publicado el calendario español 2027 (versión provisional)',
    text:'La RFEH ha publicado la versión 0 de su calendario unificado 2027. Se añaden la I Jornada de Liga (21 de febrero), la Copa de España Absoluta en Valdepeñas (6 de marzo), la II y III Jornada de Liga (25 de abril y 20 de junio) y el Campeonato de España Absoluto (5-6 de junio, sede por determinar). Es provisional: algunas fechas pueden cambiar. Aún no figuran el Campeonato de España Júnior ni la Copa del Rey/Reina.' },
  { id:'2026-11-kansai-fechas', date:'15 de noviembre de 2026', title:'World Masters Games Kansai 2027: fechas de halterofilia corregidas',
    text:'Según la web oficial de la organización (Tokushima), la halterofilia de los World Masters Games 2027 se compite del 16 al 24 de mayo de 2027, no del 17 al 25. Ahí mismo se celebra también el Campeonato del Mundo Máster de la IMWA.' },
  { id:'2026-11-mundial-ningbo', date:'1 de noviembre de 2026', title:'Mundial Absoluto 2026: sede y fechas corregidas',
    text:'Según el reglamento oficial de la IWF, el Campeonato del Mundo Absoluto 2026 se celebra en Ningbo (China) del 27 de octubre al 8 de noviembre, no en Chengdú del 28 de octubre al 10 de noviembre.' }
];
window.WO2_OFICIAL = [
  { id:'2026-eu-jun-u23', name:'Campeonato de Europa Júnior y Sub-23', place:'Durrës (Albania)', startDate:'2026-10-12', endDate:'2026-10-19', scope:'int', org:'EWF', cats:['junior','sub23'], sex:'FM' },
  { id:'2026-gp-gandia', name:'Gran Prix Internacional Femenino · Trofeo Ciudad de Gandía', place:'Gandía (Valencia)', startDate:'2026-10-16', endDate:'2026-10-18', scope:'es', org:'RFEH', cats:['absoluto'], sex:'F' },
  { id:'2026-mundo-abs', name:'Campeonato del Mundo Absoluto', place:'Ningbo (China)', startDate:'2026-10-27', endDate:'2026-11-08', scope:'int', org:'IWF', cats:['absoluto'], sex:'FM' },
  { id:'2026-med-masters', name:'Mediterranean Masters Open', place:'Portugal', startDate:'2026-10-29', endDate:'2026-11-01', scope:'int', org:'Máster', cats:['master'], sex:'FM' },
  { id:'2026-liga-4', name:'IV Jornada Liga de Clubes / Playoff', place:'Sedes autonómicas', startDate:'2026-11-01', endDate:'2026-11-02', scope:'es', org:'RFEH', cats:['absoluto'], sex:'FM' },
  { id:'2026-esp-junior', name:'LV Campeonato de España Júnior y por Federaciones', place:'Ourense (Galicia)', startDate:'2026-11-14', endDate:'2026-11-16', scope:'es', org:'RFEH', cats:['junior'], sex:'FM' },
  { id:'2026-copa-rey-reina', name:'Copa S.M. el Rey y Copa S.M. la Reina', place:'Zarautz (Gipuzkoa)', startDate:'2026-11-28', endDate:'2026-11-30', scope:'es', org:'RFEH', cats:['absoluto'], sex:'FM' },
  { id:'2027-open-potsdam', name:'6.º Open Internacional de Halterofilia Máster de Alemania', place:'Potsdam (Alemania)', startDate:'2027-01-29', endDate:'2027-01-31', scope:'int', org:'Máster', cats:['master'], sex:'FM' },
  { id:'2027-liga-1', name:'I Jornada Liga de Clubes', place:'Sedes autonómicas', startDate:'2027-02-21', endDate:'2027-02-21', scope:'es', org:'RFEH', cats:['absoluto'], sex:'FM', note:'Calendario RFEH 2027 provisional (versión 0)' },
  { id:'2027-copa-esp-abs', name:'Copa de España Iberdrola / Copa de España Sub-15, Sub-17 y Absoluta', place:'Valdepeñas (Ciudad Real)', startDate:'2027-03-06', endDate:'2027-03-06', scope:'es', org:'RFEH', cats:['absoluto','menores'], sex:'FM', note:'Calendario RFEH 2027 provisional (versión 0)' },
  { id:'2027-eu-abs', name:'Campeonato de Europa Absoluto', place:'Antalya (Turquía)', startDate:'2027-04-11', endDate:'2027-04-18', scope:'int', org:'EWF', cats:['absoluto'], sex:'FM', note:'La FAH lo sitúa en Batumi, pero la EWF confirmó Antalya' },
  { id:'2027-liga-2', name:'II Jornada Liga de Clubes', place:'Sedes autonómicas', startDate:'2027-04-25', endDate:'2027-04-25', scope:'es', org:'RFEH', cats:['absoluto'], sex:'FM', note:'Calendario RFEH 2027 provisional (versión 0); fecha por confirmar' },
  { id:'2027-wmg-kansai', name:'World Masters Games 2027 Kansai · Halterofilia (y Campeonato del Mundo Máster IMWA)', place:'Naruto, Tokushima (Japón)', startDate:'2027-05-16', endDate:'2027-05-24', scope:'int', org:'Máster', cats:['master'], sex:'FM', note:'El 15 de mayo es día de acreditaciones, sin competición' },
  { id:'2027-esp-abs', name:'Campeonato de España Absoluto y por Federaciones', place:'Sede por determinar', startDate:'2027-06-05', endDate:'2027-06-06', scope:'es', org:'RFEH', cats:['absoluto'], sex:'FM', note:'Calendario RFEH 2027 provisional (versión 0); fecha y sede por confirmar' },
  { id:'2027-liga-3', name:'III Jornada Liga de Clubes', place:'Sedes autonómicas', startDate:'2027-06-20', endDate:'2027-06-20', scope:'es', org:'RFEH', cats:['absoluto'], sex:'FM', note:'Calendario RFEH 2027 provisional (versión 0); fecha por confirmar' },
  { id:'2027-esp-master', name:'XII Campeonato de España Máster', place:'Polideportivo de Ventanielles, Oviedo (Asturias)', startDate:'2027-04-30', endDate:'2027-05-02', scope:'es', org:'Máster', cats:['master'], sex:'FM' },
  { id:'2027-eu-masters', name:'Campeonato de Europa Máster', place:'Peurunka, Laukaa (Finlandia)', startDate:'2027-08-04', endDate:'2027-08-13', scope:'int', org:'Máster', cats:['master'], sex:'FM' },
  { id:'2027-mundo-abs', name:'Campeonato del Mundo Absoluto', place:'Ereván (Armenia)', startDate:'2027-09-21', endDate:'2027-10-03', scope:'int', org:'IWF', cats:['absoluto'], sex:'FM', note:'Fechas por confirmar por la IWF' },
  // --- Calendario 2027 de la Federación Andaluza (FAH), añadido el 20-dic-2026 ---
  { id:'2027-and-master', name:'Campeonato de Andalucía Máster', place:'Málaga', startDate:'2027-02-06', endDate:'2027-02-06', scope:'and', org:'FAH', cats:['master'], sex:'FM' },
  { id:'2027-copa-club-sub16-18', name:'XIX Copa de Clubes Sub-16 y Sub-18', place:'Madrid', startDate:'2027-02-13', endDate:'2027-02-13', scope:'es', org:'RFEH', cats:['menores'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-jornada-tecnica', name:'Jornada Nacional de Técnica', place:'Madrid', startDate:'2027-02-14', endDate:'2027-02-14', scope:'es', org:'RFEH', cats:['tecnica'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-and-abs-sub17', name:'Campeonato de Andalucía Absoluto y Sub-17', place:'Sede por determinar', startDate:'2027-04-03', endDate:'2027-04-04', scope:'and', org:'FAH', cats:['absoluto','menores'], sex:'FM' },
  { id:'2027-budapest-cup', name:'XXVIII Budapest-Soroksár Cup', place:'Budapest (Hungría)', startDate:'2027-04-17', endDate:'2027-04-17', scope:'int', org:'Internacional', cats:['absoluto'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-esp-universitario', name:'Campeonato de España Universitario', place:'Sede por determinar', startDate:'2027-04-17', endDate:'2027-04-17', scope:'es', org:'CSD / RFEH', cats:['absoluto'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-esp-sub17-cesa', name:'XV Campeonato de España Sub-17 / CESA', place:'Sede por determinar', startDate:'2027-05-08', endDate:'2027-05-09', scope:'es', org:'RFEH', cats:['menores'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-and-tecnica-equipos', name:'Campeonato de Andalucía de Técnica por Equipos y I Jornada de Liga Andaluza de Técnica', place:'San José de la Rinconada (Sevilla)', startDate:'2027-06-12', endDate:'2027-06-12', scope:'and', org:'FAH', cats:['tecnica'], sex:'FM' },
  { id:'2027-mundo-sub17', name:'Campeonato del Mundo Sub-17', place:'Asunción (Paraguay)', startDate:'2027-06-21', endDate:'2027-06-26', scope:'int', org:'IWF', cats:['menores'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-memorial-decottignies', name:'XXIX Memorial Edmond Decottignies', place:'Comines (Francia)', startDate:'2027-07-03', endDate:'2027-07-04', scope:'int', org:'Internacional', cats:['absoluto'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-eu-sub15-sub17', name:'Campeonato de Europa Sub-15 y Sub-17', place:'Pristina (Kosovo)', startDate:'2027-07-05', endDate:'2027-07-12', scope:'int', org:'EWF', cats:['menores'], sex:'FM' },
  { id:'2027-youth-challenge', name:'III International Youth Challenge', place:'Los Alcázares (Murcia)', startDate:'2027-07-30', endDate:'2027-07-31', scope:'es', org:'Internacional', cats:['menores'], sex:'FM', note:'Competición internacional en España · según el calendario FAH 2027' },
  { id:'2027-eu-jun-u23', name:'Campeonato de Europa Júnior y Sub-23', place:'Batumi (Georgia)', startDate:'2027-08-20', endDate:'2027-08-31', scope:'int', org:'EWF', cats:['junior','sub23'], sex:'FM', note:'Finales de agosto; fechas exactas por confirmar por la EWF' },
  { id:'2027-mundo-junior', name:'Campeonato del Mundo Júnior', place:'Tirana (Albania)', startDate:'2027-10-01', endDate:'2027-10-31', scope:'int', org:'IWF', cats:['junior'], sex:'FM', note:'En octubre; fechas exactas por confirmar' },
  { id:'2027-open-baleares', name:'I Open Internacional Illes Balears', place:'Palma (Baleares)', startDate:'2027-10-16', endDate:'2027-10-16', scope:'es', org:'Internacional', cats:['absoluto'], sex:'FM', note:'Competición internacional en España · según el calendario FAH 2027' },
  { id:'2027-oderpokal', name:'Oderpokal Cup', place:'Fráncfort del Óder (Alemania)', startDate:'2027-11-13', endDate:'2027-11-14', scope:'int', org:'Internacional', cats:['absoluto'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-iwf-qualifier-2', name:'II IWF Qualifier', place:'Caracas (Venezuela)', startDate:'2027-11-13', endDate:'2027-11-24', scope:'int', org:'IWF', cats:['absoluto'], sex:'FM', note:'Según el calendario FAH 2027' },
  { id:'2027-and-tecnica-2t', name:'Campeonato de Andalucía de Técnica de Dos Tiempos', place:'El Ejido (Almería)', startDate:'2027-12-11', endDate:'2027-12-11', scope:'and', org:'FAH', cats:['tecnica'], sex:'FM' },
  { id:'2028-mundo-masters', name:'Campeonato del Mundo Máster', place:'Pavelló Municipal d\'Esports, Corbera de Llobregat (Barcelona)', startDate:'2028-07-27', endDate:'2028-08-05', scope:'int', org:'Máster', cats:['master'], sex:'FM' },
  { id:'2028-eu-masters', name:'Campeonato de Europa Máster', place:'Azerbaiyán', startDate:'2028-06-01', endDate:'2028-06-30', scope:'int', org:'Máster', cats:['master'], sex:'FM', note:'En junio; sede y fechas exactas por confirmar' },
  { id:'2029-mundo-masters', name:'Campeonato del Mundo Máster', place:'Haugesund (Noruega)', startDate:'2029-10-04', endDate:'2029-10-13', scope:'int', org:'Máster', cats:['master'], sex:'FM', note:'Fechas aproximadas' }
];
