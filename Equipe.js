/* Écran « Mon équipe » (tous les joueurs tirés, avec recherche et filtres)
   et page « fiche joueur » (la carte en grand + ses statistiques).
   À charger APRÈS carriere.js et cartes-jeu.js. Il ne modifie aucun autre fichier :
   - le bouton « Composer mon XV » de la carrière devient « Mon équipe » ;
   - depuis Mon équipe, un bouton mène à la composition du XV. */
(function () {
  const RK = Object.keys(RARETES);
  const FE = { q: '', poste: 'all', rar: '', nat: '', club: '', amin: '', amax: '', tmin: '', tmax: '', tri: 'poste' };
  let LISTE = []; // ids affichés (ordre de la liste), pour « précédent / suivant »

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
#s-eq .page{max-width:1100px}
.eqgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.eqt{flex-direction:column;justify-content:flex-start;align-items:center;gap:3px;padding:12px 6px 10px;background:#14213d;color:#fff;font-weight:400;font-size:13px;text-align:center;border-radius:12px;border-bottom:4px solid var(--c);position:relative;line-height:1.25}
.eqt:hover:not(:disabled){background:#22315a}
.eqt .eqa{width:64px;height:64px;border-radius:50%;object-fit:cover;background:#2b3a63;border:3px solid var(--c);margin-bottom:3px}
.eqt b{font-size:13px;font-weight:600}
.eqt small{opacity:.8;font-size:11.5px}
.eqt .rr{font-size:11.5px;font-weight:700;color:var(--c)}
.eqt .xv{position:absolute;top:6px;right:6px;background:#ffd166;color:#1b2326;border-radius:8px;font-size:10px;padding:1px 6px;font-weight:700}
.eqt .dbl{position:absolute;top:6px;left:6px;background:#27403f;color:#fff;border-radius:8px;font-size:10px;padding:1px 6px}
.fjwrap{display:grid;grid-template-columns:auto 1fr;gap:24px;align-items:start}
@media(max-width:780px){.fjwrap{grid-template-columns:1fr;justify-items:center}}
.fjinfo{display:grid;gap:14px;min-width:260px;width:100%;max-width:460px}
.fjinfo h2{margin:0}
.fjrar{font-weight:700}
.fjdet{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;font-size:14px;margin:0}
.fjdet dt{opacity:.7}.fjdet dd{margin:0}
.eqg h4{margin:6px 0 4px;font-size:13px;opacity:.8;text-transform:uppercase;letter-spacing:.05em}
.eqs{display:grid;grid-template-columns:110px 1fr 34px;gap:8px;align-items:center;font-size:13px;margin:3px 0}
.eqs .bar{display:block}.eqs .bar i{background:var(--c)}
.eqs b{text-align:right}`;
  document.head.appendChild(st);

  /* ---------- outils ---------- */
  const opt = (v, l) => `<option value="${escH(v)}">${escH(l)}</option>`;
  const tous = () => [...new Set(CAR.cartes)].map(carteDe).filter(Boolean);
  const score = c => (c.note > 0 ? c.note : tot(c));
  const dateFr = d => { const s = String(d || '').slice(0, 10); return s.length === 10 ? s.split('-').reverse().join('/') : ''; };

  /* ---------- création des deux écrans ---------- */
  function monterEcrans() {
    if ($('s-eq')) return;
    document.body.insertAdjacentHTML('beforeend', `
<section class="screen" id="s-eq"><div class="page">
  <div><button class="ghost" id="eq-back">← Carrière</button> <button class="ghost" id="eq-xv">Composition du XV</button></div>
  <h2>Mon équipe</h2>
  <div class="xvwrap">
    <div><p class="note" id="eq-n"></p><div class="eqgrid" id="eq-list"></div></div>
    <aside class="xvside"><div class="xvf" id="eq-filt">
      <label class="full">Recherche<input type="search" data-e="q" placeholder="Nom du joueur"></label>
      <label class="full">Poste<select data-e="poste">${opt('all', 'Tous les postes')}${Object.entries(GROUPES_XV).map(([g, [l]]) => opt(g, l)).join('')}${POSTES.map(([n, l]) => opt('p' + n, 'n°' + n + ' ' + l)).join('')}</select></label>
      <label class="full">Rareté<select data-e="rar">${opt('', 'Toutes')}${RK.map(k => opt(k, RARETES[k].n)).join('')}</select></label>
      <label class="full">Nationalité<select data-e="nat" id="eq-nat"></select></label>
      <label class="full">Club<select data-e="club" id="eq-club"></select></label>
      <label>Âge min<input type="number" min="0" data-e="amin"></label><label>Âge max<input type="number" min="0" data-e="amax"></label>
      <label>Taille min (cm)<input type="number" min="0" data-e="tmin"></label><label>Taille max (cm)<input type="number" min="0" data-e="tmax"></label>
      <label class="full">Trier par<select data-e="tri">${opt('poste', 'Poste')}${opt('rar', 'Rareté')}${opt('note', 'Note')}${opt('nom', 'Nom')}${opt('age', 'Âge')}</select></label>
      <button class="ghost full" id="eq-reset">Réinitialiser les filtres</button>
    </div></aside>
  </div>
</div></section>
<section class="screen" id="s-fj"><div class="page" style="max-width:900px">
  <div><button class="ghost" id="fj-back">← Mon équipe</button> <button class="ghost" id="fj-prev">◀ Précédent</button> <button class="ghost" id="fj-next">Suivant ▶</button></div>
  <div class="fjwrap" id="fj-body"></div>
</div></section>`);

    $('eq-back').onclick = () => go('car');
    $('eq-xv').onclick = () => { sel = -1; go('xv'); };
    $('fj-back').onclick = () => go('eq');
    $('eq-list').onclick = e => { const t = e.target.closest('[data-id]'); if (t) voir(t.dataset.id); };
    document.querySelectorAll('#eq-filt [data-e]').forEach(el => {
      el.oninput = () => { FE[el.dataset.e] = el.value; rendreListe(); };
    });
    $('eq-reset').onclick = () => {
      Object.assign(FE, { q: '', poste: 'all', rar: '', nat: '', club: '', amin: '', amax: '', tmin: '', tmax: '', tri: 'poste' });
      document.querySelectorAll('#eq-filt [data-e]').forEach(el => { el.value = FE[el.dataset.e]; });
      rendreListe();
    };
  }

  /* nationalités et clubs proposés = ceux des joueurs possédés */
  function remplirListes() {
    const l = tous(), tri = (a, b) => String(a).localeCompare(String(b), 'fr');
    const mk = (id, cle, vals, tout) => {
      const s = $(id), cur = FE[cle];
      s.innerHTML = opt('', tout) + vals.map(v => opt(v, v)).join('');
      s.value = vals.includes(cur) ? cur : ''; FE[cle] = s.value;
    };
    mk('eq-nat', 'nat', [...new Set(l.map(c => c.nat).filter(Boolean))].sort(tri), 'Toutes');
    mk('eq-club', 'club', [...new Set(l.map(c => c.club).filter(Boolean))].sort(tri), 'Tous');
  }

  /* ---------- liste ---------- */
  function filtre(c) {
    const f = FE;
    if (f.q && !norm(c.nom).includes(norm(f.q))) return false;
    if (f.poste[0] === 'p' && c.num !== +f.poste.slice(1)) return false;
    if (f.poste[0] === 'g' && !GROUPES_XV[f.poste][1].includes(c.num)) return false;
    if (f.rar && c.rar !== f.rar) return false;
    if (f.nat && c.nat !== f.nat) return false;
    if (f.club && c.club !== f.club) return false;
    const dans = (v, mn, mx) => { if (mn === '' && mx === '') return true; v = +v; if (!v) return false; return (mn === '' || v >= +mn) && (mx === '' || v <= +mx); };
    return dans(c.age, f.amin, f.amax) && dans(c.taille, f.tmin, f.tmax);
  }
  function trier(a, b) {
    const s = FE.tri, r = RK.indexOf(b.rar) - RK.indexOf(a.rar);
    if (s === 'nom') return String(a.nom).localeCompare(String(b.nom), 'fr');
    if (s === 'age') return (a.age || 99) - (b.age || 99) || score(b) - score(a);
    if (s === 'note') return score(b) - score(a);
    if (s === 'rar') return r || score(b) - score(a);
    return a.num - b.num || r || score(b) - score(a); // par poste
  }
  function tuile(c, xv) {
    const q = xv.indexOf(c.id), n = CAR.cartes.filter(x => x === c.id).length;
    return `<button class="eqt" data-id="${escH(c.id)}" style="--c:${RARETES[c.rar].c}">
      ${q >= 0 ? `<span class="xv">XV n°${q + 1}</span>` : ''}${n > 1 ? `<span class="dbl">×${n}</span>` : ''}
      ${avatar(c, 'eqa')}<b>${escH(c.nom)}</b><small>n°${c.num} ${escH(c.poste)}</small>
      <span class="rr">${RARETES[c.rar].n}${c.note > 0 ? ' · ' + Math.round(c.note) : ''}</span></button>`;
  }
  function rendreListe() {
    const xv = idsXV(), l = tous().filter(filtre).sort(trier);
    LISTE = l.map(c => c.id);
    $('eq-n').textContent = l.length + ' joueur' + (l.length > 1 ? 's' : '') + ' sur ' + new Set(CAR.cartes).size + ' · clique sur un joueur pour voir sa carte.';
    $('eq-list').innerHTML = l.length ? l.map(c => tuile(c, xv)).join('') : '<p class="note">Aucun joueur ne correspond à ces filtres.</p>';
  }

  /* ---------- fiche d'un joueur ---------- */
  function voir(id) {
    const c = carteDe(id); if (!c) return;
    if (!LISTE.includes(id)) LISTE = tous().filter(filtre).sort(trier).map(x => x.id);
    const i = LISTE.indexOf(id), q = idsXV().indexOf(id), naiss = dateFr(c.dn);
    const lignes = [['Poste', 'n°' + c.num + ' ' + c.poste], ['Nationalité', c.nat], ['Club', c.club],
      naiss ? ['Né le', naiss] : ['Âge', c.age && c.age + ' ans'], ['Taille', c.taille && c.taille + ' cm'], ['Poids', c.poids && c.poids + ' kg'],
      ['Spécialité', c.sp], ['Dans le XV', q >= 0 ? 'Titulaire n°' + (q + 1) : 'Non titulaire']].filter(r => r[1]);
    const stats = Object.entries(GROUPES).map(([g, ks]) => `<div class="eqg"><h4>${escH(g)}</h4>` +
      ks.map(k => `<div class="eqs"><span>${escH(STATS[k])}</span><span class="bar"><i style="width:${Math.min(100, c.st[k] * 10)}%"></i></span><b>${Math.round(c.st[k] * 10) / 10}</b></div>`).join('') + '</div>').join('');
    $('fj-body').innerHTML = `<div>${Cartes.carteJeu(c, { largeur: 300 })}</div>
      <div class="fjinfo" style="--c:${RARETES[c.rar].c}"><div><h2>${escH(c.nom)}</h2><span class="fjrar" style="color:${RARETES[c.rar].c}">${RARETES[c.rar].n}${c.note > 0 ? ' · note ' + Math.round(c.note) : ''}</span></div>
      <dl class="fjdet">${lignes.map(r => `<dt>${r[0]}</dt><dd>${escH(r[1])}</dd>`).join('')}</dl>${stats}</div>`;
    const p = $('fj-prev'), n = $('fj-next');
    p.disabled = i <= 0; n.disabled = i < 0 || i >= LISTE.length - 1;
    p.onclick = () => voir(LISTE[i - 1]); n.onclick = () => voir(LISTE[i + 1]);
    go('fj');
  }

  function ouvrir() {
    if (!CAR) return;
    monterEcrans(); remplirListes(); rendreListe(); go('eq');
  }

  /* ---------- branchements ---------- */
  const b = $('c-xv'); b.textContent = 'Mon équipe'; b.onclick = ouvrir;
  const retour = document.querySelector('#s-xv [data-go="car"]');
  if (retour) { retour.textContent = '← Mon équipe'; retour.onclick = ouvrir; }

  window.Equipe = { ouvrir: ouvrir, voir: voir };
})();
