/* ============================================================
   tirage.js : tirage de cartes pour duelcards2
   - Tirage initial de 23 cartes (15 titulaires + 8 remplaçants)
   - Tirages gratuits (ex. 6 cartes de moins de 25 ans)
   - Écran de révélation : "Tirer une carte" OU "Tout tirer"

   Principe : le tirage est calculé EN ENTIER avant la révélation et
   sauvegardé. Le bouton choisi ne change donc rien au résultat, et
   recharger la page ne permet pas de retirer.
   ============================================================ */
(function () {
  'use strict';

  /* ----------------------------------------------------------
     1. RÉGLAGES (à ajuster quand la base sera finalisée)
     ---------------------------------------------------------- */
  const CONFIG = {
    // Colonne de la note qui détermine la rareté
    champNote: 'note_globale',

    // Raretés, du plus bas au plus haut : mêmes identifiants que cartes.js.
    // Les seuils ("min" = note minimale incluse) sont lus automatiquement dans
    // Cartes.seuils (cartes.js) : on ne les modifie qu'à cet endroit-là.
    // Les valeurs ci-dessous ne servent que si cartes.js n'est pas chargé.
    raretes: [
      { id: 'commun',     nom: 'Commun',     min: 0 },
      { id: 'rare',       nom: 'Rare',       min: 80 },
      { id: 'epique',     nom: 'Épique',     min: 88 },
      { id: 'legendaire', nom: 'Légendaire', min: 94 }
    ],

    // Chances de tirage (en %) pour les tirages gratuits / normaux.
    // Une rareté sans aucun joueur est ignorée (les % se répartissent sur les autres).
    poids: { 'commun': 65, 'rare': 25, 'epique': 8, 'legendaire': 2 },

    // Tirage initial : nombre EXACT de cartes par rareté (total = 23)
    quotasInitial: { 'commun': 15, 'rare': 6, 'epique': 2, 'legendaire': 0 },

    // Largeur des cartes pendant le tirage, en pixels (cartes.js : 130 match, 190 composition, 280 tirage)
    largeurCarte: 150,

    // Tirage initial : nombre de cartes par groupe de poste (total = 23)
    compositionInitial: {
      pilier: 4, talonneur: 2, deuxieme: 3, troisieme: 4, melee: 2,
      ouvreur: 2, centre: 2, ailier: 3, arriere: 1
    },

    // Les cartes sont affichées avec Cartes.html (cartes.js) si ce fichier est chargé.
    // Pour utiliser une autre fonction :
    //   Tirage.config.rendreCarte = (joueur, rarete) => maFonctionDeCarte(joueur);
    // (elle peut renvoyer un élément DOM ou une chaîne HTML)
    rendreCarte: null
  };

  /* Poste (texte de la base, normalisé) -> groupes de poste possibles.
     Un joueur "Première ligne" peut remplir une case de pilier ou de talonneur,
     un "Ailier / arrière" une case d'ailier ou d'arrière.
     "Polyvalent" et les postes vides sont exclus du tirage initial. */
  const GROUPES_PAR_POSTE = {
    'pilier': ['pilier'],
    'pilier droit': ['pilier'],
    'pilier gauche': ['pilier'],
    'premiere ligne': ['pilier', 'talonneur'],
    'talonneur': ['talonneur'],
    'deuxieme ligne': ['deuxieme'],
    'troisieme ligne': ['troisieme'],
    'troisieme ligne aile': ['troisieme'],
    'troisieme ligne centre': ['troisieme'],
    'demi de melee': ['melee'],
    "demi d'ouverture": ['ouvreur'],
    'centre': ['centre'],
    'ailier': ['ailier'],
    'ailier/arriere': ['ailier', 'arriere'],
    'arriere': ['arriere']
  };

  /* ----------------------------------------------------------
     2. OUTILS
     ---------------------------------------------------------- */
  function h(tag, cls, texte) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte !== undefined && texte !== null) e.textContent = texte;
    return e;
  }

  function normaliser(s) {
    return String(s || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u2019\u2018`]/g, "'")
      .toLowerCase()
      .replace(/\s*\/\s*/g, '/')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function melanger(tab) {
    const a = tab.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function piocher(tab) {
    return tab[Math.floor(Math.random() * tab.length)];
  }

  function rareteDe(joueur) {
    const brut = joueur[CONFIG.champNote];
    if (brut === null || brut === undefined || brut === '') return null;
    const nombre = Number(brut);
    if (!Number.isFinite(nombre)) return null;
    const note = Math.round(nombre); // arrondi identique à cartes.js (87,5 compte pour 88)
    let res = null;
    for (const r of CONFIG.raretes) if (note >= r.min) res = r;
    return res;
  }

  // Reprend les seuils et les noms de rareté définis dans cartes.js (une seule source de vérité)
  function synchroniserSeuils() {
    if (!window.Cartes || !Array.isArray(window.Cartes.seuils)) return;
    CONFIG.raretes.forEach(function (r) {
      const s = window.Cartes.seuils.find(function (x) { return x.id === r.id; });
      if (s) { r.min = s.min; r.nom = s.nom; }
    });
  }

  // Ordre d'essai si une rareté n'a plus de joueur : elle-même, puis plus basses, puis plus hautes
  function ordreRepli(id) {
    const ids = CONFIG.raretes.map(function (r) { return r.id; });
    const i = ids.indexOf(id);
    return [ids[i]].concat(ids.slice(0, i).reverse(), ids.slice(i + 1));
  }

  // Joueurs éligibles : avec une note (donc une rareté)
  function preparer(joueurs) {
    const res = [];
    joueurs.forEach(function (j) {
      const r = rareteDe(j);
      if (!r) return;
      res.push({
        j: j,
        rid: r.id,
        groupes: GROUPES_PAR_POSTE[normaliser(j.poste)] || []
      });
    });
    return res;
  }

  function age(j) {
    const d = new Date(j.date_naissance);
    if (isNaN(d)) return null;
    const now = new Date();
    let a = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--;
    return a;
  }

  // Clé de tirage hebdomadaire (la semaine va du lundi au dimanche)
  function cleSemaine(prefixe) {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const p = function (n) { return String(n).padStart(2, '0'); };
    return prefixe + '-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  // Supabase renvoie 1000 lignes maximum par requête : on charge par pages
  async function chargerJoueurs(client, table) {
    const pas = 1000;
    let debut = 0;
    const tout = [];
    for (;;) {
      const rep = await client.from(table || 'joueurs_v2').select('*')
        .order('id').range(debut, debut + pas - 1);
      if (rep.error) throw rep.error;
      tout.push.apply(tout, rep.data);
      if (rep.data.length < pas) break;
      debut += pas;
    }
    return tout;
  }

  /* ----------------------------------------------------------
     3. SAUVEGARDE DU TIRAGE
     Par défaut dans le navigateur (localStorage). Pour passer sur
     Supabase plus tard, remplace ces 3 fonctions : Tirage.stockage = {...}
     ---------------------------------------------------------- */
  const stockage = {
    lire: function (cle) {
      try { return JSON.parse(localStorage.getItem('tirage:' + cle)); } catch (e) { return null; }
    },
    ecrire: function (cle, valeur) {
      try { localStorage.setItem('tirage:' + cle, JSON.stringify(valeur)); } catch (e) { /* ignoré */ }
    },
    effacer: function (cle) {
      try { localStorage.removeItem('tirage:' + cle); } catch (e) { /* ignoré */ }
    }
  };

  /* ----------------------------------------------------------
     4. CALCUL DES TIRAGES
     ---------------------------------------------------------- */
  function tirerUn(pool, groupe, rid, utilises) {
    const ordre = ordreRepli(rid);
    for (let k = 0; k < ordre.length; k++) {
      const cand = pool.filter(function (p) {
        return p.rid === ordre[k] && !utilises.has(p.j.id) &&
          (!groupe || p.groupes.indexOf(groupe) !== -1);
      });
      if (cand.length) return piocher(cand);
    }
    return null;
  }

  function genererInitial(joueurs, opts) {
    opts = opts || {};
    const quotas = opts.quotas || CONFIG.quotasInitial;
    const composition = opts.composition || CONFIG.compositionInitial;
    const pool = preparer(joueurs);

    const postes = [];
    Object.keys(composition).forEach(function (g) {
      for (let i = 0; i < composition[g]; i++) postes.push(g);
    });
    const raretes = [];
    Object.keys(quotas).forEach(function (r) {
      for (let i = 0; i < quotas[r]; i++) raretes.push(r);
    });
    if (postes.length !== raretes.length) {
      throw new Error('Tirage : ' + postes.length + ' cases de poste mais ' + raretes.length + ' cartes de rareté prévues.');
    }

    // Chaque case reçoit une rareté au hasard ; on traite d'abord les raretés les plus hautes
    const ids = CONFIG.raretes.map(function (r) { return r.id; });
    const cases = melanger(raretes).map(function (rid, i) { return { groupe: postes[i], rid: rid }; });
    cases.sort(function (a, b) { return ids.indexOf(b.rid) - ids.indexOf(a.rid); });

    const utilises = new Set();
    const tires = [];
    cases.forEach(function (c) {
      const p = tirerUn(pool, c.groupe, c.rid, utilises);
      if (p) { utilises.add(p.j.id); tires.push(p.j); }
    });
    if (tires.length < postes.length) {
      console.warn('Tirage : ' + tires.length + ' cartes tirées sur ' + postes.length +
        ' prévues (pas assez de joueurs notés pour certains postes).');
    }
    return melanger(tires); // ordre de révélation aléatoire
  }

  function genererTirage(joueurs, opts) {
    opts = opts || {};
    const poids = opts.poids || CONFIG.poids;
    const pool = preparer(joueurs).filter(function (p) { return !opts.filtre || opts.filtre(p.j); });
    const utilises = new Set();
    const tires = [];
    for (let n = 0; n < (opts.nombre || 1); n++) {
      const parRarete = {};
      pool.forEach(function (p) {
        if (utilises.has(p.j.id)) return;
        (parRarete[p.rid] = parRarete[p.rid] || []).push(p);
      });
      const dispo = Object.keys(parRarete);
      if (!dispo.length) break;
      let total = 0;
      dispo.forEach(function (r) { total += poids[r] || 0; });
      let rid;
      if (total <= 0) {
        rid = piocher(dispo);
      } else {
        let t = Math.random() * total;
        rid = dispo[dispo.length - 1];
        for (let i = 0; i < dispo.length; i++) {
          t -= poids[dispo[i]] || 0;
          if (t < 0) { rid = dispo[i]; break; }
        }
      }
      const p = piocher(parRarete[rid]);
      utilises.add(p.j.id);
      tires.push(p.j);
    }
    return tires;
  }

  /* ----------------------------------------------------------
     5. ÉCRAN DE RÉVÉLATION
     ---------------------------------------------------------- */
  function carteParDefaut(j, r) {
    const c = h('div', 'tir-fc');
    const photo = h('div', 'tir-fc-photo');
    if (j.photo) {
      const img = h('img');
      img.src = j.photo;
      img.alt = '';
      img.onerror = function () { img.remove(); };
      photo.appendChild(img);
    }
    c.appendChild(photo);
    const bas = h('div', 'tir-fc-bas');
    bas.appendChild(h('div', 'tir-fc-nom', j.nom || '?'));
    bas.appendChild(h('div', 'tir-fc-poste', j.poste || ''));
    bas.appendChild(h('div', 'tir-fc-rar', r.nom + ' ' + j[CONFIG.champNote]));
    c.appendChild(bas);
    return c;
  }

  // Rendu d'une carte : fonction perso si définie, sinon Cartes.html (cartes.js), sinon carte simple
  function rendreCarte(j, r) {
    if (CONFIG.rendreCarte) return CONFIG.rendreCarte(j, r);
    if (window.Cartes && typeof window.Cartes.html === 'function') {
      // rar : on impose la rareté du tirage pour que la couleur de la carte corresponde
      return window.Cartes.html(Object.assign({}, j, { rar: r.id }), { largeur: CONFIG.largeurCarte, calme: true });
    }
    return carteParDefaut(j, r);
  }

  function afficher(cle, cartes, revelees, opts) {
    return new Promise(function (resolve) {
      const reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      const racine = opts.conteneur || document.body.appendChild(h('div', 'tir-overlay'));
      racine.classList.add('tir-racine');
      const fen = racine.appendChild(h('div', 'tir-fenetre'));
      fen.setAttribute('role', 'dialog');
      fen.style.setProperty('--tw', CONFIG.largeurCarte + 'px');
      fen.setAttribute('aria-label', opts.titre || 'Tirage de cartes');

      fen.appendChild(h('h2', 'tir-titre', opts.titre || 'Ton tirage'));
      const compteur = fen.appendChild(h('p', 'tir-compteur'));
      compteur.setAttribute('aria-live', 'polite');
      const grille = fen.appendChild(h('div', 'tir-grille'));
      const actions = fen.appendChild(h('div', 'tir-actions'));

      cartes.forEach(function (j) { if (j.photo) { new Image().src = j.photo; } });

      function sauver(termine) {
        stockage.ecrire(cle, {
          ids: cartes.map(function (j) { return j.id; }),
          revelees: revelees.slice(),
          termine: !!termine
        });
      }

      function majCompteur() {
        const n = revelees.filter(Boolean).length;
        compteur.textContent = n + ' / ' + cartes.length + ' cartes révélées';
        btnUn.disabled = btnTout.disabled = (n === cartes.length);
      }

      function fermer() {
        if (opts.conteneur) {
          fen.remove();
          racine.classList.remove('tir-racine');
        } else {
          racine.remove();
        }
      }

      function afficherFin() {
        const compte = {};
        cartes.forEach(function (j) { const r = rareteDe(j); compte[r.id] = (compte[r.id] || 0) + 1; });
        const morceaux = CONFIG.raretes.slice().reverse()
          .filter(function (r) { return compte[r.id]; })
          .map(function (r) { return compte[r.id] + ' ' + r.nom.toLowerCase(); });
        const resume = h('p', 'tir-resume', morceaux.join(', '));
        const fin = h('button', 'tir-btn tir-btn-tout', 'Continuer');
        fin.type = 'button';
        fin.onclick = function () { sauver(true); fermer(); resolve(cartes); };
        actions.replaceChildren(resume, fin);
        fin.focus();
      }

      const els = cartes.map(function (j, i) {
        const r = rareteDe(j);
        const el = h('div', 'tir-carte');
        el.dataset.rar = r.id;
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
        el.setAttribute('aria-label', 'Carte ' + (i + 1) + ', face cachée');
        const int = el.appendChild(h('div', 'tir-carte-int'));
        int.appendChild(h('div', 'tir-dos'));
        const face = int.appendChild(h('div', 'tir-face'));
        const rendu = rendreCarte(j, r);
        if (typeof rendu === 'string') face.innerHTML = rendu; else face.appendChild(rendu);
        if (revelees[i]) el.classList.add('revelee', 'init');
        el.onclick = function () { reveler([i]); };
        el.onkeydown = function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveler([i]); }
        };
        grille.appendChild(el);
        return el;
      });

      function reveler(indices) {
        indices = indices.filter(function (i) { return !revelees[i]; });
        if (!indices.length) return;
        indices.forEach(function (i) { revelees[i] = true; });
        sauver(false);
        majCompteur();
        const pas = (reduit || indices.length === 1) ? 0 : 90;
        indices.forEach(function (i, k) {
          setTimeout(function () {
            els[i].classList.add('revelee');
            els[i].setAttribute('aria-label', (cartes[i].nom || 'Carte') + ', ' + rareteDe(cartes[i]).nom);
          }, k * pas);
        });
        if (indices.length === 1) {
          els[indices[0]].scrollIntoView({ block: 'nearest', behavior: reduit ? 'auto' : 'smooth' });
        }
        if (revelees.every(Boolean)) {
          setTimeout(afficherFin, indices.length * pas + (reduit ? 0 : 700));
        }
      }

      const btnUn = h('button', 'tir-btn', 'Tirer une carte');
      btnUn.type = 'button';
      btnUn.onclick = function () { reveler([revelees.indexOf(false)]); };
      const btnTout = h('button', 'tir-btn tir-btn-tout', 'Tout tirer');
      btnTout.type = 'button';
      btnTout.onclick = function () {
        const restantes = [];
        revelees.forEach(function (v, i) { if (!v) restantes.push(i); });
        reveler(restantes);
      };
      actions.appendChild(btnUn);
      actions.appendChild(btnTout);

      majCompteur();
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          els.forEach(function (e) { e.classList.remove('init'); });
        });
      });
      if (revelees.every(Boolean)) afficherFin(); else btnUn.focus();
    });
  }

  /* ----------------------------------------------------------
     6. POINTS D'ENTRÉE
     ---------------------------------------------------------- */
  async function ouvrir(cle, generer, opts) {
    synchroniserSeuils();
    const joueurs = opts.joueurs;
    if (!Array.isArray(joueurs) || !joueurs.length) throw new Error('Tirage : la liste de joueurs est vide.');
    const parId = new Map(joueurs.map(function (j) { return [String(j.id), j]; }));

    let etat = stockage.lire(cle);
    if (!etat || !Array.isArray(etat.ids)) {
      const tires = generer();
      if (!tires.length) throw new Error('Tirage : aucun joueur éligible.');
      etat = { ids: tires.map(function (j) { return j.id; }), revelees: tires.map(function () { return false; }), termine: false };
      stockage.ecrire(cle, etat);
    }

    const cartes = [];
    const revelees = [];
    etat.ids.forEach(function (id, i) {
      const j = parId.get(String(id));
      if (j) { cartes.push(j); revelees.push(!!(etat.revelees && etat.revelees[i])); }
    });

    if (etat.termine && !opts.revoir) return cartes; // déjà fait : pas de nouvel écran
    return afficher(cle, cartes, revelees, opts);
  }

  // Tirage initial : 23 cartes. Renvoie (via await) la liste des joueurs obtenus.
  function lancerInitial(opts) {
    opts = opts || {};
    return ouvrir(opts.cle || 'initial', function () {
      return genererInitial(opts.joueurs, opts);
    }, Object.assign({ titre: 'Ton équipe de départ' }, opts));
  }

  // Tirage gratuit : opts.cle (obligatoire), opts.nombre, opts.filtre, opts.poids
  function lancerGratuit(opts) {
    if (!opts || !opts.cle) throw new Error('Tirage : une clé (cle) est obligatoire.');
    return ouvrir(opts.cle, function () {
      return genererTirage(opts.joueurs, opts);
    }, Object.assign({ titre: 'Tirage gratuit' }, opts));
  }

  window.Tirage = {
    config: CONFIG,
    stockage: stockage,
    chargerJoueurs: chargerJoueurs,
    lancerInitial: lancerInitial,
    lancerGratuit: lancerGratuit,
    dejaFait: function (cle) { const e = stockage.lire(cle); return !!(e && e.termine); },
    reinitialiser: function (cle) { stockage.effacer(cle); },
    cleSemaine: cleSemaine,
    age: age,
    _test: { genererInitial: genererInitial, genererTirage: genererTirage, rareteDe: rareteDe }
  };
})();
