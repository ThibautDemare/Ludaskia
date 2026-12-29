/* ============================================================
   Calcul mental CM1 — Estimer une somme ou une différence (#824).
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   UNE leçon QCM : « 6182 + 315, c'est environ… » → trois valeurs arrondies, toutes à
   4 chiffres. Programme CM1 § 1.5 : « Estimer le résultat d'une opération » ; les produits
   ont déjà leur leçon (`math-ordre-grandeur-produit`, non touchée : #824, critère 8).

   Lectures actées le 29/12/2026 (commentaires datés sur l'issue) :
   - chaque item réunit UN nombre de 4 chiffres et UN nombre de 3 chiffres : c'est le seul
     cas où l'arrondi « au mauvais rang » existe sans être plus proche que la bonne réponse ;
   - trois propositions, pas une de plus : la BONNE (chaque nombre arrondi à son rang de
     tête, puis l'opération), l'AUTRE OPÉRATION sur les mêmes arrondis (+ ↔ −) et le
     MAUVAIS RANG, le petit nombre arrondi puis lu au rang du grand (6182 + 315 →
     6000 + 3000 = 9000), l'erreur d'alignement typique ;
   - jamais le petit nombre arrondi au millier (4278 + 615 → 5000) : plus proche du
     résultat exact que la bonne réponse, il serait défendable ;
   - différence : le grand nombre d'abord ; somme : les deux ordres.

   Bornes de tirage (avis pedagogue-primaire, bornes PAR OPÉRATION, arbitrage 1) :
   - reste du grand sur le millier dans [1, 200] ∪ [800, 999] ; reste du petit sur la
     centaine dans [1, 40] ∪ [60, 99] ; jamais 0, jamais près de la moitié. L'écart entre
     l'estimation et le résultat exact reste donc sous 200 + 40 = 240, l'autre opération
     en est à 2 × (centaines du petit) ≥ 600 et le mauvais rang plus loin encore ;
   - M = milliers du grand arrondi, C = centaines du petit arrondi, C ≥ 3. Somme : M ≥ 2
     (l'autre opération M000 − C00 garde 4 chiffres) et M + C ≤ 9 (le mauvais rang
     (M + C)000 aussi). Différence : M > C (le mauvais rang (M − C)000 reste ≥ 1000).
   - un item dont le résultat exact tombe pile sur l'estimation est écarté (critère 7).

   Les nombres passent par `formatNombre` : pas de séparateur sous 10 000 (« 6182 »),
   convention du projet (arbitrage 4).

   INVARIANT PROJET : la réponse est CALCULÉE puis STOCKÉE dans l'exercice ; `check`
   compare à la valeur stockée. Tout l'aléa passe par `r` (défaut `randFloat`), pour
   que `withSeed` rejoue la même fiche et son corrigé.
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import { formatNombre } from '../../core/nombres';
import { randFloat } from '../../core/utils';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';
import type { LessonInput } from '../_shared';
// Arrondi au rang de tête : la règle de la leçon jumelle, importée telle quelle (le module
// de l'ordre de grandeur n'est pas modifié, #824 critère 8).
import { arrondiChiffreSignificatif } from './ordre-grandeur';

export type OperationEstimation = '+' | '-';

/** Un item : un nombre de 4 chiffres, un nombre de 3 chiffres, une opération. */
export interface ItemEstimation {
	grand: number;
	petit: number;
	op: OperationEstimation;
	/** Somme seulement : l'énoncé écrit le petit nombre d'abord (« 315 + 6182 »). Toujours
	 *  `false` pour une différence. */
	petitDabord: boolean;
}

/** Les trois propositions d'un item. */
export interface PropositionsEstimation {
	bonne: number;
	autreOperation: number;
	mauvaisRang: number;
}

type Qcm = Extract<Exercise, { type: 'qcm' }>;

const applique = (x: number, op: OperationEstimation, y: number): number =>
	op === '+' ? x + y : x - y;
const autreOperation = (op: OperationEstimation): OperationEstimation => (op === '+' ? '-' : '+');

/* Signe affiché : le « - » des énoncés de calcul mental (`core/items.ts`), lu « moins »
   par la synthèse vocale (`core/tts-text.ts`). */
const SIGNE: Record<OperationEstimation, string> = { '+': '+', '-': '-' };

/* ---------- Bornes ---------- */

const estResteGrand = (r: number): boolean => (r >= 1 && r <= 200) || (r >= 800 && r <= 999);
const estRestePetit = (r: number): boolean => (r >= 1 && r <= 40) || (r >= 60 && r <= 99);

/* Couple (M, C) admis pour l'opération (voir l'en-tête). */
function coupleAdmis(op: OperationEstimation, m: number, c: number): boolean {
	if (c < 3 || c > 9 || m < 1 || m > 9) return false;
	return op === '+' ? m >= 2 && m + c <= 9 : m > c;
}

function construireCouples(op: OperationEstimation): ReadonlyArray<{ m: number; c: number }> {
	const out: { m: number; c: number }[] = [];
	for (let c = 3; c <= 9; c++)
		for (let m = 1; m <= 9; m++) if (coupleAdmis(op, m, c)) out.push({ m, c });
	return out;
}

const COUPLES: Record<OperationEstimation, ReadonlyArray<{ m: number; c: number }>> = {
	'+': construireCouples('+'),
	'-': construireCouples('-'),
};

/** Couples (M, C) admissibles pour une opération : M = milliers du grand arrondi, C =
 *  centaines du petit arrondi. Seul endroit où vit la lecture des bornes M/C. */
export function couplesAdmissibles(
	op: OperationEstimation,
): ReadonlyArray<{ m: number; c: number }> {
	return COUPLES[op];
}

/* ---------- Calculs ---------- */

/** Résultat exact : grand + petit, ou grand − petit. */
export function resultatExact(item: ItemEstimation): number {
	return applique(item.grand, item.op, item.petit);
}

/** Les trois propositions, en ordre FIXE : bonne, autre opération, mauvais rang. */
export function propositionsEstimation(item: ItemEstimation): PropositionsEstimation {
	const aGrand = arrondiChiffreSignificatif(item.grand);
	const aPetit = arrondiChiffreSignificatif(item.petit);
	return {
		bonne: applique(aGrand, item.op, aPetit),
		autreOperation: applique(aGrand, autreOperation(item.op), aPetit),
		// Le petit nombre arrondi, lu au rang du grand : 300 lu comme 3 milliers (× 10, un
		// nombre de 3 chiffres face à un nombre de 4).
		mauvaisRang: applique(aGrand, item.op, aPetit * 10),
	};
}

const aQuatreChiffres = (n: number): boolean => n >= 1000 && n <= 9999;

/* Exemple de l'étayage (4870 et 230), jamais posé, ni en somme ni en différence (#490 :
   « jamais la réponse d'une question à venir »). Il est déjà hors des bornes (230
   s'arrondit à 2 centaines, il en faut au moins 3) ; il est écarté quand même, comme dans
   les autres leçons à étayage chiffré, pour que la règle tienne si les bornes bougent. */
const EXEMPLES_ETAYAGE = new Set(['4870|230']);

/** Vrai si l'item respecte toutes les bornes de la leçon (voir l'en-tête). */
export function estAdmissible(item: ItemEstimation): boolean {
	const { grand, petit, op } = item;
	if (!Number.isInteger(grand) || !Number.isInteger(petit)) return false;
	if (EXEMPLES_ETAYAGE.has(`${grand}|${petit}`)) return false;
	if (!aQuatreChiffres(grand) || petit < 100 || petit > 999) return false;
	if (op === '-' && item.petitDabord) return false;
	if (!estResteGrand(grand % 1000) || !estRestePetit(petit % 100)) return false;
	const m = arrondiChiffreSignificatif(grand) / 1000;
	const c = arrondiChiffreSignificatif(petit) / 100;
	if (!coupleAdmis(op, m, c)) return false;
	// Les bornes ci-dessus suffisent à ce qui suit ; vérifié quand même, ce sont les critères.
	const p = propositionsEstimation(item);
	const valeurs = [p.bonne, p.autreOperation, p.mauvaisRang];
	if (!valeurs.every(aQuatreChiffres) || new Set(valeurs).size !== 3) return false;
	const exact = resultatExact(item);
	if (valeurs.includes(exact)) return false; // critère 7 : l'exact n'est jamais proposé
	const ecart = Math.abs(exact - p.bonne);
	return Math.abs(exact - p.autreOperation) > ecart && Math.abs(exact - p.mauvaisRang) > ecart;
}

/* ---------- Tirage ---------- */

/* Indice uniforme dans [0, n) depuis `r`, protégé d'un `r` qui rendrait 1. */
const indice = (r: () => number, n: number): number => Math.min(n - 1, Math.floor(r() * n));

/* Restes tirés uniformément : 400 restes du grand ([1, 200] puis [800, 999]), 80 restes du
   petit ([1, 40] puis [60, 99]). */
const resteGrand = (i: number): number => (i < 200 ? i + 1 : 600 + i);
const restePetit = (i: number): number => (i < 40 ? i + 1 : 20 + i);

const ESSAIS_MAX = 100;
/* Repli fixe, admissible : l'exemple du cadrage. Atteint seulement par un `r` dégénéré. */
const REPLI: ItemEstimation = { grand: 6182, petit: 315, op: '+', petitDabord: false };

/** Tire un item admissible. Boucle bornée, puis repli fixe : termine quel que soit `r`. */
export function tirerItemEstimation(r: () => number = randFloat): ItemEstimation {
	for (let essai = 0; essai < ESSAIS_MAX; essai++) {
		const op: OperationEstimation = r() < 0.5 ? '+' : '-';
		const couples = COUPLES[op];
		const { m, c } = couples[indice(r, couples.length)];
		const rG = resteGrand(indice(r, 400));
		const rP = restePetit(indice(r, 80));
		// Un reste haut arrondit AU-DESSUS : 7819 → 8000, donc 7 milliers et non 8.
		const grand = rG <= 200 ? m * 1000 + rG : (m - 1) * 1000 + rG;
		const petit = rP <= 40 ? c * 100 + rP : (c - 1) * 100 + rP;
		const petitDabord = op === '+' && r() < 0.5;
		const item: ItemEstimation = { grand, petit, op, petitDabord };
		if (estAdmissible(item)) return item;
	}
	return { ...REPLI };
}

/* ---------- Textes ---------- */

/* Les deux nombres dans l'ordre de l'énoncé. */
const operandes = (item: ItemEstimation): [number, number] =>
	item.petitDabord ? [item.petit, item.grand] : [item.grand, item.petit];

/** Énoncé : « 6182 + 315, c'est environ… », nombres nus. */
export function enonceEstimation(item: ItemEstimation): string {
	const [x, y] = operandes(item);
	return `${formatNombre(x)} ${SIGNE[item.op]} ${formatNombre(y)}, c'est environ…`;
}

/* Une étape : le nombre arrondi à SON rang, nommé (« au millier », « à la centaine »).
   Espace insécable avant le deux-points : jamais de « : » seul en tête de ligne. */
function phraseArrondi(n: number): string {
	const rang = n >= 1000 ? 'au millier' : 'à la centaine';
	return `On arrondit ${formatNombre(n)} ${rang}\u00a0: ${formatNombre(arrondiChiffreSignificatif(n))}.`;
}

/** Explication après une erreur (arbitrage 2) : une étape par phrase, dans l'ordre de
 *  l'énoncé. « On arrondit 7819 au millier : 8000. On arrondit 392 à la centaine : 400.
 *  Puis 8000 - 400 = 7600. » Jamais « premier chiffre » : 7819 s'arrondit à 8000. */
export function explicationEstimation(item: ItemEstimation): string {
	const [x, y] = operandes(item);
	const ax = arrondiChiffreSignificatif(x);
	const ay = arrondiChiffreSignificatif(y);
	const { bonne } = propositionsEstimation(item);
	const calcul = `Puis ${formatNombre(ax)} ${SIGNE[item.op]} ${formatNombre(ay)} = ${formatNombre(bonne)}.`;
	return `${phraseArrondi(x)} ${phraseArrondi(y)} ${calcul}`;
}

/* Mélange de Fisher-Yates sur `r` (et non `sample`, qui lit l'aléa global) : l'ordre des
   choix suit la même source que le tirage de l'item. */
function melanger<T>(suite: readonly T[], r: () => number): T[] {
	const c = [...suite];
	for (let i = c.length - 1; i > 0; i--) {
		const j = indice(r, i + 1);
		[c[i], c[j]] = [c[j], c[i]];
	}
	return c;
}

/** L'exercice QCM d'un item : les trois propositions mélangées, réponse STOCKÉE. */
export function exerciceEstimation(item: ItemEstimation, r: () => number = randFloat): Qcm {
	const p = propositionsEstimation(item);
	return {
		type: 'qcm',
		question: enonceEstimation(item),
		answer: formatNombre(p.bonne),
		choices: melanger([p.bonne, p.autreOperation, p.mauvaisRang].map(formatNombre), r),
		explication: explicationEstimation(item),
	};
}

/* ---------- Fabrique d'ExerciseType ---------- */

const MODES: ModeOption[] = [MODE_QCM_POINT];

function estimationType(): ExerciseType {
	return {
		modes: MODES,
		consigne: 'Estime le résultat, sans le calculer exactement.',
		generate: (): Exercise => exerciceEstimation(tirerItemEstimation()),
		// Réponse entière : « 6300 » et « 6 300 » valent la même chose, sur tous les chemins.
		check: checkNumerique,
	};
}

/* ---------- Catalogue ---------- */
export const ESTIMER_SOMME_DIFFERENCE_LESSONS: LessonInput[] = [
	{
		id: 'math-estimer-somme-difference',
		label: 'Estimer une somme ou une différence',
		motsCles: ['estimer', 'arrondir', 'environ', 'à peu près', 'addition', 'soustraction'],
		exerciseType: estimationType(),
		// Le panneau dit d'abord ce qu'on cherche (un résultat proche, pas le résultat exact),
		// puis la méthode en trois étapes. Exemple (4870 + 230) jamais posé : cf.
		// `EXEMPLES_ETAYAGE`.
		etayage: [
			etayageRedige(
				'Estimer une somme ou une différence',
				"Estimer, c'est trouver un résultat proche sans le calculer exactement\u00a0: on arrondit chaque nombre, puis on calcule avec les arrondis.",
				[
					'Arrondis le grand nombre au millier\u00a0: 4870 devient 5000.',
					'Arrondis le petit nombre à la centaine\u00a0: 230 devient 200.',
					'Calcule avec les arrondis\u00a0: 5000 + 200 = 5200.',
				],
			),
		],
	},
];
