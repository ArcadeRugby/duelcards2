/* ====== MENU PRINCIPAL v4 : Mon équipe · Tirage de cartes · Compétitions · Ma collection ======
   À charger EN DERNIER dans index.html (après top15.js).
   - Les anciens boutons ne sont pas supprimés : ils sont cachés, et les nouveaux boutons
     déclenchent leur action. Rien ne casse dans menu.js, competitions.js ou top15.js.
   - L'écran « Tirage de cartes » ne montre plus que le tirage (la collection a son propre écran).
   - Nouvel écran « Ma collection » : toutes les cartes possédées, clic sur une carte = fiche du joueur. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  /* ---------- Styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
#s-menu .center>:not(h2):not(#menu-new){display:none!important}
.mp-note{margin:0;font-size:13px;opacity:.8}
#s-coll .rcwrap{cursor:pointer;position:relative;transition:transform .15s}
#s-coll .rcwrap:hover{transform:translateY(-3px)}
#mc-q{font:inherit;padding:8px 10px;border-radius:8px;border:0;width:100%;max-width:380px}
.mc-ov{position:fixed;inset:0;background:rgba(10,20,15,.88);display:flex;align-items:center;justify-content:center;padding:16px;z-index:50;overflow:auto}
.mc-box{display:flex;gap:22px;flex-wrap:wrap;justify-content:center;align-items:flex-start;max-width:660px;margin:auto}
.mc-st{display:grid;gap:7px;min-width:230px;flex:1}
.mc-l{display:grid;grid-template-columns:115px 1fr 30px;gap:8px;align-items:center;font-size:13px}
.mc-l .bar{height:8px}`;
  document.head.appendChild(st);

  /* ---------- Menu à 4 boutons ---------- */
  const centre = document.querySelector('#s-menu .center');
  if (!centre) return;
  const zone = document.createElement('div');
  zone.className = 'stack'; zone.id = 'menu-new';
  centre.querySelector('h2').after(zone);

  function bouton(texte, id, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'big'; b.id = id; b.textContent = texte; b.onclick = fn;
    zone.appendChild(b); return b;
  }
  const original = sel => [...document.querySelectorAll('#s-menu button')]
    .find(b => !b.closest('#menu-new') && sel(b));

  bouton('Mon équipe', 'mp-equipe', () => {
    const o = document.querySelector('#s-menu [data-go="team"]'); if (o) o.click();
  });
  const bTirage = bouton('Tirage de cartes', 'mp-tirage', () => { $('b-car').click(); });
  bouton('Match rapide', 'mp-rapide', async () => {
    const c = await window.pret();
    /* ton XV si ta collection existe, sinon 15 joueurs tirés dans la base ; aucune récompense */
    MON_EQUIPE.splice(0, MON_EQUIPE.length, ...(c.depart > 0 ? team() : buildXV()));
    MODE = 'direct'; ROLES = null; COULEUR_ME = c.club.couleur; go('match'); init();
  });
  bouton('Compétitions', 'mp-comp', () => {
    const o = original(b => /comp[ée]tition/i.test(b.textContent));
    if (o) o.click(); else alert('Les compétitions sont en cours de chargement, réessaie dans un instant.');
  });
  bouton('Ma collection', 'mp-coll', async () => { await window.pret(); champ = club = null; $('mc-q').value = ''; rendu(); go('coll'); });

  const note = document.createElement('p'); note.className = 'mp-note'; note.id = 'mp-note'; note.hidden = true;
  note.textContent = 'Aucun tirage disponible pour le moment.';
  const acc = document.createElement('button');
  acc.type = 'button'; acc.className = 'ghost'; acc.textContent = '← Accueil'; acc.onclick = () => go('home');
  zone.append(note, acc);

  /* Tirage grisé s'il n'y a rien à tirer (et nombre de tirages disponibles) */
  function majMenu() {
    let c = null;
    try { c = (typeof CAR !== 'undefined' && CAR) || (typeof charge === 'function' && charge()) || null; } catch (e) {}
    const n = c ? (c.depart > 0 ? c.depart : (c.boosters || 0)) : null;
    bTirage.disabled = c != null && n < 1;
    bTirage.textContent = 'Tirage de cartes' + (n > 0 ? ' (' + n + ')' : '');
    note.hidden = !bTirage.disabled;
  }
  try { const g = go; go = function (n) { const r = g.apply(this, arguments); if (n === 'menu') majMenu(); return r; }; } catch (e) {}
  majMenu();

  /* ---------- Écran « Tirage de cartes » : uniquement le tirage ---------- */
  try {
    const hubPrec = hub;
    hub = function () {
      hubPrec.apply(this, arguments);
      $('c-titre').textContent = 'Tirage de cartes';
      $('c-xv').style.display = 'none'; $('c-play').style.display = 'none'; $('c-reset').style.display = 'none';
      const col = $('c-col'); col.innerHTML = ''; col.style.display = 'none';
      const h = col.previousElementSibling; if (h && h.tagName === 'H3') h.style.display = 'none';
    };
  } catch (e) { console.info('hub non modifié', e); }

  /* ---------- Écran « Ma collection » : championnat > club > joueurs ---------- */
  /* Pour ajouter un championnat : une ligne avec le nom exact de ses clubs (colonne club_actuel) */
  const CHAMPIONNATS = {
    'Top 14': ['Section Paloise', 'Stade Toulousain', 'Union Bordeaux-Bègles', 'Montpellier Hérault Rugby', 'LOU Rugby',
      'RC Toulon', 'Stade Rochelais', 'Aviron Bayonnais', 'ASM Clermont', 'Stade Français Paris', 'Racing 92',
      'USA Perpignan', 'RC Vannes', 'Castres Olympique']
  };
  const AUTRES = 'Autres clubs';
  const css = document.createElement('style');
  css.textContent = `
.mc-t{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
.mc-t button{display:grid;gap:6px;text-align:left;padding:12px}
.mc-p{height:7px;border-radius:4px;background:#0003;overflow:hidden}.mc-p i{display:block;height:100%;background:#e8c35a}
.mc-g{display:flex;flex-wrap:wrap;gap:10px}
.mc-vide{width:150px;aspect-ratio:5/7;border:2px dashed #ffffff44;border-radius:12px;background:#ffffff0d;color:#ffffff77;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:8px;font-size:13px}
.mc-vide span{font-size:42px;filter:grayscale(1);opacity:.35}`;
  document.head.appendChild(css);

  const sec = document.createElement('section');
  sec.className = 'screen'; sec.id = 's-coll';
  sec.innerHTML = '<div class="page"><div><button class="ghost" id="mc-back" type="button">← Retour</button></div>' +
    '<h2 id="mc-titre">Ma collection</h2>' +
    '<input id="mc-q" type="search" placeholder="Rechercher un joueur, un poste, un club…">' +
    '<p class="note" id="mc-n"></p><div id="mc-liste"></div>' +
    '<div><button class="ghost" id="mc-reset" type="button">Recommencer ma collection</button></div></div>';
  $('s-menu').after(sec);

  let champ = null, club = null;
  const cle = v => norm(v).replace(/[^a-z0-9]/g, '');
  const champDe = p => Object.keys(CHAMPIONNATS).find(k => CHAMPIONNATS[k].some(c => cle(c) === cle(p.club))) || AUTRES;
  const clubDe = p => (CHAMPIONNATS[champDe(p)] || []).find(c => cle(c) === cle(p.club)) || p.club || 'Sans club';

  $('mc-back').onclick = () => {
    if ($('mc-q').value) $('mc-q').value = ''; else if (club) club = null; else if (champ) champ = null; else return go('menu');
    rendu();
  };
  $('mc-reset').onclick = () => $('c-reset').click();
  $('mc-q').oninput = () => rendu();

  function rendu() {
    const eues = new Set((CAR && CAR.cartes) || []), xv = CAR && CAR.depart > 0 ? [] : idsXV();
    const q = cle($('mc-q').value);
    const compte = l => l.filter(p => eues.has(p.id)).length;
    const avance = l => compte(l) + ' / ' + l.length;
    const tuiles = (groupes, attr) => '<div class="mc-t">' + groupes.map(([nom, l]) =>
      '<button type="button" data-' + attr + '="' + escH(nom) + '"><b>' + escH(nom) + '</b><span>' + avance(l) + '</span>' +
      '<span class="mc-p"><i style="display:block;width:' + (100 * compte(l) / (l.length || 1)) + '%"></i></span></button>').join('') + '</div>';
    const grouper = (l, f) => { const m = new Map(); l.forEach(p => { const k = f(p); (m.get(k) || m.set(k, []).get(k)).push(p); });
      return [...m].sort((a, b) => (a[0] === AUTRES) - (b[0] === AUTRES) || a[0].localeCompare(b[0], 'fr')); };
    const cases = l => '<div class="mc-g">' + l.slice().sort((a, b) => a.num - b.num || a.nom.localeCompare(b.nom, 'fr')).map(p => {
      if (!eues.has(p.id)) return '<div class="mc-vide"><span>👤</span><b>' + escH(p.nom) + '</b>' + escH(p.poste) + '</div>';
      const r = xv.indexOf(p.id), n = CAR.cartes.filter(x => x === p.id).length;
      return '<div class="rcwrap" data-id="' + escH(p.id) + '">' + (r >= 0 ? '<span class="badge">XV n°' + (r + 1) + '</span>' : '') +
        Cartes.carteJeu(p, { largeur: 150, calme: true }) + (n > 1 ? '<div class="note">×' + n + '</div>' : '') + '</div>';
    }).join('') + '</div>';

    let titre = 'Ma collection', suivi = POOL, html;
    if (q.length > 1) {
      suivi = POOL.filter(p => [p.nom, p.poste, p.club].some(v => cle(v).includes(q)));
      titre = 'Recherche'; html = cases(suivi.slice(0, 100));
    } else if (club) {
      suivi = POOL.filter(p => champDe(p) === champ && clubDe(p) === club); titre = club; html = cases(suivi);
    } else if (champ) {
      suivi = POOL.filter(p => champDe(p) === champ); titre = champ; html = tuiles(grouper(suivi, clubDe), 'club');
    } else html = tuiles(grouper(POOL, champDe), 'champ');
    $('mc-titre').textContent = titre;
    $('mc-n').textContent = avance(suivi) + ' joueurs obtenus' + (q.length > 1 && suivi.length > 100 ? ' · 100 premiers affichés' : '');
    $('mc-liste').innerHTML = html;
  }
  $('mc-liste').onclick = e => {
    const c = e.target.closest('[data-champ]'), k = e.target.closest('[data-club]'), w = e.target.closest('.rcwrap');
    if (c) { champ = c.dataset.champ; rendu(); } else if (k) { club = k.dataset.club; rendu(); }
    else if (w) fiche(POOL.find(p => String(p.id) === w.dataset.id));
  };

  /* Fiche d'un joueur : grande carte + stats */
  function fermer() { const o = $('mc-fiche'); if (o) o.remove(); document.removeEventListener('keydown', echap); }
  function echap(e) { if (e.key === 'Escape') fermer(); }
  function fiche(p) {
    fermer();
    const stats = Object.entries(p.st || {}).filter(([, v]) => typeof v === 'number').map(([k, v]) => {
      const l = STATS[k] || k;
      return '<div class="mc-l"><span>' + l.charAt(0).toUpperCase() + l.slice(1) + '</span>' +
        '<span class="bar"><i style="width:' + Math.max(0, Math.min(100, v * 10)) + '%"></i></span><b>' + v + '</b></div>';
    }).join('');
    const o = document.createElement('div');
    o.id = 'mc-fiche'; o.className = 'mc-ov';
    o.innerHTML = '<div class="mc-box"><div>' + Cartes.carteJeu(p, { largeur: 260 }) + '</div>' +
      '<div class="mc-st">' + stats + '<div><button class="ghost" id="mc-x" type="button">Fermer</button></div></div></div>';
    o.onclick = e => { if (e.target === o) fermer(); };
    document.body.appendChild(o);
    $('mc-x').onclick = fermer;
    document.addEventListener('keydown', echap);
  }
})();
