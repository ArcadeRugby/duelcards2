/* ====== COMPÉTITIONS : Coupe du monde, Tournoi Moins de 25 ans, etc. ======
   À charger APRÈS equipe.js. Tout est sauvegardé dans la même sauvegarde que la carrière (CAR.comp).
   Pour ajouter un tournoi : ajoute simplement une ligne dans COMPETITIONS ci-dessous. */
(function () {
  /* ---------- RÉGLAGES (à modifier librement) ---------- */
  const COMPETITIONS = [
    { id: 'coupe_monde', nom: 'Coupe du monde',
      desc: 'Le classement de tous les joueurs. Composition du XV libre, sans aucune restriction.',
      ageMax: null, inscription: null, hebdo: null },
    { id: 'moins_25', nom: 'Tournoi Moins de 25 ans',
      desc: 'Ton XV ne peut être composé que de joueurs de moins de 25 ans.',
      ageMax: 25,
      inscription: { cartes: 6 },              // cartes offertes à l'inscription (filtrées sur ageMax)
      hebdo: { rangMax: 10, cartes: 3 } }      // top 10 de la semaine (lundi-dimanche) = 3 cartes offertes
  ];
  const NB_RIVAUX = 30;                        // nombre d'équipes simulées dans chaque classement
  const PTS = { victoire: 3, nul: 1, defaite: 0 };
  const NOMS = ['Stade Ovalie', 'Les Pumas de Rivière', 'RC Garonne', 'Sporting Ménhir', 'Les Vikings du Nord', 'AS Mêlée Haute',
    'Boucliers Basques', 'Lions de l\'Atlantique', 'FC Touche Longue', 'Les Marmottes Rugby', 'US Plaquage', 'Rugby Club des Cimes',
    'Les Taureaux Rouges', 'Olympique Essai', 'Dragons de l\'Ovale', 'Union des Chênes', 'Les Blaireaux Bleus', 'Racing Pilier',
    'Étoile Sportive Ruck', 'Les Faucons Noirs', 'Stade des Volcans', 'CA Drop', 'Les Loups Gris', 'Rugby Océan', 'Les Centaures',
    'AC Percussion', 'Tigres du Sud', 'Stade Vignoble', 'Les Corsaires', 'Rugby Club Alpin', 'Les Mammouths', 'Bélier Sportif'];

  /* ---------- état ---------- */
  let ACTIVE = null;      // compétition dont on édite le XV (sert aux filtres d'âge)
  let CPID = null;        // compétition affichée
  let REAL = null;        // vraie sauvegarde pendant l'édition du XV
  let MATCH_COMP = null, MATCH_ADV = null;

  /* ---------- outils ---------- */
  const fr = s => String(s).split('-').reverse().join('/');
  const aujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const addJ = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diffJ = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
  const lundiDe = s => addJ(s, -((new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const DEF = id => COMPETITIONS.find(c => c.id === id);
  const comps = () => CAR.comp || (CAR.comp = {});
  const eligible = (c, def) => def.ageMax == null || (c.age && c.age < def.ageMax);
  const eligibles = def => [...new Set(CAR.cartes)].map(carteDe).filter(Boolean).filter(c => eligible(c, def));
  const LIB_RES = { victoire: 'Victoire', nul: 'Nul', defaite: 'Défaite' };

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `.cpl{display:grid;gap:12px}.cpcard{background:#14213d;border-radius:12px;padding:14px;display:grid;gap:6px}
.cpcard h3{margin:0;font:700 20px Georgia,serif}.cpcard .big{margin-top:6px}`;
  document.head.appendChild(st);

  /* ---------- écrans ---------- */
  document.body.insertAdjacentHTML('beforeend', `
<section class="screen" id="s-comps"><div class="page">
  <div><button class="ghost" id="cps-back">← Menu</button></div>
  <h2>Compétitions</h2><p class="note">Tu peux participer à plusieurs compétitions en même temps.</p>
  <div class="cpl" id="cps-list"></div>
</div></section>
<section class="screen" id="s-cp"><div class="page">
  <div><button class="ghost" id="cp-back">← Compétitions</button></div>
  <h2 id="cp-titre"></h2><p class="note" id="cp-desc"></p>
  <div class="info" id="cp-info"></div><p class="note" id="cp-msg"></p>
  <div class="acts"><button id="cp-xv">Mon XV</button><button id="cp-play">Jouer un match</button><button id="cp-gift" style="grid-column:1/-1"></button></div>
  <h3 style="margin:8px 0 0">Classement</h3>
  <label>Afficher <select id="cp-mode"><option value="sem">Cette semaine</option><option value="tot">Total</option></select></label>
  <div class="tablewrap" id="cp-rank"></div>
  <h3 style="margin:8px 0 0">Mes matchs</h3><div class="tablewrap" id="cp-histo"></div>
</div></section>`);
  const bc = document.createElement('button');
  bc.className = 'big'; bc.id = 'b-comp'; bc.textContent = 'Compétitions';
  $('b-match').after(bc);

  /* ---------- rivaux simulés + semaines ---------- */
  const genRivaux = () => shuf(NOMS).slice(0, NB_RIVAUX).map(nom => ({ nom, force: .3 + Math.random() * .4, pts: R(0, 45), sem: 0 }));
  function simulerJusqua(cp, date) {
    let n = diffJ(cp.lastSim, date); if (n <= 0) return; if (n > 14) n = 14;
    for (let i = 0; i < n; i++) cp.rivaux.forEach(r => {
      for (let m = R(0, 2); m > 0; m--) { const t = Math.random(), p = t < r.force ? 3 : t < r.force + .1 ? 1 : 0; r.pts += p; r.sem += p; }
    });
    cp.lastSim = date;
  }
  function classement(cp, mode) {
    const k = mode === 'tot' ? 'pts' : 'sem';
    const l = cp.rivaux.map(r => ({ nom: r.nom, v: r[k] }));
    l.push({ nom: CAR.club.nom + ' (toi)', v: cp[k], moi: true });
    return l.sort((a, b) => b.v - a.v || (a.moi ? -1 : b.moi ? 1 : a.nom.localeCompare(b.nom, 'fr')));
  }
  /* à chaque ouverture : fait avancer les rivaux, et clôture la semaine si on a changé de lundi */
  function avancer(cp, def) {
    const auj = aujourdhui(), sem = lundiDe(auj);
    if (cp.semaine !== sem) {
      simulerJusqua(cp, addJ(cp.semaine, 6));
      const rang = classement(cp, 'sem').findIndex(x => x.moi) + 1;
      const gagne = !!def.hebdo && cp.mSem > 0 && rang <= def.hebdo.rangMax;
      if (gagne) cp.cadeaux.push({ n: def.hebdo.cartes, ageMax: def.ageMax, titre: 'Récompense de la semaine du ' + fr(cp.semaine) + ' · ' + def.nom });
      cp.bilan = { semaine: cp.semaine, rang, sur: cp.rivaux.length + 1, cartes: gagne ? def.hebdo.cartes : 0, matchs: cp.mSem };
      cp.semaine = sem; cp.sem = 0; cp.mSem = 0; cp.rivaux.forEach(r => { r.sem = 0; });
      if (diffJ(cp.lastSim, addJ(sem, -1)) > 0) cp.lastSim = addJ(sem, -1);
    }
    simulerJusqua(cp, auj);
  }
  function inscrire(def) {
    const sem = lundiDe(aujourdhui());
    const cp = { pts: 0, sem: 0, v: 0, nu: 0, df: 0, mSem: 0, histo: [], xv: null, roles: null, semaine: sem, lastSim: addJ(sem, -1), rivaux: genRivaux(), cadeaux: [], bilan: null };
    if (def.inscription) cp.cadeaux.push({ n: def.inscription.cartes, ageMax: def.ageMax, titre: 'Cartes d\'inscription · ' + def.nom });
    comps()[def.id] = cp; sauve(); return cp;
  }

  /* ---------- tirage gratuit (même principe que le tirage normal, avec filtre d'âge) ---------- */
  function tirerFiltre(n, ageMax) {
    const pool = ageMax == null ? POOL : POOL.filter(c => c.age && c.age < ageMax);
    if (!pool.length) return null;
    const o = [];
    for (let i = 0; i < n; i++) {
      let t = Math.random() * 100, r = 'commun';
      for (const q in RARETES) if ((t -= RARETES[q].w) < 0) { r = q; break; }
      let l = pool.filter(c => c.rar === r); if (!l.length) l = pool;
      o.push(l[R(0, l.length - 1)]);
    }
    return o;
  }
  function cadeau() {
    const cp = CAR.comp[CPID], g = cp.cadeaux[0]; if (!g) return;
    const cartes = tirerFiltre(g.n, g.ageMax);
    if (!cartes) { alert('Aucun joueur ne correspond à ce tirage dans la base.'); return; }
    cp.cadeaux.shift(); sauve();
    window.RETOUR_BOOST = 'cp';
    ouvrir(cartes, g.titre);   // affiche l'ouverture et ajoute les cartes à ta collection
    rendrePage();
  }

  /* ---------- XV propre à chaque compétition ---------- */
  /* Pendant l'édition, CAR est remplacé par une « vue » : le XV de la compétition remplace temporairement
     le XV de carrière, sans jamais être enregistré à sa place. */
  function vue(cp) {
    const real = CAR, v = Object.create(real);
    v.xv = cp.xv ? cp.xv.slice() : null; v.roles = cp.roles ? { ...cp.roles } : null;
    Object.defineProperty(v, 'toJSON', { value: () => real });
    return v;
  }
  function compoAuto(def) {
    const el = eligibles(def).sort((a, b) => tot(b) - tot(a)), pris = new Set(), res = new Array(15).fill(null);
    POSTES.forEach(([n], i) => { const c = el.find(x => x.num === n && !pris.has(x.id)); if (c) { res[i] = c; pris.add(c.id); } });
    res.forEach((c, i) => { if (!c) { const x = el.find(y => !pris.has(y.id)); if (x) { res[i] = x; pris.add(x.id); } } });
    return res.filter(Boolean).map(c => c.id);
  }
  const idsBase = idsXV;
  idsXV = function () {
    if (!ACTIVE) return idsBase();
    const v = CAR.xv, el = new Set(eligibles(ACTIVE).map(c => c.id));
    if (!(v && v.length === 15 && v.every(id => el.has(id)))) { CAR.xv = compoAuto(ACTIVE); sauve(); }
    return CAR.xv;
  };
  const filtreBase = filtreOK;
  filtreOK = function (k, n) { if (ACTIVE && !eligible(k, ACTIVE)) return false; return filtreBase(k, n); };
  const xvBase = xvPage;
  xvPage = function () {
    xvBase();
    if (ACTIVE && ACTIVE.ageMax != null) $('x-note').textContent = 'Compétition « ' + ACTIVE.nom + ' » : seuls les joueurs de moins de ' + ACTIVE.ageMax + ' ans sont proposés. ' + $('x-note').textContent;
  };
  const autoBase = $('x-auto').onclick;
  $('x-auto').onclick = () => { if (!ACTIVE) { autoBase(); return; } CAR.xv = compoAuto(ACTIVE); CAR.roles = null; sauve(); sel = -1; xvPage(); };

  const back = document.querySelector('#s-xv [data-go]'), backBase = back.onclick, backTxt = back.textContent, titreXV = document.querySelector('#s-xv h2');
  function ouvrirXV() {
    const def = DEF(CPID), real = CAR, cp = real.comp[CPID];
    REAL = real; CAR = vue(cp); ACTIVE = def; sel = -1;
    titreXV.textContent = 'Composition du XV · ' + def.nom; back.textContent = '← ' + def.nom; back.onclick = sortirXV;
    go('xv');
  }
  function sortirXV() {
    const v = CAR, cp = REAL.comp[CPID];
    cp.xv = v.xv; cp.roles = v.roles;
    CAR = REAL; ACTIVE = null; REAL = null;
    titreXV.textContent = 'Composition du XV'; back.textContent = backTxt; back.onclick = backBase;
    sauve(); rendrePage(); go('cp');
  }

  /* ---------- affichage ---------- */
  function rendreListe() {
    $('cps-list').innerHTML = COMPETITIONS.map(def => {
      const cp = comps()[def.id];
      const cad = [def.inscription && ('À l\'inscription : ' + def.inscription.cartes + ' cartes offertes' + (def.ageMax ? ' (joueurs de moins de ' + def.ageMax + ' ans)' : '')),
        def.hebdo && ('Top ' + def.hebdo.rangMax + ' en fin de semaine : ' + def.hebdo.cartes + ' cartes offertes')].filter(Boolean);
      return `<div class="cpcard"><h3>${escH(def.nom)}</h3><p class="note">${escH(def.desc)}</p>${cad.map(t => `<p class="note">Cadeau · ${escH(t)}</p>`).join('')}
        <button class="big" data-c="${def.id}">${cp ? 'Entrer' : 'S\'inscrire'}</button></div>`;
    }).join('');
  }
  function rendrePage() {
    const def = DEF(CPID), cp = comps()[CPID];
    const cl = classement(cp, $('cp-mode').value), rang = classement(cp, 'sem').findIndex(x => x.moi) + 1;
    const nel = eligibles(def).length, ok = nel >= 15, m = [];
    $('cp-titre').textContent = def.nom; $('cp-desc').textContent = def.desc;
    $('cp-info').innerHTML = `<span class="tag">Rang cette semaine : ${rang}/${cp.rivaux.length + 1}</span><span class="tag">Semaine : ${cp.sem} pts</span><span class="tag">Total : ${cp.pts} pts</span><span class="tag">${cp.v} V · ${cp.nu} N · ${cp.df} D</span>`;
    if (!ok) m.push('Il te faut 15 joueurs' + (def.ageMax ? ' de moins de ' + def.ageMax + ' ans' : '') + ' pour jouer : tu en as ' + nel + '.');
    if (def.hebdo) m.push('Fin de semaine le dimanche : le top ' + def.hebdo.rangMax + ' gagne ' + def.hebdo.cartes + ' cartes.');
    if (cp.bilan) { const b = cp.bilan; m.push('Semaine du ' + fr(b.semaine) + ' : ' + b.matchs + ' match' + (b.matchs > 1 ? 's' : '') + ', classé ' + b.rang + '/' + b.sur + (b.cartes ? ' → ' + b.cartes + ' cartes gagnées !' : '.')); }
    $('cp-msg').textContent = m.join(' ');
    $('cp-xv').disabled = !ok; $('cp-play').disabled = !ok;
    const g = $('cp-gift'); g.style.display = cp.cadeaux.length ? '' : 'none'; g.textContent = 'Ouvrir mon tirage gratuit (' + cp.cadeaux.length + ')';
    $('cp-rank').innerHTML = '<table><thead><tr><th>#</th><th>Équipe</th><th>Points</th></tr></thead><tbody>' +
      cl.map((x, i) => `<tr${x.moi ? ' style="background:#27403f;font-weight:700"' : ''}><td>${i + 1}</td><td>${escH(x.nom)}</td><td>${x.v}</td></tr>`).join('') + '</tbody></table>';
    $('cp-histo').innerHTML = cp.histo.length ? '<table><thead><tr><th>Date</th><th>Adversaire</th><th>Score</th><th>Résultat</th><th>Points</th></tr></thead><tbody>' +
      cp.histo.map(h => `<tr><td>${fr(h.d)}</td><td>${escH(h.adv)}</td><td>${h.sm} – ${h.sa}</td><td>${LIB_RES[h.res]}</td><td>+${h.pts}</td></tr>`).join('') + '</tbody></table>' : '<p class="note">Aucun match joué pour l\'instant.</p>';
  }
  async function entrerOk() {
    const c = await pret();
    if (c.depart > 0) { alert('Ouvre d\'abord tes boosters de départ dans « Tirage de cartes ».'); go('car'); return false; }
    return true;
  }
  async function ouvrirListe() { if (!(await entrerOk())) return; rendreListe(); go('comps'); }
  async function pageComp(id) {
    if (!(await entrerOk())) return;
    CPID = id; const def = DEF(id); let cp = comps()[id]; if (!cp) cp = inscrire(def);
    avancer(cp, def); sauve(); rendrePage(); go('cp');
  }

  /* ---------- match de compétition ---------- */
  function jouer() {
    const def = DEF(CPID), real = CAR, cp = real.comp[CPID];
    if (eligibles(def).length < 15) return;
    const v = vue(cp); let xv, roles; CAR = v; ACTIVE = def;
    try { xv = buildXV(); roles = getRoles(); cp.xv = v.xv; cp.roles = v.roles; } finally { CAR = real; ACTIVE = null; }
    sauve();
    const adv = cp.rivaux[R(0, cp.rivaux.length - 1)];
    MATCH_COMP = CPID; MATCH_ADV = adv.nom;
    MODE = 'carriere'; COULEUR_ME = real.club.couleur; XV = xv; ROLES = roles;
    go('match'); init();
    log('« ' + def.nom + ' » contre ' + adv.nom + '. Coup d\'envoi : tu as le ballon.');
  }
  function enregistrer(res) {
    if (S.compFait) return ''; S.compFait = true;
    const cp = CAR.comp[MATCH_COMP], p = PTS[res];
    cp.pts += p; cp.sem += p; cp.mSem++;
    if (res === 'victoire') cp.v++; else if (res === 'nul') cp.nu++; else cp.df++;
    const r = cp.rivaux.find(x => x.nom === MATCH_ADV);
    if (r) { const q = res === 'defaite' ? 3 : res === 'nul' ? 1 : 0; r.pts += q; r.sem += q; }
    cp.histo.unshift({ d: aujourdhui(), adv: MATCH_ADV, sm: S.sc.me, sa: S.sc.ai, res, pts: p });
    cp.histo.length = Math.min(cp.histo.length, 50);
    sauve();
    return ' · +' + p + ' point' + (p > 1 ? 's' : '') + ' en compétition';
  }
  const finMatchBase = finMatch;
  finMatch = function (res) { return MATCH_COMP ? enregistrer(res) : finMatchBase(res); };
  const finBase = fin;
  fin = function (msg) {
    finBase(msg);
    if (!MATCH_COMP) return;
    const b = $('acts').querySelector('button');
    if (b) { b.textContent = 'Retour à la compétition'; b.onclick = () => { const id = MATCH_COMP; MATCH_COMP = null; pageComp(id); }; }
  };
  $('b-quit').onclick = () => {
    if (S && !S.end && !confirm('Quitter le match en cours ? (aucun point ne sera compté)')) return;
    if (S) S.end = true;
    const c = MATCH_COMP; MATCH_COMP = null;
    if (c) pageComp(c); else go('menu');
  };

  /* ---------- branchements ---------- */
  bc.onclick = ouvrirListe;
  $('cps-back').onclick = () => go('menu');
  $('cps-list').onclick = e => { const b = e.target.closest('[data-c]'); if (b) pageComp(b.dataset.c); };
  $('cp-back').onclick = () => { rendreListe(); go('comps'); };
  $('cp-mode').onchange = rendrePage;
  $('cp-xv').onclick = ouvrirXV;
  $('cp-play').onclick = jouer;
  $('cp-gift').onclick = cadeau;
})();
