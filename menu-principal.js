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
  bouton('Compétitions', 'mp-comp', () => {
    const o = original(b => /comp[ée]tition/i.test(b.textContent));
    if (o) o.click(); else alert('Les compétitions sont en cours de chargement, réessaie dans un instant.');
  });
  bouton('Ma collection', 'mp-coll', async () => { await window.pret(); rendu(); go('coll'); });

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

  /* ---------- Écran « Ma collection » ---------- */
  const sec = document.createElement('section');
  sec.className = 'screen'; sec.id = 's-coll';
  sec.innerHTML = '<div class="page"><div><button class="ghost" id="mc-back" type="button">← Menu</button></div>' +
    '<h2>Ma collection</h2>' +
    '<input id="mc-q" type="search" placeholder="Rechercher un joueur, un poste, un club…">' +
    '<p class="note" id="mc-n"></p>' +
    '<div class="cards" id="mc-liste" style="justify-content:flex-start"></div>' +
    '<div><button class="ghost" id="mc-reset" type="button">Recommencer ma collection</button></div></div>';
  $('s-menu').after(sec);
  $('mc-back').onclick = () => go('menu');
  $('mc-reset').onclick = () => $('c-reset').click();
  $('mc-q').oninput = () => rendu();

  let affichees = [];
  function rendu() {
    const liste = $('mc-liste'), c = CAR;
    if (!c || c.depart > 0 || !c.cartes || !c.cartes.length) {
      affichees = []; liste.innerHTML = '';
      $('mc-n').textContent = "Tu n'as pas encore de cartes : ouvre tes boosters dans « Tirage de cartes ».";
      return;
    }
    const q = $('mc-q').value.trim().toLowerCase();
    const tout = collection(), xv = idsXV();
    affichees = tout.filter(p => !q || Object.values(p).some(v => typeof v === 'string' && v.toLowerCase().includes(q)));
    $('mc-n').textContent = tout.length + ' carte' + (tout.length > 1 ? 's' : '') +
      (q ? ' · ' + affichees.length + ' affichée' + (affichees.length > 1 ? 's' : '') : '');
    liste.innerHTML = affichees.map((p, i) => {
      const r = xv.indexOf(p.id);
      return '<div class="rcwrap" data-i="' + i + '">' + (r >= 0 ? '<span class="badge">XV n°' + (r + 1) + '</span>' : '') +
        Cartes.carteJeu(p, { largeur: 150, calme: true }) + '</div>';
    }).join('');
  }
  $('mc-liste').onclick = e => {
    const w = e.target.closest('.rcwrap'); if (w && affichees[+w.dataset.i]) fiche(affichees[+w.dataset.i]);
  };

  /* Fiche d'un joueur : grande carte + stats */
  function fermer() { const o = $('mc-fiche'); if (o) o.remove(); document.removeEventListener('keydown', echap); }
  function echap(e) { if (e.key === 'Escape') fermer(); }
  function fiche(p) {
    fermer();
    const stats = Object.entries(p.st || {}).filter(([, v]) => typeof v === 'number').map(([k, v]) => {
      const l = k.replace(/_/g, ' '); 
      return '<div class="mc-l"><span>' + l.charAt(0).toUpperCase() + l.slice(1) + '</span>' +
        '<span class="bar"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i></span><b>' + v + '</b></div>';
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
