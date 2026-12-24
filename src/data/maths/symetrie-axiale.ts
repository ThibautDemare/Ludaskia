/* ============================================================
   Symétrie axiale — « Le miroir magique » (GEOM3, #201).
   Cliente du moteur de figures SVG (core/figures.ts). UNE leçon mêlant
   trois formats de question, tous en RECONNAISSANCE (attendu CE2 : on
   reconnaît un axe, on ne trace pas). Ratios validés (gamification-enfant) :
   - cœur (~60 %) : format 3 « quel est le vrai reflet ? » → désigner parmi
     trois images A/B/C (la réussite au hasard tombe à 1/3, le geste devient
     actif) ;
   - variété (~25 %) : format 2 « ce trait est-il un axe ? » → oui/non, avec
     le piège classique « la diagonale d'un rectangle n'est pas un axe » ;
   - amorce (~15 %) : format 1 « cette figure a-t-elle un axe ? » → oui/non.

   Distracteurs du format 3 (avis pedagogue-primaire) : une image « glissée »
   (translation, même sens) et une image « tournée » (demi-tour), à distinguer
   du reflet (retourné). Ce sont de VRAIES confusions à corriger, pas des pièges
   métriques invisibles. Explications toujours renvoyées au geste de pliage /
   au miroir (seul outil de vérification d'un CE2). Mono-mode QCM ; exclue du
   sprint chronométré (tâche visuo-spatiale, pas de course contre la montre).

   Au CM1 (#754, programme : « reconnaître si une figure a un ou plusieurs axes de
   symétrie ») : la leçon est `calibrated`, le CE2 garde son générateur tel quel. Aucun
   item du CE2 n'est repris (critère 2) : ni reflet, ni figure `symJuger`. Le CM1 pose
   deux formats sur des polygones dessinés exprès (`renderSymAxes`, core/figures) :
   - « combien d'axes ? » (65 %), choix 0 à 4 dans cet ordre, figures à 0 axe (25 %),
     1 axe (25 %), 2 axes (25 %), 3 axes (10 %) et 4 axes (15 %) ; jamais de cercle ni de
     figure à plus de 4 axes (critère 23) ;
   - « ce trait est-il un axe ? » (35 %), y compris sur la VRAIE diagonale du rectangle
     (non) et sur celle du losange (oui), critère 9.
   Les figures tournent : l'axe n'est pas toujours vertical. Les réponses se CALCULENT sur
   les sommets de la figure (`nombreAxesForme`, `traitEstAxe`), jamais sur une table. Les
   lettres et les étoiles, facultatives selon l'avis, ne sont pas reprises : le moteur ne
   les dessine pas en un seul polygone franc.
   ============================================================ */
import type { ChoiceView, Exercise, ExerciseType, ModeOption } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';
import type { LessonInput } from '../_shared';
import type {
	FormeAxes,
	SymAxis,
	SymMotif,
	SymShape,
	SymTransform,
	TraitAxes,
} from '../../core/figures';
import { nombreAxesForme, renderFigure, traitEstAxe } from '../../core/figures';
import { calibrated } from '../../core/level-combinators';
import { choice, rnd, sample } from '../../core/utils';
import { type SafeHtml } from '../../core/html';

const MODES: ModeOption[] = [MODE_QCM_POINT];

/* Axes de symétrie RÉELS de chaque figure (source de vérité des réponses).
   Le rectangle n'a que les médianes (v, h) — surtout PAS ses diagonales. */
const AXES: Record<SymShape, SymAxis[]> = {
	carre: ['v', 'h', 'd1', 'd2'],
	rectangle: ['v', 'h'],
	triangleIso: ['v'],
	losange: ['v', 'h'],
	papillon: ['v'],
	coeur: ['v'],
	lettreA: ['v'],
	lettreH: ['v', 'h'],
	lettreT: ['v'],
	triangleScalene: [],
	fanion: [],
	lettreF: [],
	lettreL: [],
};

interface Fait {
	base: string;
	answer: string;
	choices: string[];
	choicesView?: ChoiceView[]; // affichage riche des choix (figures-images du format 3)
	figure: SafeHtml;
	explication: string;
	parle: string;
}

/* ---------- Format 1 : amorce « a-t-elle un axe de symétrie ? » ---------- */

const F1_OUI: SymShape[] = [
	'carre',
	'rectangle',
	'triangleIso',
	'losange',
	'papillon',
	'coeur',
	'lettreA',
	'lettreH',
	'lettreT',
];
const F1_NON: SymShape[] = ['triangleScalene', 'fanion', 'lettreF', 'lettreL'];

function faitAmorce(): Fait {
	const oui = rnd(1, 100) <= 55;
	const shape = oui ? choice(F1_OUI) : choice(F1_NON);
	return {
		base: 'Cette figure a-t-elle un axe de symétrie ?',
		answer: oui ? 'Oui' : 'Non',
		choices: ['Oui', 'Non'],
		figure: renderFigure({ kind: 'symJuger', shape }),
		parle: 'Cette figure a-t-elle un axe de symétrie ? Réponds par oui ou par non.',
		explication: oui
			? "On peut la plier en deux moitiés qui se posent l'une sur l'autre : elle a bien un axe de symétrie."
			: "On ne peut pas la plier en deux moitiés identiques : elle n'a pas d'axe de symétrie.",
	};
}

/* ---------- Format 2 : « ce trait est-il un axe de symétrie ? » ---------- */

interface Pair {
	shape: SymShape;
	axis: SymAxis;
	trap?: boolean; // piège « diagonale du rectangle »
}

const F2_OUI: Pair[] = [
	{ shape: 'rectangle', axis: 'v' },
	{ shape: 'rectangle', axis: 'h' },
	{ shape: 'carre', axis: 'v' },
	{ shape: 'carre', axis: 'd1' },
	{ shape: 'triangleIso', axis: 'v' },
	{ shape: 'papillon', axis: 'v' },
	{ shape: 'lettreH', axis: 'h' },
	{ shape: 'losange', axis: 'v' },
];
const F2_NON: Pair[] = [
	{ shape: 'rectangle', axis: 'd1', trap: true },
	{ shape: 'rectangle', axis: 'd2', trap: true },
	{ shape: 'triangleIso', axis: 'h' },
	{ shape: 'lettreA', axis: 'h' },
	{ shape: 'losange', axis: 'd1' },
	{ shape: 'triangleIso', axis: 'd1' },
];

/** Source de vérité de la correction du format 2 : ce trait est-il un axe de
    symétrie de cette figure ? (Exporté pour être testé — notamment le piège
    « diagonale du rectangle » → false.) */
export function axeEstDeSymetrie(shape: SymShape, axis: SymAxis): boolean {
	return AXES[shape].includes(axis);
}

function faitAxe(): Fait {
	const pair = rnd(1, 100) <= 50 ? choice(F2_OUI) : choice(F2_NON);
	// La réponse dérive TOUJOURS des axes réels (les listes ne sont qu'un cadrage).
	const ok = axeEstDeSymetrie(pair.shape, pair.axis);
	const explication = ok
		? "En pliant sur ce trait, les deux moitiés se posent l'une sur l'autre : c'est bien un axe de symétrie."
		: pair.trap
			? "Si on plie le rectangle sur sa diagonale, les deux morceaux ne se posent pas l'un sur l'autre : ce n'est pas un axe de symétrie."
			: "Si on plie sur ce trait, les deux côtés ne se posent pas l'un sur l'autre : ce n'est pas un axe de symétrie.";
	return {
		base: 'Le trait en pointillé est-il un axe de symétrie ?',
		answer: ok ? 'Oui' : 'Non',
		choices: ['Oui', 'Non'],
		figure: renderFigure({ kind: 'symJuger', shape: pair.shape, axis: pair.axis }),
		parle: 'Le trait en pointillé est-il un axe de symétrie ? Réponds par oui ou par non.',
		explication,
	};
}

/* ---------- Format 3 : « quel est le vrai reflet ? » (cœur) ---------- */

// #286 : 5 motifs chiraux (× 2 axes) pour casser la répétition visuelle du format 3.
const MOTIFS: SymMotif[] = ['drapeau', 'botte', 'lettreF', 'poisson', 'chaussure'];
// Valeurs (clé de correction) ET libellés parlés des choix : positionnels et neutres
// (ne soufflent pas la réponse). Les images sont rendues dans `choicesView`.
const POSITIONS = ['la première image', 'la deuxième image', 'la troisième image'];

function faitReflet(): Fait {
	const motif = choice(MOTIFS);
	const axis = choice<'v' | 'h'>(['v', 'v', 'h']); // vertical un peu plus fréquent (plus facile)
	const transforms = sample<SymTransform>(['reflet', 'glisse', 'tourne'], 3);
	// Chaque choix est une SCÈNE cliquable (figure de départ + miroir + image), pour
	// que l'enfant VÉRIFIE le pliage au lieu d'imaginer le reflet (avis pédagogue).
	// La valeur reste positionnelle (correction + récapitulatif).
	const choicesView: ChoiceView[] = transforms.map((t, i) => ({
		html: renderFigure({ kind: 'symImage', motif, axis, t }),
		label: POSITIONS[i].charAt(0).toUpperCase() + POSITIONS[i].slice(1),
	}));
	// `'reflet'` est toujours présent (sample des trois transformations) → indexOf ≥ 0.
	const answer = POSITIONS[transforms.indexOf('reflet')];
	return {
		// Énoncé NEUTRE en modalité (#289) : pas de verbe tactile (« Touche ») — la
		// fiche imprimée doit pouvoir se cocher au crayon, et la question marche aussi
		// bien à l'écran (l'enfant désigne l'image) que sur papier.
		base: 'Quelle image montre le vrai reflet de la figure dans le miroir ?',
		answer,
		choices: POSITIONS.slice(),
		choicesView,
		figure: renderFigure({ kind: 'symMiroir', motif, axis }),
		parle:
			'Observe la figure et son miroir. Parmi les trois images, laquelle montre le vrai reflet de la figure dans le miroir ?',
		explication: `Le bon reflet est ${answer} : la figure y est retournée, comme dans un vrai miroir. Dans les autres, elle est seulement glissée (déplacée sans être retournée) ou tournée.`,
	};
}

/* ---------- CM1 (#754) : combien d'axes ? ce trait est-il un axe ? ---------- */

/* Formes par nombre d'axes (la réponse reste CALCULÉE sur la figure). */
const FORMES_PAR_AXES: Array<{ poids: number; formes: FormeAxes[] }> = [
	{ poids: 25, formes: ['parallelogramme', 'triangleQuelconque', 'triangleRectangle'] },
	{ poids: 25, formes: ['triangleIsocele', 'trapezeIsocele', 'cerfVolant'] },
	{ poids: 25, formes: ['rectangle', 'losange'] },
	{ poids: 10, formes: ['triangleEquilateral'] },
	{ poids: 15, formes: ['carre'] },
];

/* Rotations : souvent droite, parfois penchée (l'axe n'est pas toujours vertical). */
const ROTATIONS = [0, 0, 0, 20, 35, 50, 70, 90, 110, 135, 160];

/* Explication après la réponse, par forme : elle dit OÙ sont les axes, et pourquoi les
   diagonales du rectangle n'en sont pas. Le nombre cité est celui de la figure. */
const EXPLICATION_AXES: Record<FormeAxes, string> = {
	carre: '4 axes : les 2 diagonales et les 2 traits qui relient les milieux des côtés opposés.',
	rectangle:
		'2 axes : ils passent par le milieu des côtés opposés. Les diagonales ne sont pas des axes : en pliant dessus, les coins ne se superposent pas.',
	losange: '2 axes : ce sont les deux diagonales du losange.',
	triangleEquilateral: "3 axes : chacun part d'un sommet et passe par le milieu du côté opposé.",
	triangleIsocele:
		'1 axe : il part du sommet entre les deux côtés égaux et passe par le milieu du troisième côté.',
	trapezeIsocele: '1 axe : il passe par le milieu des deux côtés parallèles.',
	cerfVolant:
		"1 axe : c'est la diagonale qui relie les deux sommets où se rejoignent les côtés égaux.",
	parallelogramme:
		'Aucun axe : quelle que soit la façon de plier, les deux moitiés ne se superposent pas.',
	triangleQuelconque:
		'Aucun axe : ses trois côtés ont des longueurs différentes, aucun pli ne superpose les deux moitiés.',
	triangleRectangle:
		"Aucun axe : les deux côtés de l'angle droit n'ont pas la même longueur, aucun pli ne superpose les deux moitiés.",
};

const CHOIX_AXES = ['0', '1', '2', '3', '4'];

function tirerForme(): FormeAxes {
	let r = rnd(1, 100);
	for (const { poids, formes } of FORMES_PAR_AXES) {
		if (r <= poids) return choice(formes);
		r -= poids;
	}
	return 'carre';
}

function faitCombienAxes(): Fait {
	const forme = tirerForme();
	const n = nombreAxesForme(forme);
	return {
		base: "Combien d'axes de symétrie cette figure a-t-elle ?",
		answer: String(n),
		choices: CHOIX_AXES.slice(),
		figure: renderFigure({ kind: 'symAxes', forme, rotation: choice(ROTATIONS) }),
		parle: "Combien d'axes de symétrie cette figure a-t-elle ? Choisis un nombre entre 0 et 4.",
		explication: EXPLICATION_AXES[forme],
	};
}

/* Traits proposés au CM1. Les deux diagonales du rectangle (non) et du losange (oui) y
   sont, critère 9 ; les autres paires variant les figures et les réponses. */
interface TraitPropose {
	forme: FormeAxes;
	trait: TraitAxes;
}
const TRAITS_CM1: TraitPropose[] = [
	{ forme: 'rectangle', trait: 'diag02' },
	{ forme: 'rectangle', trait: 'diag13' },
	{ forme: 'rectangle', trait: 'milieux02' },
	{ forme: 'rectangle', trait: 'milieux13' },
	{ forme: 'losange', trait: 'diag02' },
	{ forme: 'losange', trait: 'diag13' },
	{ forme: 'losange', trait: 'milieux02' },
	{ forme: 'carre', trait: 'diag13' },
	{ forme: 'carre', trait: 'milieux02' },
	{ forme: 'parallelogramme', trait: 'diag02' },
	{ forme: 'parallelogramme', trait: 'milieux13' },
	{ forme: 'cerfVolant', trait: 'diag02' },
	{ forme: 'cerfVolant', trait: 'diag13' },
	{ forme: 'trapezeIsocele', trait: 'milieux02' },
	{ forme: 'trapezeIsocele', trait: 'diag02' },
	{ forme: 'triangleIsocele', trait: 'sommet2' },
	{ forme: 'triangleIsocele', trait: 'sommet0' },
	{ forme: 'triangleEquilateral', trait: 'sommet1' },
];

/* Explication d'un trait, par forme et selon la réponse. */
function explicationTrait(forme: FormeAxes, trait: TraitAxes, ok: boolean): string {
	const diagonale = trait === 'diag02' || trait === 'diag13';
	if (forme === 'rectangle' && diagonale)
		return "Non : la diagonale d'un rectangle n'est pas un axe. En pliant dessus, les coins ne se superposent pas.";
	if (forme === 'losange' && diagonale)
		return "Oui : les deux diagonales d'un losange sont ses axes de symétrie. En pliant dessus, les deux moitiés se superposent.";
	return ok
		? "Oui : en pliant sur ce trait, les deux moitiés se posent l'une sur l'autre."
		: "Non : en pliant sur ce trait, les deux moitiés ne se posent pas l'une sur l'autre.";
}

function faitTraitCm1(): Fait {
	// Une fois sur trois, une diagonale de rectangle ou de losange (critère 9).
	const pair =
		rnd(1, 3) === 1
			? choice(
					TRAITS_CM1.filter(
						(t) => t.trait.startsWith('diag') && (t.forme === 'rectangle' || t.forme === 'losange'),
					),
				)
			: choice(TRAITS_CM1);
	const ok = traitEstAxe(pair.forme, pair.trait);
	return {
		base: 'Le trait en pointillé est-il un axe de symétrie ?',
		answer: ok ? 'Oui' : 'Non',
		choices: ['Oui', 'Non'],
		figure: renderFigure({
			kind: 'symAxes',
			forme: pair.forme,
			rotation: choice(ROTATIONS),
			trait: pair.trait,
		}),
		parle: 'Le trait en pointillé est-il un axe de symétrie ? Réponds par oui ou par non.',
		explication: explicationTrait(pair.forme, pair.trait, ok),
	};
}

/* ---------- Type d'exercice ---------- */

function symetrieType(niveau: 'ce2' | 'cm1'): ExerciseType {
	return {
		modes: MODES,
		consigne: 'Observe la figure et réponds à la question sur la symétrie.', // #777, critère 4
		generate(): Exercise {
			const r = rnd(1, 100);
			const f =
				niveau === 'cm1'
					? r <= 65
						? faitCombienAxes()
						: faitTraitCm1()
					: r <= 15
						? faitAmorce()
						: r <= 40
							? faitAxe()
							: faitReflet();
			return {
				type: 'qcm',
				question: f.base,
				answer: f.answer,
				choices: f.choices,
				choicesView: f.choicesView,
				figure: f.figure,
				explication: f.explication,
				parle: f.parle,
			};
		},
		check: (exercise, input) => checkAnswer(exercise, input),
	};
}

/* ---------- Descripteur ---------- */

export interface SymetrieLessonDef extends LessonInput {
	excludeFromSprint?: boolean;
}

export const SYMETRIE_LESSONS: SymetrieLessonDef[] = [
	{
		id: 'geo-symetrie-axiale',
		label: 'Le miroir magique (symétrie)',
		// Au CM1 (#754), plus de reflet à reconnaître : on compte les axes d'une figure.
		labelNiveau: { ce2: 'Le miroir magique (symétrie)', cm1: 'Les axes de symétrie' },
		motsCles: ['axe de symétrie', 'symétrique', 'miroir', 'pliage', "nombre d'axes"],
		exerciseType: calibrated<'ce2' | 'cm1'>({ ce2: 'ce2', cm1: 'cm1' }, symetrieType),
		excludeFromSprint: true,
		// Les deux questions de la leçon (« est-ce un axe ? », « quel est le vrai reflet ? »)
		// se règlent avec la même méthode : la distance à l'axe, reportée de l'autre côté. Le
		// 3ᵉ pas donne le test du PLI, qui est le geste que fait la classe avec du calque —
		// et le seul contrôle qu'un enfant puisse faire seul sur écran, en imagination.
		etayage: [
			etayageRedige(
				'Le miroir de la symétrie',
				"Dans un miroir, l'image est retournée, et chaque point se retrouve à la même distance de l'axe, de l'autre côté.",
				[
					'Choisis un point bien reconnaissable de la figure, un coin par exemple.',
					"Compte sa distance à l'axe, puis reporte la même distance de l'autre côté.",
					"Imagine que tu plies la feuille sur l'axe : si tout se superpose, c'est bien symétrique.",
				],
			),
			// CM1 (#754) : compter les axes. L'exemple (la lettre H) est posé dès le premier
			// pas ; il n'est pas une figure de la leçon, pour ne souffler aucune réponse.
			etayageRedige(
				'Compter les axes de symétrie',
				'Un axe de symétrie partage la figure en deux moitiés qui se superposent quand on plie. Une figure peut en avoir un, plusieurs, ou aucun.',
				[
					"Exemple : la lettre H. Plie-la dans ta tête le long d'un trait vertical, au milieu : les deux moitiés se superposent.",
					'Essaie ensuite un trait horizontal au milieu, puis les deux diagonales : seul le trait horizontal marche aussi.',
					'Compte les plis qui marchent : la lettre H a 2 axes de symétrie.',
				],
				'cm1',
			),
		],
	},
];
