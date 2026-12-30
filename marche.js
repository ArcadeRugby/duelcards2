/* ====== MARCHÉ : doublons, recyclage, ventes et achats en ovalies ======
   À charger en DERNIER dans index.html (après menu-principal.js). */
(function () {
  'use strict';
  /* Réglages */
  const MULT = { commun: 1.5, rare: 3, epique: 6, legendaire: 12 };   // cote = note x multiplicateur
  const DELAIS = [[0.9, 1], [1, 10], [1.2, 60]];                      // [prix/cote maximum, minutes avant la vente]
  const PRIX_ACHAT = 1.3, NB_OFFRES = 8;

  const $ = id => document.getElementById(id);
  const note = j => Math.round(Number(j.note) || 0);                  // valeur de recyclage
  const cote = j => Math.round(note(j) * (MULT[j.rar] || 1.5));
  const nb = id => CAR.cartes.filter(x => x === id).length;
  const etat = () => { CAR.ovalies = CAR.ovalies || 0; CAR.ventes = CAR.ventes || []; return CAR; };

  function retirer(id) {
    CAR.cartes.splice(CAR.cartes.lastIndexOf(id), 1);
    if (CAR.xv && CAR.xv.filter(x => x === id).length > nb(id)) CAR.xv = null;
  }
  /* Le moteur du jeu achète les cartes dont le délai est écoulé */
  function conclure() {
    const faites = etat().ventes.filter(v => v.fin && v.fin <= Date.now());
    faites.forEach(v => { CAR.ovalies += v.prix; });
    CAR.ventes = CAR.ventes.filter(v => !faites.includes(v));
    if (faites.length) sauve();
    return faites;
  }
  /* Offres du jour : les mêmes toute la journée */
  function offres() {
    const jour = new Date().toLocaleDateString('fr-CA');
    if (!CAR.offres || CAR.offres.jour !== jour) {
      const ids = new Set();
      while (ids.size < Math.min(NB_OFFRES, POOL.length)) ids.add(tirer(1)[0].id);
      CAR.offres = { jour, ids: [...ids] }; sauve();
    }
    return CAR.offres.ids.map(carteDe).filter(Boolean);
  }

  const st = document.createElement('style');
  st.textContent = '.mk{display:flex;flex-wrap:wrap;gap:12px}.mk>div{display:grid;gap:6px;width:160px;align-content:start;justify-items:center;text-align:center;font-size:13px}' +
    '.mk button{padding:8px;font-size:13px;justify-content:center;width:100%}.mk input{width:100%;padding:6px;font:inherit;border-radius:6px;border:0}';
  document.head.appendChild(st);

  const sec = document.createElement('section');
  sec.className = 'screen'; sec.id = 's-marche';
  sec.innerHTML = '<div class="page"><div><button class="ghost" data-mk="menu">← Menu</button></div><h2>Marché</h2>' +
    '<p><b id="mk-solde"></b></p><p class="note" id="mk-msg" role="status"></p>' +
    '<h3>Mes doublons</h3><div class="mk" id="mk-doubles"></div>' +
    '<h3>Mes cartes en vente</h3><div class="mk" id="mk-ventes"></div>' +
    '<h3>Cartes à acheter aujourd’hui</h3><div class="mk" id="mk-offres"></div></div>';
  $('s-menu').after(sec);

  const carte = j => Cartes.carteJeu(j, { largeur: 150, calme: true });
  const btn = (act, ref, texte, off) => '<button data-mk="' + act + '" data-ref="' + ref + '"' + (off ? ' disabled' : '') + '>' + texte + '</button>';
  const vide = t => '<p class="note">' + t + '</p>';

  function rendu(msg) {
    const vendues = conclure();
    const gain = vendues.length ? vendues.length + ' carte(s) vendue(s) : +' + vendues.reduce((s, v) => s + v.prix, 0) + ' ovalies. ' : '';
    $('mk-solde').textContent = 'Solde : ' + CAR.ovalies + ' ovalies';
    $('mk-msg').textContent = gain + (msg || '');
    const doubles = [...new Set(CAR.cartes)].filter(id => nb(id) > 1).map(carteDe).filter(Boolean);
    $('mk-doubles').innerHTML = doubles.map(j => '<div>' + carte(j) + '<span>x' + nb(j.id) + ' · cote ' + cote(j) + '</span>' +
      '<input type="number" min="1" max="99999" value="' + cote(j) + '" aria-label="Prix de vente">' +
      btn('vendre', j.id, 'Mettre en vente') + btn('recycler', j.id, 'Recycler (+' + note(j) + ')') + '</div>').join('') || vide('Aucun doublon. Les cartes gardées restent dans ta collection.');
    $('mk-ventes').innerHTML = CAR.ventes.map((v, i) => { const j = carteDe(v.id); if (!j) return '';
      return '<div>' + carte(j) + '<span>Prix ' + v.prix + ' · ' + (v.fin ? 'acheteur attendu' : 'trop cher, aucun acheteur') + '</span>' + btn('retirer', i, 'Retirer de la vente') + '</div>'; }).join('') || vide('Rien en vente.');
    $('mk-offres').innerHTML = offres().map(j => { const p = Math.round(cote(j) * PRIX_ACHAT);
      return '<div>' + carte(j) + '<span>' + (nb(j.id) ? 'Déjà possédée' : 'Nouvelle') + '</span>' + btn('acheter', j.id, 'Acheter : ' + p, CAR.ovalies < p) + '</div>'; }).join('') || vide('Tu as acheté toutes les offres du jour.');
  }

  sec.onclick = e => {
    const b = e.target.closest('[data-mk]'); if (!b) return;
    const act = b.dataset.mk, ref = b.dataset.ref;
    if (act === 'menu') { go('menu'); return; }
    conclure();
    let msg = '';
    if (act === 'retirer') {
      const v = CAR.ventes.splice(+ref, 1)[0]; if (v) { CAR.cartes.push(v.id); msg = 'Carte récupérée.'; }
    } else if (act === 'acheter') {
      const j = carteDe(ref), p = Math.round(cote(j) * PRIX_ACHAT);
      if (CAR.ovalies >= p && CAR.offres.ids.includes(ref)) {
        CAR.ovalies -= p; CAR.cartes.push(ref); CAR.offres.ids = CAR.offres.ids.filter(x => x !== ref); msg = j.nom + ' rejoint ta collection.';
      }
    } else if (nb(ref) > 1) {
      const j = carteDe(ref);
      if (act === 'recycler') {
        retirer(ref); CAR.ovalies += note(j); msg = '+' + note(j) + ' ovalies.';
      } else {
        const prix = Math.floor(+b.parentNode.querySelector('input').value);
        if (!(prix >= 1 && prix <= 99999)) { $('mk-msg').textContent = 'Saisis un prix entre 1 et 99999.'; return; }
        const d = DELAIS.find(x => prix / cote(j) <= x[0]);
        retirer(ref); CAR.ventes.push({ id: ref, prix, fin: d ? Date.now() + d[1] * 60000 : 0 });
        msg = d ? 'En vente : acheteur attendu dans environ ' + d[1] + ' min.' : 'En vente, mais trop cher pour trouver un acheteur.';
      }
    }
    sauve(); rendu(msg);
  };

  async function ouvrirMarche() { await window.pret(); etat(); go('marche'); rendu(); }

  /* Bouton du menu principal */
  const zone = $('menu-new');
  if (zone) {
    const m = document.createElement('button');
    m.type = 'button'; m.className = 'big'; m.textContent = 'Marché'; m.onclick = ouvrirMarche;
    zone.insertBefore(m, $('mp-note'));
  }
  /* Après un tirage contenant un doublon : raccourci vers le marché */
  const ouvrirPrec = ouvrir;
  ouvrir = function (cartes, titre) {
    const ancien = $('b-mk'); if (ancien) ancien.remove();
    ouvrirPrec(cartes, titre);
    if (!cartes.some(c => nb(c.id) > 1)) return;
    const r = document.createElement('button');
    r.id = 'b-mk'; r.type = 'button'; r.className = 'ghost'; r.textContent = 'Doublon ! Aller au marché';
    r.style.margin = '8px auto'; r.onclick = () => { r.remove(); ouvrirMarche(); };
    $('b-btn').parentNode.appendChild(r);
  };
})();
