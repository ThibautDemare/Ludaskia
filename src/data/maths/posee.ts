/* ============================================================
   Calcul — les opérations posées (CALC1/2/4, #97).
   Trois leçons : addition, soustraction, multiplication posées.
   Le générateur produit un Exercise `posed` (op + opérandes) ; le
   catalogue en fait un Item `kind: 'posed'` que renderItem déploie en
   grille de colonnes (cellules-chiffres notées une à une).

   Calibrage pédagogique CE2 (avis pedagogue-primaire) :
   - addition : 2 termes, 2-3 chiffres ; retenues fréquentes mais variées.
   - soustraction : a ≥ b GARANTI, résultat ≥ 0 ; emprunts (et cascades
     503−287) acceptés, mélangés à des cas sans emprunt.
   - multiplication : ×1 chiffre (multiplicande ≤ 3 chiffres) en majorité ;
     ×2 chiffres (produits partiels) borné — multiplicande ≤ 2 chiffres,
     multiplicateur « doux » (chiffres simples, souvent un 1).

   Quatrième leçon, CM1 seulement (#800) : la multiplication de deux entiers « avec de plus
   grands nombres ». Leçon DISTINCTE plutôt que plage CE2 élargie (règle de
   docs/architecture/core.md) : la leçon CE2 reste l'appoint, inchangée. Calibrage arrêté
   par le mainteneur (critère 2 de l'issue) — voir `multiplicationCm1Gen`.
   ============================================================ */
import type { Exercise, ExerciseType } from '../../core/exercise';
import type { SchoolLevel } from '../../core/catalog';
import type { LessonInput } from '../_shared';
import { rnd, choice } from '../../core/utils';

interface PosedGen {
	op: '+' | '-' | 'x';
	a: number;
	b: number;
	variante?: 'cm1';
}

/* Une leçon posée : le descripteur commun, plus ses niveaux (absents = CE2). */
export interface PoseeLessonInput extends LessonInput {
	levels?: SchoolLevel[];
}

/* Multiplicateurs à 2 chiffres « doux » (chiffres ≤ 5 ou contenant un 1) :
   la difficulté porte sur le décalage et l'addition finale, pas sur des
   retenues internes lourdes. */
const MULT2 = [12, 13, 14, 15, 21, 23, 24, 25, 31, 32, 41, 51];

function additionGen(): PosedGen {
	return { op: '+', a: rnd(10, 999), b: rnd(10, 999) };
}
function soustractionGen(): PosedGen {
	const a = rnd(20, 999);
	const b = rnd(10, a); // a ≥ b → résultat ≥ 0 (jamais de négatif au CE2)
	return { op: '-', a, b };
}
function multiplicationGen(): PosedGen {
	// ~60 % par un chiffre (multiplicande 2-3 chiffres), ~40 % par deux chiffres.
	if (rnd(1, 10) <= 6) return { op: 'x', a: rnd(12, 999), b: rnd(2, 9) };
	return { op: 'x', a: rnd(12, 99), b: choice(MULT2) };
}

/* ---------- Multiplication posée CM1 (#800) ----------
   Critère 2, sur 1 000 tirages (± 5 points) : multiplicateur à 1 chiffre 20 %, à 2 chiffres
   40 %, à 3 chiffres 40 % ; un 0 dans le multiplicateur (×30, ×804, ×250) dans au moins
   25 % des tirages ; aucun multiplicateur « doux » imposé ; multiplicande de 4 chiffres au
   plus. Le zéro est FORCÉ dans une part des tirages (un tirage libre n'en donnerait
   qu'environ 11 %) : 1 multiplicateur à 2 chiffres sur 4 est une dizaine entière, 1 à
   3 chiffres sur 2 a un 0 (aux unités ou aux dizaines, à parts égales). Attendu :
   0,4 × 0,25 + 0,4 × 0,5 = 30 %.
   Jamais 10, ni une centaine entière (100, 200…) : une seule ligne, sans calcul.
   Multiplicande : 3 ou 4 chiffres à parts égales, jamais une centaine entière (1 000 × 47
   n'a rien à calculer). Au pire, 9 999 × 999 : 25 cases à remplir, le seuil d'endurance
   (critère 14), que la méthode ne permet pas de dépasser dans ces bornes.
   307 × 205 est l'exemple déroulé par l'étayage : jamais tiré (règle #490). */
const CHIFFRE_NON_NUL = (): number => rnd(1, 9);

function multiplicateurCm1(): number {
	const tirage = rnd(1, 10);
	if (tirage <= 2) return rnd(2, 9);
	if (tirage <= 6) {
		// Deux chiffres : une dizaine entière (×30) une fois sur quatre, sinon deux chiffres
		// non nuls (11 à 99, jamais 10).
		if (rnd(1, 4) === 1) return 10 * rnd(2, 9);
		return 10 * CHIFFRE_NON_NUL() + CHIFFRE_NON_NUL();
	}
	// Trois chiffres : un 0 une fois sur deux, aux dizaines (×804) ou aux unités (×250).
	const centaines = CHIFFRE_NON_NUL();
	if (rnd(1, 2) === 1) {
		return rnd(1, 2) === 1
			? 100 * centaines + CHIFFRE_NON_NUL()
			: 100 * centaines + 10 * CHIFFRE_NON_NUL();
	}
	return 100 * centaines + 10 * CHIFFRE_NON_NUL() + CHIFFRE_NON_NUL();
}

function multiplicandeCm1(): number {
	for (;;) {
		const a = rnd(1, 2) === 1 ? rnd(100, 999) : rnd(1000, 9999);
		if (a % 100 !== 0) return a;
	}
}

/** Exemple déroulé par l'étayage de la leçon CM1 : jamais tiré par le générateur. */
export const EXEMPLE_MULTIPLICATION_CM1 = { op: 'x', a: 307, b: 205, variante: 'cm1' } as const;

function multiplicationCm1Gen(): PosedGen {
	for (;;) {
		const a = multiplicandeCm1();
		const b = multiplicateurCm1();
		if (a === EXEMPLE_MULTIPLICATION_CM1.a && b === EXEMPLE_MULTIPLICATION_CM1.b) continue;
		return { op: 'x', a, b, variante: 'cm1' };
	}
}

function posedType(gen: () => PosedGen, consigne: string): ExerciseType {
	return {
		// Format posé (#97) : classé sans appeler generate() (#348), exclu du sprint.
		exerciseKind: 'posed',
		// Consigne d'action (#265) : la grille posée n'a pas d'énoncé textuel ; sans elle,
		// l'enfant (surtout en révision) ne voyait que le libellé de leçon, jamais « quoi faire ».
		consigne,
		generate(): Exercise {
			const { op, a, b, variante } = gen();
			return { type: 'posed', op, a, b, ...(variante ? { variante } : {}) };
		},
		// Non utilisé (correction cellule par cellule via verify) ; repli cohérent.
		check(exercise: Exercise, input: string): boolean {
			if (exercise.type !== 'posed') return false;
			const { op, a, b } = exercise;
			const r = op === '+' ? a + b : op === '-' ? a - b : a * b;
			return Number(input.trim()) === r;
		},
	};
}

/* ---------- Étayage de la notion (#490) ----------
   Ces trois leçons sont le PILOTE de l'étayage : leur méthode est mécanique, donc la
   résolution est CALCULÉE (core/etayage-posee.ts) au lieu d'être rédigée cas par cas.
   Ne reste ici que ce qui ne se calcule pas :

   - `regle` : l'idée-force en UNE phrase, affichée en permanence pendant le déroulé —
     la seule chose qu'un enfant à faible mémoire de travail emporte d'un écran au
     suivant, et elle redonne le SENS (valeur de position) avant la mécanique. Elle ne
     nomme AUCUNE unité de position : restant sous les yeux à toutes les colonnes, une
     règle qui dirait « tu retiens les dizaines » contredirait la narration dès la
     deuxième colonne (« je retiens 1 pour les centaines ») ;
   - `exemple` : l'opération déroulée quand l'enfant n'en a pas sous les yeux (panneau
     d'avant-série). FIXE et choisie, jamais tirée au hasard : un tirage donnerait
     tantôt un cas sans retenue qui ne montre rien, tantôt le pire cas au pire moment
     (avis `pedagogue-primaire`, même parti pris que l'exemple figé de l'aide au
     tableau de conversion). Chacune montre proprement UNE fois le mécanisme qui coince,
     sans être un piège : deux retenues franches, deux emprunts nets, un déroulé complet
     à deux produits partiels.

   ⚠ Dépendance implicite au calibrage ci-dessus : l'étayage ne tient en une passe
   suivable que parce que les opérandes sont bornés (3 chiffres, et multiplicande ≤ 2
   chiffres quand le multiplicateur en a 2). C'est pourquoi la multiplication CM1 (#800)
   est une leçon à part : son exemple FIXE (307 × 205) tient pile dans le plafond de pas
   (`PAS_MAX`), mais une opération ratée de 4 chiffres × 3 chiffres le dépasse — le panneau
   déroule alors l'exemple de la leçon au lieu de l'opération ratée (cf.
   `exemplePoseeRejouable`, ui/etayage-panneau.ts). */
export const POSEE_LESSONS: PoseeLessonInput[] = [
	{
		id: 'calc-addition-posee',
		label: "L'addition posée",
		motsCles: ['plus', 'en colonne', 'retenue'],
		exerciseType: posedType(additionGen, "Pose l'addition et calcule."),
		etayage: [
			{
				contenu: {
					titre: "L'addition posée, pas à pas",
					regle:
						'Dans une colonne, si le total dépasse 9, tu écris seulement son ' +
						"dernier chiffre et tu retiens 1 pour la colonne d'à côté.",
					exemple: { moteur: 'posee', spec: { op: '+', a: 347, b: 285 } },
				},
			},
		],
	},
	{
		id: 'calc-soustraction-posee',
		label: 'La soustraction posée',
		motsCles: ['moins', 'en colonne', 'retenue', 'emprunt'],
		exerciseType: posedType(soustractionGen, 'Pose la soustraction et calcule.'),
		etayage: [
			{
				contenu: {
					titre: 'La soustraction posée, pas à pas',
					regle:
						"Si le chiffre du haut est trop petit, tu empruntes 10 à la colonne d'à " +
						'côté : il faudra lui rendre 1.',
					exemple: { moteur: 'posee', spec: { op: '-', a: 452, b: 178 } },
				},
			},
		],
	},
	{
		id: 'calc-multiplication-posee',
		label: 'La multiplication posée',
		motsCles: ['fois', 'en colonne', 'retenue'],
		exerciseType: posedType(multiplicationGen, 'Pose la multiplication et calcule.'),
		etayage: [
			{
				contenu: {
					titre: 'La multiplication posée, pas à pas',
					regle:
						'Tu multiplies chaque chiffre en partant des unités ; par un nombre à ' +
						'deux chiffres, tu fais deux lignes, puis tu les additionnes.',
					exemple: { moteur: 'posee', spec: { op: 'x', a: 47, b: 26 } },
				},
			},
		],
	},
	{
		id: 'calc-multiplication-posee-cm1',
		label: 'La multiplication posée : grands nombres',
		levels: ['cm1'],
		motsCles: ['fois', 'en colonne', 'retenue', 'décalage', 'grands nombres'],
		// Même consigne qu'au CE2 : elle ne souffle pas les zéros du décalage.
		exerciseType: posedType(multiplicationCm1Gen, 'Pose la multiplication et calcule.'),
		etayage: [
			{
				contenu: {
					titre: 'La multiplication posée, pas à pas',
					// Proposée par le pédagogue (#800) : le saut du 0 est LA difficulté de la leçon.
					regle:
						'Tu fais une ligne par chiffre du multiplicateur, en partant des unités. ' +
						"Si ce chiffre est 0, tu n'écris pas de ligne : tu décales la suivante d'un rang de plus.",
					exemple: { moteur: 'posee', spec: { ...EXEMPLE_MULTIPLICATION_CM1 } },
				},
			},
		],
	},
];
