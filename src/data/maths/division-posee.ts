/* ============================================================
   Calcul — la division posée (CM1, #801) : la potence, version longue, diviseur à un
   chiffre (programme CM1 : « Poser et effectuer des divisions euclidiennes avec un
   diviseur à un chiffre » ; diviseur à deux chiffres et quotient décimal relèvent du CM2).
   Le générateur produit un Exercise `divisionPosee` (dividende + diviseur), joué dans son
   runner d'écran (ui/lecon-division-posee.ts) ; la résolution et la correction sont dans
   core/division-posee.ts.

   Calibrage arrêté par le mainteneur (critère 2, 20/12/2026), sur 1 000 tirages (± 5 points) :
   - diviseur de 2 à 9 ;
   - dividende à 2 chiffres 15 %, à 3 chiffres 50 %, à 4 chiffres 35 % ;
   - premier dividende partiel à 1 et à 2 chiffres, au moins 20 % chacun : tirer le quotient
     à plat sur sa plage donne un premier chiffre du dividende à peu près uniforme, donc
     « premier chiffre ≥ diviseur » une fois sur deux en moyenne sur les diviseurs ;
   - zéro au quotient (618 ÷ 3 = 206, 2 405 ÷ 4 = 601) dans au moins 20 % des tirages,
     CIBLÉ et non laissé au hasard : un tirage libre en produit trop peu (avis
     `pedagogue-primaire`). Un tirage sur trois force un 0 hors de la tête du quotient, qui
     s'ajoute aux zéros venus naturellement ;
   - reste nul et reste non nul, au moins 30 % chacun : une fois sur deux chacun, à la source.
   618 ÷ 3 est l'exemple déroulé par l'étayage : jamais tiré (règle #490).
   ============================================================ */
import type { Exercise, ExerciseType } from '../../core/exercise';
import type { SchoolLevel } from '../../core/catalog';
import { etayageRedige, type LessonInput } from '../_shared';
import { rnd } from '../../core/utils';

/** Exemple déroulé par l'étayage : jamais tiré par le générateur. */
export const EXEMPLE_DIVISION_POSEE = { dividende: 618, diviseur: 3 } as const;

/** Part des tirages par nombre de chiffres du dividende, en pourcentage (critère 2). */
const PARTS_CHIFFRES: readonly [chiffres: number, part: number][] = [
	[2, 15],
	[3, 50],
	[4, 35],
];

function nombreDeChiffres(): number {
	let t = rnd(1, 100);
	for (const [chiffres, part] of PARTS_CHIFFRES) {
		if (t <= part) return chiffres;
		t -= part;
	}
	return 3;
}

/** Un 0 ailleurs qu'en tête du quotient : c'est lui qui fait écrire 0 au quotient. */
const zeroAuQuotient = (q: number): boolean => String(q).slice(1).includes('0');

/* Un quotient de la plage [min, max] qui porte un zéro, ou `null` s'il n'en vient pas en
   quelques essais (plage étroite) : l'appelant tire alors un autre cas. */
function quotientAvecZero(min: number, max: number): number | null {
	for (let essai = 0; essai < 60; essai++) {
		const q = rnd(min, max);
		if (zeroAuQuotient(q)) return q;
	}
	return null;
}

/** Tire une division : dividende entier de 2 à 4 chiffres, diviseur de 2 à 9. */
export function tirerDivision(): { dividende: number; diviseur: number } {
	for (;;) {
		const chiffres = nombreDeChiffres();
		const diviseur = rnd(2, 9);
		const reste = rnd(1, 2) === 1 ? 0 : rnd(1, diviseur - 1);
		const zeroForce = rnd(1, 3) === 1;
		// Quotients dont le dividende `diviseur × q + reste` a le bon nombre de chiffres.
		const min = Math.ceil((10 ** (chiffres - 1) - reste) / diviseur);
		const max = Math.floor((10 ** chiffres - 1 - reste) / diviseur);
		if (min > max) continue;
		const quotient = zeroForce ? quotientAvecZero(min, max) : rnd(min, max);
		if (quotient === null) continue;
		const dividende = diviseur * quotient + reste;
		if (
			dividende === EXEMPLE_DIVISION_POSEE.dividende &&
			diviseur === EXEMPLE_DIVISION_POSEE.diviseur
		)
			continue;
		return { dividende, diviseur };
	}
}

const divisionPoseeType: ExerciseType = {
	// Runner d'écran dédié (#348) : classé sans appeler generate(), exclu du sprint.
	exerciseKind: 'divisionPosee',
	// Consigne de la fiche et du papier (#265) : sans geste d'écran, elle vaut sur la feuille
	// comme dans le repli d'un bilan. Le runner dit, lui, de toucher le premier nombre.
	consigne: 'Pose la division et calcule.',
	generate(): Exercise {
		return { type: 'divisionPosee', ...tirerDivision() };
	},
	// Non utilisé par le runner (correction étape par étape, core/division-posee.ts) ; repli
	// cohérent avec la question d'un bilan, qui demande le quotient.
	check(exercise: Exercise, input: string): boolean {
		if (exercise.type !== 'divisionPosee') return false;
		return Number(input.trim()) === Math.floor(exercise.dividende / exercise.diviseur);
	},
};

/** Une leçon de division posée : le descripteur commun, plus ses niveaux. */
export interface DivisionPoseeLessonInput extends LessonInput {
	levels: SchoolLevel[];
}

export const DIVISION_POSEE_LESSONS: DivisionPoseeLessonInput[] = [
	{
		id: 'calc-division-posee',
		label: 'La division posée',
		levels: ['cm1'],
		motsCles: ['divisé', 'diviser', 'partage', 'potence', 'quotient', 'reste', 'en colonne'],
		exerciseType: divisionPoseeType,
		// Étayage RÉDIGÉ (avis `pedagogue-primaire`), pas un moteur qui rejouerait l'opération
		// ratée : choix de coût. Exemple FIXE 618 ÷ 3 = 206 — diviseur maîtrisé, 1 < 3 force le
		// zéro au milieu du quotient (critère 11), reste nul donc vérification immédiate.
		// Forme courte (sans la ligne 0 × 3 = 0), avec le renvoi vers la forme longue.
		etayage: [
			etayageRedige(
				'La division posée, pas à pas',
				'Tu commences par la gauche du dividende. À chaque étape, tu cherches combien de groupes du diviseur tiennent dans le nombre à diviser.',
				[
					'618 ÷ 3 : 3 tient déjà dans 6, tu commences par 6. Dans 6, il y a 2 groupes de 3 : tu écris 2 au quotient, 6 − 6 = 0, puis tu abaisses le 1.',
					"1 est plus petit que 3 : il n'y a pas de groupe de 3 dans 1. Tu écris 0 au quotient et tu abaisses le 8 à côté du 1. Tu peux aussi écrire 0 × 3 = 0 et soustraire.",
					'Dans 18, il y a 6 groupes de 3 : 18 − 18 = 0. Le quotient est 206 et le reste 0 : 618 = 3 × 206 + 0.',
				],
			),
		],
	},
];
