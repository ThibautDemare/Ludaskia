/* ============================================================
   Numération — « Je range les nombres » (#448) : ordonner une petite série
   d'entiers dans l'ordre croissant OU décroissant (CE2).
   ------------------------------------------------------------
   3ᵉ pilier du paragraphe programme « comparer, encadrer, intercaler »
   (programme 2025 : « Ordonner des nombres dans l'ordre croissant ou
   décroissant »), dont les deux premiers sont déjà couverts par maths/numeration.ts
   (#98). Ici l'enfant ne CHOISIT pas une suite bien rangée : il la CONSTRUIT, en
   posant 4 à 5 tuiles-nombres dans des cases numérotées (type d'exercice
   `tuilesOrdre`, runner ui/lecon-ordre.ts, déjà utilisé par l'ordre alphabétique
   #108). L'ordre proposé par l'enfant est donc lisible tel quel — c'est ce que
   journalise le runner en cas d'erreur (#391).

   Calibrage CE2 (programme : « quantités et nombres jusqu'à 10 000 ») :
   - PLAFOND EFFECTIF 9 999. Le nombre 10 000 lui-même est écarté : c'est le seul
     de la plage que `formatNombre` groupe (« 10 000 », espace fine insécable), ce
     qui rendrait la saisie du repli texte (fiche/bilan) ambiguë — « 9998 9999 10 000 »
     ne se distingue plus d'une liste de 4 nombres. Toute extension CM1 (999 999)
     devra donc revoir ce repli, pas seulement les plages.
   - séries CALIBRÉES pour forcer la comparaison rang par rang : la lecture des
     seules longueurs ou du seul chiffre de tête ne suffit pas à ranger (profils
     `memeTete` et `permutation`, 45 % des tirages) ;
   - CAS CHARNIÈRE : franchissement de 99/100 et de 999/1000 (40 % des tirages),
     là où « plus de chiffres = plus grand » doit primer sur la comparaison
     chiffre à chiffre de gauche à droite (« 8 > 1 donc 87 > 105 ») ;
   - le profil LISIBLE « longueurs mêlées » (nombres à 2, 3 et 4 chiffres) pèse
     15 % : il se range presque à vue, et c'est précisément son rôle — garantir
     des réussites franches dans une séance de 6 questions ;
   - la TAILLE de série (4 ou 5) n'est pas tirée à part : elle est COUPLÉE au
     profil, pour ne jamais cumuler « 5 tuiles » et « comparaison la plus
     coûteuse » (cf. TAILLE_PIEGE / tailleLisible).

   La bonne suite est TOUJOURS calculée par tri numérique (jamais codée en dur), et
   le sens (croissant/décroissant) est tiré PAR QUESTION — ce n'est pas un mode
   (#69 : un mode change le moyen de répondre, pas le fait généré).

   Calibrage CM1 (#753 ; programme CM1 : ordonner les entiers jusqu'à 999 999) : même
   leçon, même id, recalibrée par `calibrated` (cf. « Séries CM1 » plus bas). Le repli
   texte, que l'en-tête ci-dessus annonçait à revoir, l'est : un nombre groupé
   (« 12 345 ») fait passer la suite au point-virgule et à une correction nombre par
   nombre (`itemDepuisExercice`, core/catalog.ts ; `check` ci-dessous).
   ============================================================ */
import type { Exercise, ExerciseType } from '../../core/exercise';
// Même descripteur que les autres leçons de la rubrique « Numération » (niveaux
// optionnels) : les trois listes sont mappées par le MÊME appel à `toLessonDefs`
// (core/catalog.ts), qui lit `d.levels` — un descripteur sans ce champ casserait le
// typage de l'union. `num-ranger` le dérive de son moteur calibré (CE2 + CM1, #753).
import type { NumerationLessonDef } from './numeration';
import { etayageRedige } from '../_shared';
import { calibrated } from '../../core/level-combinators';
import { rnd, choice, sample, melangerDifferemment } from '../../core/utils';
import {
	aUnNombreGroupe,
	formatNombre,
	memeSuiteDeNombres,
	parseNombreFr,
} from '../../core/nombres';

/* Plafond de la plage CE2 (cf. en-tête : 10 000 exclu). */
const MAX_CE2 = 9999;

/* ---------- Taille de série COUPLÉE au profil (avis pedagogue-primaire) ----------
   La charge d'un rangement = nombre d'éléments × complexité d'une comparaison, et
   l'enfant enchaîne 6 comparaisons (4 tuiles) à 10 (5 tuiles) par question. Tirer la
   taille INDÉPENDAMMENT du profil laissait donc sortir le pire cumul que la leçon
   puisse produire (5 tuiles × comparaison rang par rang sur 4 chiffres) et, à
   l'inverse, permettait au profil le plus lisible de se limiter à 4.
   - profils PIÈGE (même tête en base 4 chiffres, chiffres permutés, charnières) :
     plafonnés à 4 tuiles ;
   - profils LISIBLES (longueurs mêlées, même tête en base 3 chiffres) : seuls à
     pouvoir aller jusqu'à 5 (4 ou 5, pour que la longueur de rangée varie encore). */
const TAILLE_PIEGE = 4;
const tailleLisible = (): number => choice([4, 5]);

/* ---------- Profils de série ----------
   Chaque profil renvoie des entiers DISTINCTS de la plage CE2 et décide LUI-MÊME
   combien (cf. ci-dessus). La pondération est la garantie de calibrage (cf. en-tête) :
   elle est lisible en un seul endroit, `tireSerie`. */

/* Ajoute des tirages jusqu'à obtenir `n` valeurs distinctes. Garde-fou de boucle :
   les plages appelantes offrent toujours largement plus de `n` valeurs. */
function completer(valeurs: Set<number>, n: number, tirage: () => number): number[] {
	for (let garde = 0; valeurs.size < n && garde < 200; garde++) valeurs.add(tirage());
	return [...valeurs];
}

/* Même « tête » : tous les nombres partagent leurs chiffres de tête et ne diffèrent
   que par les deux derniers rangs (dizaines/unités) → le rangement se joue rang par
   rang. Deux nombres partagent en plus la même dizaine (ex. 3204 / 3209) : au moins
   une comparaison se décide sur le chiffre des unités. La base commande la taille :
   3 chiffres (comparaison plus légère) → 4 ou 5 tuiles ; 4 chiffres → 4 tuiles. */
function serieMemeTete(): number[] {
	const troisChiffres = choice([true, false]);
	const base = troisChiffres
		? rnd(1, 9) * 100 // 3 chiffres : 4xx
		: rnd(1, 9) * 1000 + rnd(0, 9) * 100; // 4 chiffres : 3 2xx
	const n = troisChiffres ? tailleLisible() : TAILLE_PIEGE;
	const valeurs = new Set<number>();
	const o1 = rnd(0, 99);
	valeurs.add(base + o1);
	const dizaine = Math.floor(o1 / 10) * 10;
	let o2 = dizaine + rnd(0, 9);
	while (o2 === o1) o2 = dizaine + rnd(0, 9);
	valeurs.add(base + o2);
	return completer(valeurs, n, () => base + rnd(0, 99));
}

/* Mêmes chiffres permutés (476 / 746 / 674 / 467) : la longueur et l'ensemble des
   chiffres n'apprennent rien, seule la POSITION décide. Chiffres tirés dans 1..9
   (aucun 0 → toute permutation reste un nombre de la même longueur). Le plus exigeant
   des cinq profils → toujours 4 tuiles (et 3 chiffres = 6 permutations, largement
   assez pour en tirer 4 distinctes). */
function seriePermutation(): number[] {
	const taille = choice([3, 4]);
	const chiffres = sample([1, 2, 3, 4, 5, 6, 7, 8, 9], taille);
	const valeurs = new Set<number>();
	const tirage = () => Number(sample(chiffres, taille).join(''));
	return completer(valeurs, TAILLE_PIEGE, tirage);
}

/* Cas charnière : la série FRANCHIT une barre ronde (100 ou 1000), avec au moins un
   nombre juste en dessous et un juste au-dessus (à 5 près). C'est là que « le nombre
   qui a le plus de chiffres est le plus grand » doit primer sur la lecture chiffre à
   chiffre (« 8 > 1 donc 87 > 105 »). Le reste de la série est tiré autour de la barre. */
function serieCharniere(barre: 100 | 1000): number[] {
	const marge = barre === 100 ? 20 : 30;
	const valeurs = new Set<number>();
	valeurs.add(barre - rnd(1, 5)); // juste avant la barre (99, 998…)
	valeurs.add(barre + rnd(0, 4)); // la barre elle-même ou juste après
	// Profil piège (la barre franchie est LE piège) → 4 tuiles.
	return completer(valeurs, TAILLE_PIEGE, () =>
		choice([true, false]) ? barre - rnd(1, marge) : barre + rnd(0, marge),
	);
}

/* Longueurs mêlées : des nombres à 2, 3 et 4 chiffres. Le plus LISIBLE des profils
   (« plus de chiffres = plus grand » se voit d'un coup d'œil), donc l'un des deux
   autorisés à monter à 5 tuiles ; il installe la règle de longueur et — objectif du
   pédagogue — garantit des réussites franches dans une séance. Il reste une vraie tâche
   de rangement : 4 ou 5 nombres pour 3 longueurs, donc au moins deux nombres à comparer
   à longueur égale. */
function serieLongueursMelees(): number[] {
	const valeurs = new Set<number>([rnd(10, 99), rnd(100, 999), rnd(1000, MAX_CE2)]);
	return completer(valeurs, tailleLisible(), () =>
		choice([rnd(10, 99), rnd(100, 999), rnd(1000, MAX_CE2)]),
	);
}

/* Tire une série selon la pondération de calibrage : 30 % même tête (moitié en base
   3 chiffres, moitié en base 4), 15 % chiffres permutés, 20 % charnière 99/100, 20 %
   charnière 999/1000, 15 % longueurs mêlées.
   - les deux charnières cumulent 40 % → sur une leçon de 6 questions, il en tombe au
     moins une dans ~95 % des cas ;
   - le profil LISIBLE est passé de 10 à 15 % (et non 20 : arbitrage pedagogue-primaire).
     La FRÉQUENCE est le seul levier qui restait à régler — le facteur de CHARGE, lui, est
     déjà traité par le couplage taille/profil ci-dessus (une permutation à 5 tuiles
     n'existe plus), donc rien ne justifie de le pousser au maximum. À 15 %, la garantie
     de réussites franches est déjà acquise (mesure : un profil lisible dans ~90 % des
     séances de 6, en comptant la même tête en base 3 chiffres) ;
   - les chiffres permutés restent donc à 15 % : c'est le profil qui exerce le plus
     finement la VALEUR POSITIONNELLE (aucun raccourci de longueur ni de chiffre de
     tête) ; à 10 % il devenait anecdotique au regard de sa valeur formative. */
function tireSerie(): number[] {
	const r = rnd(1, 100);
	if (r <= 30) return serieMemeTete();
	if (r <= 45) return seriePermutation();
	if (r <= 65) return serieCharniere(100);
	if (r <= 85) return serieCharniere(1000);
	return serieLongueursMelees();
}

/* ---------- Séries CM1 (#753) ----------
   Mêmes principes qu'au CE2, transposés aux nombres de 4 à 6 chiffres (programme CM1 :
   jusqu'à 999 999) :
   - chaque série DÉPASSE 9 999 (le plafond du CE2 : rien de ce que le CE2 a rangé ne
     revient) et reste sous 1 000 000 ;
   - dans CHAQUE série, deux nombres ont la même longueur et les trois mêmes premiers
     chiffres (critère 8) : ni la longueur ni le chiffre de tête ne suffisent à tout
     ranger, une comparaison au moins se décide plus loin, rang par rang ;
   - CHARNIÈRES 9 999 / 10 000 et 99 999 / 100 000 (40 % des tirages, comme au CE2) :
     un nombre juste en dessous de la barre, un juste au-dessus, là où « plus de chiffres
     = plus grand » doit primer sur « 9 > 1 » ;
   - mêmes TAILLES couplées au profil : 4 tuiles pour les profils pièges, 4 ou 5 pour
     le profil lisible.
   Pondération : 30 % même tête (moitié à 5 chiffres, moitié à 6), 15 % chiffres
   permutés, 20 % charnière 10 000, 20 % charnière 100 000, 15 % longueurs mêlées. */
const MAX_CM1 = 999_999;

/* Même tête à 5 ou 6 chiffres : les trois premiers chiffres sont communs à toute la série,
   seuls les suivants décident (457 208 / 457 280 / 457 028). Une série d'une seule
   longueur : elle ne franchit aucune charnière. */
function serieMemeTeteCM1(): number[] {
	const sixChiffres = choice([true, false]);
	const pas = sixChiffres ? 1000 : 100;
	const base = rnd(100, 999) * pas;
	return completer(new Set<number>(), TAILLE_PIEGE, () => base + rnd(0, pas - 1));
}

/* Mêmes chiffres permutés, à 5 ou 6 chiffres (aucun 0 : toute permutation garde sa
   longueur). Les deux premiers ne diffèrent que par leurs deux derniers chiffres
   échangés (47 615 / 47 651) : la paire « mêmes trois premiers chiffres » est garantie. */
function seriePermutationCM1(): number[] {
	const taille = choice([5, 6]);
	const chiffres = sample([1, 2, 3, 4, 5, 6, 7, 8, 9], taille);
	const ecrit = chiffres.join('');
	const echange = ecrit.slice(0, -2) + ecrit.slice(-1) + ecrit.slice(-2, -1);
	const valeurs = new Set<number>([Number(ecrit), Number(echange)]);
	return completer(valeurs, TAILLE_PIEGE, () => Number(sample(chiffres, taille).join('')));
}

/* Charnière CM1 : un nombre juste sous la barre (à 9 près) et un juste au-dessus (à 9
   près), plus un JUMEAU de l'un des deux, du même côté et à 9 près lui aussi (9 995 /
   9 998, ou 10 003 / 10 007) : la paire « même longueur, mêmes trois premiers
   chiffres ». Le reste de la série est tiré autour de la barre. */
function serieCharniereCM1(barre: 10_000 | 100_000): number[] {
	const marge = barre === 10_000 ? 300 : 3000;
	const dessous = () => barre - rnd(1, 9);
	const dessus = () => barre + rnd(0, 9);
	const valeurs = new Set<number>([dessous(), dessus()]);
	const jumeau = choice([dessous, dessus]);
	for (let garde = 0; valeurs.size < 3 && garde < 50; garde++) valeurs.add(jumeau());
	return completer(valeurs, TAILLE_PIEGE, () =>
		choice([true, false]) ? barre - rnd(1, marge) : barre + rnd(0, marge),
	);
}

/* Longueurs mêlées : des nombres à 4, 5 et 6 chiffres, le profil LISIBLE (4 ou 5 tuiles).
   Pour la paire « mêmes trois premiers chiffres », un jumeau du nombre à 5 chiffres
   (mêmes trois premiers chiffres, deux derniers retirés au sort). */
function serieLongueursMeleesCM1(): number[] {
	const cinq = rnd(10_000, 99_999);
	const jumeau = () => Math.floor(cinq / 100) * 100 + rnd(0, 99);
	const valeurs = new Set<number>([rnd(1000, 9999), cinq, rnd(100_000, MAX_CM1)]);
	for (let garde = 0; valeurs.size < 4 && garde < 50; garde++) valeurs.add(jumeau());
	return completer(valeurs, tailleLisible(), () =>
		choice([rnd(1000, 9999), rnd(10_000, 99_999), rnd(100_000, MAX_CM1)]),
	);
}

function tireSerieCM1(): number[] {
	const r = rnd(1, 100);
	if (r <= 30) return serieMemeTeteCM1();
	if (r <= 45) return seriePermutationCM1();
	if (r <= 65) return serieCharniereCM1(10_000);
	if (r <= 85) return serieCharniereCM1(100_000);
	return serieLongueursMeleesCM1();
}

/* ---------- Fabrique d'exercice ---------- */
/* Libellé d'affichage d'un nombre : `formatNombre` par cohérence avec le reste de la
   numération (no-op sous 10 000 : tout le CE2 ; groupé par milliers au-delà, au CM1).
   Les tuiles et la suite attendue passent par le MÊME libellé — le runner compare les
   cases par libellé exact. */
const affiche = (n: number): string => formatNombre(n);

function rangerFact(tirer: () => number[]): Exercise {
	const croissant = rnd(0, 1) === 0;
	const nombres = tirer();
	const tries = [...nombres].sort((a, b) => a - b);
	const ordre = (croissant ? tries : [...tries].reverse()).map(affiche);
	return {
		type: 'tuilesOrdre',
		// Consigne d'action complète (#265) : elle dit quoi faire ET dans quel sens, sans
		// répéter les nombres (ils sont sous les yeux, sur les tuiles).
		question: `Range ces nombres du plus ${croissant ? 'petit au plus grand' : 'grand au plus petit'}.`,
		tuiles: melangerDifferemment(ordre),
		ordre,
		nature: 'nombres',
	};
}

/* Fabrique l'ExerciseType mono-mode « je range les tuiles ». Le runner d'écran
   (ui/lecon-ordre.ts) corrige case par case en comparant à `ordre` ; `check()` ne
   sert qu'au repli texte de la fiche / du bilan : les nombres écrits dans l'ordre,
   séparés par des espaces, des virgules ou des points-virgules. La comparaison se
   fait sur les VALEURS (suite de chiffres extraite), ce qui reste sans ambiguïté
   tant que les nombres ne sont pas groupés (plage CE2, cf. en-tête). Dès qu'un nombre
   l'est (CM1, #753), la saisie se lit nombre par nombre (`memeSuiteDeNombres`) :
   « 12 345 » y compte pour un seul nombre. La règle se décide sur l'EXERCICE, pas sur
   le niveau : `calibrated` prend `check` au plus bas niveau, il doit donc valoir pour
   tous. */
function rangerType(tirer: () => number[]): ExerciseType {
	return {
		// Rangement d'une suite (#108) : classé sans appeler generate() (#348), hors sprint.
		exerciseKind: 'tuilesOrdre',
		// #777, critère 4 : le sens du rangement est tiré, la consigne couvre les deux.
		consigne: "Range les nombres dans l'ordre demandé : du plus petit au plus grand, ou l'inverse.",
		modes: [
			{
				id: 'tuiles',
				label: 'Je range les nombres',
				hint: 'glisse ou tape les tuiles',
				icon: 'puzzle-piece',
				recommended: true,
			},
		],
		generate: () => rangerFact(tirer),
		check(exercise: Exercise, input: string): boolean {
			if (exercise.type !== 'tuilesOrdre') return false;
			if (aUnNombreGroupe(exercise.ordre))
				return memeSuiteDeNombres(input, exercise.ordre.map(parseNombreFr));
			const valeurs = (s: string) => (s.match(/\d+/g) ?? []).join(' ');
			return valeurs(input) === valeurs(exercise.ordre.join(' '));
		},
	};
}

export const RANGER_LESSONS: NumerationLessonDef[] = [
	{
		id: 'num-ranger',
		label: 'Je range les nombres',
		motsCles: ['ranger', 'ordre croissant', 'ordre décroissant'],
		// CE2 : jusqu'à 9 999 ; CM1 (#753) : de 4 à 6 chiffres, jusqu'à 999 999. Libellé et
		// consigne valent aux deux niveaux.
		exerciseType: calibrated({ ce2: tireSerie, cm1: tireSerieCM1 }, rangerType),
		// Ranger n'est pas une notion de plus : c'est comparer, répété. Les deux premiers pas
		// reprennent donc mot pour mot ceux de `num-comparer` (l'enfant doit reconnaître qu'il
		// sait déjà faire) et seul le troisième ajoute la méthode propre au rangement.
		// Une seule entrée pour le CE2 et le CM1, comme `num-comparer` : la méthode ne change
		// pas avec la taille des nombres. Les exemples à 2 ou 3 chiffres restent au CM1 (rejet
		// écrit, #753, cf. contenu-et-lecons.md).
		etayage: [
			etayageRedige(
				'Ranger des nombres',
				"Ranger, c'est comparer deux par deux : on cherche le plus petit de tous, puis le plus petit de ceux qui restent.",
				[
					'Regarde la longueur : 62 est plus court que 340, donc plus petit.',
					'À longueur égale, compare de gauche à droite : dans 238 et 283, les 2 sont pareils, puis 3 est plus petit que 8.',
					'Place le plus petit, mets-le de côté, et recommence avec ceux qui restent.',
				],
			),
		],
	},
];
