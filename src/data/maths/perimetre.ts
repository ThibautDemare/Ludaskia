/* ============================================================
   Grandeurs et mesures — Le périmètre (MES2, #99).
   Clientes du moteur de figures SVG (core/figures.ts). Trois leçons
   distinctes (avis pedagogue-primaire : 3 compétences différentes,
   cohérent avec la granularité « petites leçons ») :
   - `mes-perimetre-cotes` (prioritaire) : additionner les côtés d'une
     figure cotée (rectangle, triangle isocèle, figure en L) ;
   - `mes-perimetre-quadrillage` : compter les côtés de carreaux du
     contour d'une figure rectiligne sur quadrillage ;
   - `mes-perimetre-formule` (avancé) : déduire le périmètre d'un carré
     (4 × côté) ou d'un rectangle (longueur + largeur).
   Réponse NUMÉRIQUE ; l'unité « cm » est affichée par l'app (non saisie).
   Définition rappelée à chaque question (noyau invariable « le tour »).

   Calibrage pédagogique CE2 (avis pedagogue-primaire) :
   - côtés entiers 2–15 cm, périmètre total ≤ ~50 (addition mentale) ;
   - triangle ISOCÈLE dessiné à l'échelle (jamais une cote qui contredit
     le dessin), inégalité triangulaire garantie ;
   - figure en L = 6 côtés cohérents (générée depuis un rectangle évidé) ;
   - quadrillage : figure ≤ 6×6, périmètre 8–20 côtés ; on surligne le
     contour et on compte des CÔTÉS de carreaux (pas des cases → aire) ;
   - formules : carré côté 2–12, rectangle L≠l avec L+l ≤ 30.

   `mes-perimetre-cotes` au CM1 (#754) : la leçon est `calibrated` ; son générateur CM1
   (cinq familles, problème inverse, figures codées) vit dans perimetre-cm1.ts.
   ============================================================ */
import type { ConsigneFiche, Exercise, ExerciseType, GenerateOpts } from '../../core/exercise';
import { etayageRedige, type LessonInput } from '../_shared';
import { checkNumerique } from '../../core/check-helpers';
import { calibrated, consigneParNiveau } from '../../core/level-combinators';
import { renderFigure, boundaryEdges } from '../../core/figures';
import { rnd } from '../../core/utils';
import { cotesFactCm1 } from './perimetre-cm1';

// Noms du module CM1 que les tests importent depuis ce fichier (#754).
export { figureEnLDeSecours, libelleFigureCm1 } from './perimetre-cm1';

type Pt = [number, number];

/* ---------- Sous-objectif 1 : additionner les côtés cotés ---------- */

function rectangleCote(): { points: Pt[]; labels: string[]; perim: number } {
	const W = rnd(3, 12);
	let H = rnd(2, 9);
	if (W === H) H = H < 9 ? H + 1 : H - 1; // un vrai rectangle (pas un carré)
	const points: Pt[] = [
		[0, 0],
		[W, 0],
		[W, H],
		[0, H],
	];
	return { points, labels: [`${W}`, `${H}`, `${W}`, `${H}`], perim: 2 * (W + H) };
}

function triangleCote(): { points: Pt[]; labels: string[]; perim: number } {
	// Isocèle : base b, deux côtés égaux s (s > b/2 pour exister ; à l'échelle).
	for (;;) {
		const b = rnd(4, 12);
		const minS = Math.max(3, Math.floor(b / 2) + 1);
		const maxS = Math.floor((45 - b) / 2);
		if (maxS < minS) continue;
		const s = rnd(minS, maxS);
		const hgt = Math.sqrt(s * s - (b / 2) * (b / 2)); // hauteur (dessin à l'échelle)
		const points: Pt[] = [
			[0, 0],
			[b, 0],
			[b / 2, hgt],
		];
		return { points, labels: [`${b}`, `${s}`, `${s}`], perim: b + 2 * s };
	}
}

function figureEnL(): { points: Pt[]; labels: string[]; perim: number } {
	// Rectangle W×H évidé d'un coin (haut-droite) de cw×ch → 6 côtés cohérents.
	const W = rnd(5, 10);
	const H = rnd(4, 8);
	const cw = rnd(2, W - 2);
	const ch = rnd(2, H - 2);
	const points: Pt[] = [
		[0, 0],
		[W, 0],
		[W, H - ch],
		[W - cw, H - ch],
		[W - cw, H],
		[0, H],
	];
	const labels = [`${W}`, `${H - ch}`, `${cw}`, `${ch}`, `${W - cw}`, `${H}`];
	return { points, labels, perim: 2 * (W + H) }; // un L a le périmètre de son rectangle englobant
}

function cotesFact(): Exercise {
	const r = rnd(1, 100);
	const f = r <= 45 ? rectangleCote() : r <= 70 ? triangleCote() : figureEnL();
	return {
		type: 'text',
		question: "Le périmètre, c'est le tour : ajoute tous les côtés. @ cm",
		answer: String(f.perim),
		figure: renderFigure({ kind: 'polygoneCote', points: f.points, labels: f.labels }),
	};
}

/* ---------- Sous-objectif 2 : contour sur quadrillage ---------- */

function quadrillageFact(): Exercise {
	const a = rnd(2, 5);
	const b = rnd(2, 5);
	// ~45 % : on évide un coin (figure en L sur grille), sinon rectangle plein.
	const notch = rnd(1, 100) <= 45 && a >= 3 && b >= 3;
	const cw = notch ? rnd(1, a - 1) : 0;
	const ch = notch ? rnd(1, b - 1) : 0;
	const cells: Pt[] = [];
	for (let y = 0; y < b; y++) {
		for (let x = 0; x < a; x++) {
			if (notch && x >= a - cw && y < ch) continue; // coin haut-droite évidé
			cells.push([x + 1, y + 1]); // marge d'1 case autour de la figure
		}
	}
	const perim = boundaryEdges(cells).length;
	return {
		type: 'text',
		question: "Le périmètre, c'est le tour : compte les côtés de carreaux qui en font le tour. @",
		answer: String(perim),
		figure: renderFigure({ kind: 'quadrillage', cols: a + 2, rows: b + 2, cells }),
	};
}

/* ---------- Sous-objectif 3 : déduire d'une formule ---------- */

function formuleFact(): Exercise {
	if (rnd(0, 1) === 0) {
		// Carré : 4 × côté (un seul côté coté sur la figure).
		const c = rnd(2, 12);
		const points: Pt[] = [
			[0, 0],
			[c, 0],
			[c, c],
			[0, c],
		];
		return {
			type: 'text',
			question: `Le périmètre, c'est le tour. Ce carré a un côté de ${c} cm. Périmètre : @ cm`,
			answer: String(4 * c),
			figure: renderFigure({ kind: 'polygoneCote', points, labels: [`${c}`, '', '', ''] }),
		};
	}
	// Rectangle : longueur + largeur (seules 2 dimensions cotées → à déduire).
	let L = rnd(3, 15);
	let l = rnd(2, 12);
	if (L === l) l = l > 2 ? l - 1 : l + 1;
	if (l > L) [L, l] = [l, L];
	const points: Pt[] = [
		[0, 0],
		[L, 0],
		[L, l],
		[0, l],
	];
	return {
		type: 'text',
		question: `Le périmètre, c'est le tour. Ce rectangle mesure ${L} cm de long et ${l} cm de large. Périmètre : @ cm`,
		answer: String(2 * (L + l)),
		figure: renderFigure({ kind: 'polygoneCote', points, labels: [`${L}`, `${l}`, '', ''] }),
	};
}

/* ---------- Fabrique + descripteurs ---------- */

function perimetreType(genFact: () => Exercise, consigne: ConsigneFiche): ExerciseType {
	return {
		consigne, // #777, critère 4 : consigne de fiche, propre à la leçon
		generate(_opts?: GenerateOpts): Exercise {
			return genFact();
		},
		check: checkNumerique,
	};
}

export const PERIMETRE_LESSONS: LessonInput[] = [
	{
		id: 'mes-perimetre-cotes',
		// Libellé de base NEUTRE (contrat de `LessonDef.labelNiveau`) : juste aux deux niveaux,
		// pour les écrans sans niveau. Au CM1, la leçon fait aussi trouver un côté à partir du
		// périmètre (#754) : « Je calcule le périmètre » n'y dirait que la moitié de la tâche.
		label: 'Je calcule avec le périmètre',
		labelNiveau: {
			ce2: 'Je calcule le périmètre',
			cm1: 'Je calcule un périmètre ou une longueur',
		},
		motsCles: ['calculer', "tour d'une figure", 'addition des côtés', 'côté manquant'],
		exerciseType: calibrated<'ce2' | 'cm1'>({ ce2: 'ce2', cm1: 'cm1' }, (niveau) =>
			perimetreType(
				niveau === 'cm1' ? cotesFactCm1 : cotesFact,
				consigneParNiveau({
					ce2: 'Calcule le périmètre de la figure, en centimètres.',
					cm1: 'Trouve la longueur demandée, en centimètres.',
				}),
			),
		),
		// Les trois leçons de périmètre partagent la même idée-force (le TOUR) et diffèrent
		// par le geste : additionner les côtés notés, compter des côtés de carreaux, ou
		// utiliser la régularité du rectangle. Trois entrées distinctes, donc, et non une
		// entrée commune : c'est le geste qui échoue, pas la définition.
		etayage: [
			etayageRedige(
				'Le périmètre, le tour de la figure',
				"Le périmètre, c'est la longueur du tour : on additionne TOUS les côtés, sans en oublier ni en compter deux fois.",
				[
					'Choisis un côté pour commencer et fais le tour toujours dans le même sens.',
					'Note chaque longueur au passage, une par côté.',
					'Additionne-les toutes : 5 + 3 + 5 + 3 = 16 cm.',
				],
			),
			// CM1 (#754) : la tâche nouvelle est le problème inverse (périmètre donné, un côté
			// à trouver), que l'entrée CE2 ne montre pas. L'exemple est posé dès le premier pas.
			// Trois étapes au plus (gate de tests/etayage-redige.test.ts) : le rectangle y prend
			// la troisième, et l'aide sur les côtés sans mesure (côtés égaux codés, figure en L)
			// passe dans la règle.
			etayageRedige(
				'Le périmètre et le côté qui manque',
				"Le périmètre, c'est la somme de tous les côtés : quand on le connaît, on retrouve le côté qui manque. Un côté sans mesure se retrouve grâce aux côtés marqués pareil ou, avec des angles droits, aux petits côtés d'en face : mis bout à bout, ils sont aussi longs que le grand.",
				[
					'Exemple : une figure a 4 côtés et un périmètre de 20 cm. Trois côtés mesurent 6 cm, 5 cm et 4 cm.',
					"Additionne les côtés connus : 6 + 5 + 4 = 15 cm. Le côté qui manque, c'est ce qu'il reste : 20 - 15 = 5 cm.",
					'Pour un rectangle : enlève les deux longueurs du périmètre. Il reste les deux largeurs : partage en deux.',
				],
				'cm1',
			),
		],
	},
	{
		id: 'mes-perimetre-quadrillage',
		label: 'Le périmètre sur quadrillage',
		motsCles: ['carreaux', 'tour de la figure'],
		exerciseType: perimetreType(
			quadrillageFact,
			'Compte les côtés de carreaux sur le tour de la figure.',
		),
		etayage: [
			etayageRedige(
				'Le périmètre sur quadrillage',
				'On compte les CÔTÉS de carreaux du contour, pas les carreaux eux-mêmes.',
				[
					'Pose ton doigt sur un coin de la figure.',
					'Suis le contour et compte 1 pour chaque côté de carreau parcouru.',
					'Arrête-toi quand tu es revenu au point de départ.',
				],
			),
		],
	},
	{
		id: 'mes-perimetre-formule',
		label: 'Périmètre du carré et du rectangle',
		motsCles: ['formule', 'côtés', 'longueur', 'largeur'],
		exerciseType: perimetreType(
			formuleFact,
			'Calcule le périmètre du carré ou du rectangle, en centimètres.',
		),
		etayage: [
			etayageRedige(
				'Le périmètre du carré et du rectangle',
				'Dans un rectangle, les côtés sont égaux deux à deux : la longueur et la largeur suffisent.',
				[
					'Additionne une longueur et une largeur : 11 + 7 = 18.',
					'Double le résultat, car il y a deux fois chaque côté : 18 × 2 = 36 cm.',
					'Pour un carré, les 4 côtés sont égaux : côté × 4, donc 10 × 4 = 40 cm.',
				],
			),
		],
	},
];
