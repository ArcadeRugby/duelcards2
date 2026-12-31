/* ====== DÉFIS : à charger EN DERNIER dans index.html ======
   Pour ajouter un défi : une ligne dans DEFIS.
   compteur : 'victoires' (tous les matchs gagnés) ou 'cdm' (semaines terminées 1er de la Coupe du monde)
   recompense : { boosters: n }  ou  { carte: 'Nom de la carte unique' } */
(function () {
  'use strict';
  const DEFIS = [
    { id: 'victoire_1', titre: 'Première victoire', desc: 'Gagner 1 match.',
      compteur: 'victoires', but: 1, recompense: { boosters: 1 } },
    { id: 'coupe_monde', titre: 'Champion du monde', desc: 'Finir une semaine 1er de la Coupe du monde.',
      compteur: 'cdm', but: 1, recompense: { carte: 'Coupe du monde' } }
  ];

  const st = () => CAR.stats || (CAR.stats = { victoires: 0, cdm: 0 });
  const pris = () => CAR.defis || (CAR.defis = {});
  const libelle = r => r.carte ? 'Carte unique « ' + r.carte + ' »' : r.boosters + ' booster' + (r.boosters > 1 ? 's' : '') + ' de ' + BOOSTER.cartes + ' cartes';

  const css = document.createElement('style');
  css.textContent = `.df{background:#14213d;border-radius:12px;padding:14px;display:grid;gap:6px}.df h3{margin:0;font:700 19px Georgia,serif}
.df button{justify-content:center}.trophees{display:flex;flex-wrap:wrap;gap:10px}
.trophee{width:150px;height:210px;border-radius:12px;border:4px solid #e8c35a;background:linear-gradient(160deg,#3a2c08,#a9801f 55%,#3a2c08);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:10px;color:#fff;font:700 18px Georgia,serif}
.trophee span{font-size:64px}`;
  document.head.appendChild(css);

  document.body.insertAdjacentHTML('beforeend', `<section class="screen" id="s-defis"><div class="page">
<div><button class="ghost" id="df-back">← Menu</button></div><h2>Défis</h2><p class="note" id="df-msg"></p>
<div id="df-liste" style="display:grid;gap:12px"></div><h3 style="margin:8px 0 0">Mes cartes uniques</h3><div class="trophees" id="df-cartes"></div></div></section>`);

  function rendre() {
    $('df-liste').innerHTML = DEFIS.map(d => {
      const v = Math.min(st()[d.compteur] || 0, d.but), fait = pris()[d.id];
      return `<div class="df"><h3>${d.titre}</h3><p class="note">${d.desc} (${v}/${d.but})</p><p class="note">Récompense : ${libelle(d.recompense)}</p>
<button data-d="${d.id}"${fait || v < d.but ? ' disabled' : ''}>${fait ? '✓ Récupérée' : v < d.but ? 'En cours' : 'Récupérer la récompense'}</button></div>`;
    }).join('');
    $('df-cartes').innerHTML = DEFIS.filter(d => d.recompense.carte && pris()[d.id])
      .map(d => `<div class="trophee"><span>🏆</span>${d.recompense.carte}</div>`).join('') || '<p class="note">Aucune pour le moment.</p>';
  }

  $('df-liste').onclick = e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const d = DEFIS.find(x => x.id === b.dataset.d);
    if (pris()[d.id] || (st()[d.compteur] || 0) < d.but) return;
    pris()[d.id] = true;
    if (d.recompense.boosters) { CAR.boosters += d.recompense.boosters; $('df-msg').textContent = 'Booster ajouté : ouvre-le dans « Tirage de cartes ».'; }
    else $('df-msg').textContent = 'Carte unique « ' + d.recompense.carte + ' » gagnée !';
    sauve(); rendre();
  };
  $('df-back').onclick = () => go('menu');

  /* Victoires : tous les modes (match direct, compétitions, Top15) */
  const finMatchPrec = finMatch;
  finMatch = function (res) {
    if (res === 'victoire' && !S.defiFait) { S.defiFait = true; st().victoires++; sauve(); }
    return finMatchPrec(res);
  };

  /* Coupe du monde : vérifiée quand le bilan de la semaine apparaît */
  function verifierCdm() {
    const b = CAR && CAR.comp && CAR.comp.coupe_monde && CAR.comp.coupe_monde.bilan;
    if (b && b.rang === 1 && b.matchs > 0 && !st().cdm) { st().cdm = 1; sauve(); }
  }
  new MutationObserver(verifierCdm).observe($('s-cp'), { attributes: true, attributeFilter: ['class'] });

  /* Bouton dans le menu principal */
  const bouton = document.createElement('button');
  bouton.type = 'button'; bouton.className = 'big'; bouton.textContent = 'Défis';
  bouton.onclick = async () => { await window.pret(); verifierCdm(); $('df-msg').textContent = ''; rendre(); go('defis'); };
  $('mp-note').before(bouton);
})();
