/* ============================================================
   « Le hasard et les chances » (#760, CM1) : probabilités en QCM.
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   Trois sortes d'items, sur une seule épreuve (un dé, une pièce, un sac de jetons tiré
   sans regarder, une roue de couleurs), jamais de probabilité chiffrée (critère 12) :
   - ISSUES : « Quelles sont toutes les issues possibles ? », quatre listes (la juste, une
     qui oublie l'issue la plus rare, une qui ajoute une issue impossible, une qui écrit
     une entrée par jeton) ; trois pour le dé ;
   - CLASSEMENT : un événement à placer sur l'échelle « Impossible … Certain », les cinq
     étiquettes dans l'ordre de l'échelle ;
   - COMPARAISON : deux événements possibles de la même épreuve, « le plus probable » ou
     « Les deux ont autant de chances. ».

   La réponse est CALCULÉE en entiers à partir de la composition (cas favorables contre
   cas possibles), jamais recopiée : une entrée de banque ne peut pas porter une clé fausse.
   Les textes (préambules, événements, explications) sont ceux validés par le
   pedagogue-primaire le 31/12/2026, et la banque n'en contient pas d'autres.

   Séries (`tirerSerieProba`) : proportions 2/5/3 (issues, classement, comparaison) au
   plus fort reste ; étiquettes de classement équilibrées ; dès deux classements, un
   « piège » (deux issues inégales, « une chance sur deux » est faux), sur la case
   « Probable » ou « Peu probable » tirée par `r` ; chaque case « Une chance sur deux »
   tombe une fois sur deux sur un cas à deux issues égales (pièce, sac, roue à moitiés),
   une fois sur deux sur un autre cas (dé pair, sac à trois couleurs…) : l'équiprobable
   est une garantie de LEÇON, pas de série (correction A1 du 31/12) ; les questions
   d'issues varient la sorte d'épreuve (dé, sac, roue) ; environ une comparaison sur
   trois à égalité, au moins une. Tout l'aléa passe par `r`.

   Typographie des questions (correction A6) : espace insécable avant « : ; ? ! » et à
   l'intérieur des guillemets, posée une seule fois par `insecables` : sur papier, le
   « : » de « Événement : « … » » partait seul en début de ligne.
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import { renderFigure, couleurPart, partageRoue, type CouleurRoue } from '../../core/figures';
import { COULEURS_ROUE } from '../../core/figures';
import { indice, piocher, randFloat, repartirAuPlusFort, sample } from '../../core/utils';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';
import type { LessonInput } from '../_shared';

type Qcm = Extract<Exercise, { type: 'qcm' }>;

/* ---------- Types ---------- */

export type Couleur = CouleurRoue;

export type ExperienceProba =
	| { kind: 'de' }
	| { kind: 'piece' }
	| { kind: 'sac'; jetons: [Couleur, number][] }
	/** Roue : parts égales groupées par couleur, ou 2 parts inégales (`petite` = angle de
	 *  la petite part `parts[1]`, de 60 à 90°). */
	| { kind: 'roue'; parts: Couleur[]; petite?: number };

/** Un événement : son texte affiché et les issues qui le réalisent. */
export interface EvenementProba {
	texte: string;
	issues: string[];
}

export type Etiquette =
	'Impossible' | 'Peu probable' | 'Une chance sur deux' | 'Probable' | 'Certain';

export type ItemProba =
	| { sorte: 'issues'; experience: ExperienceProba }
	| {
			sorte: 'classement';
			experience: ExperienceProba;
			evenement: EvenementProba;
			explication: string;
	  }
	| {
			sorte: 'comparaison';
			experience: ExperienceProba;
			a: EvenementProba;
			b: EvenementProba;
			explication: string;
	  };

export type EntreeClassement = Omit<Extract<ItemProba, { sorte: 'classement' }>, 'sorte'>;
export type EntreeComparaison = Omit<Extract<ItemProba, { sorte: 'comparaison' }>, 'sorte'>;

/* ---------- Textes fixés ---------- */

/** L'échelle, dans son ordre : c'est aussi l'ordre des choix, jamais mélangé. */
export const ETIQUETTES: readonly Etiquette[] = [
	'Impossible',
	'Peu probable',
	'Une chance sur deux',
	'Probable',
	'Certain',
];
export const EGALITE = 'Les deux ont autant de chances.';
export const QUESTION_ISSUES = 'Quelles sont toutes les issues possibles ?';
export const QUESTION_COMPARAISON = 'Quel événement est le plus probable ?';
export const QUESTION_CLASSEMENT = 'Que peut-on dire de cet événement ?';
export const CONSIGNE_PROBA = "Lis bien l'expérience, puis choisis ta réponse.";
export const CONSIGNE_PROBA_IMPRIMEE = "Lis bien l'expérience, puis coche la bonne réponse.";
const EXPLICATION_ISSUES_DE =
	"Le dé a 6 faces : on peut obtenir 1, 2, 3, 4, 5 ou 6. Il n'y a pas de face 0.";
/** Séparateur des listes d'issues : insécable AVANT le « ; » (aucune ligne ne commence
 *  par un « ; »), espace ordinaire après (la liste reste sécable). */
const SEP = '\u00a0; ';
const NBSP = '\u00a0';

/** Espace insécable avant « : ; ? ! » et « » », après « « » (correction A6). Appliquée à
 *  la question ENTIÈRE, préambule compris (« partagée en 4 parts égales : … »), mais pas
 *  à `partageRoue`, qui sert aussi la description lue de la figure. */
function insecables(s: string): string {
	return s.replace(/ ([:;?!»])/g, `${NBSP}$1`).replace(/« /g, `«${NBSP}`);
}
const FACES = ['1', '2', '3', '4', '5', '6'];

/* ---------- Composition et chances ---------- */

/** Issues de l'expérience avec leur poids (faces, côtés, jetons, parts ; roue inégale :
 *  angle de chaque part), dans l'ordre d'écriture. */
export function poidsDe(exp: ExperienceProba): [string, number][] {
	switch (exp.kind) {
		case 'de':
			return FACES.map((f) => [f, 1]);
		case 'piece':
			return [
				['pile', 1],
				['face', 1],
			];
		case 'sac':
			return exp.jetons.map(([c, n]) => [c, n]);
		case 'roue': {
			if (exp.petite !== undefined && exp.parts.length === 2)
				return [
					[exp.parts[0], 360 - exp.petite],
					[exp.parts[1], exp.petite],
				];
			const n = new Map<string, number>();
			for (const c of exp.parts) n.set(c, (n.get(c) ?? 0) + 1);
			return [...n];
		}
	}
}

export function issuesDe(exp: ExperienceProba): string[] {
	return poidsDe(exp).map(([i]) => i);
}

/** Cas favorables `f` et cas possibles `t`, en entiers. */
export function chances(exp: ExperienceProba, issues: readonly string[]): { f: number; t: number } {
	let f = 0;
	let t = 0;
	for (const [i, p] of poidsDe(exp)) {
		t += p;
		if (issues.includes(i)) f += p;
	}
	return { f, t };
}

/** Étiquette d'un événement (précision du 31/12) : 0 ; au plus un quart ; une demie ; au
 *  moins trois quarts sans être 1 ; 1. `null` pour tout le reste, NON CLASSABLE (une
 *  chance sur trois n'est ni « peu probable » ni « une chance sur deux ») : ces cas-là ne
 *  servent qu'à la comparaison. */
export function etiquetteDe(f: number, t: number): Etiquette | null {
	if (f === 0) return 'Impossible';
	if (f === t) return 'Certain';
	if (2 * f === t) return 'Une chance sur deux';
	if (4 * f <= t) return 'Peu probable';
	if (4 * f >= 3 * t) return 'Probable';
	return null;
}

function etiquetteEntree(e: EntreeClassement): Etiquette {
	const { f, t } = chances(e.experience, e.evenement.issues);
	const et = etiquetteDe(f, t);
	if (!et) throw new Error(`événement non classable : « ${e.evenement.texte} »`);
	return et;
}

/** Deux issues, l'événement en est une. */
function deuxIssues(e: EntreeClassement): boolean {
	const p = poidsDe(e.experience);
	return (
		p.length === 2 &&
		e.evenement.issues.length === 1 &&
		p.some(([i]) => i === e.evenement.issues[0])
	);
}
/** Piège (critère 8) : deux issues de poids DIFFÉRENTS, « une chance sur deux » est faux. */
export function estPiege(e: EntreeClassement): boolean {
	const p = poidsDe(e.experience);
	return deuxIssues(e) && p[0][1] !== p[1][1];
}
/** Équiprobable (critère 8) : deux issues de même poids, « une chance sur deux » est juste. */
export function estEquiprobable(e: EntreeClassement): boolean {
	const p = poidsDe(e.experience);
	return deuxIssues(e) && p[0][1] === p[1][1];
}

/* ---------- Textes générés ---------- */

/** « 3 jetons rouges et 1 jeton bleu » ; « 4 jetons rouges, 2 jetons bleus et 2 jetons
 *  verts ». */
function compositionSac(jetons: readonly [Couleur, number][]): string {
	const morceaux = jetons.map(([c, n]) => (n > 1 ? `${n} jetons ${c}s` : `${n} jeton ${c}`));
	return enumerer(morceaux, 'et');
}

/** « a », « a et b », « a, b et c » (ou « ou »). */
function enumerer(mots: readonly string[], lien: 'et' | 'ou'): string {
	if (mots.length < 2) return mots.join('');
	return `${mots.slice(0, -1).join(', ')} ${lien} ${mots[mots.length - 1]}`;
}

export function preambule(exp: ExperienceProba): string {
	switch (exp.kind) {
		case 'de':
			return 'On lance un dé. Ses 6 faces sont numérotées de 1 à 6.';
		case 'piece':
			return 'On lance une pièce. Elle tombe sur pile ou sur face.';
		case 'sac':
			return `Un sac contient ${compositionSac(exp.jetons)}. On tire un jeton sans regarder.`;
		case 'roue':
			return `La roue est ${partageRoue(exp.parts, exp.petite)} On fait tourner la roue et on note la couleur où elle s'arrête.`;
	}
}

function figureDe(exp: ExperienceProba): Pick<Qcm, 'figure'> {
	if (exp.kind !== 'roue') return {};
	return {
		figure: renderFigure(
			exp.petite === undefined
				? { kind: 'roue', parts: exp.parts }
				: { kind: 'roue', parts: exp.parts, petite: exp.petite },
		),
	};
}

/** Les listes proposées pour « toutes les issues » : la juste d'abord, puis les
 *  distracteurs (de vraies listes, jamais une faute d'orthographe). Dé : trois listes
 *  (celle qui oublie le 6, celle qui ajoute le 0) ; sac et roue : quatre. */
export function choixIssues(exp: ExperienceProba): { juste: string; distracteurs: string[] } {
	const poids = poidsDe(exp);
	const issues = poids.map(([i]) => i);
	const liste = (l: readonly string[]): string => l.join(SEP);
	if (exp.kind === 'de')
		return {
			juste: liste(issues),
			distracteurs: [liste(issues.slice(0, -1)), liste(['0', ...issues])],
		};
	// Issue la plus rare (à égalité, la dernière écrite) : celle qu'on oublie en regardant
	// le sac ou la roue.
	const min = Math.min(...poids.map(([, p]) => p));
	let rare = -1;
	poids.forEach(([, p], i) => {
		if (p === min) rare = i;
	});
	const absente = COULEURS_ROUE.find((c) => !issues.includes(c));
	if (!absente) throw new Error('issues : toutes les couleurs servent, aucune à ajouter');
	return {
		juste: liste(issues),
		distracteurs: [
			liste(issues.filter((_, i) => i !== rare)),
			liste([...issues, absente]),
			liste(poids.flatMap(([i, p]) => Array.from({ length: p }, () => i))),
		],
	};
}

/* ---------- Exercice ---------- */

const COMMUN = { type: 'qcm', consigne: CONSIGNE_PROBA, choicesEmpilees: true } as const;

/** L'exercice d'un item. `r` ne sert qu'à mélanger les listes d'une question d'issues :
 *  un classement ou une comparaison est entièrement fixé par son item. */
export function exerciceProba(item: ItemProba, r: () => number = randFloat): Qcm {
	const exp = item.experience;
	const pre = preambule(exp);
	if (item.sorte === 'issues') {
		const { juste, distracteurs } = choixIssues(exp);
		const fin =
			exp.kind === 'de'
				? `On note le nombre obtenu. ${QUESTION_ISSUES}`
				: exp.kind === 'sac'
					? `On note la couleur du jeton. ${QUESTION_ISSUES}`
					: QUESTION_ISSUES;
		const choix = [juste, ...distracteurs];
		return {
			...COMMUN,
			question: insecables(`${pre} ${fin}`),
			answer: juste,
			choices: sample(choix, choix.length, r),
			explication:
				exp.kind === 'de'
					? EXPLICATION_ISSUES_DE
					: `On note la couleur : on peut obtenir ${enumerer(issuesDe(exp), 'ou')}. Chaque issue s'écrit une seule fois.`,
			...figureDe(exp),
		};
	}
	if (item.sorte === 'classement')
		return {
			...COMMUN,
			question: insecables(`${pre} Événement : « ${item.evenement.texte} » ${QUESTION_CLASSEMENT}`),
			answer: etiquetteEntree(item),
			choices: [...ETIQUETTES],
			explication: item.explication,
			...figureDe(exp),
		};
	const A = chances(exp, item.a.issues);
	const B = chances(exp, item.b.issues);
	return {
		...COMMUN,
		question: insecables(`${pre} ${QUESTION_COMPARAISON}`),
		answer: A.f > B.f ? item.a.texte : B.f > A.f ? item.b.texte : EGALITE,
		choices: [item.a.texte, item.b.texte, EGALITE],
		explication: item.explication,
		...figureDe(exp),
	};
}

/* ============================================================
   Banque : le corpus validé (31/12/2026), et lui seul
   ============================================================ */

const DE: ExperienceProba = { kind: 'de' };
const PIECE: ExperienceProba = { kind: 'piece' };
const sac = (...jetons: [Couleur, number][]): ExperienceProba => ({ kind: 'sac', jetons });
const roue = (...parts: Couleur[]): ExperienceProba => ({ kind: 'roue', parts });
const roueInegale = (grande: Couleur, petite: Couleur, angle: number): ExperienceProba => ({
	kind: 'roue',
	parts: [grande, petite],
	petite: angle,
});

/* Événements du dé : le texte et ses faces sont produits ensemble, ils ne peuvent pas
   diverger. */
const faces = (garde: (f: number) => boolean): string[] => FACES.filter((f) => garde(Number(f)));
const obtient = (n: number): EvenementProba => ({
	texte: `On obtient ${n}.`,
	issues: faces((f) => f === n),
});
const PAIR: EvenementProba = {
	texte: 'On obtient un nombre pair.',
	issues: faces((f) => f % 2 === 0),
};
const IMPAIR: EvenementProba = {
	texte: 'On obtient un nombre impair.',
	issues: faces((f) => f % 2 === 1),
};
const plusGrand = (n: number): EvenementProba => ({
	texte: `On obtient un nombre plus grand que ${n}.`,
	issues: faces((f) => f > n),
});
const plusPetit = (n: number): EvenementProba => ({
	texte: `On obtient un nombre plus petit que ${n}.`,
	issues: faces((f) => f < n),
});
const autreQue = (n: number): EvenementProba => ({
	texte: `On obtient un autre nombre que ${n}.`,
	issues: faces((f) => f !== n),
});
const PILE: EvenementProba = { texte: 'On obtient pile.', issues: ['pile'] };
const FACE: EvenementProba = { texte: 'On obtient face.', issues: ['face'] };
const tire = (c: Couleur): EvenementProba => ({ texte: `On tire un jeton ${c}.`, issues: [c] });
const tireOu = (a: Couleur, b: Couleur): EvenementProba => ({
	texte: `On tire un jeton ${a} ou un jeton ${b}.`,
	issues: [a, b],
});
const arrete = (c: Couleur): EvenementProba => ({
	texte: `La roue s'arrête sur une part ${couleurPart(c)}.`,
	issues: [c],
});
const arreteOu = (a: Couleur, b: Couleur): EvenementProba => ({
	texte: `La roue s'arrête sur une part ${couleurPart(a)} ou sur une part ${couleurPart(b)}.`,
	issues: [a, b],
});

const SAC_3R1B = sac(['rouge', 3], ['bleu', 1]);
const SAC_2R2B = sac(['rouge', 2], ['bleu', 2]);
const SAC_1R7B = sac(['rouge', 1], ['bleu', 7]);
const SAC_5V = sac(['vert', 5]);
const SAC_4R2B2V = sac(['rouge', 4], ['bleu', 2], ['vert', 2]);
const SAC_6J1B1V = sac(['jaune', 6], ['bleu', 1], ['vert', 1]);
const SAC_5R1B = sac(['rouge', 5], ['bleu', 1]);
const SAC_3R2B = sac(['rouge', 3], ['bleu', 2]);
const SAC_2R3B = sac(['rouge', 2], ['bleu', 3]);
const SAC_1R5B = sac(['rouge', 1], ['bleu', 5]);
const ROUE_3R1B = roue('rouge', 'rouge', 'rouge', 'bleu');
const ROUE_4J2V2B = roue('jaune', 'jaune', 'jaune', 'jaune', 'vert', 'vert', 'bleu', 'bleu');

/** Roues à parts inégales : petite part de 60 à 90°, couleurs variées (le texte validé
 *  vaut pour toute paire). Une seule taille par paire de couleurs : deux roues de même
 *  texte et d'angles voisins seraient la même question pour l'enfant. */
const ROUES_INEGALES: ExperienceProba[] = [
	roueInegale('rouge', 'bleu', 72),
	roueInegale('vert', 'jaune', 60),
	roueInegale('bleu', 'rouge', 90),
	roueInegale('jaune', 'vert', 80),
];
/** Roues à deux moitiés (« Les 2 parts ont la même taille »). */
const ROUES_MOITIES: [Couleur, Couleur][] = [
	['rouge', 'bleu'],
	['vert', 'jaune'],
	['jaune', 'bleu'],
];

const peuProbableDe = (n: number): string =>
	`Le ${n} est sur 1 seule face, les 5 autres portent un autre nombre. C'est possible, mais peu probable.`;
const SAUF_LE_6 = "Toutes les faces sauf le 6 conviennent : c'est probable, mais pas certain.";
const PAIRES_IMPAIRES = '3 faces sont paires et 3 faces sont impaires : une chance sur deux.';

const cl = (
	experience: ExperienceProba,
	evenement: EvenementProba,
	explication: string,
): EntreeClassement => ({ experience, evenement, explication });

function classementsInegale(exp: ExperienceProba): EntreeClassement[] {
	if (exp.kind !== 'roue') return [];
	const [G, P] = exp.parts;
	return [
		cl(
			exp,
			arrete(G),
			`La part ${couleurPart(G)} est bien plus grande que la part ${couleurPart(P)} : ce n'est pas une chance sur deux. S'arrêter sur le ${G} est probable, mais pas certain.`,
		),
		cl(
			exp,
			arrete(P),
			`La part ${couleurPart(P)} est bien plus petite que la part ${couleurPart(G)} : ce n'est pas une chance sur deux. S'arrêter sur le ${P} est possible, mais peu probable.`,
		),
	];
}

export const BANQUE_CLASSEMENT: readonly EntreeClassement[] = [
	// Dé
	cl(DE, obtient(7), "Aucune face du dé ne porte le 7 : c'est impossible."),
	cl(DE, obtient(0), "Aucune face du dé ne porte le 0 : c'est impossible."),
	cl(DE, plusGrand(6), "Aucune face ne porte un nombre plus grand que 6 : c'est impossible."),
	cl(DE, obtient(6), peuProbableDe(6)),
	cl(DE, obtient(1), peuProbableDe(1)),
	cl(DE, obtient(4), peuProbableDe(4)),
	cl(DE, PAIR, PAIRES_IMPAIRES),
	cl(DE, IMPAIR, PAIRES_IMPAIRES),
	cl(
		DE,
		plusPetit(4),
		'1, 2 et 3 sont plus petits que 4, mais pas 4, 5 et 6 : une chance sur deux.',
	),
	cl(
		DE,
		plusGrand(3),
		'4, 5 et 6 sont plus grands que 3, mais pas 1, 2 et 3 : une chance sur deux.',
	),
	cl(
		DE,
		plusGrand(1),
		"Toutes les faces sauf le 1 conviennent : c'est probable, mais pas certain.",
	),
	cl(DE, plusPetit(6), SAUF_LE_6),
	cl(DE, autreQue(6), SAUF_LE_6),
	cl(
		DE,
		plusPetit(7),
		"Toutes les faces du dé portent un nombre plus petit que 7 : c'est certain.",
	),
	cl(
		DE,
		plusGrand(0),
		"Toutes les faces du dé portent un nombre plus grand que 0 : c'est certain.",
	),
	// Pièce
	cl(PIECE, PILE, 'La pièce a 2 côtés, pile et face : pile a une chance sur deux.'),
	cl(PIECE, FACE, 'La pièce a 2 côtés, pile et face : face a une chance sur deux.'),
	// Sacs
	cl(
		SAC_3R1B,
		tire('rouge'),
		"Il y a 3 jetons rouges et 1 seul bleu : ce n'est pas une chance sur deux. Tirer un rouge est probable, mais pas certain.",
	),
	cl(
		SAC_3R1B,
		tire('bleu'),
		"Il y a 1 seul jeton bleu et 3 rouges : ce n'est pas une chance sur deux. Tirer le bleu est possible, mais peu probable.",
	),
	cl(SAC_3R1B, tire('vert'), "Il n'y a aucun jeton vert dans le sac : c'est impossible."),
	cl(SAC_3R1B, tireOu('rouge', 'bleu'), "Tous les jetons sont rouges ou bleus : c'est certain."),
	cl(
		SAC_2R2B,
		tire('rouge'),
		'Il y a autant de jetons rouges que de jetons bleus : une chance sur deux.',
	),
	cl(SAC_2R2B, tire('jaune'), "Il n'y a aucun jeton jaune dans le sac : c'est impossible."),
	cl(
		SAC_1R7B,
		tire('rouge'),
		"Il y a 1 seul jeton rouge et 7 bleus : ce n'est pas une chance sur deux. Tirer le rouge est possible, mais peu probable.",
	),
	cl(
		SAC_1R7B,
		tire('bleu'),
		"Il y a 7 jetons bleus et 1 seul rouge : ce n'est pas une chance sur deux. Tirer un bleu est probable, mais pas certain.",
	),
	cl(SAC_5V, tire('vert'), "Tous les jetons sont verts : c'est certain."),
	cl(SAC_5V, tire('rouge'), "Il n'y a aucun jeton rouge dans le sac : c'est impossible."),
	cl(
		SAC_4R2B2V,
		tire('rouge'),
		"Il y a 4 jetons rouges et 4 jetons d'une autre couleur : une chance sur deux.",
	),
	cl(
		SAC_4R2B2V,
		tire('bleu'),
		"Il y a 2 jetons bleus et 6 jetons d'une autre couleur : c'est peu probable.",
	),
	// Un événement à « ou » n'est pas toujours certain (correction A3).
	cl(
		SAC_4R2B2V,
		tireOu('rouge', 'vert'),
		"Il y a 6 jetons rouges ou verts et 2 jetons bleus : c'est probable, mais pas certain.",
	),
	cl(
		SAC_6J1B1V,
		tire('jaune'),
		"Il y a 6 jetons jaunes et 2 jetons d'une autre couleur : c'est probable, mais pas certain.",
	),
	cl(
		SAC_6J1B1V,
		tire('vert'),
		"Il y a 1 jeton vert et 7 jetons d'une autre couleur : c'est peu probable.",
	),
	cl(
		SAC_6J1B1V,
		tireOu('bleu', 'vert'),
		"Il y a 2 jetons bleus ou verts et 6 jetons jaunes : c'est peu probable.",
	),
	// Roues
	cl(
		ROUE_3R1B,
		arrete('rouge'),
		"La roue a 3 parts rouges et 1 seule bleue : ce n'est pas une chance sur deux. C'est probable, mais pas certain.",
	),
	cl(
		ROUE_3R1B,
		arrete('bleu'),
		"La roue a 1 seule part bleue et 3 rouges : ce n'est pas une chance sur deux. C'est possible, mais peu probable.",
	),
	cl(ROUE_3R1B, arrete('vert'), "Il n'y a aucune part verte sur la roue : c'est impossible."),
	cl(
		ROUE_3R1B,
		arreteOu('rouge', 'bleu'),
		"Toutes les parts sont rouges ou bleues : c'est certain.",
	),
	cl(
		ROUE_4J2V2B,
		arrete('jaune'),
		"La roue a 4 parts jaunes et 4 parts d'une autre couleur : une chance sur deux.",
	),
	cl(
		ROUE_4J2V2B,
		arrete('vert'),
		"La roue a 2 parts vertes et 6 parts d'une autre couleur : c'est peu probable.",
	),
	...ROUES_INEGALES.flatMap(classementsInegale),
	...ROUES_MOITIES.flatMap(([a, b]) =>
		[a, b].map((c) =>
			cl(roue(a, b), arrete(c), 'Les 2 parts ont la même taille : une chance sur deux.'),
		),
	),
];

const cmp = (
	experience: ExperienceProba,
	a: EvenementProba,
	b: EvenementProba,
	explication: string,
): EntreeComparaison => ({ experience, a, b, explication });

const PLUS_ROUGES =
	'Il y a plus de jetons rouges que de jetons bleus : tirer un rouge est plus probable.';
const PLUS_BLEUS =
	'Il y a plus de jetons bleus que de jetons rouges : tirer un bleu est plus probable.';

function comparaisonInegale(exp: ExperienceProba): EntreeComparaison[] {
	if (exp.kind !== 'roue') return [];
	const [G, P] = exp.parts;
	return [
		cmp(
			exp,
			arrete(G),
			arrete(P),
			`La part ${couleurPart(G)} est plus grande que la part ${couleurPart(P)} : s'arrêter sur le ${G} est plus probable.`,
		),
	];
}

export const BANQUE_COMPARAISON: readonly EntreeComparaison[] = [
	// Égalités
	cmp(
		DE,
		obtient(6),
		obtient(1),
		'Le 6 et le 1 sont chacun sur une seule face : les deux ont autant de chances.',
	),
	cmp(
		DE,
		PAIR,
		IMPAIR,
		'Il y a 3 faces paires et 3 faces impaires : les deux ont autant de chances.',
	),
	cmp(
		DE,
		plusGrand(4),
		plusPetit(3),
		'5 et 6 font 2 faces, 1 et 2 font aussi 2 faces : les deux ont autant de chances.',
	),
	cmp(
		PIECE,
		PILE,
		FACE,
		'La pièce a un côté pile et un côté face : les deux ont autant de chances.',
	),
	cmp(
		SAC_2R2B,
		tire('rouge'),
		tire('bleu'),
		'Il y a autant de jetons rouges que de jetons bleus : les deux ont autant de chances.',
	),
	cmp(
		ROUE_4J2V2B,
		arrete('vert'),
		arrete('bleu'),
		'Il y a 2 parts vertes et 2 parts bleues : les deux ont autant de chances.',
	),
	// Un événement plus probable que l'autre
	cmp(
		DE,
		PAIR,
		obtient(6),
		'3 faces sont paires, 1 seule porte le 6 : obtenir un nombre pair est plus probable.',
	),
	cmp(
		DE,
		PAIR,
		plusGrand(4),
		'3 faces sont paires, 2 portent un nombre plus grand que 4 : obtenir un nombre pair est plus probable.',
	),
	// « Pair » perd aussi (correction A2).
	cmp(
		DE,
		plusGrand(2),
		PAIR,
		'3, 4, 5 et 6 font 4 faces, et il y a 3 faces paires : obtenir un nombre plus grand que 2 est plus probable.',
	),
	cmp(
		DE,
		IMPAIR,
		obtient(2),
		'3 faces sont impaires, 1 seule porte le 2 : obtenir un nombre impair est plus probable.',
	),
	cmp(SAC_3R1B, tire('rouge'), tire('bleu'), PLUS_ROUGES),
	cmp(SAC_5R1B, tire('rouge'), tire('bleu'), PLUS_ROUGES),
	cmp(SAC_3R2B, tire('rouge'), tire('bleu'), PLUS_ROUGES),
	// Le bleu gagne aussi (correction A4).
	cmp(SAC_1R7B, tire('rouge'), tire('bleu'), PLUS_BLEUS),
	cmp(SAC_2R3B, tire('rouge'), tire('bleu'), PLUS_BLEUS),
	cmp(SAC_1R5B, tire('rouge'), tire('bleu'), PLUS_BLEUS),
	cmp(SAC_4R2B2V, tire('rouge'), tire('bleu'), PLUS_ROUGES),
	cmp(
		SAC_6J1B1V,
		tire('jaune'),
		tire('vert'),
		'Il y a plus de jetons jaunes que de jetons verts : tirer un jaune est plus probable.',
	),
	cmp(
		ROUE_4J2V2B,
		arrete('jaune'),
		arrete('vert'),
		"Il y a plus de parts jaunes que de parts vertes : s'arrêter sur le jaune est plus probable.",
	),
	...ROUES_INEGALES.flatMap(comparaisonInegale),
];

/** Expériences des questions d'issues : celles du corpus, sauf la pièce (distracteurs trop
 *  faibles), le sac d'une seule couleur (l'oubli serait vide) et les roues à 2 parts (la
 *  liste « une entrée par part » y égale la juste). */
export const BANQUE_ISSUES: readonly ExperienceProba[] = [
	DE,
	SAC_3R1B,
	SAC_2R2B,
	SAC_1R7B,
	SAC_4R2B2V,
	SAC_6J1B1V,
	SAC_5R1B,
	SAC_3R2B,
	ROUE_3R1B,
	ROUE_4J2V2B,
];

const egaliteEntree = (e: EntreeComparaison): boolean =>
	chances(e.experience, e.a.issues).f === chances(e.experience, e.b.issues).f;
const EGALITES = BANQUE_COMPARAISON.filter(egaliteEntree);
const INEGALITES = BANQUE_COMPARAISON.filter((e) => !egaliteEntree(e));
const PAR_ETIQUETTE: Record<Etiquette, EntreeClassement[]> = {
	Impossible: [],
	'Peu probable': [],
	'Une chance sur deux': [],
	Probable: [],
	Certain: [],
};
for (const e of BANQUE_CLASSEMENT) PAR_ETIQUETTE[etiquetteEntree(e)].push(e);
/** Les deux familles de « Une chance sur deux » (correction A1) : deux issues égales
 *  (pièce, sac 2R2B, roues à moitiés), et les autres (dé pair, impair, plus petit que 4,
 *  plus grand que 3 ; sac 4R2B2V rouge ; roue 4J2V2B jaune). */
const DEMIES_EQUIPROBABLES = PAR_ETIQUETTE['Une chance sur deux'].filter(estEquiprobable);
const DEMIES_AUTRES = PAR_ETIQUETTE['Une chance sur deux'].filter((e) => !estEquiprobable(e));

/* ============================================================
   Tirages
   ============================================================ */

/** Poids d'une série, dans l'ordre de départage : classement, comparaison, issues. */
const POIDS_SERIE: readonly number[] = [5, 3, 2];

/** Répartition d'une série en issues / classements / comparaisons : proportions 2/5/3 au
 *  plus fort reste ; à reste égal, classement puis comparaison puis issues. */
export function planSerieProba(count: number): {
	issues: number;
	classement: number;
	comparaison: number;
} {
	const [classement, comparaison, issues] = repartirAuPlusFort(
		Math.max(0, Math.floor(count)),
		POIDS_SERIE,
	);
	return { classement, comparaison, issues };
}

/** Clé de VARIÉTÉ d'une expérience : deux entrées sur la même épreuve la partagent, et
 *  les roues inégales (ou à deux moitiés) n'en font qu'une, quelles que soient leurs
 *  couleurs. Sans ce regroupement, une série de 8 pouvait aligner trois roues de même
 *  structure (relu sur l'aperçu papier) : la banque en compte plusieurs couleurs. */
function cleExperience(exp: ExperienceProba): string {
	if (exp.kind === 'roue' && exp.parts.length === 2)
		return exp.petite === undefined ? 'roue-moities' : 'roue-inegale';
	return JSON.stringify(exp);
}

/** Clés de variété déjà servies par une entrée : son expérience, et sa sorte d'épreuve
 *  (dé, pièce, sac, roue). */
function marquerVue(vues: Set<string>, exp: ExperienceProba): void {
	vues.add(cleExperience(exp));
	vues.add(`sorte:${exp.kind}`);
}

/** Tire dans `pool` une entrée absente de `pris`, en préférant, dans l'ordre, une sorte
 *  d'épreuve pas encore servie (`vues`), puis une expérience pas encore servie, puis
 *  n'importe quelle entrée libre. Un indice de départ tiré par `r`, puis on avance : le
 *  tirage termine même avec un `r` constant. `undefined` si tout est pris. */
function tirerDistinct<T extends { experience: ExperienceProba }>(
	pool: readonly T[],
	pris: Set<T>,
	vues: Set<string>,
	r: () => number,
): T | undefined {
	if (!pool.length) return undefined;
	const depart = indice(r, pool.length);
	let autreExperience: T | undefined;
	let libre: T | undefined;
	for (let k = 0; k < pool.length; k++) {
		const e = pool[(depart + k) % pool.length];
		if (pris.has(e)) continue;
		const neuve = !vues.has(cleExperience(e.experience));
		if (neuve && !vues.has(`sorte:${e.experience.kind}`)) return e;
		if (neuve) autreExperience ??= e;
		libre ??= e;
	}
	return autreExperience ?? libre;
}

const PIEGE_OU_PAS: readonly Etiquette[] = ['Probable', 'Peu probable'];

/** Étiquettes des `k` classements d'une série : chacune ⌊k/5⌋ fois, plus un reste
 *  d'étiquettes DISTINCTES. Dès deux classements, le reste garantit « Une chance sur deux »
 *  (le pivot de l'échelle) et « Probable » ou « Peu probable » (la case du piège). */
function etiquettesSerie(k: number, r: () => number): Etiquette[] {
	const tours = Math.floor(k / 5);
	const m = k % 5;
	const out: Etiquette[] = [];
	for (let t = 0; t < tours; t++) out.push(...ETIQUETTES);
	if (tours === 0 && k >= 2) {
		const piege = piocher(r, PIEGE_OU_PAS);
		const autres = ETIQUETTES.filter((e) => e !== 'Une chance sur deux' && e !== piege);
		out.push('Une chance sur deux', piege, ...sample(autres, m - 2, r));
	} else out.push(...sample(ETIQUETTES, m, r));
	return out;
}

function tirerClassements(k: number, r: () => number): ItemProba[] {
	const etiquettes = etiquettesSerie(k, r);
	const pris = new Set<EntreeClassement>();
	const vues = new Set<string>();
	const choisies: EntreeClassement[] = [];
	const garder = (e: EntreeClassement | undefined): void => {
		if (!e) return;
		pris.add(e);
		marquerVue(vues, e.experience);
		choisies.push(e);
	};
	const restantes = [...etiquettes];
	// Le piège du critère 8 d'abord, son vivier est le plus étroit. Sa case est TIRÉE parmi
	// les « Probable » et « Peu probable » de la série (correction A7 : prendre la première
	// donnait toujours « Peu probable » dès cinq classements, ordre de l'échelle oblige).
	const casesPiege = restantes.flatMap((e, i) => (PIEGE_OU_PAS.includes(e) ? [i] : []));
	if (k >= 2 && casesPiege.length) {
		const [etPiege] = restantes.splice(casesPiege[indice(r, casesPiege.length)], 1);
		garder(tirerDistinct(PAR_ETIQUETTE[etPiege].filter(estPiege), pris, vues, r));
	}
	for (const et of restantes) {
		if (et !== 'Une chance sur deux') {
			garder(tirerDistinct(PAR_ETIQUETTE[et], pris, vues, r));
			continue;
		}
		// Une case sur deux à deux issues égales (correction A1) ; l'autre famille en repli
		// si la première est épuisée, pour ne jamais perdre l'item.
		const [vivier, repli] =
			r() < 0.5 ? [DEMIES_EQUIPROBABLES, DEMIES_AUTRES] : [DEMIES_AUTRES, DEMIES_EQUIPROBABLES];
		garder(tirerDistinct(vivier, pris, vues, r) ?? tirerDistinct(repli, pris, vues, r));
	}
	return choisies.map((e) => ({ sorte: 'classement', ...e }));
}

/** Ordre A/B tiré : l'enfant ne doit pas apprendre que « le premier » est le bon. */
function ordreTire(e: EntreeComparaison, r: () => number): ItemProba {
	return r() < 0.5
		? { sorte: 'comparaison', ...e }
		: { sorte: 'comparaison', ...e, a: e.b, b: e.a };
}

function tirerComparaisons(c: number, r: () => number): ItemProba[] {
	if (c <= 0) return [];
	const nbEgalites = Math.max(1, Math.round(c / 3));
	const pris = new Set<EntreeComparaison>();
	const vues = new Set<string>();
	const out: ItemProba[] = [];
	for (let i = 0; i < c; i++) {
		const e = tirerDistinct(i < nbEgalites ? EGALITES : INEGALITES, pris, vues, r);
		if (!e) continue;
		pris.add(e);
		marquerVue(vues, e.experience);
		out.push(ordreTire(e, r));
	}
	return out;
}

/** Questions d'issues : la sorte d'épreuve (dé, sac, roue) varie d'une question à l'autre,
 *  comme pour les autres sortes d'items (correction A8). */
function tirerIssues(n: number, r: () => number): ItemProba[] {
	const entrees = BANQUE_ISSUES.map((experience) => ({ experience }));
	const pris = new Set<{ experience: ExperienceProba }>();
	const vues = new Set<string>();
	const out: ItemProba[] = [];
	for (let i = 0; i < n; i++) {
		const e = tirerDistinct(entrees, pris, vues, r);
		if (!e) break;
		pris.add(e);
		marquerVue(vues, e.experience);
		out.push({ sorte: 'issues', experience: e.experience });
	}
	return out;
}

/** Une série de `count` items, mélangée par `r`, aux garanties décrites en tête. */
export function tirerSerieProba(count: number, r: () => number = randFloat): ItemProba[] {
	const plan = planSerieProba(count);
	const items = [
		...tirerIssues(plan.issues, r),
		...tirerClassements(plan.classement, r),
		...tirerComparaisons(plan.comparaison, r),
	];
	return sample(items, items.length, r);
}

/** Un item isolé (révision, repli) : sorte 20/50/30, étiquette de classement uniforme,
 *  égalité une comparaison sur trois. */
export function tirerItemProba(r: () => number = randFloat): ItemProba {
	const u = r();
	if (u < 0.2) return { sorte: 'issues', experience: piocher(r, BANQUE_ISSUES) };
	if (u < 0.7) {
		const et = piocher(r, ETIQUETTES);
		return { sorte: 'classement', ...piocher(r, PAR_ETIQUETTE[et]) };
	}
	const egalite = r() < 1 / 3;
	return ordreTire(piocher(r, egalite ? EGALITES : INEGALITES), r);
}

/* ---------- Fabrique d'ExerciseType ---------- */

const MODES: ModeOption[] = [MODE_QCM_POINT];

function probabilitesType(): ExerciseType {
	return {
		levels: ['cm1'],
		modes: MODES,
		consigne: CONSIGNE_PROBA,
		// Sur papier, un QCM reçoit d'office « Coche la bonne réponse. » : on garde l'appel à
		// lire l'expérience, c'est elle qui porte la réponse.
		consigneQcmImprimee: CONSIGNE_PROBA_IMPRIMEE,
		generate: (): Exercise => exerciceProba(tirerItemProba()),
		generateSession: (count: number): Exercise[] =>
			tirerSerieProba(count).map((it) => exerciceProba(it)),
		check: checkAnswer,
	};
}

/* ---------- Catalogue ---------- */

export const PROBABILITES_LESSONS: LessonInput[] = [
	{
		id: 'donnees-hasard',
		label: 'Le hasard et les chances',
		motsCles: [
			'hasard',
			'chance',
			'probable',
			'impossible',
			'certain',
			'dé',
			'pièce',
			'roue',
			'jetons',
		],
		exerciseType: probabilitesType(),
		etayage: [
			etayageRedige(
				"Les chances d'un événement",
				"Plus il y a de façons d'obtenir un événement, plus il a de chances d'arriver.",
				[
					'Cherche toutes les issues : tout ce qui peut arriver.',
					"Compte les jetons, les faces ou les parts qui donnent l'événement, puis tous les autres. Sur une roue aux parts inégales, regarde leur taille.",
					'Aucun : impossible. Tous : certain. Autant que les autres : une chance sur deux. Beaucoup moins : peu probable. Beaucoup plus : probable.',
				],
			),
		],
	},
];
