/* ====== TOP15 : championnat 14 clubs du Top 14 + ton équipe ======
   À charger APRÈS competitions.js (et equipe.js). Sauvegardé dans CAR.t15 (même sauvegarde que la carrière).
   - 30 journées (15 équipes, 1 équipe au repos à chaque journée) = 28 matchs pour toi
   - 4 pts victoire / 2 nul / 0 défaite, +1 bonus offensif (3 essais de plus), +1 bonus défensif (défaite de 5 pts ou moins)
   - 6 qualifiés : barrages (3e-6e, 4e-5e), demi-finales, finale
   - Fatigue : un joueur ne peut pas jouer 3 matchs de suite (2 matchs puis 1 match de repos minimum)
   - Blessures : après chaque match, un joueur peut se blesser (durée en matchs) */
(function () {
  /* ---------- RÉGLAGES (à modifier librement) ---------- */
  // force = niveau de l'équipe IA (0 à 1). Ordre approximatif du classement réel de 2026-2027.
  const CLUBS = [
    { nom: 'Section Paloise', f: .70 }, { nom: 'Stade Toulousain', f: .68 }, { nom: 'Union Bordeaux-Bègles', f: .66 },
    { nom: 'Montpellier Hérault Rugby', f: .64 }, { nom: 'LOU Rugby', f: .62 }, { nom: 'RC Toulon', f: .60 },
    { nom: 'Stade Rochelais', f: .58 }, { nom: 'Aviron Bayonnais', f: .56 }, { nom: 'ASM Clermont', f: .54 },
    { nom: 'Stade Français Paris', f: .50 }, { nom: 'Racing 92', f: .48 }, { nom: 'USA Perpignan', f: .44 },
    { nom: 'RC Vannes', f: .42 }, { nom: 'Castres Olympique', f: .40 }
  ];
  const PTS = { victoire: 4, nul: 2, defaite: 0 };
  const BONUS_ESSAIS = 3;          // écart d'essais pour le bonus offensif
  const BONUS_DEF = 5;             // défaite de 5 points ou moins = bonus défensif
  const NB_QUALIFIES = 6;
  const MAX_CONSEC = 2;            // matchs d'affilée avant repos obligatoire
  const P_BLESSURE = 0.35;         // chance d'avoir un blessé après chacun de tes matchs
  const BLESSURES = [              // à compléter : nom, durée min et max (en matchs)
    { nom: 'Contusion', min: 1, max: 1 }, { nom: 'Entorse de la cheville', min: 1, max: 3 },
    { nom: 'Commotion cérébrale', min: 2, max: 3 }, { nom: 'Élongation', min: 2, max: 4 },
    { nom: 'Blessure à l\'épaule', min: 3, max: 6 }, { nom: 'Déchirure musculaire', min: 4, max: 7 },
    { nom: 'Rupture des ligaments du genou', min: 9, max: 14 }
  ];
  const ME = '__me__';
  const TOURS = { barrages: 'Barrages', demis: 'Demi-finales', finale: 'Finale' };

  /* ---------- état ---------- */
  let T_ACT = false;       // vrai pendant l'édition du XV Top15
  let REAL = null;         // vraie sauvegarde pendant l'édition du XV
  let MATCH_T15 = null;    // match Top15 en cours : { adv, ko, m }

  /* ---------- outils ---------- */
  const nomEq = id => id === ME ? CAR.club.nom + ' (toi)' : id;
  const force = id => id === ME ? .5 : (CLUBS.find(c => c.nom === id) || { f: .5 }).f;
  const T = () => CAR.t15;
  const NJ = t => t.cal.length;
  const uniq = () => [...new Set(CAR.cartes)].map(carteDe).filter(Boolean);
  const dispo = (t, id) => !t.bl[id] && (t.fat[id] || 0) < MAX_CONSEC;

  /* ---------- calendrier (méthode du cercle, aller puis retour) ---------- */
  function calendrier() {
    const eq = shuf([ME].concat(CLUBS.map(c => c.nom))).slice(); eq.push(null); // null = repos
    const n = eq.length, aller = [];
    for (let r = 0; r < n - 1; r++) {
      const m = [];
      for (let i = 0; i < n / 2; i++) { let a = eq[i], b = eq[n - 1 - i]; if ((r + i) % 2) { const x = a; a = b; b = x; } m.push([a, b]); }
      aller.push(m); eq.splice(1, 0, eq.pop());
    }
    return aller.concat(aller.map(m => m.map(p => [p[1], p[0]])));
  }
  function nouvelleSaison(prev) {
    const st = {};
    [ME].concat(CLUBS.map(c => c.nom)).forEach(k => { st[k] = { j: 0, v: 0, n: 0, d: 0, pf: 0, pa: 0, ess: 0, pts: 0 }; });
    const t = { cal: calendrier(), journee: 0, simDone: -1, st, histo: [], xv: prev ? prev.xv : null, roles: prev ? prev.roles : null,
      fat: {}, bl: {}, phase: 'champ', ko: null, kohist: [], q: null, champion: null, rang: 0, saisons: prev ? prev.saisons : [], bilan: '' };
    return t;
  }

  /* ---------- simulation des matchs IA ---------- */
  function simScore(fa, fb) {
    const f = x => { const ess = Math.max(0, Math.round(2 + (x - .5) * 6 + R(-2, 2))); return { ess, pts: ess * 5 + R(0, ess) * 2 + R(0, 3) * 3 }; };
    return [f(fa), f(fb)];
  }
  function ptsMatch(pour, contre, ess, essC) {
    let p = pour > contre ? PTS.victoire : pour === contre ? PTS.nul : PTS.defaite;
    if (ess - essC >= BONUS_ESSAIS) p++;
    if (pour < contre && contre - pour <= BONUS_DEF) p++;
    return p;
  }
  function appliquer(t, h, a, sh, sa, eh, ea) {
    [[h, sh, sa, eh, ea], [a, sa, sh, ea, eh]].forEach(([k, pf, pa, e, ec]) => {
      const s = t.st[k]; s.j++; s.pf += pf; s.pa += pa; s.ess += e; s.pts += ptsMatch(pf, pa, e, ec);
      if (pf > pa) s.v++; else if (pf === pa) s.n++; else s.d++;
    });
  }
  function simAutres(t) {
    if (t.simDone === t.journee) return;
    t.cal[t.journee].forEach(([a, b]) => {
      if (!a || !b || a === ME || b === ME) return;
      const [A, B] = simScore(force(a), force(b)); appliquer(t, a, b, A.pts, B.pts, A.ess, B.ess);
    });
    t.simDone = t.journee;
  }
  function simKO(h, a) {
    const [A, B] = simScore(force(h), force(a)); let sh = A.pts, sa = B.pts, pr = false;
    if (sh === sa) { pr = true; if (Math.random() < .5) sh += 3; else sa += 3; }   // prolongations simulées
    return { sh, sa, pr, w: sh > sa ? h : a };
  }
  function classement(t) {
    return Object.keys(t.st).map(k => Object.assign({ id: k }, t.st[k])).sort((a, b) =>
      b.pts - a.pts || (b.pf - b.pa) - (a.pf - a.pa) || b.ess - a.ess || nomEq(a.id).localeCompare(nomEq(b.id), 'fr'));
  }

  /* ---------- fatigue et blessures ---------- */
  function majApresMatch(t, joues) {
    const s = new Set(joues);
    Object.keys(t.fat).forEach(id => { if (!s.has(id)) delete t.fat[id]; });          // ceux qui n'ont pas joué ont récupéré
    joues.forEach(id => { t.fat[id] = (t.fat[id] || 0) + 1; });
    Object.keys(t.bl).forEach(id => { if (--t.bl[id].reste <= 0) delete t.bl[id]; });  // la durée des blessures baisse d'un match
    if (joues.length && Math.random() < P_BLESSURE) {
      const id = joues[R(0, joues.length - 1)], b = BLESSURES[R(0, BLESSURES.length - 1)];
      t.bl[id] = { nom: b.nom, reste: R(b.min, b.max) }; delete t.fat[id];
      const c = carteDe(id); return (c ? c.nom : 'Un joueur') + ' est blessé : ' + b.nom.toLowerCase() + ' (' + t.bl[id].reste + ' match' + (t.bl[id].reste > 1 ? 's' : '') + ').';
    }
    return '';
  }
  function majRepos(t) {   // journée sans match pour toi : tout le monde récupère
    t.fat = {}; Object.keys(t.bl).forEach(id => { if (--t.bl[id].reste <= 0) delete t.bl[id]; });
  }
  /* compose un XV avec les joueurs disponibles : garde ton XV tant que possible, remplace les indisponibles */
  function compoDispo(t, prev) {
    const el = uniq().filter(c => dispo(t, c.id)).sort((a, b) => tot(b) - tot(a)), pris = new Set(), res = new Array(15).fill(null);
    (prev && prev.length === 15 ? prev : []).forEach((id, i) => { if (dispo(t, id) && !pris.has(id) && carteDe(id)) { res[i] = carteDe(id); pris.add(id); } });
    POSTES.forEach(([n], i) => { if (!res[i]) { const c = el.find(x => x.num === n && !pris.has(x.id)); if (c) { res[i] = c; pris.add(c.id); } } });
    res.forEach((c, i) => { if (!c) { const x = el.find(y => !pris.has(y.id)); if (x) { res[i] = x; pris.add(x.id); } } });
    return res.filter(Boolean).map(c => c.id);
  }
  const nbDispo = t => uniq().filter(c => dispo(t, c.id)).length;

  /* ---------- phase finale ---------- */
  function creerBarrages(t) {
    const cl = classement(t).map(x => x.id);
    t.rang = cl.indexOf(ME) + 1; t.q = cl.slice(0, NB_QUALIFIES); t.phase = 'ko';
    t.ko = { tour: 'barrages', matchs: [{ h: t.q[2], a: t.q[5] }, { h: t.q[3], a: t.q[4] }] };
    t.bilan = 'Fin du championnat : tu finis ' + t.rang + 'e/15' + (t.rang <= NB_QUALIFIES ? ' — qualifié pour la phase finale !' : ' — pas qualifié. Tu peux simuler la phase finale.');
  }
  function cloreTour(t) {
    const k = t.ko, m = k.matchs, w = m.map(x => x.w);
    t.kohist.push({ tour: k.tour, matchs: m });
    if (k.tour === 'barrages') t.ko = { tour: 'demis', matchs: [{ h: t.q[0], a: w[1] }, { h: t.q[1], a: w[0] }] };
    else if (k.tour === 'demis') t.ko = { tour: 'finale', matchs: [{ h: w[0], a: w[1] }] };
    else {
      t.champion = w[0]; t.phase = 'fini'; t.ko = null;
      t.saisons.push({ champion: w[0], rang: t.rang });
      t.bilan = w[0] === ME ? 'CHAMPION DE FRANCE ! Tu soulèves le Bouclier de Brennus !' : 'Champion : ' + w[0] + '.';
    }
  }
  const matchKO = t => t.ko && t.ko.matchs.find(m => !m.w && (m.h === ME || m.a === ME));
  function simulerTour(t) {
    t.ko.matchs.forEach(m => { if (!m.w) Object.assign(m, simKO(m.h, m.a)); });
    cloreTour(t);
  }

  /* ---------- écran ---------- */
  document.body.insertAdjacentHTML('beforeend', `
<section class="screen" id="s-t15"><div class="page">
  <div><button class="ghost" id="t15-back">← Menu</button></div>
  <h2>Top15</h2><p class="note">14 clubs du Top 14 + ton équipe. 30 journées, puis phase finale pour les 6 premiers. Fatigue et blessures : gère ton effectif !</p>
  <div class="info" id="t15-info"></div><p class="note" id="t15-msg"></p>
  <div class="acts"><button id="t15-xv">Mon XV</button><button id="t15-play"></button><button id="t15-forfait" class="ghost" style="grid-column:1/-1">Déclarer forfait</button></div>
  <h3 style="margin:8px 0 0">Phase finale</h3><div class="tablewrap" id="t15-ko"></div>
  <h3 style="margin:8px 0 0">Effectif : fatigue et blessés</h3><div class="tablewrap" id="t15-eff"></div>
  <h3 style="margin:8px 0 0">Classement</h3><div class="tablewrap" id="t15-rank"></div>
  <h3 style="margin:8px 0 0">Mes matchs</h3><div class="tablewrap" id="t15-histo"></div>
</div></section>`);
  const bt = document.createElement('button');
  bt.className = 'big'; bt.id = 'b-t15'; bt.textContent = 'Top15';
  ($('b-comp') || $('b-match')).after(bt);

  const fmtKO = m => m.w ? `${escH(nomEq(m.h))} ${m.sh} – ${m.sa} ${escH(nomEq(m.a))}${m.pr ? ' (prolong.)' : ''}` : `${escH(nomEq(m.h))} – ${escH(nomEq(m.a))}`;
  function prochain(t) {
    if (t.phase === 'champ') { const p = t.cal[t.journee].find(x => x[0] === ME || x[1] === ME); return { p, bye: !p[0] || !p[1], adv: p[0] === ME ? p[1] : p[0], dom: p[0] === ME }; }
    if (t.phase === 'ko') { const m = matchKO(t); return m ? { m, adv: m.h === ME ? m.a : m.h, dom: m.h === ME } : null; }
    return null;
  }
  function rendre() {
    const t = T(), cl = classement(t), rang = cl.findIndex(x => x.id === ME) + 1, me = t.st[ME], nd = nbDispo(t), msg = [];
    $('t15-info').innerHTML = t.phase === 'champ'
      ? `<span class="tag">Journée ${t.journee + 1}/${NJ(t)}</span><span class="tag">Rang : ${rang}/15</span><span class="tag">${me.pts} pts</span><span class="tag">${me.v} V · ${me.n} N · ${me.d} D</span><span class="tag">${nd} joueurs disponibles</span>`
      : `<span class="tag">${t.phase === 'ko' ? TOURS[t.ko.tour] : 'Saison terminée'}</span><span class="tag">Classement final : ${t.rang}e</span><span class="tag">${nd} joueurs disponibles</span>`;
    const play = $('t15-play'), forf = $('t15-forfait'), p = prochain(t);
    forf.style.display = 'none';
    if (t.phase === 'fini') { play.textContent = 'Nouvelle saison'; play.disabled = false; }
    else if (t.phase === 'champ' && p.bye) { play.textContent = 'Journée de repos : passer'; play.disabled = false; msg.push('Tu n\'as pas de match cette journée : ton équipe récupère.'); }
    else if (p) {
      play.textContent = (t.phase === 'ko' ? 'Jouer : ' + TOURS[t.ko.tour] : 'Jouer la journée ' + (t.journee + 1)) + ' contre ' + p.adv;
      play.disabled = nd < 15; forf.style.display = '';
      msg.push((p.dom ? 'À domicile' : 'À l\'extérieur') + ' contre ' + p.adv + '.');
      if (nd < 15) msg.push('Il te faut 15 joueurs disponibles : tu en as ' + nd + '. Tire des cartes ou déclare forfait.');
    } else { play.textContent = 'Simuler : ' + TOURS[t.ko.tour]; play.disabled = false; msg.push('Tu n\'es pas dans ce tour : tu peux le simuler.'); }
    $('t15-xv').disabled = uniq().length < 15;
    if (t.bilan) msg.push(t.bilan);
    msg.push('Rappel : un joueur ne peut pas jouer plus de ' + MAX_CONSEC + ' matchs de suite.');
    $('t15-msg').textContent = msg.join(' ');

    const ligne = m => `<tr><td>${fmtKO(m)}</td></tr>`;
    const tours = t.kohist.map(h => `<tr><th>${TOURS[h.tour]}</th></tr>` + h.matchs.map(ligne).join('')).join('') + (t.ko ? `<tr><th>${TOURS[t.ko.tour]} (en cours)</th></tr>` + t.ko.matchs.map(ligne).join('') : '');
    $('t15-ko').innerHTML = tours ? '<table><tbody>' + tours + '</tbody></table>' : '<p class="note">Les 6 premiers du championnat se qualifient. Barrages : 3e-6e et 4e-5e ; demi-finales : 1er contre vainqueur 4e-5e, 2e contre vainqueur 3e-6e.</p>';

    const etat = uniq().map(c => { const b = t.bl[c.id], f = t.fat[c.id] || 0;
      return b ? [c.nom, 'Blessé : ' + b.nom + ' (encore ' + b.reste + ' match' + (b.reste > 1 ? 's' : '') + ')'] : f >= MAX_CONSEC ? [c.nom, 'Fatigué : au repos au prochain match'] : f > 0 ? [c.nom, 'A joué ' + f + ' match' + (f > 1 ? 's' : '') + ' de suite'] : null; }).filter(Boolean);
    $('t15-eff').innerHTML = etat.length ? '<table><thead><tr><th>Joueur</th><th>État</th></tr></thead><tbody>' + etat.map(e => `<tr><td>${escH(e[0])}</td><td>${escH(e[1])}</td></tr>`).join('') + '</tbody></table>' : '<p class="note">Tout le monde est frais et en forme.</p>';

    $('t15-rank').innerHTML = '<table><thead><tr><th>#</th><th>Équipe</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Diff</th><th>Essais</th><th>Pts</th></tr></thead><tbody>' +
      cl.map((x, i) => `<tr style="${x.id === ME ? 'background:#27403f;font-weight:700;' : ''}${i === NB_QUALIFIES - 1 ? 'border-bottom:2px solid #ffd166' : ''}"><td>${i + 1}</td><td>${escH(nomEq(x.id))}</td><td>${x.j}</td><td>${x.v}</td><td>${x.n}</td><td>${x.d}</td><td>${x.pf - x.pa}</td><td>${x.ess}</td><td>${x.pts}</td></tr>`).join('') + '</tbody></table>';
    $('t15-histo').innerHTML = t.histo.length ? '<table><thead><tr><th>Journée</th><th>Adversaire</th><th>Score</th><th>Résultat</th><th>Points</th></tr></thead><tbody>' +
      t.histo.map(h => `<tr><td>${escH(h.j)}</td><td>${escH(h.adv)}</td><td>${h.sm} – ${h.sa}</td><td>${h.res}</td><td>${h.pts == null ? '-' : '+' + h.pts}</td></tr>`).join('') + '</tbody></table>' : '<p class="note">Aucun match joué pour l\'instant.</p>';
  }
  async function ouvrirPage() {
    const c = await pret();
    if (c.depart > 0) { alert('Ouvre d\'abord tes boosters de départ dans « Tirage de cartes ».'); go('car'); return; }
    if (!CAR.t15) { CAR.t15 = nouvelleSaison(null); sauve(); }
    rendre(); go('t15');
  }

  /* ---------- XV du Top15 (remplace temporairement le XV de carrière, comme les autres compétitions) ---------- */
  function vue(t) {
    const real = CAR, v = Object.create(real);
    v.xv = t.xv ? t.xv.slice() : null; v.roles = t.roles ? Object.assign({}, t.roles) : null;
    Object.defineProperty(v, 'toJSON', { value: () => real });
    return v;
  }
  const idsB = idsXV;
  idsXV = function () {
    if (!T_ACT) return idsB();
    const t = CAR.t15, v = CAR.xv;
    if (!(v && v.length === 15 && v.every(id => dispo(t, id)))) { CAR.xv = compoDispo(t, v); CAR.roles = null; sauve(); }
    return CAR.xv;
  };
  const filtreB = filtreOK;
  filtreOK = function (k, n) { if (T_ACT && !dispo(CAR.t15, k.id)) return false; return filtreB(k, n); };
  const xvB = xvPage;
  xvPage = function () {
    xvB();
    if (T_ACT) $('x-note').textContent = 'Top15 : les joueurs blessés ou fatigués (2 matchs d\'affilée) ne sont pas proposés. ' + $('x-note').textContent;
  };
  const autoB = $('x-auto').onclick;
  $('x-auto').onclick = () => { if (!T_ACT) { autoB(); return; } CAR.xv = compoDispo(CAR.t15, []); CAR.roles = null; sauve(); sel = -1; xvPage(); };

  const back = document.querySelector('#s-xv [data-go]'), titreXV = document.querySelector('#s-xv h2');
  function ouvrirXV() {
    const t = T(), prevClick = back.onclick, prevTxt = back.textContent, prevTitre = titreXV.textContent;
    REAL = CAR; CAR = vue(t); T_ACT = true; sel = -1;
    titreXV.textContent = 'Composition du XV · Top15'; back.textContent = '← Top15';
    back.onclick = () => {
      const v = CAR; t.xv = v.xv; t.roles = v.roles;
      CAR = REAL; T_ACT = false; REAL = null;
      titreXV.textContent = prevTitre; back.textContent = prevTxt; back.onclick = prevClick;
      sauve(); rendre(); go('t15');
    };
    go('xv');
  }

  /* ---------- jouer ---------- */
  function jouer() {
    const t = T(), real = CAR;
    if (t.phase === 'fini') { CAR.t15 = nouvelleSaison(t); sauve(); rendre(); return; }
    const p = prochain(t);
    if (t.phase === 'champ') simAutres(t);
    if (t.phase === 'champ' && p.bye) { majRepos(t); t.journee++; t.bilan = ''; if (t.journee >= NJ(t)) creerBarrages(t); sauve(); rendre(); return; }
    if (t.phase === 'ko' && !p) { simulerTour(t); sauve(); rendre(); return; }
    if (nbDispo(t) < 15) return;
    const v = vue(t); let xv, roles; CAR = v; T_ACT = true;
    try { v.xv = compoDispo(t, v.xv); if (!t.xv || v.xv.join() !== t.xv.join()) v.roles = null; xv = buildXV(); roles = getRoles(); t.xv = v.xv; t.roles = v.roles; }
    finally { CAR = real; T_ACT = false; }
    sauve();
    MATCH_T15 = { adv: p.adv, ko: t.phase === 'ko', m: p.m || null, dom: p.dom };
    MODE = 'carriere'; COULEUR_ME = real.club.couleur; XV = xv; ROLES = roles;
    go('match'); init();
    log('Top15 : ' + (t.phase === 'ko' ? TOURS[t.ko.tour] : 'journée ' + (t.journee + 1)) + ' contre ' + p.adv + '. Coup d\'envoi : tu as le ballon.');
  }
  /* essais marqués : utilise le compteur du moteur s'il existe, sinon estimation d'après le score */
  function essaisMatch() {
    const e = S.essais || S.tries || S.ess;
    if (e && typeof e.me === 'number' && typeof e.ai === 'number') return [e.me, e.ai];
    const f = p => Math.max(0, Math.round(p * .65 / 7));
    return [f(S.sc.me), f(S.sc.ai)];
  }
  function enregistrer(res) {
    if (S.t15Fait) return ''; S.t15Fait = true;
    const t = CAR.t15, M = MATCH_T15, sm = S.sc.me, sa = S.sc.ai, [em, ea] = essaisMatch();
    const joues = (t.xv || []).slice();
    let txt = '';
    if (!M.ko) {
      const dom = M.dom, p = ptsMatch(sm, sa, em, ea);
      if (dom) appliquer(t, ME, M.adv, sm, sa, em, ea); else appliquer(t, M.adv, ME, sa, sm, ea, em);
      t.histo.unshift({ j: 'J' + (t.journee + 1), adv: M.adv, sm, sa, res: { victoire: 'Victoire', nul: 'Nul', defaite: 'Défaite' }[res], pts: p });
      t.journee++; txt = ' · +' + p + ' point' + (p > 1 ? 's' : '') + ' au classement';
      const bl = majApresMatch(t, joues); if (bl) txt += ' · ' + bl;
      t.bilan = ''; if (t.journee >= NJ(t)) creerBarrages(t);
    } else {
      let gagne = res === 'victoire', sh = M.m.h === ME ? sm : sa, sv = M.m.h === ME ? sa : sm, pr = false;
      if (res === 'nul') { pr = true; gagne = Math.random() < .5; txt = ' · égalité : prolongations, ' + (gagne ? 'tu l\'emportes !' : 'tu es battu.'); }
      const mm = M.m; mm.sh = sm_h(mm, sm, sa); mm.sa = sm_a(mm, sm, sa); mm.pr = pr; mm.w = gagne ? ME : M.adv;
      if (pr) { if (mm.sh === mm.sa) { if (mm.w === mm.h) mm.sh += 3; else mm.sa += 3; } }
      t.histo.unshift({ j: TOURS[t.ko.tour], adv: M.adv, sm, sa, res: gagne ? 'Victoire' : 'Défaite', pts: null });
      const bl = majApresMatch(t, joues); if (bl) txt += ' · ' + bl;
      t.ko.matchs.forEach(x => { if (!x.w) Object.assign(x, simKO(x.h, x.a)); });
      cloreTour(t);
      if (t.phase === 'ko' && !gagne) t.bilan = 'Éliminé. Tu peux simuler la suite de la phase finale.';
      else if (t.phase === 'ko') t.bilan = 'Qualifié pour le tour suivant !';
    }
    sauve();
    return txt;
  }
  const sm_h = (m, sm, sa) => m.h === ME ? sm : sa;
  const sm_a = (m, sm, sa) => m.h === ME ? sa : sm;
  const finMatchB = finMatch;
  finMatch = function (res) { return MATCH_T15 ? enregistrer(res) : finMatchB(res); };
  const finB = fin;
  fin = function (msg) {
    finB(msg);
    if (!MATCH_T15) return;
    const b = $('acts').querySelector('button');
    if (b) { b.textContent = 'Retour au Top15'; b.onclick = () => { MATCH_T15 = null; ouvrirPage(); }; }
  };
  const quitB = $('b-quit').onclick;
  $('b-quit').onclick = () => {
    if (!MATCH_T15) { quitB(); return; }
    if (S && !S.end && !confirm('Quitter le match en cours ? (le match ne sera pas compté)')) return;
    if (S) S.end = true;
    MATCH_T15 = null; ouvrirPage();
  };

  function forfait() {
    const t = T(), p = prochain(t); if (!p || p.bye) return;
    if (!confirm('Déclarer forfait ? Défaite 0 – 25 pour ce match.')) return;
    simAutres(t);
    if (t.phase === 'champ') {
      if (p.dom) appliquer(t, ME, p.adv, 0, 25, 0, 3); else appliquer(t, p.adv, ME, 25, 0, 3, 0);
      t.histo.unshift({ j: 'J' + (t.journee + 1), adv: p.adv, sm: 0, sa: 25, res: 'Forfait', pts: 0 });
      majRepos(t); t.journee++; if (t.journee >= NJ(t)) creerBarrages(t);
    } else {
      const m = p.m; Object.assign(m, { sh: m.h === ME ? 0 : 25, sa: m.h === ME ? 25 : 0, pr: false, w: p.adv });
      t.histo.unshift({ j: TOURS[t.ko.tour], adv: p.adv, sm: 0, sa: 25, res: 'Forfait', pts: null });
      majRepos(t); t.ko.matchs.forEach(x => { if (!x.w) Object.assign(x, simKO(x.h, x.a)); }); cloreTour(t);
    }
    sauve(); rendre();
  }

  /* ---------- branchements ---------- */
  bt.onclick = ouvrirPage;
  $('t15-back').onclick = () => go('menu');
  $('t15-xv').onclick = ouvrirXV;
  $('t15-play').onclick = jouer;
  $('t15-forfait').onclick = forfait;
})();
