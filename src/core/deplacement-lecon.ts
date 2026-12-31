/* ============================================================
   Déplacements sur grille (#762) — LOGIQUE DE LA LEÇON.
   ------------------------------------------------------------
   Tout ce que la leçon ajoute au moteur pur (`core/deplacement.ts`) : noms de
   case, description UNIQUE de la grille (écrite et parlée, D10), consignes,
   erreurs de lecture simulées et diagnostic (critère 2), retours, correction
   unique `corrigerDeplacement` (servie à la leçon, à la révision, au parcours de
   bilan, au bilan partagé et à la séance partagée, D14), trajet en texte,
   annonces de composition, énoncés du journal et item de repli. La face papier vit
   dans `deplacement-papier.ts`.

   Pur : aucun accès au DOM, aucune journalisation (les hôtes journalisent avec
   `enonceJournal`, `donnee` et `attendue`).

   Casse des instructions (D18) : majuscule sur un bouton, une carte ou en tête
   d'une étape du trajet (`libelleInstruction`) ; minuscules dans une liste en
   cours de texte (`motInstruction`).
   ============================================================ */
import {
	estDeFamille,
	estVirage,
	issueVersCible,
	lettreColonne,
	memeCase,
	nomCase,
	simuler,
	tourner,
	type CaseGrille,
	type Direction,
	type EtatRobot,
	type FamilleInstructions,
	type Grille,
	type Instruction,
	type IssueCible,
} from './deplacement';
import type { ExerciceDeplacement, TacheDeplacement } from './exercise';
import { renderGrilleDeplacement, type TraceGrille } from './figures/grille-deplacement';
import { brut } from './html';
import type { Item } from './items';

/* Primitives de case : elles vivent dans le moteur, et restent servies d'ici. */
export { caseDepuisNom, nomCase } from './deplacement';

/* ---------- Exercices restreints à une nature ---------- */

export type TacheSuivre = Extract<TacheDeplacement, { nature: 'suivre' }>;
export type TacheProgrammer = Extract<TacheDeplacement, { nature: 'programmer' }>;
export type ExerciceSuivre = ExerciceDeplacement & { tache: TacheSuivre };
export type ExerciceProgrammer = ExerciceDeplacement & { tache: TacheProgrammer };

export function estSuivre(ex: ExerciceDeplacement): ex is ExerciceSuivre {
	return ex.tache.nature === 'suivre';
}
export function estProgrammer(ex: ExerciceDeplacement): ex is ExerciceProgrammer {
	return ex.tache.nature === 'programmer';
}

function natureInconnue(tache: never): never {
	throw new Error(`Nature de tâche inconnue : ${JSON.stringify(tache)}`);
}

/**
 * Aiguillage EXHAUSTIF sur la nature de la tâche (I3) : chaque appelant fournit les deux
 * branches, et une nature ajoutée à `TacheDeplacement` fait échouer le typecheck ici
 * (`never`) comme chez chaque appelant (branche manquante), au lieu d'un retour vide.
 */
export function selonNature<T>(
	ex: ExerciceDeplacement,
	branches: {
		suivre(ex: ExerciceSuivre): T;
		programmer(ex: ExerciceProgrammer): T;
	},
): T {
	const { tache } = ex;
	switch (tache.nature) {
		case 'suivre':
			return branches.suivre({ ...ex, tache });
		case 'programmer':
			return branches.programmer({ ...ex, tache });
		default:
			return natureInconnue(tache);
	}
}

/* ---------- Noms de case, instructions, sens ---------- */

/** « colonne B, ligne 5 » : la forme lue à voix haute (jamais « B5 », mal prononcé). */
export function nomCaseParle(c: CaseGrille): string {
	return `colonne ${lettreColonne(c.col)}, ligne ${c.lig + 1}`;
}

export function grilleDe(ex: ExerciceDeplacement): Grille {
	return { colonnes: ex.colonnes, lignes: ex.lignes, interdites: ex.interdites };
}

export function departDe(ex: ExerciceDeplacement): EtatRobot {
	return { case: ex.depart, orientation: ex.orientation };
}

const LIBELLES: Readonly<Record<Instruction, string>> = {
	haut: 'Haut',
	bas: 'Bas',
	gauche: 'Gauche',
	droite: 'Droite',
	avance: 'Avance',
	tourneGauche: 'Tourne à gauche',
	tourneDroite: 'Tourne à droite',
};

/** Libellé d'un bouton, d'une carte ou d'une tête d'étape : « Haut », « Tourne à gauche ». */
export function libelleInstruction(i: Instruction): string {
	return LIBELLES[i];
}

/** Mot d'une liste en cours de texte : « haut », « tourne à gauche ». */
export function motInstruction(i: Instruction): string {
	return LIBELLES[i].toLowerCase();
}

const SENS: Readonly<Record<Direction, string>> = {
	haut: 'vers le haut de la grille',
	bas: 'vers le bas de la grille',
	gauche: 'vers le côté gauche de la grille',
	droite: 'vers le côté droit de la grille',
};

/** Sens du robot, rapporté à la grille (jamais « devant » / « derrière », critère 13). */
export function sensDe(o: Direction): string {
	return SENS[o];
}

const majuscule = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
const listeMots = (suite: readonly Instruction[]): string => suite.map(motInstruction).join(', ');

/* ---------- Description unique de la grille (D10, D18) ---------- */

/** Cases interdites dans l'ordre de lecture : ligne par ligne, puis de gauche à droite. */
function interditesEnOrdre(ex: ExerciceDeplacement): CaseGrille[] {
	return [...ex.interdites].sort((a, b) => a.lig - b.lig || a.col - b.col);
}

/**
 * La description de la grille, deux rendus d'une même fonction : `ecrit` (nom de la figure,
 * énoncé du journal, texte du repli) et `parle` (lu à voix haute). L'orientation est toujours
 * dite (critère 11) ; l'étoile seulement en « programmer » ; jamais la case d'arrivée.
 */
export function decrireGrille(ex: ExerciceDeplacement, forme: 'ecrit' | 'parle' = 'ecrit'): string {
	const derniere = lettreColonne(ex.colonnes - 1);
	const interdites = interditesEnOrdre(ex);
	const phrases: string[] = [];
	if (forme === 'ecrit') {
		phrases.push(
			`Grille de ${ex.colonnes} colonnes (A à ${derniere}) et ${ex.lignes} lignes (1 à ${ex.lignes}, ligne 1 en haut).`,
			`Le robot part de la case ${nomCase(ex.depart)}, tourné ${sensDe(ex.orientation)}.`,
		);
		if (estProgrammer(ex)) phrases.push(`L'étoile est en ${nomCase(ex.tache.cible)}.`);
		if (interdites.length > 0)
			phrases.push(
				`${interdites.length > 1 ? 'Cases interdites' : 'Case interdite'} : ${interdites.map(nomCase).join(', ')}.`,
			);
	} else {
		phrases.push(
			`Grille de ${ex.colonnes} colonnes, de la lettre A à la lettre ${derniere}, et ${ex.lignes} lignes, de 1 à ${ex.lignes}, ligne 1 en haut.`,
			`Le robot part de la ${nomCaseParle(ex.depart)}, tourné ${sensDe(ex.orientation)}.`,
		);
		if (estProgrammer(ex)) phrases.push(`L'étoile est en ${nomCaseParle(ex.tache.cible)}.`);
		if (interdites.length > 0)
			phrases.push(
				`${interdites.length > 1 ? 'Cases interdites' : 'Case interdite'} : ${interdites.map(nomCaseParle).join(' ; ')}.`,
			);
	}
	return phrases.join(' ');
}

/** Texte lu : la description parlée, puis, en « suivre », une phrase par instruction. */
export function parleExercice(ex: ExerciceDeplacement): string {
	const description = decrireGrille(ex, 'parle');
	return selonNature(ex, {
		suivre: (e) => {
			const instructions = e.tache.suite
				.map((i, k) => `Instruction ${k + 1} : ${motInstruction(i)}.`)
				.join(' ');
			return `${description} ${instructions}`;
		},
		programmer: () => description,
	});
}

/** Ligne de départ visible au-dessus de la grille (D17.6). */
export function ligneDepart(ex: ExerciceDeplacement): string {
	const depart = `Le robot part de la case ${nomCase(ex.depart)}.`;
	return ex.famille === 'relative' ? `${depart} Il regarde ${sensDe(ex.orientation)}.` : depart;
}

/** Consigne d'écran, selon la nature de la tâche (D16). */
export function consigneEcran(ex: ExerciceDeplacement): string {
	return selonNature(ex, {
		suivre: () => CONSIGNE_SUIVRE,
		programmer: (e) =>
			`Programme le robot pour qu'il s'arrête sur l'étoile, avec ${e.tache.max} instructions au maximum. Il doit éviter les cases interdites et rester dans la grille.`,
	});
}

/** Consigne du geste « suivre » : aussi la consigne du type d'exercice (§ 5.2 du contrat). */
export const CONSIGNE_SUIVRE =
	"Suis les instructions dans l'ordre. Touche la case où le robot arrive.";

/** Aide affichée sous la palette (D18). */
export const AIDE_FAMILLE: Readonly<Record<FamilleInstructions, string>> = {
	absolue:
		"Chaque flèche fait avancer le robot d'une case : vers le haut, le bas, la gauche ou la droite de la grille.",
	relative:
		"« Avance » : le robot avance d'une case dans le sens de sa flèche. « Tourne » : il pivote sur place, sans changer de case.",
};

/* ---------- Erreurs de lecture simulées (critère 2) ---------- */

export type ErreurSuivre =
	| 'departCompte'
	| 'gaucheDroiteInversees'
	| 'rotationOubliee'
	| 'tourneAvance'
	| 'droiteCoteGrille'
	| 'instructionSautee';

/** Ordre du type : celui du diagnostic. */
const TOUTES_ERREURS: readonly ErreurSuivre[] = [
	'departCompte',
	'gaucheDroiteInversees',
	'rotationOubliee',
	'tourneAvance',
	'droiteCoteGrille',
	'instructionSautee',
];

/** Les erreurs que le tirage doit rendre ciblables (critère 2). */
export const ERREURS_VISEES: Readonly<Record<FamilleInstructions, readonly ErreurSuivre[]>> = {
	absolue: ['departCompte', 'gaucheDroiteInversees'],
	relative: ['departCompte', 'gaucheDroiteInversees', 'rotationOubliee'],
};

/** Erreurs qui ont un message ciblé (D17.7) ; les autres ne nomment jamais rien. */
const ERREURS_A_MESSAGE: readonly ErreurSuivre[] = [
	'departCompte',
	'gaucheDroiteInversees',
	'rotationOubliee',
	'tourneAvance',
];

const inverse = (i: Instruction): Instruction => {
	switch (i) {
		case 'gauche':
			return 'droite';
		case 'droite':
			return 'gauche';
		case 'tourneGauche':
			return 'tourneDroite';
		case 'tourneDroite':
			return 'tourneGauche';
		default:
			return i;
	}
};

/** Chaque série maximale d'instructions de déplacement identiques perd une instruction (D19.1) :
 *  en absolu, toute série de même direction ; en relatif, les « avance » consécutifs (virages gardés). */
function varianteDepartCompte(suite: readonly Instruction[]): Instruction[] {
	const out: Instruction[] = [];
	for (let k = 0; k < suite.length; k++) {
		const i = suite[k];
		const debutDeSerie = k === 0 || suite[k - 1] !== i;
		if (debutDeSerie && !estVirage(i)) continue;
		out.push(i);
	}
	return out;
}

/** Les pas de la variante convertis en flèches absolues : le robot « imaginé » par l'enfant
 *  pivote selon `virage`, et chaque « avance » part dans son sens à lui. Les virages ne
 *  bougent pas le robot : seules les flèches restent, ce qui donne les mêmes arrêts. */
function pasImagines(
	depart: Direction,
	suite: readonly Instruction[],
	virage: (orientation: Direction, i: 'tourneGauche' | 'tourneDroite') => Direction,
): Instruction[] {
	let o = depart;
	const out: Instruction[] = [];
	for (const i of suite) {
		if (i === 'tourneGauche' || i === 'tourneDroite') o = virage(o, i);
		else out.push(i === 'avance' ? o : i);
	}
	return out;
}

/** Les suites mal lues pour une erreur (avant simulation sur la grille). */
function variantes(ex: ExerciceSuivre, e: ErreurSuivre): Instruction[][] {
	const suite = ex.tache.suite;
	const relatif = ex.famille === 'relative';
	switch (e) {
		case 'departCompte':
			return [varianteDepartCompte(suite)];
		case 'gaucheDroiteInversees':
			// Relatif (D19.2) : c'est l'orientation du robot IMAGINÉ qui décide de l'inversion.
			return relatif
				? [
						pasImagines(ex.orientation, suite, (o, i) =>
							tourner(o, (o === 'bas' ? inverse(i) : i) === 'tourneGauche' ? 'gauche' : 'droite'),
						),
					]
				: [suite.map(inverse)];
		case 'rotationOubliee':
			if (!relatif) return [];
			return suite.flatMap((i, k) => (estVirage(i) ? [suite.filter((_, j) => j !== k)] : []));
		case 'tourneAvance':
			if (!relatif) return [];
			return [suite.flatMap((i) => (estVirage(i) ? [i, 'avance' as const] : [i]))];
		case 'droiteCoteGrille':
			if (!relatif) return [];
			return [
				pasImagines(ex.orientation, suite, (_o, i) => (i === 'tourneGauche' ? 'gauche' : 'droite')),
			];
		case 'instructionSautee':
			return suite.map((_, k) => suite.filter((_i, j) => j !== k));
	}
}

/**
 * Cases où mènent les programmes mal lus pour l'erreur `e` : simulations qui vont au bout
 * (ni sortie ni case interdite), case finale dédoublonnée, différente de la bonne case.
 * Ordre déterministe (celui des variantes).
 */
export function casesErronees(ex: ExerciceSuivre, e: ErreurSuivre): CaseGrille[] {
	const g = grilleDe(ex);
	const depart = departDe(ex);
	const out: CaseGrille[] = [];
	for (const v of variantes(ex, e)) {
		const sim = simuler(g, depart, v);
		if (sim.arret.type !== 'fin') continue;
		const fin = sim.etats[sim.etats.length - 1].case;
		if (memeCase(fin, ex.tache.arrivee) || out.some((x) => memeCase(x, fin))) continue;
		out.push(fin);
	}
	return out;
}

/** Toutes les erreurs qui mènent à la case choisie, dans l'ordre du type. */
export function diagnostiquer(ex: ExerciceSuivre, choisie: CaseGrille): ErreurSuivre[] {
	return TOUTES_ERREURS.filter((e) => casesErronees(ex, e).some((x) => memeCase(x, choisie)));
}

function messageErreur(ex: ExerciceDeplacement, e: ErreurSuivre): string {
	switch (e) {
		case 'departCompte':
			return 'La case de départ ne compte pas. On compte 1 quand le robot arrive sur la case suivante.';
		case 'gaucheDroiteInversees':
			return ex.famille === 'absolue'
				? 'Regarde le sens de chaque flèche : gauche et droite sont les tiennes, comme quand tu lis.'
				: 'Quand le robot regarde vers le bas, sa droite est du côté gauche de la grille. Imagine que tu es à sa place.';
		case 'rotationOubliee':
			return "Vérifie chaque « Tourne » : le robot change de sens avant d'avancer.";
		case 'tourneAvance':
			return '« Tourne » fait pivoter le robot sur place. Il reste sur la même case.';
		default:
			return '';
	}
}

export interface RetourSuivre {
	juste: boolean;
	erreur: ErreurSuivre | null;
	message: string;
	resume: string;
}

/** Retour d'une case choisie en « suivre » : ciblé si UNE seule erreur à message y mène (D17.7). */
export function retourSuivre(ex: ExerciceSuivre, choisie: CaseGrille): RetourSuivre {
	const arrivee = nomCase(ex.tache.arrivee);
	if (memeCase(choisie, ex.tache.arrivee))
		return {
			juste: true,
			erreur: null,
			message: `Bravo, le robot arrive bien en ${arrivee} !`,
			resume: `Bravo, le robot arrive bien en ${arrivee}.`,
		};
	const ciblees = diagnostiquer(ex, choisie).filter((e) => ERREURS_A_MESSAGE.includes(e));
	const erreur = ciblees.length === 1 ? ciblees[0] : null;
	return {
		juste: false,
		erreur,
		message: erreur
			? messageErreur(ex, erreur)
			: `Le robot arrive en ${arrivee}. Suis le trajet numéro par numéro.`,
		resume: `Ce n'est pas ça. Le robot arrive en ${arrivee} ; tu as choisi ${nomCase(choisie)}.`,
	};
}

/* ---------- Programmer (critères 4, 5, 6) ---------- */

/** Phrase ajoutée à tout échec de « programmer » (D19.3). */
export const PHRASE_EXEMPLE = "Voici un chemin possible. Il peut y en avoir d'autres.";

export interface RetourProgrammer {
	juste: boolean;
	issue: IssueCible;
	message: string;
	resume: string;
	montrerExemple: boolean;
}

/** Première phrase et suite éventuelle du retour d'un échec. */
function phrasesEchec(
	ex: ExerciceProgrammer,
	suite: readonly Instruction[],
	issue: IssueCible,
): [string, string] {
	if (!estDeFamille(suite, ex.famille))
		return ['Utilise seulement les instructions proposées.', ''];
	if (suite.length > ex.tache.max) return [`Il faut ${ex.tache.max} instructions au maximum.`, ''];
	const reprendre = 'La prochaine fois, change ta suite à partir de cette instruction.';
	switch (issue.type) {
		case 'sortie':
			return [`À l'instruction ${issue.index + 1}, le robot sort de la grille.`, reprendre];
		case 'interdite':
			return [
				`À l'instruction ${issue.index + 1}, le robot entre dans une case interdite.`,
				reprendre,
			];
		case 'arretAilleurs':
			return [
				`Ton robot s'arrête en ${nomCase(issue.arrivee)}.`,
				`L'étoile est en ${nomCase(ex.tache.cible)}.`,
			];
		case 'cibleTraversee':
			return ["Ton robot passe sur l'étoile, puis il repart.", "Il doit s'arrêter dessus."];
		case 'atteint':
			return ["Ton robot s'arrête sur l'étoile.", ''];
	}
}

/**
 * Retour d'une suite en « programmer » : juste ⇔ instructions de la famille, au plus N, et
 * arrêt sur l'étoile sans sortir ni toucher de case interdite (critère 4, D19.4). Jamais
 * « on pouvait faire plus court ».
 */
export function retourProgrammer(
	ex: ExerciceProgrammer,
	suite: readonly Instruction[],
): RetourProgrammer {
	const issue = issueVersCible(simuler(grilleDe(ex), departDe(ex), suite), ex.tache.cible);
	const juste =
		estDeFamille(suite, ex.famille) && suite.length <= ex.tache.max && issue.type === 'atteint';
	if (juste) {
		const bravo = "Bravo, ton robot s'arrête sur l'étoile !";
		return { juste, issue, message: bravo, resume: bravo, montrerExemple: false };
	}
	const [premiere, suiteMessage] = phrasesEchec(ex, suite, issue);
	const message = [premiere, suiteMessage, PHRASE_EXEMPLE].filter((p) => p !== '').join(' ');
	return { juste, issue, message, resume: premiere, montrerExemple: true };
}

/* ---------- Correction unique (D14) ---------- */

/** Réponse posée dans le widget, quel que soit le chemin. */
export type ReponseDeplacement =
	{ nature: 'suivre'; case: CaseGrille | null } | { nature: 'programmer'; suite: Instruction[] };

export interface ResultatDeplacement {
	/** Suivre sans case, programmer sans instruction, ou réponse d'une autre nature. */
	vide: boolean;
	juste: boolean;
	/** Retour affiché (vide si `vide`). */
	message: string;
	/** Verdict court annoncé (vide si `vide`). */
	resume: string;
	/** Journal : « Case B2 » ou la suite donnée (vide si `vide`). */
	donnee: string;
	/** Journal : « Case C3 » ou « Par exemple : … ». */
	attendue: string;
}

/** LA correction : leçon, révision, parcours de bilan, bilan partagé, séance partagée. */
export function corrigerDeplacement(
	ex: ExerciceDeplacement,
	r: ReponseDeplacement,
): ResultatDeplacement {
	const attendue = attendueDeplacement(ex);
	const vide: ResultatDeplacement = {
		vide: true,
		juste: false,
		message: '',
		resume: '',
		donnee: '',
		attendue,
	};
	return selonNature(ex, {
		suivre: (e) => {
			if (r.nature !== 'suivre' || r.case === null) return vide;
			const retour = retourSuivre(e, r.case);
			return {
				vide: false,
				juste: retour.juste,
				message: retour.message,
				resume: retour.resume,
				donnee: `Case ${nomCase(r.case)}`,
				attendue,
			};
		},
		programmer: (e) => {
			if (r.nature !== 'programmer' || r.suite.length === 0) return vide;
			const retour = retourProgrammer(e, r.suite);
			return {
				vide: false,
				juste: retour.juste,
				message: retour.message,
				resume: retour.resume,
				donnee: donneeProgrammer(e, r.suite),
				attendue,
			};
		},
	});
}

/* ---------- Trajet en texte (critère 5) ---------- */

export interface TrajetLisible {
	etapes: string[];
	conclusion: string;
}

/** Une étape par instruction exécutée (l'`<ol>` numérote), puis la conclusion. */
export function trajetLisible(
	ex: ExerciceDeplacement,
	suite: readonly Instruction[],
): TrajetLisible {
	const sim = simuler(grilleDe(ex), departDe(ex), suite);
	const etapes: string[] = [];
	for (let k = 1; k < sim.etats.length; k++) {
		const i = suite[k - 1];
		const e = sim.etats[k];
		etapes.push(
			estVirage(i)
				? `${libelleInstruction(i)} : le robot reste en ${nomCase(e.case)} et regarde ${sensDe(e.orientation)}.`
				: `${libelleInstruction(i)} : ${nomCase(e.case)}.`,
		);
	}
	const arret = sim.arret;
	if (arret.type === 'interdite')
		etapes.push(
			`${libelleInstruction(suite[arret.index])} : ${nomCase(arret.case)} est une case interdite. Le trajet s'arrête.`,
		);
	else if (arret.type === 'sortie')
		etapes.push(
			`${libelleInstruction(suite[arret.index])} : le robot sortirait de la grille. Le trajet s'arrête.`,
		);
	const fin = nomCase(sim.etats[sim.etats.length - 1].case);
	return selonNature(ex, {
		suivre: () => ({ etapes, conclusion: `Le robot arrive en ${fin}.` }),
		programmer: (e) => {
			const cible = nomCase(e.tache.cible);
			const conclusion =
				issueVersCible(sim, e.tache.cible).type === 'atteint'
					? `Le robot s'arrête sur l'étoile, en ${cible}.`
					: `Le robot s'arrête en ${fin}. L'étoile est en ${cible}.`;
			return { etapes, conclusion };
		},
	});
}

/** Légendes des tracés (juste et faux distingués par la forme ET par le mot). */
export const LEGENDES = {
	enfant: 'Ton trajet',
	exemple: 'Un chemin possible',
	solution: 'Le trajet du robot',
} as const;

/* ---------- Composition (critère 14) ---------- */

/** « 3 instructions sur 8 au maximum » (0 et 1 au singulier). */
export function compteurTexte(n: number, max: number): string {
	return `${n} instruction${n > 1 ? 's' : ''} sur ${max} au maximum`;
}

/** Annonces de composition : jamais une case, une position ni une alerte. */
export const ANNONCES = {
	ajout: (i: Instruction, n: number, max: number): string =>
		`Ajouté : ${motInstruction(i)}. ${n} sur ${max}.`,
	effacement: (i: Instruction, n: number, max: number): string =>
		`Effacé : ${motInstruction(i)}. ${n} sur ${max}.`,
	toutEffacer: (max: number): string => `Suite effacée. 0 sur ${max}.`,
	pleine: (max: number): string =>
		`Tu as utilisé tes ${max} instructions. Efface une instruction pour changer.`,
	vide: (): string => "Il n'y a rien à effacer.",
};

/* ---------- Journal (critère 8) ---------- */

const PALETTE_TEXTE: Readonly<Record<FamilleInstructions, string>> = {
	absolue: 'haut, bas, gauche, droite',
	relative: 'avance, tourne à gauche, tourne à droite',
};

/** Énoncé lisible hors de l'appli (à l'infinitif en « programmer » : lu par l'adulte seul).
 *  Forme finale, sur tous les chemins : `questionPourJournal(enonceJournal(ex), true)`. */
export function enonceJournal(ex: ExerciceDeplacement): string {
	const description = decrireGrille(ex, 'ecrit');
	return selonNature(ex, {
		suivre: (e) =>
			`${description} Instructions : ${listeMots(e.tache.suite)}. Sur quelle case arrive le robot ? @`,
		programmer: (e) =>
			`${description} Écrire ${e.tache.max} instructions au maximum (${PALETTE_TEXTE[e.famille]}) pour amener le robot sur l'étoile.`,
	});
}

/** Donnée du journal en « programmer » : la suite, puis ce qui s'est passé. */
export function donneeProgrammer(ex: ExerciceProgrammer, suite: readonly Instruction[]): string {
	const issue = issueVersCible(simuler(grilleDe(ex), departDe(ex), suite), ex.tache.cible);
	let quoi: string;
	switch (issue.type) {
		case 'interdite':
			quoi = `case interdite ${nomCase(issue.case)} à l'instruction ${issue.index + 1}`;
			break;
		case 'sortie':
			quoi = `sort de la grille à l'instruction ${issue.index + 1}`;
			break;
		case 'arretAilleurs':
			quoi = `s'arrête en ${nomCase(issue.arrivee)}`;
			break;
		case 'cibleTraversee':
			quoi = `passe sur l'étoile puis s'arrête en ${nomCase(issue.arrivee)}`;
			break;
		case 'atteint':
			quoi =
				suite.length > ex.tache.max
					? `s'arrête sur l'étoile, en ${suite.length} instructions pour ${ex.tache.max} au maximum`
					: "s'arrête sur l'étoile";
			break;
	}
	return `${majuscule(listeMots(suite))} (${quoi})`;
}

/** Réponse attendue du journal : « Case C3 », ou l'exemple stocké. Partout (D17.11). */
export function attendueDeplacement(ex: ExerciceDeplacement): string {
	return selonNature(ex, {
		suivre: (e) => `Case ${nomCase(e.tache.arrivee)}`,
		programmer: (e) => `Par exemple : ${listeMots(e.tache.exemple)}`,
	});
}

/* ---------- Figure, item de repli ---------- */

/** Titre de la grille (nom accessible de la figure, avant sa description). */
export const TITRE_GRILLE = 'Grille du robot';

/** La grille sans trajet (figure de l'item et du journal). */
export function figureGrille(
	ex: ExerciceDeplacement,
	papier = false,
	traces?: readonly TraceGrille[],
): string {
	return renderGrilleDeplacement({
		colonnes: ex.colonnes,
		lignes: ex.lignes,
		depart: ex.depart,
		orientation: ex.orientation,
		interdites: ex.interdites,
		cible: estProgrammer(ex) ? ex.tache.cible : undefined,
		traces,
		titre: TITRE_GRILLE,
		description: decrireGrille(ex, 'ecrit'),
		papier,
	});
}

/** Item de repli : invariants du catalogue, impression (`deplacement`), bilan partagé. Son
 *  `text` n'est affiché nulle part à l'enfant (D14) : c'est l'énoncé du journal. */
export function itemDeplacement(ex: ExerciceDeplacement): Item {
	const base = {
		text: enonceJournal(ex),
		kind: 'text' as const,
		figure: brut(figureGrille(ex)),
		parle: parleExercice(ex),
		deplacement: { exercice: ex },
	};
	return selonNature(ex, {
		suivre: (e): Item => {
			const nom = nomCase(e.tache.arrivee);
			return { ...base, answer: nom, answers: [nom, nom.toLowerCase()] };
		},
		programmer: (e): Item => ({ ...base, answer: attendueDeplacement(e) }),
	});
}
