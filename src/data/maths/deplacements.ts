/* ============================================================
   Géométrie CM1 — se déplacer sur une grille (#762).
   ------------------------------------------------------------
   Programme CM1 (espace et géométrie) : « se repérer, décrire ou exécuter des
   déplacements, sur un plan ou sur une carte » ; « programmer les déplacements
   d'un robot ou ceux d'un personnage sur un écran ». Deux leçons, une par famille
   d'instructions :
   - « Se déplacer avec les flèches » : flèches absolues (haut, bas, gauche,
     droite), le robot ne pivote jamais ;
   - « Avancer et tourner » : instructions relatives au robot (avance, tourne à
     gauche, tourne à droite), où la droite du robot n'est pas celle de l'enfant.
   Deux modes chacune : « suivre » (toucher la case d'arrivée d'une suite donnée)
   et « programmer » (composer une suite qui arrête le robot sur l'étoile).

   Le tirage prend un `r` injecté (jamais `Math.random`) ; ses invariants sont
   ceux du contrat (§ 2.3) : paliers par rang dans la série, grille 5 × 5 puis
   6 × 6, trajets sans retour, erreurs de lecture ciblables (critère 2), chemins
   « en L » barrés dès le troisième exercice (critère 4).
   ============================================================ */
import {
	caseDepuisNom,
	memeCase,
	plusCourtChemin,
	simuler,
	tourner,
	voisine,
	type CaseGrille,
	type Direction,
	type FamilleInstructions,
	type Instruction,
} from '../../core/deplacement';
import { CONSIGNE_FICHE } from '../../core/deplacement-papier';
import {
	CONSIGNE_SUIVRE,
	ERREURS_VISEES,
	casesErronees,
	departDe,
	estProgrammer,
	estSuivre,
	grilleDe,
	retourSuivre,
	type ExerciceProgrammer,
	type ExerciceSuivre,
} from '../../core/deplacement-lecon';
import type {
	Exercise,
	ExerciceDeplacement,
	ExerciseType,
	GenerateOpts,
} from '../../core/exercise';
import { entre, indice, piocher, randFloat } from '../../core/utils';
import { etayageRedige, type LessonInput } from '../_shared';

/* ---------- Progression dans une série ---------- */

/** Rang de difficulté (0 à 7) de la question `i` d'une série de `count`. */
export function questionDansSerie(i: number, count: number): number {
	return Math.min(7, Math.floor((i * 8) / count));
}

/** Palier : q 0-1 → 0, 2-4 → 1, 5-7 → 2. */
export function palierDe(q: number): 0 | 1 | 2 {
	return q <= 1 ? 0 : q <= 4 ? 1 : 2;
}

/** Côté de la grille : 6 dès q = 6, sinon 5 (D11). */
export function tailleGrille(q: number): 5 | 6 {
	return q >= 6 ? 6 : 5;
}

const ORIENTATIONS: readonly Direction[] = ['haut', 'droite', 'bas', 'gauche'];
const DIRECTIONS: readonly Direction[] = ['haut', 'bas', 'gauche', 'droite'];
const ESSAIS = 400;

const cle = (c: CaseGrille): string => `${c.col},${c.lig}`;
const estVirage = (i: Instruction): boolean => i === 'tourneGauche' || i === 'tourneDroite';
const dans = (taille: number, c: CaseGrille): boolean =>
	c.col >= 0 && c.lig >= 0 && c.col < taille && c.lig < taille;
const caseAuHasard = (r: () => number, taille: number): CaseGrille => ({
	col: indice(r, taille),
	lig: indice(r, taille),
});

/* ---------- Suivre ---------- */

/** Longueur et nombre de virages d'une suite « suivre », selon la famille et le palier. */
function gabaritSuivre(
	famille: FamilleInstructions,
	palier: 0 | 1 | 2,
	r: () => number,
): { longueur: number; virages: number } {
	if (famille === 'absolue')
		return { longueur: [4, entre(r, 5, 6), entre(r, 7, 8)][palier], virages: 0 };
	if (palier === 0) return { longueur: entre(r, 3, 4), virages: 1 };
	if (palier === 1) return { longueur: entre(r, 5, 6), virages: 2 };
	return { longueur: entre(r, 7, 8), virages: entre(r, 2, 3) };
}

/** Positions des virages : jamais deux de suite, jamais en dernier. `null` si impossible. */
function positionsVirages(longueur: number, virages: number, r: () => number): Set<number> | null {
	for (let essai = 0; essai < 30; essai++) {
		const pos = new Set<number>();
		while (pos.size < virages) pos.add(indice(r, longueur - 1));
		const ok = [...pos].every((p) => !pos.has(p + 1));
		if (ok) return pos;
	}
	return null;
}

/** Un trajet sans retour ni sortie, dans une grille vide ; `null` si le tirage s'enferme. */
function trajetSuivre(
	famille: FamilleInstructions,
	taille: number,
	longueur: number,
	virages: number,
	r: () => number,
): { depart: CaseGrille; orientation: Direction; suite: Instruction[] } | null {
	const depart = caseAuHasard(r, taille);
	const orientation: Direction = famille === 'absolue' ? 'haut' : piocher(r, ORIENTATIONS);
	const vues = new Set([cle(depart)]);
	const suite: Instruction[] = [];
	let pos = depart;
	if (famille === 'absolue') {
		let precedente: Direction | null = null;
		for (let k = 0; k < longueur; k++) {
			// Une chance sur deux de poursuivre dans le même sens : des séries, pour que
			// « case de départ comptée » ait de quoi se tromper.
			const candidates = DIRECTIONS.filter((d) => {
				const v = voisine(pos, d);
				return dans(taille, v) && !vues.has(cle(v));
			});
			if (candidates.length === 0) return null;
			const d: Direction =
				precedente && candidates.includes(precedente) && r() < 0.5
					? precedente
					: piocher(r, candidates);
			pos = voisine(pos, d);
			vues.add(cle(pos));
			suite.push(d);
			precedente = d;
		}
		return { depart, orientation, suite };
	}
	const tours = positionsVirages(longueur, virages, r);
	if (!tours) return null;
	let o = orientation;
	for (let k = 0; k < longueur; k++) {
		if (tours.has(k)) {
			const cote = r() < 0.5 ? 'gauche' : 'droite';
			o = tourner(o, cote);
			suite.push(cote === 'gauche' ? 'tourneGauche' : 'tourneDroite');
			continue;
		}
		const v = voisine(pos, o);
		if (!dans(taille, v) || vues.has(cle(v))) return null;
		pos = v;
		vues.add(cle(pos));
		suite.push('avance');
	}
	return { depart, orientation, suite };
}

/** Un virage est-il pris pendant que le robot (sur le trajet juste) regarde vers le bas ? */
export function virageVersLeBas(ex: ExerciceSuivre): boolean {
	const sim = simuler(grilleDe(ex), departDe(ex), ex.tache.suite);
	return ex.tache.suite.some((i, k) => estVirage(i) && sim.etats[k]?.orientation === 'bas');
}

/** Critère 2 : deux erreurs visées ciblables (sur des cases distinctes, ce que garantit
 *  « une seule erreur à message par case »), dont « gauche/droite inversées » si un virage
 *  est pris robot tourné vers le bas. */
function erreursCiblables(ex: ExerciceSuivre): boolean {
	const ciblables = ERREURS_VISEES[ex.famille].filter((e) =>
		casesErronees(ex, e).some((c) => retourSuivre(ex, c).erreur === e),
	);
	if (ciblables.length < 2) return false;
	return !(
		ex.famille === 'relative' &&
		virageVersLeBas(ex) &&
		!ciblables.includes('gaucheDroiteInversees')
	);
}

function tenterSuivre(
	famille: FamilleInstructions,
	q: number,
	r: () => number,
	versLeBas: boolean,
): ExerciceSuivre | null {
	const taille = tailleGrille(q);
	const { longueur, virages } = gabaritSuivre(famille, palierDe(q), r);
	const t = trajetSuivre(famille, taille, longueur, virages, r);
	if (!t) return null;
	if (famille === 'absolue' && !t.suite.some((i) => i === 'gauche' || i === 'droite')) return null;
	const sim = simuler(
		{ colonnes: taille, lignes: taille, interdites: [] },
		{ case: t.depart, orientation: t.orientation },
		t.suite,
	);
	const ex: ExerciceSuivre = {
		type: 'deplacement',
		famille,
		colonnes: taille,
		lignes: taille,
		depart: t.depart,
		orientation: t.orientation,
		interdites: [],
		tache: { nature: 'suivre', suite: t.suite, arrivee: sim.etats[sim.etats.length - 1].case },
	};
	if (versLeBas && !virageVersLeBas(ex)) return null;
	return erreursCiblables(ex) ? ex : null;
}

/** Un exercice « suivre » de rang `q`. `versLeBas` : exiger un virage pris robot tourné vers le bas. */
export function tirerSuivre(
	famille: FamilleInstructions,
	q: number,
	r: () => number,
	versLeBas = false,
): ExerciceSuivre {
	for (let essai = 0; essai < ESSAIS; essai++) {
		const ex = tenterSuivre(famille, q, r, versLeBas && famille === 'relative');
		if (ex) return ex;
	}
	const secours = secoursDeplacement(famille, 'suivre', q);
	if (!estSuivre(secours)) throw new Error('secours « suivre » attendu');
	return secours;
}

/* ---------- Programmer ---------- */

/** Les chemins « en L » de `depart` à `cible` : la ligne puis la colonne, ou l'inverse.
 *  Cases hors départ, étoile comprise (D19.5) ; un seul chemin si les deux sont alignés. */
export function cheminsEvidents(depart: CaseGrille, cible: CaseGrille): CaseGrille[][] {
	const horizontal = (de: CaseGrille, col: number): CaseGrille[] => {
		const out: CaseGrille[] = [];
		const pas = col > de.col ? 1 : -1;
		for (let x = de.col; x !== col;) {
			x += pas;
			out.push({ col: x, lig: de.lig });
		}
		return out;
	};
	const vertical = (de: CaseGrille, lig: number): CaseGrille[] => {
		const out: CaseGrille[] = [];
		const pas = lig > de.lig ? 1 : -1;
		for (let y = de.lig; y !== lig;) {
			y += pas;
			out.push({ col: de.col, lig: y });
		}
		return out;
	};
	const lignePuisColonne = [
		...horizontal(depart, cible.col),
		...vertical({ col: cible.col, lig: depart.lig }, cible.lig),
	];
	if (depart.col === cible.col || depart.lig === cible.lig) return [lignePuisColonne];
	const colonnePuisLigne = [
		...vertical(depart, cible.lig),
		...horizontal({ col: depart.col, lig: cible.lig }, cible.col),
	];
	return [lignePuisColonne, colonnePuisLigne];
}

const GABARIT_PROGRAMMER: readonly { lmin: number; lmax: number; imin: number; imax: number }[] = [
	{ lmin: 3, lmax: 4, imin: 2, imax: 2 },
	{ lmin: 5, lmax: 6, imin: 3, imax: 4 },
	{ lmin: 7, lmax: 8, imin: 4, imax: 5 },
];

function tenterProgrammer(
	famille: FamilleInstructions,
	q: number,
	r: () => number,
): ExerciceProgrammer | null {
	const taille = tailleGrille(q);
	const { lmin, lmax, imin, imax } = GABARIT_PROGRAMMER[palierDe(q)];
	const depart = caseAuHasard(r, taille);
	const cible = caseAuHasard(r, taille);
	if (memeCase(depart, cible)) return null;
	// Distance de Manhattan plausible pour la longueur visée (les virages et les détours s'y ajoutent).
	const distance = Math.abs(depart.col - cible.col) + Math.abs(depart.lig - cible.lig);
	if (distance > lmax || distance < lmin - 3) return null;
	const orientation: Direction = famille === 'absolue' ? 'haut' : piocher(r, ORIENTATIONS);
	const nb = entre(r, imin, imax);
	const interdites: CaseGrille[] = [];
	const libre = (c: CaseGrille): boolean =>
		!memeCase(c, depart) && !memeCase(c, cible) && !interdites.some((x) => memeCase(x, c));
	// Dès q = 2, chaque chemin évident est barré par au moins une case interdite.
	if (q >= 2)
		for (const chemin of cheminsEvidents(depart, cible)) {
			if (chemin.some((c) => interdites.some((x) => memeCase(x, c)))) continue;
			const possibles = chemin.filter(libre);
			if (possibles.length === 0) return null;
			interdites.push(piocher(r, possibles));
		}
	if (interdites.length > nb) return null;
	for (let k = 0; interdites.length < nb && k < 50; k++) {
		const c = caseAuHasard(r, taille);
		if (libre(c)) interdites.push(c);
	}
	if (interdites.length !== nb) return null;
	const g = { colonnes: taille, lignes: taille, interdites };
	const exemple = plusCourtChemin(g, { case: depart, orientation }, cible, famille);
	if (!exemple || exemple.length < lmin || exemple.length > lmax) return null;
	return {
		type: 'deplacement',
		famille,
		colonnes: taille,
		lignes: taille,
		depart,
		orientation,
		interdites,
		tache: { nature: 'programmer', cible, max: Math.min(10, exemple.length + 2), exemple },
	};
}

/** Un exercice « programmer » de rang `q`. */
export function tirerProgrammer(
	famille: FamilleInstructions,
	q: number,
	r: () => number,
): ExerciceProgrammer {
	for (let essai = 0; essai < ESSAIS; essai++) {
		const ex = tenterProgrammer(famille, q, r);
		if (ex) return ex;
	}
	const secours = secoursDeplacement(famille, 'programmer', q);
	if (!estProgrammer(secours)) throw new Error('secours « programmer » attendu');
	return secours;
}

/* ---------- Série et secours ---------- */

/**
 * Une série de `count` exercices de la même nature : la question `i` au rang
 * `questionDansSerie(i, count)`, jamais deux exercices identiques. En relatif « suivre »,
 * au moins `round(3 × count / 8)` exercices prennent un virage robot tourné vers le bas,
 * répartis le long de la série.
 */
export function tirerSerie(
	famille: FamilleInstructions,
	nature: 'suivre' | 'programmer',
	count: number,
	r: () => number,
): ExerciceDeplacement[] {
	const serie: ExerciceDeplacement[] = [];
	const vus = new Set<string>();
	const vise = famille === 'relative' && nature === 'suivre' ? Math.round((3 * count) / 8) : 0;
	let versLeBas = 0;
	for (let i = 0; i < count; i++) {
		const q = questionDansSerie(i, count);
		const exiger = versLeBas < Math.ceil((vise * (i + 1)) / count);
		const tirer = (): ExerciceDeplacement =>
			nature === 'suivre' ? tirerSuivre(famille, q, r, exiger) : tirerProgrammer(famille, q, r);
		// Un doublon est retiré ; au-delà de 50 essais (jamais observé), on le garde plutôt
		// que de raccourcir la série.
		let ex = tirer();
		for (let essai = 0; essai < 50 && vus.has(JSON.stringify(ex)); essai++) ex = tirer();
		vus.add(JSON.stringify(ex));
		if (estSuivre(ex) && famille === 'relative' && virageVersLeBas(ex)) versLeBas++;
		serie.push(ex);
	}
	return serie;
}

/** Générateur local à graine (mulberry32) : le secours ne touche pas à l'aléa global. */
function aleaLocal(graine: number): () => number {
	let a = graine >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Graines essayées par le secours avant d'abandonner (M7) : la première suffit pour chaque
 *  famille, nature et rang (tenu par les tests du tirage) ; la borne évite une boucle sans
 *  fin si un calibrage futur rendait un rang impossible. */
const GRAINES_SECOURS = 50;

/**
 * Exercice de secours, pur et déterministe, valide pour chaque famille, nature et rang :
 * servi si le tirage échoue après un nombre borné d'essais. Il rejoue le même tirage avec un
 * aléa local à graine fixe, sans toucher à l'aléa global. Au-delà de `GRAINES_SECOURS`
 * graines sans exercice, il lève une erreur explicite plutôt que de boucler.
 */
export function secoursDeplacement(
	famille: FamilleInstructions,
	nature: 'suivre' | 'programmer',
	q: number,
): ExerciceDeplacement {
	const base = (famille === 'absolue' ? 1 : 2) * 1000 + (nature === 'suivre' ? 1 : 2) * 100 + q;
	for (let n = 0; n < GRAINES_SECOURS; n++) {
		const r = aleaLocal(base + n * 7919);
		for (let essai = 0; essai < ESSAIS; essai++) {
			const ex =
				nature === 'suivre' ? tenterSuivre(famille, q, r, false) : tenterProgrammer(famille, q, r);
			if (ex) return ex;
		}
	}
	throw new Error(
		`Déplacement (#762) : aucun exercice de secours (${famille}, ${nature}, rang ${q}) après ${GRAINES_SECOURS} graines.`,
	);
}

/* ---------- Fabrique et leçons ---------- */

/** Rang d'un exercice tiré seul (révision, parcours de bilan, composition d'un bilan). */
const RANG_ISOLE = 3;

function natureDuMode(opts?: GenerateOpts): 'suivre' | 'programmer' {
	return opts?.mode === 'programmer' ? 'programmer' : 'suivre';
}

/** Type d'exercice d'une famille. Sans mode, toujours « suivre » (révision, parcours, bilan). */
export function deplacementType(famille: FamilleInstructions): ExerciseType {
	return {
		exerciseKind: 'deplacement',
		modes: [
			{ id: 'suivre', label: 'Suivre le trajet', icon: 'hand-pointing', recommended: true },
			{ id: 'programmer', label: 'Programmer le trajet', icon: 'list-numbers' },
		],
		// Consigne du geste « suivre » : seul le bloc d'un bilan partagé la lit encore (la
		// révision et le parcours prennent `consigneEcran`, le papier `ficheImprimee`).
		consigne: CONSIGNE_SUIVRE,
		// Les règles et la façon d'écrire la réponse, une fois en tête de fiche (M3).
		ficheImprimee: { mode: 'programmer', consigne: CONSIGNE_FICHE[famille] },
		generate(opts?: GenerateOpts): Exercise {
			return natureDuMode(opts) === 'programmer'
				? tirerProgrammer(famille, RANG_ISOLE, randFloat)
				: tirerSuivre(famille, RANG_ISOLE, randFloat);
		},
		generateSession(count: number, opts?: GenerateOpts): Exercise[] {
			return tirerSerie(famille, natureDuMode(opts), count, randFloat);
		},
		// Repli par nom de case (aucun écran ne l'utilise : le widget corrige par
		// `corrigerDeplacement`). Un « programmer » n'a pas de réponse texte unique.
		check(exercise: Exercise, input: string): boolean {
			if (exercise.type !== 'deplacement' || exercise.tache.nature !== 'suivre') return false;
			const c = caseDepuisNom(input, exercise.colonnes, exercise.lignes);
			return c !== null && memeCase(c, exercise.tache.arrivee);
		},
	};
}

/** Étapes communes du mode « programmer » (D15, D18). */
const CHERCHER_CHEMIN =
	"Avec ton doigt, cherche un chemin court jusqu'à l'étoile, sans passer par une case interdite.";
const VERIFIER_SUITE =
	"Vérifie ta suite en la suivant avec ton doigt : le robot doit s'arrêter sur l'étoile.";

const REGLE_FLECHES =
	"Chaque flèche fait avancer le robot d'une case : vers le haut, le bas, la gauche ou la droite de la grille.";
const REGLE_RELATIVE =
	"« Avance » fait avancer le robot d'une case dans le sens de sa flèche ; « Tourne » le fait pivoter d'un quart de tour sur place, vers sa gauche ou sa droite à lui.";

export const DEPLACEMENT_LESSONS: LessonInput[] = [
	{
		id: 'geo-cm1-deplacer-fleches',
		label: 'Se déplacer avec les flèches',
		// « Se déplacer » nomme un geste d'écran pour le gate d'impression (radical « déplac »).
		labelImpression: 'Trajets avec des flèches',
		motsCles: [
			'robot',
			'déplacement',
			'trajet',
			'quadrillage',
			'grille',
			'se repérer',
			'programmation',
		],
		exerciseType: deplacementType('absolue'),
		etayage: [
			etayageRedige('Se déplacer avec les flèches', REGLE_FLECHES, [
				'Pose ton doigt sur la case de départ.',
				"Lis une instruction, puis déplace ton doigt d'une case. La case de départ ne compte pas.",
				"Continue dans l'ordre jusqu'à la dernière instruction.",
			]),
			{
				mode: 'programmer',
				...etayageRedige('Se déplacer avec les flèches', REGLE_FLECHES, [
					CHERCHER_CHEMIN,
					'Suis ce chemin et ajoute une flèche à chaque nouvelle case.',
					VERIFIER_SUITE,
				]),
			},
		],
	},
	{
		id: 'geo-cm1-avancer-tourner',
		label: 'Avancer et tourner',
		motsCles: [
			'robot',
			'pivoter',
			'quart de tour',
			'gauche et droite',
			'déplacement',
			'trajet',
			'programmation',
		],
		exerciseType: deplacementType('relative'),
		etayage: [
			etayageRedige('Avancer et tourner', REGLE_RELATIVE, [
				'Pose ton doigt sur la case de départ et regarde le sens de la flèche du robot.',
				"À chaque « Tourne », imagine que tu es le robot : il change de sens, pas de case. S'il regarde vers le bas, sa droite est du côté gauche de la grille.",
				"À chaque « Avance », déplace ton doigt d'une case dans ce sens.",
			]),
			{
				mode: 'programmer',
				...etayageRedige('Avancer et tourner', REGLE_RELATIVE, [
					CHERCHER_CHEMIN,
					'Suis ce chemin comme si tu étais le robot : ajoute « Tourne » pour changer de sens, « Avance » pour chaque case.',
					VERIFIER_SUITE,
				]),
			},
		],
	},
];
