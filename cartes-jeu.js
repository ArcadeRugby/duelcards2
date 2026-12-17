/* Branche les nouvelles cartes dans le jeu.
   À charger APRÈS jeu.js et carriere.js : il remplace trois fonctions d'affichage
   (card, ouvrir, hub) sans modifier ces fichiers. Le reste du jeu ne change pas. */

/* 1. Match : carte du joueur en action (bleu) et du défenseur (rouge) */
card = function (p, side) {
  return '<div class="rcmatch ' + side + '">' + Cartes.carteJeu(p, { largeur: 150 }) + '</div>';
};

/* 2. Tirage : ouverture d'un booster.
   Les cartes arrivent face cachée. Le joueur en révèle une à la fois (bouton « Révéler une carte »
   ou clic sur la carte), ou toutes d'un coup avec « Révéler tout ». */
function ouvrir(cartes, titre) {
  go('boost'); $('b-titre').textContent = titre;
  $('b-cards').innerHTML = cartes.map(function (c) {
    return '<div class="carte rc"><i><div class="dos"></div><div class="face rcface">' +
      Cartes.carteJeu(c, { largeur: 200 }) + '</div></i></div>';
  }).join('');
  CAR.cartes.push(...cartes.map(c => c.id)); sauve();

  const b = $('b-btn'), els = [...document.querySelectorAll('#b-cards .carte')];
  const vues = els.map(() => false);
  const restantes = () => vues.map((v, i) => v ? -1 : i).filter(i => i >= 0);

  // Bouton « Révéler tout » (créé ici, à côté du bouton principal)
  const ancien = $('b-tout'); if (ancien) ancien.remove();
  const tout = document.createElement('button');
  tout.id = 'b-tout'; tout.type = 'button'; tout.className = b.className;
  tout.textContent = 'Révéler tout'; tout.style.marginLeft = '8px';
  b.after(tout);

  function libelle() {
    const n = restantes().length;
    b.textContent = n > 1 ? 'Révéler une carte (' + n + ' restantes)' : 'Révéler la dernière carte';
  }
  function fin() {
    tout.remove();
    b.textContent = 'Continuer'; b.disabled = false; b.onclick = () => go('car');
  }
  function reveler(i) {
    if (vues[i]) return;
    vues[i] = true; els[i].classList.add('on');
    if (restantes().length) { libelle(); return; }
    b.disabled = tout.disabled = true;      // dernière carte : on laisse finir le retournement
    setTimeout(fin, 700);
  }

  els.forEach((e, i) => { e.style.cursor = 'pointer'; e.onclick = () => reveler(i); });
  b.disabled = false; tout.disabled = false; libelle();
  b.onclick = () => { const r = restantes(); if (r.length) reveler(r[0]); };
  tout.onclick = () => {
    b.disabled = tout.disabled = true;
    restantes().forEach((i, k) => setTimeout(() => reveler(i), k * 400));
  };
}

/* 3. Carrière : page du club avec la collection de cartes */
function hub() {
  $('c-titre').innerHTML = `<span class="pastille" style="background:${CAR.club.couleur}"></span>${CAR.club.nom}`;
  const dep = CAR.depart > 0;
  $('c-info').textContent = dep ? `Ouvre tes ${CAR.depart} boosters de départ pour recevoir tes 15 premiers joueurs.` : `${CAR.cartes.length} cartes · ${CAR.boosters} booster${CAR.boosters > 1 ? 's' : ''} disponible${CAR.boosters > 1 ? 's' : ''}`;
  const o = $('c-open');
  o.textContent = dep ? `Ouvrir un booster de départ (${CAR.depart})` : `Ouvrir un booster (${CAR.boosters})`;
  o.disabled = !dep && CAR.boosters < 1;
  $('c-play').disabled = dep;
  const xv = dep ? [] : idsXV();
  $('c-xv').disabled = dep;
  $('c-col').innerHTML = dep ? '' : '<div class="cards" style="justify-content:flex-start">' + collection().map(c => {
    const q = xv.indexOf(c.id);
    return '<div class="rcwrap">' + (q >= 0 ? '<span class="badge">XV n°' + (q + 1) + '</span>' : '') +
      Cartes.carteJeu(c, { largeur: 150, calme: true }) + '</div>';
  }).join('') + '</div>';
}

/* 4. Logos des clubs : lus dans la table Supabase « logos » (colonnes club et url) une fois les joueurs chargés */
PRET.then(async function () {
  const U = baseSupabase(), K = (typeof SUPABASE !== 'undefined' && SUPABASE.key) ? String(SUPABASE.key).trim() : '';
  if (!U || !K || cleSecrete(K)) return;
  const h = { apikey: K }; if (!K.startsWith('sb_')) h.Authorization = 'Bearer ' + K;
  try {
    const r = await fetch(U + '/rest/v1/logos?select=club,url&limit=1000', { headers: h });
    if (r.ok) Cartes.definirLogos(await r.json());
    else console.info('Logos de clubs non chargés (HTTP ' + r.status + ')');
  } catch (e) { console.info('Logos de clubs non chargés', e); }
});
