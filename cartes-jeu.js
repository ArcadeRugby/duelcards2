/* Branche les nouvelles cartes dans le jeu.
   À charger APRÈS jeu.js et carriere.js : il remplace trois fonctions d'affichage
   (card, ouvrir, hub) sans modifier ces fichiers. Le reste du jeu ne change pas. */

/* 1. Match : carte du joueur en action (bleu) et du défenseur (rouge) */
card = function (p, side) {
  return '<div class="rcmatch ' + side + '">' + Cartes.carteJeu(p, { largeur: 150 }) + '</div>';
};

/* 2. Tirage : ouverture d'un booster, les cartes se retournent une à une */
function ouvrir(cartes, titre) {
  go('boost'); $('b-titre').textContent = titre;
  $('b-cards').innerHTML = cartes.map(function (c) {
    return '<div class="carte rc"><i><div class="dos"></div><div class="face rcface">' +
      Cartes.carteJeu(c, { largeur: 200 }) + '</div></i></div>';
  }).join('');
  CAR.cartes.push(...cartes.map(c => c.id)); sauve();
  const b = $('b-btn'), els = [...document.querySelectorAll('#b-cards .carte')];
  b.textContent = 'Révéler les cartes'; b.disabled = false;
  b.onclick = () => {
    b.disabled = true;
    els.forEach((e, i) => setTimeout(() => e.classList.add('on'), i * 500));
    setTimeout(() => { b.textContent = 'Continuer'; b.disabled = false; b.onclick = () => go('car'); }, els.length * 500 + 400);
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
