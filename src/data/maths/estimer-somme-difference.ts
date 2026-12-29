/* ============================================================
   Calcul mental CM1 — Estimer une somme ou une différence (#824).
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   UNE leçon QCM : « 6182 + 315, c'est environ… » → quatre valeurs arrondies, toutes à
   4 chiffres. Programme CM1 § 1.5 : « Estimer le résultat d'une opération » ; les produits
   ont déjà leur leçon (`math-ordre-grandeur-produit`, non touchée : #824, critère 8).

   Lectures actées le 29/12/2026 (commentaires datés sur l'issue) :
   - chaque item réunit UN nombre de 4 chiffres et UN nombre de 3 chiffres : c'est le seul
     cas où l'arrondi « au mauvais rang » existe sans être plus proche que la bonne réponse ;
   - quatre propositions (commentaire « Lecture révisée : quatre propositions ») :
     - la BONNE : chaque nombre arrondi à son rang de tête, puis l'opération ;
     - l'AUTRE OPÉRATION sur les mêmes arrondis (+ ↔ −) ;
     - le MAUVAIS RANG : le petit nombre arrondi puis lu au rang du grand (6182 + 315 →
       6000 + 3000 = 9000), l'erreur d'alignement typique ;
     - le MAUVAIS SENS : le grand nombre arrondi au millier de l'autre côté, le petit
       arrondi normalement (6182 + 315 → 7000 + 300 = 7300 ; 7819 − 392 → 7000 − 400 =
       6600), l'erreur de qui « garde le premier chiffre ».
     Avec les trois premières seulement, l'item se réussissait sans arrondir : on écartait
     le millier rond, puis on prenait la plus grande valeur pour une somme, la plus petite
     pour une différence. Le mauvais sens tombe tantôt au-dessus, tantôt au-dessous de la
     bonne : plus aucune position ne la désigne ;
   - jamais le petit nombre arrondi au millier (4278 + 615 → 5000) : plus proche du
     résultat exact que la bonne réponse, il serait défendable ;
   - différence : le grand nombre d'abord ; somme : les deux ordres.

   Bornes de tirage (avis pedagogue-primaire, bornes PAR OPÉRATION, commentaire du 29/12) :
   - reste du grand sur le millier dans [1, 200] ∪ [800, 999] ; reste du petit sur la
     centaine dans [1, 40] ∪ [60, 99] ; jamais 0, jamais près de la moitié. L'écart entre
     l'estimation et le résultat exact reste donc sous 200 + 40 = 240 ; l'autre opération
     en est à 2 × (centaines du petit) ≥ 600, le mauvais sens à 1000, le mauvais rang à
     9 × (centaines du petit) ≥ 2700 ;
   - M = milliers du grand arrondi, C = centaines du petit arrondi, C ≥ 3. Somme : M ≥ 2
     (l'autre opération M000 − C00 et le mauvais sens (M − 1)000 + C00 restent ≥ 1000) et
     M + C ≤ 9 (le mauvais rang (M + C)000 et le mauvais sens (M + 1)000 + C00 restent
     ≤ 9999). Différence : M > C (le mauvais rang (M − C)000 reste ≥ 1000 ; avec C ≥ 3,
     M ≥ 4, donc le mauvais sens (M − 1)000 − C00 aussi ; (M + 1)000 − C00 ≤ 9700). Ces
     règles suffisent aux quatre propositions : rien à resserrer ;
   - quand le petit s'arrondit à 5 centaines, le mauvais sens peut tomber sur l'autre
     opération (2 × 500 = 1000 : 7100 − 520, 2850 + 520). Ces items-là sont écartés par la
     règle « quatre valeurs distinctes », pas C = 5 en entier ;
   - un item dont le résultat exact tombe pile sur l'estimation est écarté (critère 7).

   Les nombres passent par `formatNombre` : pas de séparateur sous 10 000 (« 6182 »),
   convention du projet (commentaire du 29/12).

   INVARIANT PROJET : la réponse est CALCULÉE puis STOCKÉE dans l'exercice ; `check`
   compare à la valeur stockée. Tout l'aléa passe par `r` (défaut `randFloat`), pour
   que `withSeed` rejoue la même fiche et son corrigé.
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import { formatNombre } from '../../core/nombres';
import { randFloat, sample } from '../../core/utils';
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

/** Les quatre propositions d'un item. */
export interface PropositionsEstimation {
	bonne: number;
	autreOperation: number;
	mauvaisRang: number;
	mauvaisSens: number;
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

/* Couple (M, C) admis pour l'opération : seul endroit où vit la lecture des bornes M/C
   (voir l'en-tête). */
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

/* Couples (M, C) tirables, par opération. */
const COUPLES: Record<OperationEstimation, ReadonlyArray<{ m: number; c: number }>> = {
	'+': construireCouples('+'),
	'-': construireCouples('-'),
};

/* ---------- Calculs ---------- */

/** Résultat exact : grand + petit, ou grand − petit. */
export function resultatExact(item: ItemEstimation): number {
	return applique(item.grand, item.op, item.petit);
}

/** Les quatre propositions, en ordre FIXE : bonne, autre opération, mauvais rang, mauvais
 *  sens. */
export function propositionsEstimation(item: ItemEstimation): PropositionsEstimation {
	const aGrand = arrondiChiffreSignificatif(item.grand);
	const aPetit = arrondiChiffreSignificatif(item.petit);
	// Le grand arrondi au millier de l'AUTRE côté : 6182 → 7000 au lieu de 6000, 7819 →
	// 7000 au lieu de 8000.
	const grandMauvaisSens = aGrand <= item.grand ? aGrand + 1000 : aGrand - 1000;
	return {
		bonne: applique(aGrand, item.op, aPetit),
		autreOperation: applique(aGrand, autreOperation(item.op), aPetit),
		// Le petit nombre arrondi, lu au rang du grand : 300 lu comme 3 milliers (× 10, un
		// nombre de 3 chiffres face à un nombre de 4).
		mauvaisRang: applique(aGrand, item.op, aPetit * 10),
		mauvaisSens: applique(grandMauvaisSens, item.op, aPetit),
	};
}

const aQuatreChiffres = (n: number): boolean => n >= 1000 && n <= 9999;

/* L'exemple de l'étayage (4870 + 230) ne peut pas être tiré : 230 s'arrondit à
   2 centaines, et les bornes en exigent au moins 3 (#490, « jamais la réponse d'une
   question à venir »). Si ces bornes s'élargissaient, il faudrait l'écarter ici. */

/** Vrai si l'item respecte toutes les bornes de la leçon (voir l'en-tête). */
export function estAdmissible(item: ItemEstimation): boolean {
	const { grand, petit, op } = item;
	if (!Number.isInteger(grand) || !Number.isInteger(petit)) return false;
	if (!aQuatreChiffres(grand) || petit < 100 || petit > 999) return false;
	if (op === '-' && item.petitDabord) return false;
	if (!estResteGrand(grand % 1000) || !estRestePetit(petit % 100)) return false;
	const m = arrondiChiffreSignificatif(grand) / 1000;
	const c = arrondiChiffreSignificatif(petit) / 100;
	if (!coupleAdmis(op, m, c)) return false;
	const p = propositionsEstimation(item);
	const valeurs = [p.bonne, p.autreOperation, p.mauvaisRang, p.mauvaisSens];
	// Quatre valeurs à 4 chiffres, distinctes : écarte le mauvais sens égal à l'autre
	// opération (petit arrondi à 5 centaines). Le reste découle des bornes ; vérifié quand
	// même, ce sont les critères.
	if (!valeurs.every(aQuatreChiffres) || new Set(valeurs).size !== valeurs.length) return false;
	const exact = resultatExact(item);
	if (valeurs.includes(exact)) return false; // critère 7 : l'exact n'est jamais proposé
	const ecart = Math.abs(exact - p.bonne);
	return valeurs.every((v) => v === p.bonne || Math.abs(exact - v) > ecart);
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

/** Explication après une erreur (commentaire du 29/12) : une étape par phrase, dans l'ordre
 *  de l'énoncé. « On arrondit 7819 au millier : 8000. On arrondit 392 à la centaine : 400.
 *  Puis 8000 - 400 = 7600. » Jamais « premier chiffre » : 7819 s'arrondit à 8000. */
export function explicationEstimation(item: ItemEstimation): string {
	const [x, y] = operandes(item);
	const ax = arrondiChiffreSignificatif(x);
	const ay = arrondiChiffreSignificatif(y);
	const { bonne } = propositionsEstimation(item);
	const calcul = `Puis ${formatNombre(ax)} ${SIGNE[item.op]} ${formatNombre(ay)} = ${formatNombre(bonne)}.`;
	return `${phraseArrondi(x)} ${phraseArrondi(y)} ${calcul}`;
}

/* Consigne d'écran, portée par le type (bilans, consignes-gate #777) ET par l'exercice : le
   runner QCM et la révision n'affichent que celle de l'exercice (consigne renforcée, #203).
   Sans elle, l'écran de la leçon ne disait jamais « sans le calculer exactement ». */
const CONSIGNE = 'Estime le résultat, sans le calculer exactement.';

/** L'exercice QCM d'un item : les quatre propositions mélangées avec `r` (la même source
 *  que le tirage de l'item), réponse STOCKÉE. */
export function exerciceEstimation(item: ItemEstimation, r: () => number = randFloat): Qcm {
	const p = propositionsEstimation(item);
	const valeurs = [p.bonne, p.autreOperation, p.mauvaisRang, p.mauvaisSens];
	return {
		type: 'qcm',
		consigne: CONSIGNE,
		question: enonceEstimation(item),
		answer: formatNombre(p.bonne),
		choices: sample(valeurs.map(formatNombre), valeurs.length, r),
		explication: explicationEstimation(item),
	};
}

/* ---------- Fabrique d'ExerciseType ---------- */

const MODES: ModeOption[] = [MODE_QCM_POINT];

function estimationType(): ExerciseType {
	return {
		modes: MODES,
		consigne: CONSIGNE,
		// Sur papier, un QCM reçoit d'office « Coche la bonne réponse. » : la consigne
		// d'estimation y disparaîtrait, et l'enfant poserait l'opération exacte.
		consigneQcmImprimee: 'Estime sans calculer exactement, puis coche la bonne réponse.',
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
		// Le panneau dit d'abord ce qu'on cherche (un nombre proche du résultat, pas le
		// résultat exact), puis la méthode en trois étapes sur un calcul annoncé dès la
		// première (convention #753). L'exemple (4870 + 230) ne peut pas être tiré : voir
		// `estAdmissible`.
		etayage: [
			etayageRedige(
				'Estimer une somme ou une différence',
				"Estimer, c'est trouver un nombre proche du résultat, sans faire le calcul exact\u00a0: on arrondit chaque nombre, puis on calcule avec les arrondis.",
				[
					'Pour 4870 + 230, arrondis le grand nombre au millier\u00a0: 4870 devient 5000.',
					'Arrondis le petit nombre à la centaine\u00a0: 230 devient 200.',
					"Calcule avec les arrondis\u00a0: 5000 + 200 = 5200. 4870 + 230, c'est environ 5200.",
				],
			),
		],
	},
];
