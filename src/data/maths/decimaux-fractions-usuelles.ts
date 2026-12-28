/* ============================================================
   Fractions usuelles ↔ écriture à virgule (#756, CM1) : 1/2 = 0,5 ; 1/4 = 0,25 ;
   3/4 = 0,75 ; 1/10 = 0,1. Rubrique « Nombres décimaux », Numération. Module PUR (aucun
   DOM, aucun effet de bord à l'import).

   QCM seul, dans les deux sens, à quatre choix (arbitrage 4). Les mauvaises réponses sont
   FIGÉES, une liste par fraction ET par sens (`CONFUSIONS_FRACTION`) : ce sont des
   confusions nommées (1/4 lu « 0,4 », 3/4 lu « 0,34 », 0,25 lu « 25/10 »…), pas un tirage.
   Jamais deux choix de même valeur.

   La saisie « fraction → virgule » est écartée (arbitrage 4, rejet écrit dans
   `docs/architecture/contenu-et-lecons.md`) : quatre faits seulement dans ce sens, une
   série de 8 se répéterait. Ni 1/3, ni 2/3, ni 1/8, ni 1/5 (crit. 18) : leur écriture à
   virgule sort du programme du CM1 (plus de deux chiffres, ou pas d'écriture finie).

   Série (`generateSession`) : les 8 faits une fois chacun, dans un ordre mélangé ; plus
   courte (bilan de 3), des faits distincts équilibrés entre les deux sens.
   ============================================================ */
import type { Exercise, ExerciseType } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import type { LessonInput } from '../_shared';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';
import { randFloat, sample } from '../../core/utils';
import { fractionChoiceViews, nomFraction } from '../../core/fraction-text';

/* ---------- Les faits ---------- */

export type FractionUsuelle = '1/2' | '1/4' | '3/4' | '1/10';
export type SensFraction = 'versVirgule' | 'versFraction';

interface FaitUsuel {
	fraction: FractionUsuelle;
	num: number;
	den: number;
	virgule: string;
	/** Justification affichée après la réponse : la fraction passe par les dixièmes ou les
	 *  centièmes avant de s'écrire avec une virgule. */
	explication: string;
}

export const FRACTIONS_USUELLES: readonly FaitUsuel[] = [
	{
		fraction: '1/2',
		num: 1,
		den: 2,
		virgule: '0,5',
		explication: "Un demi, c'est 5 dixièmes : 1/2 = 5/10 = 0,5.",
	},
	{
		fraction: '1/4',
		num: 1,
		den: 4,
		virgule: '0,25',
		explication: "Un quart de 100 centièmes, c'est 25 centièmes : 1/4 = 25/100 = 0,25.",
	},
	{
		fraction: '3/4',
		num: 3,
		den: 4,
		virgule: '0,75',
		explication: "Trois quarts, c'est 3 fois 25 centièmes : 75 centièmes. 3/4 = 75/100 = 0,75.",
	},
	{
		fraction: '1/10',
		num: 1,
		den: 10,
		virgule: '0,1',
		// Un dixième est une PART, pas un chiffre : il s'écrit avec un 1 à un rang (avis
		// redacteur-contenu-francais, checklist de conventions-redaction.md).
		explication: "Un dixième s'écrit avec un 1 au premier rang après la virgule : 1/10 = 0,1.",
	},
];

/** Mauvaises réponses figées (arbitrage 4), par fraction et par sens. Fraction → virgule :
 *  le dénominateur lu comme partie décimale (1/4 → 0,4), les deux nombres de la fraction
 *  recopiés autour de la virgule (1/4 → 1,4 ; 3/4 → 0,34), le mauvais rang (1/2 → 0,05 ;
 *  1/10 → 0,01), une autre fraction usuelle (1/4 → 0,75). Virgule → fraction : les chiffres
 *  au mauvais rang (0,25 → 25/10 ; 0,5 → 5/100), les chiffres pris pour dénominateur
 *  (0,25 → 1/25), une autre fraction usuelle. */
export const CONFUSIONS_FRACTION: Record<
	FractionUsuelle,
	Record<SensFraction, readonly string[]>
> = {
	'1/2': { versVirgule: ['0,2', '1,2', '0,05'], versFraction: ['5/100', '1/4', '1/10'] },
	'1/4': { versVirgule: ['0,4', '1,4', '0,75'], versFraction: ['25/10', '1/25', '1/2'] },
	'3/4': { versVirgule: ['0,34', '3,4', '0,25'], versFraction: ['75/10', '7/10', '1/4'] },
	'1/10': { versVirgule: ['0,01', '1,1', '0,11'], versFraction: ['1/100', '1/2', '1/4'] },
};

/* ---------- Exercice ---------- */

export function exerciceFractionUsuelle(f: FaitUsuel, sens: SensFraction): Exercise {
	const mauvaises = CONFUSIONS_FRACTION[f.fraction][sens];
	if (sens === 'versVirgule') {
		const choices = sample([f.virgule, ...mauvaises], mauvaises.length + 1);
		return {
			type: 'qcm',
			question: `Quelle écriture à virgule est égale à ${f.fraction} ?`,
			answer: f.virgule,
			choices,
			explication: f.explication,
			// La fraction se dit par son nom, jamais « un barre quatre ».
			parle: `Quelle écriture à virgule est égale à ${nomFraction(f.num, f.den)} ?`,
		};
	}
	const choices = sample([f.fraction, ...mauvaises], mauvaises.length + 1);
	return {
		type: 'qcm',
		question: `Quelle fraction est égale à ${f.virgule} ?`,
		answer: f.fraction,
		choices,
		choicesView: fractionChoiceViews(choices),
		explication: f.explication,
		parle: `Quelle fraction est égale à ${f.virgule} ?`,
	};
}

/* ---------- Tirage ---------- */

interface Tirage {
	fait: FaitUsuel;
	sens: SensFraction;
}

const TOUS: readonly Tirage[] = FRACTIONS_USUELLES.flatMap((fait) => [
	{ fait, sens: 'versVirgule' as const },
	{ fait, sens: 'versFraction' as const },
]);

/** Série de `n` faits : les 8 une fois chacun (mélangés) dès 8 ; en dessous, des faits
 *  distincts, autant dans un sens que dans l'autre (à un près). Au-delà de 8, les tours
 *  suivants recommencent les 8 dans un autre ordre. */
export function tirerSerieFractions(n: number): Tirage[] {
	if (n >= TOUS.length) {
		const out: Tirage[] = [];
		while (out.length < n) out.push(...sample([...TOUS], TOUS.length));
		return out.slice(0, n);
	}
	const moitie = n / 2;
	const nVersVirgule = Number.isInteger(moitie)
		? moitie
		: randFloat() < 0.5
			? Math.floor(moitie)
			: Math.ceil(moitie);
	const versVirgule = sample([...FRACTIONS_USUELLES], nVersVirgule).map((fait) => ({
		fait,
		sens: 'versVirgule' as const,
	}));
	const versFraction = sample([...FRACTIONS_USUELLES], n - nVersVirgule).map((fait) => ({
		fait,
		sens: 'versFraction' as const,
	}));
	return sample([...versVirgule, ...versFraction], n);
}

function fractionsUsuellesType(): ExerciseType {
	return {
		modes: [MODE_QCM_POINT],
		consigne: "Trouve la fraction ou l'écriture à virgule qui dit le même nombre.",
		generate: () => {
			const t = sample([...TOUS], 1)[0];
			return exerciceFractionUsuelle(t.fait, t.sens);
		},
		generateSession: (count) =>
			tirerSerieFractions(count).map((t) => exerciceFractionUsuelle(t.fait, t.sens)),
		check: checkAnswer,
	};
}

/* ---------- Catalogue ---------- */
export const DECIMAUX_FRACTIONS_USUELLES_LESSONS: LessonInput[] = [
	{
		id: 'num-dec-fractions-usuelles',
		label: "Un demi, un quart : l'écriture à virgule",
		motsCles: ['un demi', 'un quart', 'trois quarts', 'un dixième', 'virgule'],
		exerciseType: fractionsUsuellesType(),
		// Texte du pédagogue (relecture du 28/12/2026). Exemples (7/10 et 7/100) jamais posés
		// comme question (#490) : ils montrent le passage par les dixièmes et les centièmes sans
		// donner la réponse d'une des huit questions.
		etayage: [
			etayageRedige(
				'Une fraction, une écriture à virgule',
				'Dans 1 unité, il y a 10 dixièmes, ou 100 centièmes. Une fraction et une écriture à virgule peuvent dire le même nombre.',
				[
					"Partage l'unité en 10 dixièmes ou en 100 centièmes.",
					'Pour un demi, fais 2 parts égales. Pour des quarts, fais 4 parts égales. Compte les dixièmes ou les centièmes.',
					"Écris-les avec une virgule. Par exemple, 7/10, c'est 7 dixièmes : 0,7. Et 7/100, c'est 7 centièmes : 0,07.",
				],
			),
		],
	},
];
