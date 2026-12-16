/* Les Deux Sources (Jonzac), V1 : données de démonstration pour le panneau de réservation OBT.
 *
 * Le panneau est le vrai script de l'application (obt-gestion.com/blocks/obt-booking.js), le même que sur un site
 * livré. Le propriétaire n'a pas de compte dans l'application : ce fichier répond à sa place, dans le navigateur, pour une
 * adresse factice (DEMO_API). Rien n'est lu dans l'application, rien n'y est écrit ; la demande finale n'est envoyée nulle part.
 *
 * Ce qu'on loue : La Courette (2 personnes) et L'Olivier (4 personnes), deux logements à 200 m des thermes de Jonzac.
 * TOUS LES MONTANTS SONT FICTIFS (accord de Tom du 16/12/2026, liste dans 00-Matière.md) : ils se remplacent par les vrais
 * tarifs du propriétaire au rendez-vous.
 *  - La Courette : 40 € la nuit, 230 € la semaine ; ménage 40 €.
 *  - L'Olivier : 60 € la nuit, 330 € la semaine ; ménage 50 €.
 *  Une semaine entière coûte exactement son prix (trois semaines de cure : trois fois le prix de la semaine), le reste se paie à la nuit.
 *  Draps et serviettes compris (aucune option de linge, comme le dit la page) ; taxe de séjour 1 € par nuit et par adulte (affichée dans les conditions).
 *  Durée minimale : 7 nuits (la page dit « pour les trois semaines de cure ou à la semaine »). Les thermes ferment de mi-décembre à mi-février : rien n'est bloqué pour autant dans la démonstration.
 */
(function () {
  "use strict";
  var DEMO_API = "https://demo-deux-sources.obt.invalid";
  var DEMO_ENVOI = "https://demo-deux-sources.obt.invalid/envoi";

  var JOUR = 86400000;
  var iso = function (d) { return d.toISOString().slice(0, 10); };
  var date = function (s) { return new Date(s + "T00:00:00Z"); };
  var auj = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  var plus = function (n) { return iso(new Date(auj.getTime() + n * JOUR)); };

  var IMG = "assets/img/";
  var LOGEMENTS = [
    { id: "courette", name: "La Courette", kind: "gite", capacity: 2, minNights: 7, contains: [], image: IMG + "courette-sejour.jpg", menage: 4000,
      tarif: { nuit: 4000, semaine: 23000 },
      note: "Pour 2 personnes : une chambre (lit double), une pièce de vie sous les poutres, une cuisine équipée, une salle d'eau et une petite cour" },
    { id: "olivier", name: "L'Olivier", kind: "gite", capacity: 4, minNights: 7, contains: [], image: IMG + "olivier-sejour.jpg", menage: 5000,
      tarif: { nuit: 6000, semaine: 33000 },
      note: "Pour 4 personnes : deux chambres (lits doubles), un séjour, une cuisine à part avec lave-linge, une salle d'eau et une cour avec un olivier" },
  ];
  var byId = function (id) { return LOGEMENTS.filter(function (l) { return l.id === id; })[0]; };

  // Dates prises : des exemples (le calendrier du propriétaire les remplacera à la mise en service)
  var PRIS = {
    courette: [{ start: plus(6), end: plus(27) }, { start: plus(41), end: plus(62) }],
    olivier: [{ start: plus(13), end: plus(34) }],
  };
  var occupe = function (id) { return PRIS[id]; };

  var OPTIONS = LOGEMENTS.map(function (l) {
    return { id: "menage-" + l.id, name: "Ménage de fin de séjour", priceCents: l.menage, unit: "sejour", logementIds: [l.id], mandatory: true };
  }).map(function (o) {
    return { id: o.id, name: o.name, priceCents: o.priceCents, unit: o.unit, logementIds: o.logementIds, appliesTo: "all",
      minGuests: null, minNights: null, included: false, mandatory: o.mandatory, maxGuests: null, maxNights: null,
      periodStart: null, periodEnd: null, includedGuests: null, adultsOnly: false };
  });

  var CONDITIONS = [
    { id: "exemple", title: "Démonstration", body: "Les prix, les dates prises et les conditions de cette maquette sont des exemples." },
    { id: "cure", title: "Séjour de cure", body: "Les logements se louent pour les trois semaines de cure ou à la semaine, sept nuits au minimum." },
    { id: "linge", title: "Linge", body: "Draps et serviettes compris : les lits sont faits à votre arrivée." },
    { id: "arrivee", title: "Arrivée et départ", body: "Arrivée autonome à partir de 16 h, départ avant 10 h." },
    { id: "taxe", title: "Taxe de séjour", body: "En plus du séjour : 1 € par nuit et par adulte." },
  ];
  var QUESTIONS = [
    { id: "soins", label: "À quelle date commencent vos soins ?" },
    { id: "heure", label: "À quelle heure pensez-vous arriver ?" },
  ];

  var nuits = function (a, b) { return Math.round((date(b) - date(a)) / JOUR); };
  var chevauche = function (a, b, r) { return a < r.end && r.start < b; };
  var libre = function (l, a, b) { return !occupe(l.id).some(function (r) { return chevauche(a, b, r); }); };

  // prix de chaque nuit : les semaines entières font exactement le prix de la semaine, le reste se paie à la nuit
  function prixNuits(l, a, b) {
    var n = nuits(a, b), semaines = Math.floor(n / 7), t = [], p = l.tarif;
    for (var i = 0; i < n; i++) {
      var j = iso(new Date(date(a).getTime() + i * JOUR)), c;
      if (i < semaines * 7) { var k = i % 7; c = Math.round(p.semaine * (k + 1) / 7) - Math.round(p.semaine * k / 7); }
      else c = p.nuit;
      t.push({ date: j, priceCents: c });
    }
    return t;
  }
  var somme = function (t) { return t.reduce(function (s, x) { return s + x.priceCents; }, 0); };

  function planning() {
    return { hidden: false, today: iso(auj), privacyUrl: null, questions: QUESTIONS, conditions: CONDITIONS, options: OPTIONS,
      logements: LOGEMENTS.map(function (l) {
        return { id: l.id, name: l.name, kind: l.kind, capacity: l.capacity, note: l.note, image: new URL(l.image, location.href).href,
          minNights: l.minNights, minStays: [], contains: l.contains, occupied: occupe(l.id) };
      }) };
  }

  function disponibilites(p) {
    var a = p.get("start"), b = p.get("end"), g = +p.get("guests") || 1, n = nuits(a, b);
    return { hidden: false, nights: n, guests: g, logements: LOGEMENTS.map(function (l) {
      var ok = libre(l, a, b), assez = n >= l.minNights;
      return { id: l.id, name: l.name, kind: l.kind, capacity: l.capacity, note: l.note, image: new URL(l.image, location.href).href,
        fits: g <= l.capacity, minNights: l.minNights, available: ok && assez,
        reason: !ok ? "occupe" : !assez ? "nuits_minimum" : g > l.capacity ? "places" : null,
        accommodationCents: ok && assez ? somme(prixNuits(l, a, b)) : null };
    }) };
  }

  function devis(p) {
    var ids = (p.get("logement") || "").split(",").filter(Boolean), a = p.get("start"), b = p.get("end");
    var g = +p.get("guests") || 1, enfants = +p.get("children") || 0, n = nuits(a, b);
    var choisis = ids.map(byId).filter(Boolean);
    var dispo = choisis.length > 0 && choisis.every(function (l) { return libre(l, a, b) && n >= l.minNights; });
    var places = choisis.reduce(function (s, l) { return s + l.capacity; }, 0);
    var lignes = [], nuitees = {};
    choisis.forEach(function (l) {
      var t = prixNuits(l, a, b);
      t.forEach(function (x) { nuitees[x.date] = (nuitees[x.date] || 0) + x.priceCents; });
      lignes.push({ id: l.id, name: l.name, accommodationCents: somme(t) });
    });
    var hebergement = lignes.reduce(function (s, x) { return s + x.accommodationCents; }, 0);
    var voulues = {};
    (p.get("options") || "").split(",").filter(Boolean).forEach(function (t) { var x = t.split(":"); voulues[x[0]] = +x[1] || 1; });
    var extras = choisis.map(function (l) {
      return { id: "menage-" + l.id, name: "Ménage de fin de séjour", unit: "sejour", quantity: 1, unitPriceCents: l.menage, totalCents: l.menage };
    });
    OPTIONS.filter(function (o) { return voulues[o.id] && !o.mandatory; }).forEach(function (o) {
      var q = o.unit === "personne" ? g : 1;
      extras.push({ id: o.id, name: o.name, unit: o.unit, quantity: q, unitPriceCents: o.priceCents, totalCents: o.priceCents * q });
    });
    var total = hebergement + extras.reduce(function (s, x) { return s + x.totalCents; }, 0);
    return { hidden: false, available: dispo && g <= places, nights: n, guests: g, children: enfants, minNights: 7, capacity: places,
      nightly: Object.keys(nuitees).sort().map(function (d) { return { date: d, priceCents: nuitees[d] }; }),
      lines: lignes, accommodationCents: hebergement, extras: extras, totalCents: total };
  }

  var repondre = function (corps) {
    return Promise.resolve(new Response(JSON.stringify(corps), { status: 200, headers: { "Content-Type": "application/json" } }));
  };
  var vraiFetch = window.fetch.bind(window);
  window.fetch = function (entree, init) {
    var url = typeof entree === "string" ? entree : entree && entree.url;
    if (!url || url.indexOf(DEMO_API) !== 0) return vraiFetch(entree, init);
    var u = new URL(url);
    if (url.indexOf(DEMO_ENVOI) === 0 || /\/requests$/.test(u.pathname)) return repondre({ success: true, demo: true });
    if (/\/image\//.test(u.pathname)) return vraiFetch(entree, init);
    if (/\/planning$/.test(u.pathname)) return repondre(planning());
    if (/\/availability$/.test(u.pathname)) return repondre(disponibilites(u.searchParams));
    if (/\/quote$/.test(u.pathname)) return repondre(devis(u.searchParams));
    return Promise.resolve(new Response("{}", { status: 404 }));
  };
})();
