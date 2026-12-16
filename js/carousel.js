/* ============================================================
   T'NATURE · Carrousel réutilisable
   Un seul composant pour : galeries de chambres, de prestations,
   bandeaux d'activités et lightbox de la galerie.

   Balisage attendu :
     <div class="carrousel" data-carrousel [data-auto="6000"]>
       <div class="carrousel__cadre">
         <div class="carrousel__piste">
           <div class="carrousel__vue">…</div> × n
         </div>
         <button data-carrousel-prec>…</button>
         <button data-carrousel-suiv>…</button>
       </div>
       <div class="carrousel__barre">
         <div class="carrousel__pastilles"></div>
         <p class="carrousel__compteur" aria-live="polite"></p>
       </div>
     </div>

   Ce fichier porte aussi `TN.rail` : la rangée horizontale des Espaces sur
   téléphone. Rien à voir avec le carrousel ci-dessus, là, c'est le
   navigateur qui fait défiler et les flèches ne font que le lui demander :

     <div data-rail>
       <div data-rail-piste>…cartes…</div>
       <button data-rail-prec>…</button>
       <button data-rail-suiv>…</button>
     </div>

   Si la piste contient des copies marquées `data-rail-copie`, le rail tourne
   en boucle, voir `recentrer`.

   Scripts classiques volontairement (pas de modules ES) : le site doit
   s'ouvrir par double-clic sur index.html et file:// interdit les
   modules comme fetch(). Chaque fichier reste isolé dans une IIFE.
   ============================================================ */
(function (window, document) {
  'use strict';
  var TN = window.TN = window.TN || {};

  var reduit = window.matchMedia('(prefers-reduced-motion: reduce)');

  function Carrousel(racine) {
    var piste = racine.querySelector('.carrousel__piste');
    var vues = Array.prototype.slice.call(racine.querySelectorAll('.carrousel__vue'));
    if (!piste || vues.length === 0) return null;

    var prec = racine.querySelector('[data-carrousel-prec]');
    var suiv = racine.querySelector('[data-carrousel-suiv]');
    var zonePastilles = racine.querySelector('.carrousel__pastilles');
    var compteur = racine.querySelector('.carrousel__compteur');
    var vignettes = Array.prototype.slice.call(
      racine.querySelectorAll('[data-carrousel-vignette]')
    );
    var index = 0;
    var minuteur = null;
    var pastilles = [];

    // Un seul élément : on masque toute la mécanique de navigation
    if (vues.length === 1) {
      if (prec) prec.hidden = true;
      if (suiv) suiv.hidden = true;
      var barre = racine.querySelector('.carrousel__barre');
      if (barre) barre.hidden = true;
    }

    if (zonePastilles && vues.length > 1) {
      vues.forEach(function (_, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'carrousel__pastille';
        b.setAttribute('aria-label', 'Aller à l’image ' + (i + 1));
        b.addEventListener('click', function () { aller(i); });
        zonePastilles.appendChild(b);
        pastilles.push(b);
      });
    }

    function rendre() {
      piste.style.transform = 'translateX(' + (-index * 100) + '%)';
      vues.forEach(function (v, i) {
        // Les vues hors écran sortent de l'ordre de tabulation
        v.setAttribute('aria-hidden', i === index ? 'false' : 'true');
        var focusables = v.querySelectorAll('a, button');
        Array.prototype.forEach.call(focusables, function (el) {
          if (i === index) el.removeAttribute('tabindex');
          else el.setAttribute('tabindex', '-1');
        });
      });
      pastilles.forEach(function (p, i) {
        if (i === index) p.setAttribute('aria-current', 'true');
        else p.removeAttribute('aria-current');
      });
      vignettes.forEach(function (v, i) {
        if (i === index) v.setAttribute('aria-current', 'true');
        else v.removeAttribute('aria-current');
      });
      if (compteur) compteur.textContent = (index + 1) + ' / ' + vues.length;
    }

    function aller(i) {
      index = (i + vues.length) % vues.length;
      rendre();
    }
    function suivant() { aller(index + 1); }
    function precedent() { aller(index - 1); }

    if (prec) prec.addEventListener('click', function () { precedent(); stopAuto(); });
    if (suiv) suiv.addEventListener('click', function () { suivant(); stopAuto(); });
    vignettes.forEach(function (v, i) {
      v.addEventListener('click', function () { aller(i); stopAuto(); });
    });

    // Clavier : flèches gauche / droite quand le carrousel a le focus
    racine.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { precedent(); stopAuto(); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { suivant(); stopAuto(); e.preventDefault(); }
    });

    // Balayage tactile
    var xDepart = null, yDepart = null;
    racine.addEventListener('touchstart', function (e) {
      xDepart = e.touches[0].clientX; yDepart = e.touches[0].clientY;
    }, { passive: true });
    racine.addEventListener('touchend', function (e) {
      if (xDepart === null) return;
      var dx = e.changedTouches[0].clientX - xDepart;
      var dy = e.changedTouches[0].clientY - yDepart;
      // On ignore les gestes plutôt verticaux : c'est du défilement
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) suivant(); else precedent();
        stopAuto();
      }
      xDepart = yDepart = null;
    }, { passive: true });

    // Défilement automatique : jamais si l'utilisateur réduit les animations
    var delai = parseInt(racine.getAttribute('data-auto'), 10);
    function demarrerAuto() {
      if (!delai || reduit.matches || vues.length < 2) return;
      stopAuto();
      minuteur = window.setInterval(suivant, delai);
    }
    function stopAuto() {
      if (minuteur) { window.clearInterval(minuteur); minuteur = null; }
    }
    racine.addEventListener('mouseenter', stopAuto);
    racine.addEventListener('focusin', stopAuto);

    rendre();
    demarrerAuto();

    return {
      racine: racine,
      aller: aller,
      demarrerAuto: demarrerAuto,
      stopAuto: stopAuto
    };
  }

  var instances = [];

  /* Initialise tous les carrousels d'un conteneur (idempotent). */
  TN.carousel = {
    init: function (contexte) {
      var zone = contexte || document;
      Array.prototype.forEach.call(
        zone.querySelectorAll('[data-carrousel]'),
        function (el) {
          if (el.getAttribute('data-carrousel-pret') === '1') return;
          var inst = Carrousel(el);
          if (inst) { el.setAttribute('data-carrousel-pret', '1'); instances.push(inst); }
        }
      );
    },
    /* Amène le premier carrousel d'un conteneur sur la vue demandée.
       Utilisé par la lightbox de la galerie (data-vue) et par le
       maître-détail des activités. */
    aller: function (contexte, index) {
      var racine = contexte && contexte.matches && contexte.matches('[data-carrousel]')
        ? contexte
        : (contexte || document).querySelector('[data-carrousel]');
      if (!racine) return;
      for (var i = 0; i < instances.length; i++) {
        if (instances[i].racine === racine) { instances[i].aller(index); return; }
      }
    },
    stopTous: function (contexte) {
      instances.forEach(function (i) {
        if (!contexte || contexte.contains(i.racine)) i.stopAuto();
      });
    },
    relancerDans: function (contexte) {
      instances.forEach(function (i) {
        if (contexte && contexte.contains(i.racine)) { i.aller(0); i.demarrerAuto(); }
      });
    }
  };

  /* ============================================================
     Diaporama de fond (hero, rideau de chargement)

     Rien à voir avec le carrousel ci-dessus : pas de piste qui coulisse, pas
     de commandes, pas de pastilles. Trois images superposées, une seule
     opaque et un fondu toutes les trois secondes.

       <div class="diaporama" data-diaporama data-duree="3000">
         <img class="image-fond" data-actif="1"> × n
       </div>

     Sans JavaScript, la première image porte déjà `data-actif` dans le HTML :
     le fond est correct, il ne tourne simplement pas.
     ============================================================ */
  function Diaporama(racine) {
    var vues = Array.prototype.slice.call(racine.querySelectorAll('.image-fond'));
    if (vues.length < 2) return;
    var duree = parseInt(racine.getAttribute('data-duree'), 10) || 3000;
    var i = 0, minuteur = null;

    function suivante() {
      vues[i].removeAttribute('data-actif');
      i = (i + 1) % vues.length;
      vues[i].setAttribute('data-actif', '1');
    }
    function demarrer() {
      if (minuteur || reduit.matches) return;
      minuteur = window.setInterval(suivante, duree);
    }
    function arreter() {
      if (!minuteur) return;
      window.clearInterval(minuteur);
      minuteur = null;
    }

    // Onglet en arrière-plan : on ne fait pas tourner un diaporama que
    // personne ne regarde.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) arreter(); else demarrer();
    });
    reduit.addEventListener && reduit.addEventListener('change', function () {
      if (reduit.matches) arreter(); else demarrer();
    });

    // Le décompte des trois secondes part quand le rideau de chargement a fini
    // de s'effacer, pas au chargement de la page : sinon la première vue est
    // déjà passée quand le visiteur découvre le hero. S'il n'y a pas de rideau
    // (pages légales, animations réduites, retour arrière), on démarre tout de
    // suite.
    var TNg = window.TN || {};
    if (!TNg.rideauParti && document.getElementById('loader')) {
      document.addEventListener('tn:rideau-parti', demarrer, { once: true });
    } else {
      demarrer();
    }
  }

  TN.diaporama = {
    init: function (contexte) {
      var els = (contexte || document).querySelectorAll('[data-diaporama]');
      Array.prototype.forEach.call(els, Diaporama);
    }
  };

  /* ---------- Rail horizontal ----------
     Une rangée qu'on fait glisser au doigt et deux flèches pour qui n'y
     pense pas. On ne déplace rien à la main : `scrollBy` demande au
     navigateur d'avancer d'une carte, il garde son inertie, son
     `scroll-snap` et son rebond. Rien à débrancher au-delà du téléphone,
     le CSS y remet la grille, la piste ne déborde plus, les deux flèches se
     désactivent d'elles-mêmes et sont de toute façon masquées. */
  function Rail(racine) {
    var piste = racine.querySelector('[data-rail-piste]');
    var prec = racine.querySelector('[data-rail-prec]');
    var suiv = racine.querySelector('[data-rail-suiv]');
    if (!piste || !prec || !suiv) return;

    /* La série est écrite trois fois dans le HTML, les deux copies portant
       `data-rail-copie` : on en déduit ce que vaut une série. Aucune copie =
       rail ordinaire, avec un début et une fin. */
    var copies = piste.querySelectorAll('[data-rail-copie]').length;
    var parSerie = copies ? piste.children.length - copies : 0;
    var repos = null;

    // Un pas = une carte et son écart. Mesuré à chaque fois, jamais retenu :
    // la largeur dépend de celle de l'écran, qui peut tourner.
    function pas() {
      var carte = piste.firstElementChild;
      if (!carte) return piste.clientWidth;
      var ecart = parseFloat(window.getComputedStyle(piste).columnGap);
      return carte.getBoundingClientRect().width + (ecart || 0);
    }

    // Le rail ne défile que sur petit écran : au-delà, le CSS remet une
    // grille et plus rien ne dépasse.
    function actif() { return piste.scrollWidth - piste.clientWidth > 1; }
    function serie() { return parSerie * pas(); }

    function glisser(sens) {
      piste.scrollBy({
        left: sens * pas(),
        behavior: reduit.matches ? 'auto' : 'smooth'
      });
    }

    /* La roulette. Tant qu'on reste dans la série du milieu, il n'y a rien à
       faire. Dès qu'on en sort, on recule, ou on avance, d'une série
       entière : à une série près, l'écran montre exactement la même chose,
       donc le saut est invisible et il y a de nouveau des cartes des deux
       côtés. C'est ce qui fait qu'on tourne sans jamais buter.
       On attend l'arrêt du défilement : sauter pendant que ça glisse
       casserait l'élan du doigt. */
    function recentrer() {
      var s = parSerie && actif() ? serie() : 0;
      if (!s) return;
      var x = piste.scrollLeft;
      if (x < s * 0.5) piste.scrollLeft = x + s;
      else if (x > s * 1.5) piste.scrollLeft = x - s;
    }

    /* Une flèche qui ne mène nulle part doit le dire, mais en boucle, les
       deux mènent toujours quelque part. La tolérance d'un pixel absorbe les
       largeurs fractionnaires : à fond à droite, `scrollLeft` s'arrête
       parfois à un demi-pixel de la fin. */
    function majEtat() {
      if (parSerie) { prec.disabled = false; suiv.disabled = false; return; }
      var reste = piste.scrollWidth - piste.clientWidth;
      prec.disabled = piste.scrollLeft <= 1;
      suiv.disabled = piste.scrollLeft >= reste - 1;
    }

    function surDefilement() {
      majEtat();
      majPastilles();
      window.clearTimeout(repos);
      repos = window.setTimeout(recentrer, 140);
    }

    /* ── Les pastilles ──────────────────────────────────────────────────
       Deux rails se mènent au doigt plutôt qu'à la flèche : on y remplace les
       boutons par une rangée de points, un par carte, celui de la carte en
       vue étant marqué. Rien n'est fabriqué si la zone n'existe pas : les
       autres rails gardent leurs flèches.

       Le nombre de points est celui d'UNE série, pas celui des cartes du
       HTML : avec la roulette, la série est écrite trois fois et il y aurait
       trois fois trop de points. */
    var zone = racine.querySelector('[data-rail-pastilles]');
    var points = [];

    function nombreDeCartes() {
      return parSerie || piste.children.length;
    }

    function carteEnVue() {
      var p = pas();
      if (!p) return 0;
      var n = nombreDeCartes();
      var i = Math.round(piste.scrollLeft / p);
      return n ? ((i % n) + n) % n : 0;
    }

    function majPastilles() {
      if (!points.length) return;
      var i = carteEnVue();
      for (var k = 0; k < points.length; k++) {
        var ici = k === i;
        points[k].classList.toggle('est-active', ici);
        points[k].setAttribute('aria-selected', ici ? 'true' : 'false');
        points[k].tabIndex = ici ? 0 : -1;
      }
    }

    function allerA(i) {
      /* On part de là où l'on est pour rejoindre la carte voulue : en boucle,
         la même carte existe en trois exemplaires et c'est le plus proche
         qu'il faut viser, sinon le rail traverse la piste entière. */
      var n = nombreDeCartes();
      var ecart = i - carteEnVue();
      if (n) {
        if (ecart > n / 2) ecart -= n;
        if (ecart < -n / 2) ecart += n;
      }
      piste.scrollBy({
        left: ecart * pas(),
        behavior: reduit.matches ? 'auto' : 'smooth'
      });
    }

    if (zone) {
      var total = nombreDeCartes();
      for (var i = 0; i < total; i++) {
        (function (rang) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'rail__pastille';
          b.setAttribute('role', 'tab');
          b.setAttribute('aria-label', 'Aller à la carte ' + (rang + 1));
          b.addEventListener('click', function () { allerA(rang); });
          zone.appendChild(b);
          points.push(b);
        })(i);
      }
      majPastilles();
    }

    prec.addEventListener('click', function () { glisser(-1); });
    suiv.addEventListener('click', function () { glisser(1); });
    piste.addEventListener('scroll', surDefilement, { passive: true });
    window.addEventListener('resize', function () { majEtat(); recentrer(); majPastilles(); });

    // Départ au début de la série du milieu : il faut des cartes des deux
    // côtés dès le premier geste, à gauche comme à droite.
    if (parSerie && actif()) piste.scrollLeft = serie();
    majEtat();
  }

  TN.rail = {
    init: function (contexte) {
      var els = (contexte || document).querySelectorAll('[data-rail]');
      Array.prototype.forEach.call(els, Rail);
    }
  };


  /* ------------------------------------------------------------
     Mon site : resynchroniser les copies d'animation (OBT, 06/12/2026)

     Le rail des chambres et le bandeau des atouts repetent leur serie dans
     le HTML. Ces copies sont du decor : elles ne portent aucun repere, donc
     le chargeur de contenu ne les met pas a jour. Sans cette ecoute, une
     cliente qui change le titre d'une chambre verrait l'ancien titre
     repasser dans le rail du telephone.

     On recopie la serie d'origine dans ses copies apres chaque chargement.
     Le nombre d'elements ne bouge pas : le rail garde son compte.
     ------------------------------------------------------------ */
  function resynchroniserCopies(piste, selCopie) {
    if (!piste) return;
    var enfants = Array.prototype.slice.call(piste.children);
    var copies = enfants.filter(function (e) { return e.matches(selCopie); });
    var origines = enfants.filter(function (e) { return !e.matches(selCopie); });
    if (!copies.length || !origines.length) return;
    copies.forEach(function (c, i) {
      c.innerHTML = origines[i % origines.length].innerHTML;
    });
  }

  document.addEventListener("obt-contenu", function () {
    Array.prototype.forEach.call(document.querySelectorAll(".chambres__piste"), function (p) {
      resynchroniserCopies(p, "[data-rail-copie]");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".points__liste"), function (p) {
      resynchroniserCopies(p, ".points__item--copie");
    });
  });

  document.addEventListener('DOMContentLoaded', function () {
    TN.carousel.init();
    TN.diaporama.init();
    TN.rail.init();
  });
})(window, document);
