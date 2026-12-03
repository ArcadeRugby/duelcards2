/* Cartes joueurs duelcards2
   Utilisation :
     Cartes.definirLogos(lignesDeLaTableLogos);       // [{club:"...", url:"..."}, ...]
     element.innerHTML = Cartes.html(ligneDeJoueurs_v2, {largeur: 280});
   La largeur est en pixels : 280 (tirage), 190 (composition), 130 (match). */
/* Charge automatiquement cartes.css (même dossier que ce fichier) : plus besoin de l'ajouter dans index.html */
(function () {
  if (document.getElementById("rc-css")) return;
  var src = document.currentScript && document.currentScript.src;
  var l = document.createElement("link");
  l.id = "rc-css"; l.rel = "stylesheet";
  l.href = (src ? src.replace(/cartes\.js(\?.*)?$/, "cartes.css") : "cartes.css") + "?v=3";
  document.head.appendChild(l);
})();

(function () {
  // Seuils de rareté sur note_globale (à ajuster selon la répartition des joueurs)
  var SEUILS = [
    { min: 94, id: "legendaire", nom: "Légendaire" },
    { min: 88, id: "epique", nom: "Épique" },
    { min: 80, id: "rare", nom: "Rare" },
    { min: 0, id: "commun", nom: "Commun" }
  ];

  // Drapeaux dessinés en CSS (tricolores) ; les autres pays passent par flagcdn.com
  var DRAPEAUX = {
    "france": ["#1b3a8c", "#fff", "#d62839"],
    "irlande": ["#169b62", "#fff", "#ff883e"],
    "italie": ["#009246", "#fff", "#ce2b37"],
    "roumanie": ["#002b7f", "#fcd116", "#ce1126"],
    "belgique": ["#111", "#fcd116", "#ce1126"]
  };
  var CODES = {
    "nouvelle-zelande": "nz", "australie": "au", "afrique du sud": "za", "angleterre": "gb-eng",
    "ecosse": "gb-sct", "pays de galles": "gb-wls", "argentine": "ar", "japon": "jp", "fidji": "fj",
    "samoa": "ws", "tonga": "to", "georgie": "ge", "espagne": "es", "portugal": "pt", "canada": "ca",
    "etats-unis": "us", "uruguay": "uy", "namibie": "na", "chili": "cl", "allemagne": "de",
    "russie": "ru", "pays-bas": "nl", "suisse": "ch", "bresil": "br", "zimbabwe": "zw", "kenya": "ke",
    "cote d'ivoire": "ci", "senegal": "sn", "pologne": "pl", "moldavie": "md", "paraguay": "py",
    "hong kong": "hk", "coree du sud": "kr"
  };

  var LOGOS = {}; // nom de club (normalisé) -> url du logo

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function definirLogos(lignes) {
    LOGOS = {};
    (lignes || []).forEach(function (l) { if (l && l.club && l.url) LOGOS[norm(l.club)] = l.url; });
  }

  function note(p) {
    return Math.round(Number(p.note_globale != null ? p.note_globale : p.note) || 0);
  }

  // Rareté : celle du jeu (p.rar : commun, rare, epique, legendaire) si elle existe, sinon calculée sur la note
  function rarete(p) {
    var n = note(p), i;
    if (p.rar) for (i = 0; i < SEUILS.length; i++) if (SEUILS[i].id === p.rar) return { t: SEUILS[i], n: n };
    for (i = 0; i < SEUILS.length; i++) if (n >= SEUILS[i].min) return { t: SEUILS[i], n: n };
  }

  function drapeau(pays) {
    var k = norm(pays), t = DRAPEAUX[k], c = CODES[k];
    if (t) {
      return '<div class="rc-nat-logo" style="background:linear-gradient(90deg,' + t[0] + ' 33.3%,' + t[1] +
        ' 33.3% 66.6%,' + t[2] + ' 66.6%)"></div>';
    }
    if (c) {
      return '<div class="rc-nat-logo">' + c.slice(-2).toUpperCase() +
        '<img style="position:absolute" src="https://flagcdn.com/w80/' + c + '.png" alt="" onerror="this.remove()"></div>';
    }
    return '<div class="rc-nat-logo">' + esc(k.slice(0, 3).toUpperCase()) + '</div>';
  }

  function logoClub(club) {
    if (!club) return "";
    var u = LOGOS[norm(club)];
    var ini = String(club).split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 3).toUpperCase();
    return '<div class="rc-club-logo">' +
      (u ? '<img src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : esc(ini)) + "</div>";
  }

  var SILHOUETTE = '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice"><circle cx="50" cy="34" r="15" fill="rgba(255,255,255,.22)"/><path d="M12 100c2-26 16-40 38-40s36 14 38 40z" fill="rgba(255,255,255,.22)"/></svg>';

  function dateFr(d) {
    var s = String(d || "").slice(0, 10);
    return s.length === 10 ? s.split("-").reverse().join("/") : "";
  }

  function infosPhysiques(p) {
    var naiss = p.date_naissance || p.dn;
    var infos = [
      naiss ? ["Né le", dateFr(naiss)] : ["Âge", p.age ? p.age + " ans" : ""],
      ["Poids", p.poids ? p.poids + " kg" : ""],
      ["Taille", p.taille ? p.taille + " cm" : ""]
    ];
    return infos.map(function (x) {
      return '<span class="rc-inf"><small>' + x[0] + "</small>" + esc(x[1] || "–") + "</span>";
    }).join("");
  }

  // Renvoie le HTML d'une carte pour une ligne de joueurs_v2
  function html(p, opts) {
    opts = opts || {};
    var r = rarete(p), nom = String(p.nom || "");
    var taille = nom.length > 24 ? 0.9 : nom.length > 17 ? 1.2 : 1.55;
    var style = opts.largeur ? ' style="--rc-w:' + Number(opts.largeur) + 'px"' : "";
    return '<div class="rc-card rc-t-' + r.t.id + (opts.calme ? " rc-calme" : "") + '" data-rarete="' + r.t.id + '"' + style + '><div class="rc-in">' +
      '<div class="rc-head"><div class="rc-name" style="font-size:' + taille + 'em">' + esc(nom) + '</div>' +
      '<div class="rc-num">' + (r.n || p.num || "") + "</div></div>" +
      '<div class="rc-photo">' + SILHOUETTE +
      (p.photo ? '<img src="' + esc(p.photo) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
      '<div class="rc-side">' + drapeau(p.nationalite || p.nat) + logoClub(p.club_actuel || p.club) + "</div></div>" +
      '<div class="rc-stats rc-pb">' + esc(p.poste) + "</div>" +
      '<div class="rc-foot">' + infosPhysiques(p) + "</div>" +
      '</div><div class="rc-shine"></div></div>';
  }

  window.Cartes = { html: html, carteJeu: html, definirLogos: definirLogos, rarete: rarete, seuils: SEUILS };
})();
