/* ============================================================
   Numération — Fraction d'une GRANDEUR (#758, CM1).
   ------------------------------------------------------------
   La fraction comme OPÉRATEUR sur une grandeur avec son unité, sans figure
   (programme CM1, `cm1-maths.md` l.57-59 et l.74) : « un quart de 20 € ».
   Deux leçons distinctes (lecture des critères du 28/12/2026) :
   - palier 1, `num-frac-grandeur` : fraction UNITAIRE, dénominateur 2 à 10, attendu du
     programme ; reste dans le sprint ;
   - palier 2, `num-frac-grandeur-parts` : fraction NON unitaire et irréductible
     (« trois quarts de 20 € »), approfondissement ; exclu du sprint (deux étapes à garder
     en tête). Proposé après le palier 1 par l'ordre pédagogique seul : la table
     `PREREQUIS` ne porte que des paires entre deux classes.

   Calibrage (avis pedagogue-primaire du 28/12/2026) : dénominateurs surtout 2, 3, 4, 5,
   10, parfois 6 et 8, rarement 7 et 9 ; une part vaut surtout 2 à 12, avec des cas ronds
   (25, 50, 100) et des quantités repères (60 min, 100 m, 1000 m) ; plages par unité dans
   `UNITES_GRANDEUR`. La quantité est toujours construite comme `den × part` : elle est
   divisible et la réponse est entière par construction, jamais par filtrage.

   Écriture : palier 1 en mots ou en notation empilée, à parts à peu près égales ;
   palier 2 surtout en notation. Le dénominateur 2 s'écrit toujours « la moitié de » :
   la notation 1/2 serait lue « un demi » par l'`aria-label` de la fraction empilée, et
   « un demi de 20 € » est exclu par l'avis. Le texte lu (`parle`) dit tout en mots.

   Correction : `checkNumerique` refuse toute réponse différente de la bonne ; la phrase
   qui MONTRE le calcul est rédigée ici, à la génération, et stockée dans `correction`
   (format `text`, #758), avec un texte ciblé sur l'erreur prévue de chaque palier
   (« multiplier au lieu de diviser », « s'arrêter à la division »).

   Testabilité : tout l'aléa passe par le `r` injecté de `tirerFractionGrandeur` (défaut
   `randFloat`, donc rejoué par `withSeed` pour le corrigé imprimé) ; la construction
   `exerciceFractionGrandeur` est pure.
   ============================================================ */
import type { CorrectionSaisie, Exercise, ExerciseType } from '../../core/exercise';
import { avecConsigne } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import { nomDenominateur, nomFraction } from '../../core/fraction-text';
import { formatNombre, nombreEnMots } from '../../core/nombres';
import { majusculeInitiale, randFloat } from '../../core/utils';
import { etayageRedige, type LessonInput } from '../_shared';

/* ---------- Tables ---------- */

export type UniteGrandeur = 'euro' | 'metre' | 'kilogramme' | 'litre' | 'minute';

export interface UniteGrandeurDef {
	symbole: string; // énoncé, champ et correction (« € », « min »)
	mot: string; // texte lu, au pluriel (la quantité vaut toujours au moins 4)
	min: number; // plage de la QUANTITÉ, bornes comprises
	max: number;
	reperes: readonly number[]; // quantités repères, répétées pour peser plus
}

export const UNITES_GRANDEUR: Record<UniteGrandeur, UniteGrandeurDef> = {
	euro: { symbole: '€', mot: 'euros', min: 6, max: 200, reperes: [10, 20, 50, 100, 200] },
	metre: { symbole: 'm', mot: 'mètres', min: 10, max: 1000, reperes: [100, 200, 500, 1000] },
	kilogramme: { symbole: 'kg', mot: 'kilogrammes', min: 4, max: 60, reperes: [10, 20, 50] },
	litre: { symbole: 'L', mot: 'litres', min: 4, max: 60, reperes: [10, 20, 50] },
	// 60 minutes fréquent (le quart d'heure, c'est 15 min) ; l'énoncé reste en minutes.
	minute: { symbole: 'min', mot: 'minutes', min: 10, max: 120, reperes: [60, 60, 60, 120, 30] },
};

const UNITES: readonly UniteGrandeur[] = ['euro', 'metre', 'kilogramme', 'litre', 'minute'];

/** Palier 1 : dénominateurs pondérés (2, 3, 4, 5, 10 ×3 ; 6, 8 ×2 ; 7, 9 ×1). */
export const DENS_UNITAIRES: readonly number[] = [
	2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 10, 10, 10, 6, 6, 8, 8, 7, 9,
];

/** Palier 2 : fractions irréductibles, 2 ≤ num < den ≤ 10, pondérées (courantes ×4,
 *  parfois ×2, rares ×1). Aucune de dénominateur 2 : seul 1/2 y est irréductible. */
export const FRACTIONS_NON_UNITAIRES: readonly (readonly [number, number])[] = [
	...repeter([2, 3], 4),
	...repeter([3, 4], 4),
	...repeter([2, 5], 4),
	...repeter([3, 5], 4),
	...repeter([4, 5], 4),
	...repeter([3, 10], 4),
	...repeter([7, 10], 4),
	...repeter([9, 10], 4),
	...repeter([5, 6], 2),
	...repeter([3, 8], 2),
	...repeter([5, 8], 2),
	...repeter([7, 8], 2),
	[2, 7],
	[3, 7],
	[2, 9],
	[4, 9],
];

function repeter(f: readonly [number, number], n: number): (readonly [number, number])[] {
	return Array.from({ length: n }, () => f);
}

/** Valeur d'une part : surtout de 2 à 12, parfois un nombre rond. */
const PARTS_TABLE: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const PARTS_RONDES: readonly number[] = [15, 20, 25, 50, 100];
const PART_MIN = 2;

/* ---------- Tirage ---------- */

export interface TirageFractionGrandeur {
	num: number;
	den: number;
	quantite: number;
	unite: UniteGrandeur;
	ecriture: 'mots' | 'notation';
}

/** Élément de `a` tiré par `r` (borné : un `r` qui rendrait 1 reste dans le tableau). */
function piocher<T>(r: () => number, a: readonly T[]): T {
	return a[Math.min(a.length - 1, Math.floor(r() * a.length))];
}

/** Quantité divisible par `den`, dans la plage de l'unité, part ≥ 2 : un repère (une fois
 *  sur trois, une sur deux pour les minutes), sinon `den × part`. La liste `PARTS_TABLE`
 *  filtrée n'est jamais vide : pour tout dénominateur de 2 à 10 et toute unité,
 *  `den × 12 ≥ min` et `den × 2 ≤ max`. */
function tirerQuantite(den: number, unite: UniteGrandeur, r: () => number): number {
	const u = UNITES_GRANDEUR[unite];
	const dansPlage = (q: number) => q >= u.min && q <= u.max;
	if (r() < (unite === 'minute' ? 1 / 2 : 1 / 3)) {
		const reperes = u.reperes.filter((q) => q % den === 0 && q / den >= PART_MIN && dansPlage(q));
		if (reperes.length > 0) return piocher(r, reperes);
	}
	const table = PARTS_TABLE.filter((p) => dansPlage(den * p));
	const rondes = r() < 1 / 4 ? PARTS_RONDES.filter((p) => dansPlage(den * p)) : [];
	return den * piocher(r, rondes.length > 0 ? rondes : table);
}

/** Tire un item du palier demandé. Tout l'aléa passe par `r` : un test l'injecte, la
 *  leçon prend `randFloat` (rejoué par `withSeed` pour le corrigé imprimé). */
export function tirerFractionGrandeur(
	palier: 1 | 2,
	r: () => number = randFloat,
): TirageFractionGrandeur {
	const [num, den] =
		palier === 1 ? [1, piocher(r, DENS_UNITAIRES)] : piocher(r, FRACTIONS_NON_UNITAIRES);
	const unite = piocher(r, UNITES);
	const quantite = tirerQuantite(den, unite, r);
	const enMots = r() < (palier === 1 ? 1 / 2 : 1 / 4);
	return { num, den, quantite, unite, ecriture: den === 2 || enMots ? 'mots' : 'notation' };
}

/* ---------- Construction (pure) ---------- */

const frac = (num: number, den: number): string => `${num}/${den}`;

/** La fraction en mots, telle qu'on la dit devant « de » : « la moitié », jamais
 *  « un demi » ; sinon « un quart », « trois quarts ». */
function fractionEnMots(num: number, den: number): string {
	return den === 2 ? 'la moitié' : nomFraction(num, den);
}

/** Phrases de correction d'un tirage : générale, et ciblée sur l'erreur prévue du palier.
 *  La fraction y est toujours donnée dans ses deux écritures (« un quart (1/4) »). */
export function correctionFractionGrandeur(t: TirageFractionGrandeur): CorrectionSaisie {
	const { num, den } = t;
	const s = UNITES_GRANDEUR[t.unite].symbole;
	const q = formatNombre(t.quantite);
	const part = t.quantite / den;
	const reponse = part * num;
	const enMots = `${fractionEnMots(num, den)} (${frac(num, den)})`;
	const nom = majusculeInitiale(enMots);
	const partage = `${q} ÷ ${den} = ${formatNombre(part)}`;
	if (num === 1) {
		// « c'est partager 60 min en 4 » plutôt que « 60 minutes partagées » : aucun accord
		// à faire selon l'unité. La phrase décrit l'action, « prendre un quart », et dit
		// qu'on garde UNE part (relecture langue, #758).
		return {
			generale: `Prendre ${enMots} de ${q} ${s}, c'est partager ${q} ${s} en ${den} parts égales et en garder une : ${partage}, donc ${formatNombre(part)} ${s}.`,
			ciblees: [
				{
					// Multiplier au lieu de diviser (critère 6) : un quart de 20 € → 80 €.
					reponse: String(t.quantite * den),
					texte: `${nom} de ${q} ${s} est une partie de ${q} ${s} : c'est moins que ${q} ${s}. On partage : ${partage}, donc ${formatNombre(part)} ${s}.`,
				},
			],
		};
	}
	const unePart = `un ${nomDenominateur(den)}`;
	const multiplication = `${formatNombre(part)} × ${num} = ${formatNombre(reponse)}, donc ${formatNombre(reponse)} ${s}.`;
	return {
		// Les deux étapes, la division PUIS la multiplication (critère 8). « 3 fois plus » dit
		// toujours plus que quoi : « qu'un quart » (relecture langue, #758).
		generale: `${majusculeInitiale(unePart)} (${frac(1, den)}) de ${q} ${s}, c'est ${partage}, donc ${formatNombre(part)} ${s}. ${nom}, c'est ${num} fois plus qu'${unePart} : ${multiplication}`,
		ciblees: [
			{
				// Arrêt à la division (critère 9) : la part seule. Le texte rappelle la division
				// faite, puis l'étape manquante, pour montrer lui aussi les deux étapes.
				reponse: String(part),
				texte: `${formatNombre(part)} ${s}, c'est un seul ${nomDenominateur(den)} (${partage}). Il en faut ${nombreEnMots(num)} : ${multiplication}`,
			},
		],
	};
}

/** L'exercice d'un tirage. Pure : aucun aléa, le même tirage donne le même exercice. */
export function exerciceFractionGrandeur(t: TirageFractionGrandeur): Exercise {
	const u = UNITES_GRANDEUR[t.unite];
	const q = formatNombre(t.quantite);
	// « Combien fait un quart de… », mais « Combien font trois quarts de… » (avis §7).
	const verbe = t.num === 1 ? 'fait' : 'font';
	const enMots = fractionEnMots(t.num, t.den);
	const ecrite = t.ecriture === 'mots' || t.den === 2 ? enMots : frac(t.num, t.den);
	return {
		type: 'text',
		// L'unité APRÈS le champ : affichée à côté de la case, à l'écran comme sur papier.
		question: `Combien ${verbe} ${ecrite} de ${q} ${u.symbole} ? @ ${u.symbole}`,
		answer: String((t.quantite / t.den) * t.num),
		parle: `Combien ${verbe} ${enMots} de ${q} ${u.mot} ?`,
		correction: correctionFractionGrandeur(t),
	};
}

/* ---------- Leçons ---------- */

function fractionGrandeurType(palier: 1 | 2): ExerciseType {
	return {
		generate: () => exerciceFractionGrandeur(tirerFractionGrandeur(palier)),
		check: checkNumerique,
		levels: ['cm1'],
	};
}

export const FRACTION_GRANDEUR_LESSONS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	{
		id: 'num-frac-grandeur',
		label: "Une fraction d'une grandeur",
		motsCles: ["quart d'heure", 'tiers', 'quart de', 'moitié de'],
		exerciseType: avecConsigne(
			fractionGrandeurType(1),
			"Partage la quantité en parts égales et trouve la valeur d'une part.",
		),
		etayage: [
			etayageRedige(
				"Une fraction d'une grandeur",
				"Prendre un quart (1/4) de 20 €, c'est partager 20 € en 4 parts égales et en garder une.",
				[
					'Le nombre du bas dit en combien de parts égales on partage.',
					'Divise : 20 ÷ 4 = 5.',
					"Garde l'unité : un quart de 20 €, c'est 5 €.",
				],
			),
		],
	},
	{
		id: 'num-frac-grandeur-parts',
		label: "Plusieurs parts d'une grandeur",
		motsCles: ['trois quarts', 'deux tiers', 'plusieurs parts'],
		exerciseType: avecConsigne(
			fractionGrandeurType(2),
			"Trouve d'abord la valeur d'une part, puis prends autant de parts que demandé.",
		),
		etayage: [
			etayageRedige(
				"Plusieurs parts d'une grandeur",
				"Prendre trois quarts (3/4) de 20 €, c'est partager 20 € en 4 parts égales et en prendre 3.",
				[
					"Trouve d'abord une part : 20 ÷ 4 = 5.",
					'Prends autant de parts que le nombre du haut : 5 × 3 = 15.',
					"Garde l'unité : trois quarts de 20 €, c'est 15 €.",
				],
			),
		],
		// Deux étapes à garder en tête (lecture du 28/12/2026) : hors chrono.
		excludeFromSprint: true,
	},
];
