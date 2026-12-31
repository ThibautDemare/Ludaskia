/* ============================================================
   Ordre pédagogique des leçons (#208).
   ------------------------------------------------------------
   Pour chaque matière × niveau, l'ORDRE DE DÉCOUVERTE des leçons sur l'année
   scolaire (du plus simple au plus complexe), tel qu'un enseignant le déroulerait.
   La POSITION dans le tableau EST l'ordre — rien à renuméroter, et c'est
   indépendant du découpage en catégories (on entrelace les domaines au fil de
   l'année). C'est une simple liste d'IDs, donc une donnée, pas de la logique.

   Source de vérité UNIQUE, consommée par `core/ordre.ts` :
   - tri d'affichage des leçons d'une catégorie (projection de l'ordre) ;
   - « leçon du jour » (premier pas pas encore acquis, cf. core/lecon-du-jour.ts).

   Ordre LINÉAIRE de découverte seulement : la consolidation/spirale est portée
   par la révision espacée (core/revision.ts), pas par cet ordre.

   INVARIANT : une leçon ABSENTE de la liste de son niveau n'est pas perdue —
   `core/ordre.ts` la relègue en queue, dans l'ordre de déclaration du catalogue.
   Quand on AJOUTE une leçon au catalogue, penser à l'insérer ici au bon endroit
   (sinon elle s'affiche en fin de catégorie et n'apparaît jamais en leçon du jour
   avant les leçons déjà ordonnées). Cf. CONTRIBUTING / docs/ARCHITECTURE.md.

   Ordres validés avec `pedagogue-primaire` (progression du manuel, programme 2025) :
   dépendances honorées en maths (numération → opérations posées, tables →
   multiplicatif, fractions en fin d'année) et en français (présent → futur →
   imparfait → passé composé en dernier, auxiliaires d'abord, participe passé
   avec être tout à la fin).
   ============================================================ */
import type { SchoolLevel, SubjectId } from '../core/catalog';

/* Ordre des leçons par matière puis par niveau. Tous les niveaux ne sont pas
   forcément renseignés (CM1 n'a aujourd'hui qu'une poignée de leçons). */
export const ORDRE_LECONS: Record<SubjectId, Partial<Record<SchoolLevel, string[]>>> = {
	math: {
		ce2: [
			'num-comparer',
			'math-tables-addition',
			'geo-figures-reconnaitre',
			'num-encadrer-intercaler',
			// Placer un nombre sur la droite graduée (#447) : juste APRÈS « j'encadre et
			// j'intercale », pour retrouver la même logique d'ordre sous une autre forme peu
			// après l'abstrait — encadrer « 340 < ? < 350 » puis pointer le cran entre 340 et
			// 350, c'est la même comparaison rendue visible. Dépend donc de l'intercalation
			// (déjà vue juste au-dessus) et de rien d'autre : fenêtres de 10 et de 100 sous
			// 10 000, aucun grand nombre ni décimal en jeu.
			'num-droite-entiers',
			'math-complements',
			'math-doubles',
			'mes-longueurs',
			'math-prob-composition',
			'num-valeur-position',
			'math-moities',
			'math-ajouter-9-19-29',
			'geo-figures-proprietes',
			'num-decompose-100',
			'math-soustraire-9-19-29',
			'calc-addition-posee',
			'mes-lecture-heure',
			'math-prob-transformation',
			'num-decompose-1000',
			'math-moitie-pair',
			'calc-soustraction-posee',
			'math-tables-multiplication',
			'mes-masses',
			'geom-cercle',
			'math-prob-comparaison',
			'math-dizaines-centaines',
			'math-multiplier-10-100',
			'num-situer-10000',
			'math-multiples-25',
			'mes-contenances',
			// Choisir l'unité (#754) : juste après les trois grandeurs (longueurs, masses,
			// contenances), dont elle mélange les unités dans une même série.
			'mes-choisir-unite',
			'geo-solides-reconnaitre',
			'num-decompose-10000',
			// « Je range les nombres » (#448) : 3ᵉ pilier du paragraphe programme
			// comparer/encadrer/intercaler/ORDONNER. Placée après `num-situer-10000` (ordonner
			// = enchaîner des comparaisons, sur des séries qui vont jusqu'à 9 999) ET après
			// `num-decompose-10000` : c'est la décomposition d'un nombre à 4 chiffres qui
			// explique POURQUOI « plus de chiffres = plus grand », le cœur des cas charnière
			// (99/100, 999/1000) qui pèsent 40 % des tirages (avis pedagogue-primaire).
			'num-ranger',
			'math-multiplier-4-8',
			'math-decomposer-multiplication',
			'calc-multiplication-posee',
			'mes-durees',
			'math-prob-multiplication',
			'geo-solides-proprietes',
			'math-multiplier-20-30-40',
			'math-div-moitie-quart',
			'math-div-partage',
			'mes-monnaie-calcul',
			'geo-angles',
			'math-decompo-60',
			'math-div-reste',
			'math-prob-partage',
			'mes-monnaie-rendu',
			'mes-perimetre-cotes',
			'mes-perimetre-quadrillage',
			'geo-symetrie-axiale',
			'math-prob-deux-etapes',
			'mes-perimetre-formule',
			'num-frac-sens',
			'num-frac-collection',
			'num-frac-bande',
			'num-frac-egalites',
			'num-frac-comparaison',
			'num-frac-addition',
		],
		// CM1 math : numération « grands nombres » jusqu'au million (#240) ET calcul
		// mental (#241), entrelacés, puis géométrie (#242). Dépendances respectées —
		// numération : comparer → encadrer/intercaler → valeur de position → décompositions
		// (« en rangs » puis multiplicative) → situer ; calcul mental : multiples de 50 tôt
		// (réinvestit les multiples de 25 du CE2) puis ÷10/÷100 (quotients entiers) après
		// ×10/×100 ; géométrie : figures planes AVANT solides, triangles (avec le quelconque
		// en contre-exemple) AVANT quadrilatères, le parallélogramme en DERNIER des planes ;
		// solides : reconnaissance → polyèdre/non-polyèdre (structurant) → comptage de mémoire.
		cm1: [
			'num-comparer',
			'math-multiples-50',
			'num-encadrer-intercaler',
			'num-valeur-position',
			// Leçons CE2 rouvertes au CM1 (#753), versions CM1. Ajouter / soustraire 8 à 39 à un
			// nombre de 3 chiffres : juste après la valeur de position, sur laquelle repose le
			// passage de la centaine (396 + 29). Puis × 10, 100, 1 000 AVANT son symétrique
			// ÷ 10, 100, et « dizaines et centaines » (3 × 400) qui s'appuie sur les deux : tous
			// trois avant l'ordre de grandeur d'un produit, qui arrondit puis multiplie (c'était
			// l'objet du prérequis CE2 « × 10, × 100 », sorti de la table PREREQUIS ci-dessous
			// depuis que la leçon existe aussi au CM1).
			'math-ajouter-9-19-29',
			'math-soustraire-9-19-29',
			// Estimer une somme ou une différence (#824) : clôt le calcul additif, juste après
			// lui (un nombre de 4 chiffres et un de 3, chacun arrondi à son rang, ce qui suppose
			// la valeur de position vue plus haut). Avant la chaîne multiplicative ci-dessous et
			// l'ordre de grandeur d'un produit, qui réutilise l'arrondi ; les voisins de
			// celui-ci ne changent pas (#824, critère 8).
			'math-estimer-somme-difference',
			'math-multiplier-10-100',
			'math-diviser-10-100',
			'math-multiplier-20-30-40',
			// × 4, × 8 (#753, version CM1) : avec les autres multiplications de tête, juste
			// après « dizaines et centaines » ; doubler deux ou trois fois sert ensuite à
			// estimer un produit.
			'math-multiplier-4-8',
			// Calcul mental CM1 (#250), groupé avec les autres compétences « de tête » du
			// début d'année : critères de divisibilité par 2/5/10 (réinvestit la
			// reconnaissance des multiples), puis ordre de grandeur d'un produit
			// (estimation, s'appuie sur ×10/×100 et l'arrondi).
			'math-divisibilite-2-5-10',
			'math-ordre-grandeur-produit',
			// Division euclidienne — quotient et reste (#251) : capstone du cluster « calcul
			// mental » (le plus exigeant — quotient à 2 chiffres + reste, sur des dividendes à
			// 2 chiffres). Réinvestit les tables, la reconnaissance des multiples et l'ordre de
			// grandeur (pour estimer le quotient) déjà travaillés juste au-dessus. Registre
			// abstrait-numérique, distinct du « reste par le sens » du CE2.
			'math-division-euclidienne',
			// Multiples de 2, de 3 et de 5 (#802) : après la divisibilité par 2/5/10, dont elle
			// reprend les critères, et après la division euclidienne, parce que ses preuves
			// s'écrivent en quotient et reste (« 52 = 3 × 17 + 1. Il reste 1. »).
			'math-multiples-2-3-5',
			// Calculs avec des parenthèses (#825) : après tout le calcul de tête additif et
			// multiplicatif du début d'année, dont elle enchaîne deux opérations ; juste avant la
			// distributivité, dont la fiche CM1 écrit déjà (45×20) + (45×1).
			'math-calcul-parentheses',
			// La distributivité (#753, version CM1) : juste avant la multiplication posée, dont
			// les deux lignes sont exactement la décomposition 45 × 21 = 45 × 20 + 45 × 1. La
			// décomposition multiplie par 20 : elle suit « dizaines et centaines ».
			'math-decomposer-multiplication',
			// Multiplication posée « grands nombres » (#800) : renforcement de PÉRIODE 1 au CM1
			// (repères de progressivité), en sortie du bloc de calcul de début d'année. Après
			// l'ordre de grandeur d'un produit, qui apprend à estimer le résultat et à replacer
			// les zéros d'un multiplicateur arrondi (cousin du décalage) ; avant la numération
			// des grands nombres, dont elle ne dépend pas (le produit se pose chiffre à chiffre).
			'calc-multiplication-posee-cm1',
			// Division posée, potence (#801) : juste après la multiplication posée, qu'elle
			// réinvestit à chaque étape (q × d), et bien après la division euclidienne (sens du
			// quotient et du reste, l'égalité 618 = 3 × 206 + 0), plus haut dans la liste.
			'calc-division-posee',
			// Initiation à l'algèbre (#826) : le nombre manquant d'une égalité, écrit par une
			// case puis par une lettre, réinvestit tout le calcul de début d'année (les quatre
			// opérations, et leurs inverses) ; le programme de calcul vient après les
			// parenthèses (enchaîner des opérations dans l'ordre). Première leçon de la
			// catégorie « Algèbre » : pas de leçon prérequise dans le panneau d'aide.
			'math-nombre-manquant',
			'math-lettre-inconnue',
			'math-programme-calcul',
			'num-decompose-10000',
			'num-decompose-multiplicative',
			'num-situer-10000',
			// Ranger les grands nombres (#753, version CM1) : après comparer et encadrer les
			// grands nombres (situer, juste au-dessus), dont il répète la comparaison sur toute
			// une série ; avant la droite graduée, qui lit le même ordre sur une ligne.
			'num-ranger',
			// Placer un ENTIER sur la droite graduée (#256) : consolide « situer » les grands
			// nombres (dépend de la valeur de position et de la comparaison, tout juste vues) en
			// donnant à lire l'ordre de grandeur sur une droite. Clôt le cluster numération des
			// grands nombres, avant la géométrie.
			'num-droite-entiers',
			// Les chiffres romains (#717) : un SECOND système, non positionnel, placé APRÈS tout
			// le cluster de numération décimale (valeur de position, comparaison, droite graduée)
			// et jamais au milieu. C'est la contrainte pédagogique de cette leçon, pas une
			// préférence d'affichage : le CM1 est l'année où la valeur de position se consolide,
			// et un système où la place d'un signe ne donne PAS sa valeur ne se lit comme un
			// contraste éclairant qu'une fois le premier système stabilisé. Avant, il brouille.
			// Placé avant la lecture de données (autre bloc, sans dépendance à celui-ci).
			'num-chiffres-romains',
			// Organisation et gestion de données (#257) : LIRE un diagramme en barres puis un
			// tableau à double entrée. La lecture d'une hauteur de barre sur un axe gradué
			// enchaîne directement la compétence « lire une valeur sur une graduation » tout juste
			// travaillée sur la droite graduée (num-droite-entiers) ; le tableau à double entrée
			// (croisement ligne × colonne) suit. Petites valeurs, pas de dépendance aux décimaux/
			// fractions → placées ici, en clôture du bloc numération / lecture de données.
			'donnees-barres-lire',
			'donnees-tableau-lire',
			// Suites (#826) : repérer une régularité et la prolonger, après la lecture de données
			// (autre bloc, sans dépendance) et avant la géométrie. La suite de dessins d'abord :
			// la régularité s'y voit (chaque dessin garde le précédent et lui ajoute des formes) ;
			// la suite de nombres reprend la même idée sur des nombres seuls.
			'math-suite-motifs',
			'math-suite-nombres',
			'geo-cm1-triangles',
			'geo-cm1-triangles-prop',
			'geo-cm1-quadrilateres',
			// Reconnaître une figure par ses propriétés (#253) : SYNTHÈSE des figures planes
			// (juger le codage : angle droit, côtés égaux), placée APRÈS triangles ET
			// quadrilatères (elle réinvestit leurs propriétés), avant les solides.
			'geo-cm1-figures-proprietes',
			// Symétrie et cercle rouverts au CM1 (#754) : après la synthèse des figures planes,
			// car compter les axes d'un rectangle ou d'un losange réinvestit leurs propriétés.
			'geo-symetrie-axiale',
			'geom-cercle',
			'geo-cm1-solides',
			'geo-cm1-polyedre',
			'geo-cm1-solides-comptage',
			// Les angles (#252) en clôture du cluster géométrie : le CM1 y COMPARE deux
			// angles entre eux (le CE2 ne comparait qu'à l'angle droit), + classification
			// aigu/droit/obtus en consolidation. Pas de dépendance forte aux figures planes ;
			// placée après elles comme prolongement visuel naturel.
			'geo-angles',
			// Nombres décimaux (#246) : premier contact avec le nombre décimal général,
			// placé tard (capstone de la numération, suppose la valeur de position et la
			// comparaison des entiers solides). Ordre interne : numération de position
			// décimale → rôle du zéro (« le même nombre ? ») → comparer → encadrer → ranger.
			'num-dec-position',
			'num-dec-egales',
			'num-dec-comparer',
			'num-dec-encadrer',
			'num-dec-ranger',
			// Placer un nombre DÉCIMAL sur la droite graduée (#256) : consolide le statut de
			// NOMBRE du décimal (dépend de comparer/encadrer, tout juste vus) — zoom sur les
			// dixièmes puis sur un dixième gradué en centièmes. Placé juste après la découverte
			// des décimaux (#246), avant les écritures équivalentes (#247).
			'num-droite-decimaux',
			// Partie entière et arrondi à l'entier (#756) : juste après la droite graduée, qui
			// vient de montrer le décimal ENTRE deux entiers (avis pedagogue-primaire).
			'num-dec-arrondi',
			// Écritures équivalentes (#247) : APRÈS la découverte des décimaux (#246, la
			// numération de position décimale et la comparaison sont supposées acquises).
			// Fraction décimale ↔ écriture à virgule (grille 10×10) → fractions décimales
			// > 1 → décomposition (E + d/10 + c/100) → recomposition (somme → écriture).
			'num-dec-grille',
			'num-dec-frac-superieure',
			'num-dec-decomposer',
			'num-dec-recomposer',
			// Fractions (#200) ouvertes au CM1 + fractions comme NOMBRES (#249). Ordre interne
			// dicté par le programme 2025 (§1.2) et les prérequis : on rouvre d'abord les 6
			// leçons de base (sens → collection → bande → égalités → comparaison → addition),
			// puis les fractions ≥ 1 — impropre (sens visuel) → décomposition (entier + reste,
			// s'appuie sur l'impropre) → encadrement (statut de nombre, s'appuie sur la bande
			// et la décomposition). L'ordre ne verrouille pas l'accès (tri d'affichage + leçon
			// du jour) : les leçons de base vivent aussi dans le parcours CE2.
			'num-frac-sens',
			'num-frac-collection',
			// Fraction d'une GRANDEUR (#758, avis pedagogue-primaire du 28/12/2026) : des
			// objets aux grandeurs, la suite directe de la collection (le programme cite
			// « 12 billes » puis « 100 mètres »).
			'num-frac-grandeur',
			'num-frac-bande',
			'num-frac-egalites',
			'num-frac-comparaison',
			'num-frac-addition',
			// Plusieurs parts d'une grandeur (#758) : approfondissement du programme CM1, qui
			// limite la fraction-opérateur aux fractions unitaires. Fractions inférieures à 1
			// seulement : en fin de leur sous-bloc, avant la chaîne des fractions ≥ 1
			// (supérieure → décomposer → encadrer), donc proposé après le palier 1, sans verrou
			// (la table PREREQUIS ne porte que des paires entre deux classes). Pas après
			// num-frac-encadrer : cette place revient au pont vers l'écriture à virgule (#756).
			'num-frac-grandeur-parts',
			'num-frac-superieure',
			'num-frac-decomposer',
			'num-frac-encadrer',
			// Fractions usuelles ↔ écriture à virgule (#756) : suppose le sens de 1/2, 1/4, 3/4
			// (bloc fractions, juste au-dessus) et les fractions décimales (num-dec-grille).
			'num-dec-fractions-usuelles',
			// × 10, × 100, ÷ 10, ÷ 100 avec des décimaux (#756, leçon de calcul mental) : les
			// rangs décimaux sont acquis ; placé avant les conversions de mesures, qui en
			// réinvestissent le changement de rang (456 cm = 4,56 m). Avis pedagogue-primaire.
			'math-decimaux-10-100',
			// Grandeurs & mesures — conversions (#89) au CM1 avec résultats DÉCIMAUX (#248).
			// Placées APRÈS le bloc des décimaux (position validée par le pédagogue) : les
			// conversions décimales (« 456 cm = 4,56 m ») réinvestissent l'écriture à virgule et
			// la valeur de position décimale, tout juste stabilisées en amont — transfert proche.
			// L'ordre ne verrouille pas l'accès (les leçons de mesures vivent dans leur propre
			// catégorie, librement ouvrables) : il ne pilote que le tri d'affichage et la « leçon
			// du jour ». Ordre interne repris du CE2 : longueurs → masses → contenances → durées
			// (durées en clôture = contre-exemple utile, elles n'ouvrent jamais le décimal).
			'mes-longueurs',
			'mes-masses',
			'mes-contenances',
			// Rouvertes au CM1 (#754) : choisir l'unité juste après les trois grandeurs ; lire
			// l'heure à la minute près avant les durées (h ↔ min) et la durée écoulée qui la
			// réinvestit ; calculer un côté à partir du périmètre avant l'aire.
			'mes-choisir-unite',
			'mes-lecture-heure',
			'mes-durees',
			'mes-perimetre-cotes',
			// Aire et périmètre (#253) : 100 % comptage sur quadrillage (aire en carreaux,
			// périmètre en côtés). Réinvestit le périmètre sur quadrillage du CE2 ; indépendant
			// des conversions/décimaux. Placé dans le cluster mesures, avant le capstone durée.
			'mes-aire-perimetre',
			// Calculer une durée (#252) : capstone des mesures CM1 — durée écoulée entre deux
			// instants ET instant d'arrivée. Réinvestit la lecture de l'heure et h↔min tout
			// juste consolidés (« mes-durees » juste au-dessus).
			'mes-duree-ecoulee',
			// Micro-problèmes décimaux à une étape (#255) : RÉINVESTISSEMENT, placés en clôture
			// de l'année — ils mobilisent l'écriture à virgule (bloc décimaux num-dec-*) ET les
			// mesures décimales (conversions), tout juste stabilisées en amont. Ce sont les mêmes
			// leçons qu'au CE2 (structures de Vergnaud), rouvertes avec des nombres décimaux
			// (argent, mesures au dixième). Ordre interne du plus simple au plus abstrait :
			// composition (parties/tout) → transformation (gagner/perdre) → comparaison (écart) →
			// multiplication (prix × quantité).
			'math-prob-composition',
			'math-prob-transformation',
			'math-prob-comparaison',
			'math-prob-multiplication',
			// Proportionnalité (#258) : prolonge les problèmes multiplicatifs (programme CM1,
			// §5 : « dans la continuité du travail sur la résolution de problèmes
			// multiplicatifs »), d'où sa place juste après « Des groupes égaux ». IDENTIFIER
			// une situation de proportionnalité avant de RÉSOUDRE un problème qui la suppose.
			'math-prob-proportion-identifier',
			'math-prob-proportion-resoudre',
		],
	},
	francais: {
		ce2: [
			'fr-gram-ponctuation',
			'fr-gram-type-phrase',
			'fr-vocab-alpha-initiale',
			'fr-gram-pronom-sujet',
			'fr-mbp',
			// La lettre g et ses sons (#799) : règle de position comme le m/b/p juste au-dessus,
			// consolidation du code alphabétique (vu dès le CP) → en début d'année.
			'fr-lettre-g',
			'fr-vocab-alpha-deuxieme',
			'fr-gram-accord-sujet-verbe',
			'fr-conj-etre-present',
			'fr-conj-avoir-present',
			'fr-gram-classes',
			// Natures « clique sur le mot » au CE2 (#436) : repérer une classe de mots DANS
			// une phrase, juste après l'avoir nommée (fr-gram-classes, au-dessus). Ordre par
			// dépendances internes : le DÉTERMINANT d'abord (repère le plus visible, il sert
			// à trouver le nom), puis le NOM (tous les noms de la phrase), puis l'ADJECTIF
			// (qui se définit par rapport au nom)…
			'fr-gram-clic-det',
			'fr-gram-clic-noyau',
			'fr-gram-clic-adj',
			// … puis « Clique sur le verbe » (#259) : repérer le verbe conjugué DANS une
			// phrase, après avoir nommé les classes de mots (dont le verbe) et conjugué
			// être/avoir au présent. Au CE2 la cible est un seul mot (temps simples).
			'fr-gram-clic-verbe',
			// Enfin le PRONOM personnel SUJET (#436) : chercher qui fait l'action vient
			// naturellement après avoir cherché l'action elle-même (le verbe, juste au-dessus) ;
			// réinvestit aussi le QCM « pronom sujet » du début d'année.
			'fr-gram-clic-pron',
			'fr-conj-aimer-present',
			'fr-conj-finir-present',
			'fr-vocab-contraires',
			'fr-conj-aller-present',
			'fr-conj-faire-present',
			'fr-accords-reguliers',
			'fr-conj-venir-present',
			'fr-conj-voir-present',
			'fr-vocab-sens-proche',
			'fr-conj-dire-present',
			'fr-conj-pouvoir-present',
			'fr-conj-vouloir-present',
			'fr-conj-prendre-present',
			'fr-conj-naitre-present',
			// QCM méta « infinitif » : retrouver l'infinitif dès qu'on a conjugué au présent.
			'fr-conj-infinitif',
			'fr-homophones-a',
			'fr-conj-etre-futur',
			'fr-conj-avoir-futur',
			'fr-homophones-et',
			'fr-conj-aimer-futur',
			'fr-conj-finir-futur',
			'fr-vocab-sens',
			'fr-conj-aller-futur',
			'fr-conj-faire-futur',
			'fr-homophones-on',
			'fr-conj-venir-futur',
			'fr-conj-voir-futur',
			'fr-conj-dire-futur',
			'fr-homophones-son',
			'fr-conj-pouvoir-futur',
			'fr-conj-vouloir-futur',
			'fr-conj-prendre-futur',
			'fr-conj-naitre-futur',
			'fr-vocab-familles',
			// Même notion (familles de mots), format d'appariement (#392) juste après le
			// QCM : varier le format de rappel renforce la rétention (interleaving).
			'fr-vocab-familles-relier',
			'fr-homophones-ou',
			'fr-conj-etre-imparfait',
			'fr-conj-avoir-imparfait',
			'fr-accords-irreguliers',
			'fr-conj-aimer-imparfait',
			'fr-conj-finir-imparfait',
			'fr-conj-aller-imparfait',
			'fr-conj-faire-imparfait',
			'fr-vocab-champs-mots',
			'fr-conj-venir-imparfait',
			'fr-conj-voir-imparfait',
			'fr-conj-dire-imparfait',
			'fr-conj-pouvoir-imparfait',
			'fr-conj-vouloir-imparfait',
			'fr-conj-prendre-imparfait',
			'fr-conj-naitre-imparfait',
			'fr-vocab-champs-tri',
			'fr-conj-etre-passe_compose',
			'fr-conj-avoir-passe_compose',
			'fr-conj-aimer-passe_compose',
			'fr-conj-finir-passe_compose',
			'fr-conj-aller-passe_compose',
			'fr-conj-faire-passe_compose',
			'fr-conj-venir-passe_compose',
			'fr-conj-voir-passe_compose',
			'fr-conj-dire-passe_compose',
			'fr-conj-pouvoir-passe_compose',
			'fr-conj-vouloir-passe_compose',
			'fr-conj-prendre-passe_compose',
			'fr-conj-naitre-passe_compose',
			// QCM méta « simple/composé » : APRÈS le passé composé (notion de temps composé vue).
			'fr-conj-simple-compose',
			'fr-accords-participe-etre',
			// QCM méta « groupe » : posé en FIN de programme CE2 (notion en retrait au cycle 2,
			// signalée « plus dur ») ; au CM1 il arrive tôt, après le présent. #239 suite
			'fr-conj-groupe',
		],
		// CM1 conjugaison (#239) : les 13 verbes du corpus × 4 temps (52 leçons) + 3 QCM
		// « méta ». Progression par TEMPS dans l'ordre des TENSES (présent → futur →
		// imparfait → passé composé) ; à l'intérieur d'un temps, auxiliaires d'abord puis
		// verbes (ordre de déclaration de VERBS, naître en dernier). Les QCM « groupe » et
		// « infinitif » arrivent TÔT (après le bloc présent : on reconnaît un verbe/son
		// groupe dès qu'on a conjugué au présent). Le QCM « simple/composé » vient APRÈS le
		// passé composé (la notion de temps composé y est introduite). Le plus-que-parfait
		// est un attendu CM2 (B.O. 2025), donc HORS périmètre CM1 (différé).
		cm1: [
			// Grammaire — les phrases (#245) : le « type » (3 types, B.O. 2025) puis l'axe
			// FORME (identifier affirmative/négative, puis transformer à la forme négative).
			'fr-gram-type-phrase',
			// #759 : la phrase interrogative (reconnaître la tournure, puis transformer)
			// prolonge le « type » ; l'exclamative suit l'axe forme.
			'fr-gram-interrogative',
			'fr-gram-transfo-interrogative',
			'fr-gram-forme',
			'fr-gram-transfo-negative',
			'fr-gram-exclamative',
			'fr-gram-transfo-exclamative',
			// Présent
			'fr-conj-etre-present',
			'fr-conj-avoir-present',
			'fr-conj-aimer-present',
			'fr-conj-finir-present',
			'fr-conj-aller-present',
			'fr-conj-faire-present',
			'fr-conj-venir-present',
			'fr-conj-voir-present',
			'fr-conj-dire-present',
			'fr-conj-pouvoir-present',
			'fr-conj-vouloir-present',
			'fr-conj-prendre-present',
			'fr-conj-naitre-present',
			// QCM méta de classement des verbes (tôt) : groupe puis infinitif.
			'fr-conj-groupe',
			'fr-conj-infinitif',
			// Vocabulaire — les contraires CM1 (#244) : relation binaire franche, vocab
			// transversal sans dépendance forte → placé tôt (comme au CE2). Les contraires
			// AVANT les mots de sens proche (relation plus floue), comme au CE2.
			'fr-vocab-contraires-cm1',
			// Orthographe — accords CM1 (#243) sur mots ISOLÉS : terminaisons d'adjectifs plus
			// subtiles (-er/-ère, -f/-ve, -et/-ète, -eur/-trice, -al/-aux) et noms à pluriel
			// -aux. Travaillé TÔT (compétence cœur du CM1), comme les accords réguliers au CE2.
			// L'accord de TOUT le groupe (fr-accords-groupe-nominal) viendra plus tard (apex).
			'fr-accords-cm1',
			// Orthographe — les homophones grammaticaux, ouverts au CM1 tels qu'au CE2 (#755) :
			// une REPRISE de début d'année, dans l'ordre du CE2. Après le bloc présent, parce
			// que a / à, on / ont et son / sont se tranchent en remplaçant par avoir ou être, et
			// après les accords CM1, qui ouvrent l'orthographe de l'année (compétence cœur).
			'fr-homophones-a',
			'fr-homophones-et',
			'fr-homophones-on',
			'fr-homophones-son',
			'fr-homophones-ou',
			// Grammaire — nom ou verbe (#755). Suppose le pluriel du nom (juste
			// au-dessus) et les terminaisons du présent avec tu et ils (bloc présent).
			'fr-gram-nom-ou-verbe',
			// Futur
			'fr-conj-etre-futur',
			'fr-conj-avoir-futur',
			'fr-conj-aimer-futur',
			'fr-conj-finir-futur',
			'fr-conj-aller-futur',
			'fr-conj-faire-futur',
			'fr-conj-venir-futur',
			'fr-conj-voir-futur',
			'fr-conj-dire-futur',
			'fr-conj-pouvoir-futur',
			'fr-conj-vouloir-futur',
			'fr-conj-prendre-futur',
			'fr-conj-naitre-futur',
			// Grammaire — accord sujet-verbe CM1 (#755) : sujets éloignés du verbe, au présent
			// et, une fois sur cinq, au futur → placé juste après le bloc futur.
			'fr-gram-accord-sujet-verbe',
			// Vocabulaire — les mots de sens proche CM1 (#244) : synonymie (relation plus
			// fine que les contraires) → après les contraires, dans le fil du milieu d'année.
			'fr-vocab-sens-proche-cm1',
			// Imparfait
			'fr-conj-etre-imparfait',
			'fr-conj-avoir-imparfait',
			'fr-conj-aimer-imparfait',
			'fr-conj-finir-imparfait',
			'fr-conj-aller-imparfait',
			'fr-conj-faire-imparfait',
			'fr-conj-venir-imparfait',
			'fr-conj-voir-imparfait',
			'fr-conj-dire-imparfait',
			'fr-conj-pouvoir-imparfait',
			'fr-conj-vouloir-imparfait',
			'fr-conj-prendre-imparfait',
			'fr-conj-naitre-imparfait',
			// La lettre g et ses sons (#799) : au CM1, la banque ajoute des formes conjuguées
			// en -ger et -guer au présent ET À L'IMPARFAIT (il nageait, il naviguait) → placée
			// juste après le bloc imparfait (on ne montre pas un temps non encore vu).
			'fr-lettre-g',
			// #759 : présent et imparfait sont vus. Le radical en -ger/-cer prolonge la lettre g ;
			// les marques du 1er groupe découpent ensuite les formes des trois temps ; puis les
			// radicaux au présent (-oyer/-uyer, son « è »).
			'fr-conj-radical-ger-cer',
			'fr-conj-marques-1er-groupe',
			'fr-conj-radical-oyer-uyer',
			'fr-conj-radical-e-ouvert',
			// Vocabulaire — morphologie CM1 (#244) : familles de mots (dérivations un cran
			// moins transparentes) PUIS préfixes/suffixes savants (anti-, trans-, bi-, -age,
			// -eur qualité, -iste…). Placés plus tard que les synonymes/contraires : analyse
			// du mot plus exigeante. Familles avant affixes (reconnaître la famille d'abord).
			'fr-vocab-familles-cm1',
			'fr-vocab-affixes-cm1',
			// Les mots à plusieurs sens (#755) : la polysémie AVANT les homonymes, qui en sont
			// le cas limite (des sens sans lien entre eux sous une même écriture).
			'fr-vocab-polysemie',
			// Les homonymes (homographes) CM1 (#254) : clôt le fil vocabulaire (contraires →
			// sens proche → familles → affixes → homonymes). Choisir le sens d'un mot selon le
			// contexte suppose un lexique déjà étoffé → placé en fin de progression vocabulaire.
			'fr-vocab-homonymes-cm1',
			// #759 : second palier des marques (2e groupe), proposé après le premier, à distance.
			'fr-conj-marques-2e-groupe',
			// Passé composé (auxiliaire + participe)
			'fr-conj-etre-passe_compose',
			'fr-conj-avoir-passe_compose',
			'fr-conj-aimer-passe_compose',
			'fr-conj-finir-passe_compose',
			'fr-conj-aller-passe_compose',
			'fr-conj-faire-passe_compose',
			'fr-conj-venir-passe_compose',
			'fr-conj-voir-passe_compose',
			'fr-conj-dire-passe_compose',
			'fr-conj-pouvoir-passe_compose',
			'fr-conj-vouloir-passe_compose',
			'fr-conj-prendre-passe_compose',
			'fr-conj-naitre-passe_compose',
			// QCM méta « temps simple / composé » : APRÈS le passé composé (notion introduite).
			'fr-conj-simple-compose',
			// « Clique sur le verbe » (#259) : même leçon qu'au CE2, mais la banque CM1
			// ajoute le PASSÉ COMPOSÉ (verbe en 2 mots : auxiliaire + participe). Placée
			// APRÈS le passé composé et la distinction simple/composé (dépendance interne :
			// on ne montre pas de temps non encore vu) plutôt qu'auprès des autres leçons
			// de grammaire du début d'année.
			'fr-gram-clic-verbe',
			// Les adverbes (#755, `fr-gram-classes` au CM1) : une classe de mots invariable,
			// à repérer et à distinguer de l'adjectif de même forme. En tête du fil des
			// natures de mots, qui s'appuie sur les classes.
			'fr-gram-classes',
			// Natures de mots « clique sur le mot » (#437) : mêmes briques, cible = une classe
			// grammaticale. Ordre pédagogique (dépendances internes) : le DÉTERMINANT d'abord
			// (repère le plus concret du GN, s'appuie sur les classes de mots), puis la
			// CONJONCTION de coordination (relie deux éléments), puis le PRONOM personnel
			// (sujet vs complément, réinvestit le pronom sujet), puis le NOM NOYAU du GN
			// (analyse interne du groupe, suppose déterminant/adjectif connus) et enfin le
			// SUJET (noyau du groupe sujet, sujet composé compris — synthèse : nom noyau + rôle).
			'fr-gram-clic-det',
			'fr-gram-clic-conj',
			'fr-gram-clic-pron',
			// Repérer le GROUPE avant d'en désigner le noyau (#716) : l'étayage du nom noyau
			// dit lui-même « repère le groupe de mots qui commence par un déterminant », donc
			// il suppose une frontière que rien n'apprenait jusqu'ici à tracer. La leçon du
			// noyau n'en change pas pour autant — elle recule d'un cran dans le fil.
			'fr-gram-groupe-nominal',
			// Puis NOMMER les mots du groupe qu'on vient d'apprendre à délimiter (#731).
			// L'arc entre les deux leçons est porté ICI et nulle part ailleurs : l'option
			// « un second mode sur Repère le groupe nominal » a été écartée au cadrage
			// (partout ailleurs, deux modes sont deux façons de travailler la même notion,
			// pas deux étapes successives). Placée AVANT le nom noyau : nommer les trois
			// classes dans un groupe borné de deux ou trois mots prépare le repérage du
			// seul nom dans un groupe plus long, où des noms se font concurrence.
			'fr-gram-gn-nommer',
			'fr-gram-clic-noyau',
			'fr-gram-clic-sujet',
			// Les compléments du verbe (#757, arbitrage A5) : après le verbe et le sujet, les
			// autres constituants de la phrase simple, comme dans « Analyser une phrase
			// simple ». Complément d'objet ou circonstanciel d'abord (déplacer, supprimer),
			// puis COD ou COI, puis le pronom qui remplace l'objet (après « Clique sur le
			// pronom », plus haut, qui fait repérer le pronom complément).
			'fr-gram-complement-objet-cc',
			'fr-gram-cod-coi',
			'fr-gram-pronom-objet',
			// Orthographe — les homophones grammaticaux propres au CM1 (#828) : ce/se,
			// leur/leurs, ces/ses. Juste après le pronom complément, parce que « leur » devant
			// un verbe EST ce pronom (« lui » ou « leur », leçon au-dessus) ; et après « Clique
			// sur le déterminant », qui fait distinguer au CM1 possessifs et démonstratifs
			// (« ses » / « ces », « ce »). Ordre de l'issue : ce/se, leur/leurs, ces/ses.
			'fr-homophones-ce',
			'fr-homophones-leur',
			'fr-homophones-ces',
			// L'adjectif, non plus comme NATURE (c'est la leçon CE2) mais comme FONCTION —
			// épithète ou attribut (#528). Placée en clôture du fil « clique sur le mot » parce
			// qu'elle suppose deux leçons placées plus haut : le nom noyau (l'épithète se
			// définit par le groupe qu'elle complète) et le sujet (l'attribut est attribut DU
			// SUJET, mot qui ne veut rien dire tant qu'on ne sait pas le trouver). Avant
			// l'accord du groupe nominal, qui en est le prolongement écrit.
			'fr-gram-clic-adj',
			// Orthographe — participe passé avec être, CM1 (#755) : il s'accorde avec le sujet
			// comme l'attribut juste au-dessus, et suppose le passé composé (plus haut).
			'fr-accords-participe-etre',
			// Orthographe — accord de TOUT le groupe nominal (#243) : chaîne d'accord
			// (déterminant + adjectif + nom), APEX de l'accord au CM1, signalé « plus
			// difficile ». Placé tard : il suppose l'accord d'un mot isolé (fr-accords-cm1, plus haut).
			'fr-accords-groupe-nominal',
		],
	},
};

/* ============================================================
   Prérequis INTER-NIVEAUX (#724).
   ------------------------------------------------------------
   Une leçon propre à une classe → les leçons propres à la classe en dessous qui en sont
   des prérequis DURS : sans cette compétence, l'enfant échoue pour une raison étrangère à
   ce que la leçon enseigne. Table dressée par `pedagogue-primaire` sur le cache
   `docs/reference/programmes/`. L'ordre pédagogique ci-dessus suffit à l'intérieur d'une
   classe : la table est réservée aux paires qui traversent un changement de classe.

   Chaque entrée de la liste est une EXIGENCE : un id seul, ou un groupe d'ids dont UN
   franchi suffit (même notion sous deux formats). Rien ne verrouille : un prérequis
   ouvert est proposé dans « Ta prochaine leçon » s'il a déjà été travaillé, et nommé dans
   l'étayage et l'historique des erreurs dans tous les cas.

   Tenue par `tests/prerequis.test.ts` : ids au catalogue, même matière, prérequis d'une
   classe strictement inférieure qui ne supporte pas celle de la leçon, aucun cycle.

   Écartés volontairement par le pédagogue (ne pas les ajouter sans le rouvrir) :
   contraires et sens proche CM1 (reprise étendue, pas un verrou), `fr-gram-clic-sujet`,
   conjonction, forme négative (contenu neuf), homonymes (mécanisme différent des
   homophones), décimaux et fractions > 1 (socle porté par des leçons à deux niveaux),
   géométrie « propriétés » (la leçon réexplique ses codes).
   ============================================================ */
export type ExigencePrerequis = string | readonly string[];

export const PREREQUIS: Record<string, readonly ExigencePrerequis[]> = {
	// Savoir ce qu'est un reste, et estimer le chiffre du quotient. `math-div-partage`
	// n'est pas listé : « Je découvre le reste » le prolonge (un partage qui ne tombe pas
	// juste), il en dépend déjà.
	'math-division-euclidienne': ['math-div-reste', 'math-tables-multiplication'],
	// Multiplier vite des nombres arrondis et replacer les zéros. « × 10, × 100 »
	// (`math-multiplier-10-100`) en est sorti (#753) : la leçon existe aussi au CM1, où
	// l'ordre pédagogique la place avant celle-ci — la table ne porte que des leçons propres
	// à la classe d'en dessous (cf. en-tête, « socle porté par des leçons à deux niveaux »).
	'math-ordre-grandeur-produit': ['math-tables-multiplication'],
	// La leçon CE2 (multiplicateur à un ou deux chiffres) sert d'appoint (#800) : la leçon
	// CM1 ne réexplique pas la disposition en colonnes ni la première ligne.
	'calc-multiplication-posee-cm1': ['calc-multiplication-posee'],
	// Vocabulaire faces, arêtes, sommets, introduit au CE2.
	'geo-cm1-solides-comptage': ['geo-solides-proprietes'],
	// La nouveauté est l'aire, le périmètre est supposé (programme CM1 §2.1). La leçon
	// compte le périmètre en côtés de carreaux sur quadrillage : c'est donc la leçon CE2
	// sur quadrillage qui est le prérequis, et non celle qui additionne des côtés notés.
	'mes-aire-perimetre': ['mes-perimetre-quadrillage'],
	// `mes-duree-ecoulee` → `mes-lecture-heure` retiré (#754) : la lecture de l'heure est
	// rouverte au CM1, l'ordre pédagogique de la classe la place avant la durée écoulée.
	// Le geste -s/-e doit être automatisé avant les cas étendus ; l'irrégulier reste un
	// chantier CM1, pas un prérequis.
	'fr-accords-cm1': ['fr-accords-reguliers'],
	// Accorder une chaîne suppose de savoir transformer un mot isolé.
	'fr-accords-groupe-nominal': ['fr-accords-reguliers'],
	// Radical + préfixe/suffixe est un concept posé explicitement, pas intuitif.
	'fr-vocab-affixes-cm1': ['fr-vocab-familles'],
	// Même concept sous deux formats : l'un ou l'autre suffit.
	'fr-vocab-familles-cm1': [['fr-vocab-familles', 'fr-vocab-familles-relier']],
};
