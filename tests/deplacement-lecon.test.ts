/* ============================================================
   #762 — Déplacements sur grille (CM1) : la logique pure DE LA LEÇON
   (`src/core/deplacement-lecon.ts`) et le TIRAGE (`src/data/maths/deplacements.ts`).
   ------------------------------------------------------------
   Tests ROUGES écrits AVANT l'implémentation, depuis les critères gelés de l'issue et
   le contrat d'API du 31/12/2026 (§ 2.2, § 2.3). Les textes entre « » du contrat font
   foi pour les chaînes ; les espaces insécables sont ramenés à des espaces ordinaires
   avant comparaison (`n()`), la typographie fine n'étant pas l'exigence testée ici.

   Conventions : `col` 0 = colonne A, `lig` 0 = ligne 1 (en haut) ; quart de tour à
   droite = sens horaire (haut → droite → bas → gauche). Tourné vers le bas, la droite
   du robot est donc le côté GAUCHE de la grille.

   Indépendance : les cases attendues sont simulées À LA MAIN sur des grilles
   construites ici (trajets en commentaire) ; les invariants du tirage sont vérifiés
   par un ORACLE écrit dans ce fichier (`refSimuler`, `refPlusCourt`, `cheminsEnL`),
   jamais par les fonctions du moteur qu'ils sont censés contrôler.
   ============================================================ */
import { describe, it, expect, vi } from 'vitest';
import {
	ANNONCES,
	ERREURS_VISEES,
	attendueDeplacement,
	caseDepuisNom,
	casesErronees,
	compteurTexte,
	consigneEcran,
	corrigerDeplacement,
	decrireGrille,
	departDe,
	diagnostiquer,
	donneeProgrammer,
	enonceJournal,
	grilleDe,
	itemDeplacement,
	libelleInstruction,
	motInstruction,
	nomCase,
	nomCaseParle,
	parleExercice,
	retourProgrammer,
	retourSuivre,
	trajetLisible,
	type ErreurSuivre,
} from '../src/core/deplacement-lecon';
import {
	plusCourtChemin,
	type CaseGrille,
	type Direction,
	type EtatRobot,
	type FamilleInstructions,
	type Grille,
	type Instruction,
	type IssueCible,
} from '../src/core/deplacement';
import {
	cheminsEvidents,
	palierDe,
	questionDansSerie,
	secoursDeplacement,
	tailleGrille,
	tirerProgrammer,
	tirerSerie,
	tirerSuivre,
} from '../src/data/maths/deplacements';
import { checkItemAnswer } from '../src/core/items';
import { randFloat, withSeed } from '../src/core/utils';

/* Types dérivés de l'API elle-même : le test ne présume pas du module qui les exporte. */
type ExerciceDeplacement = Parameters<typeof decrireGrille>[0];
type ExerciceSuivre = Parameters<typeof casesErronees>[0];
type ExerciceProgrammer = Parameters<typeof retourProgrammer>[0];

/* ---------- Fabriques et outils ---------- */

const c = (col: number, lig: number): CaseGrille => ({ col, lig });
const meme = (a: CaseGrille, b: CaseGrille): boolean => a.col === b.col && a.lig === b.lig;
/** Nom de case recalculé ici (lettre de colonne + numéro de ligne), pas par `nomCase`. */
const nom = (x: CaseGrille): string => `${String.fromCharCode(65 + x.col)}${x.lig + 1}`;
/** Espaces insécables (fines ou non) → espace ordinaire. */
const n = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');
const noms = (cs: readonly CaseGrille[]): string[] => cs.map(nom).sort();

const A1 = c(0, 0);
const D1 = c(3, 0);
const C2 = c(2, 1);
const D2 = c(3, 1);
const E2 = c(4, 1);
const A3 = c(0, 2);
const B3 = c(1, 2);
const C3 = c(2, 2);
const E3 = c(4, 2);
const F3 = c(5, 2);
const A4 = c(0, 3);
const C4 = c(2, 3);
const D4 = c(3, 3);
const E4 = c(4, 3);
const B5 = c(1, 4);
const C5 = c(2, 4);
const D5 = c(3, 4);
const E5 = c(4, 4);
const F5 = c(5, 4);

const HORAIRE: readonly Direction[] = ['haut', 'droite', 'bas', 'gauche'];
const ABSOLUES: readonly Instruction[] = ['haut', 'bas', 'gauche', 'droite'];
const RELATIVES: readonly Instruction[] = ['avance', 'tourneGauche', 'tourneDroite'];
const TOUTES: readonly Instruction[] = [...ABSOLUES, ...RELATIVES];
const OPPOSE: Record<Direction, Direction> = {
	haut: 'bas',
	bas: 'haut',
	gauche: 'droite',
	droite: 'gauche',
};
const TOUTES_ERREURS: readonly ErreurSuivre[] = [
	'departCompte',
	'gaucheDroiteInversees',
	'rotationOubliee',
	'tourneAvance',
	'droiteCoteGrille',
	'instructionSautee',
];
const SENS: Record<Direction, string> = {
	haut: 'vers le haut de la grille',
	bas: 'vers le bas de la grille',
	gauche: 'vers le côté gauche de la grille',
	droite: 'vers le côté droit de la grille',
};
const paletteDe = (f: FamilleInstructions): readonly Instruction[] =>
	f === 'absolue' ? ABSOLUES : RELATIVES;
const estVirage = (i: Instruction): boolean => i === 'tourneGauche' || i === 'tourneDroite';

/** PRNG déterministe à graine (mulberry32), même forme que `appoint-sprint.test.ts`. */
function mulberry32(graine: number): () => number {
	let a = graine >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function estSuivreRef(ex: ExerciceDeplacement): ex is ExerciceSuivre {
	return ex.tache.nature === 'suivre';
}
function tacheSuivre(ex: ExerciceDeplacement) {
	if (ex.tache.nature !== 'suivre') throw new Error('exercice « suivre » attendu');
	return ex.tache;
}
function tacheProgrammer(ex: ExerciceDeplacement) {
	if (ex.tache.nature !== 'programmer') throw new Error('exercice « programmer » attendu');
	return ex.tache;
}

/* ============================================================
   ORACLE — depuis les conventions, pas depuis le moteur
   ============================================================ */

const DECALAGE: Record<Direction, { dc: number; dl: number }> = {
	haut: { dc: 0, dl: -1 },
	bas: { dc: 0, dl: 1 },
	gauche: { dc: -1, dl: 0 },
	droite: { dc: 1, dl: 0 },
};
const quart = (o: Direction, cote: 'gauche' | 'droite'): Direction =>
	HORAIRE[(HORAIRE.indexOf(o) + (cote === 'droite' ? 1 : 3)) % 4];
const grilleRef = (ex: ExerciceDeplacement): Grille => ({
	colonnes: ex.colonnes,
	lignes: ex.lignes,
	interdites: ex.interdites,
});
const departRef = (ex: ExerciceDeplacement): EtatRobot => ({
	case: ex.depart,
	orientation: ex.orientation,
});

type RefArret =
	| { type: 'fin' }
	| { type: 'sortie'; index: number; vers: Direction }
	| { type: 'interdite'; index: number; case: CaseGrille };
interface RefSim {
	etats: EtatRobot[];
	arret: RefArret;
}

function refSimuler(g: Grille, depart: EtatRobot, suite: readonly Instruction[]): RefSim {
	const etats: EtatRobot[] = [depart];
	let pos = depart.case;
	let orientation = depart.orientation;
	for (let i = 0; i < suite.length; i++) {
		const ins = suite[i];
		if (ins === 'tourneGauche' || ins === 'tourneDroite') {
			orientation = quart(orientation, ins === 'tourneGauche' ? 'gauche' : 'droite');
		} else {
			const sens: Direction = ins === 'avance' ? orientation : ins;
			const vers = c(pos.col + DECALAGE[sens].dc, pos.lig + DECALAGE[sens].dl);
			if (vers.col < 0 || vers.lig < 0 || vers.col >= g.colonnes || vers.lig >= g.lignes)
				return { etats, arret: { type: 'sortie', index: i, vers: sens } };
			if (g.interdites.some((x) => meme(x, vers)))
				return { etats, arret: { type: 'interdite', index: i, case: vers } };
			pos = vers;
		}
		etats.push({ case: pos, orientation });
	}
	return { etats, arret: { type: 'fin' } };
}

function refIssue(sim: RefSim, cible: CaseGrille): IssueCible {
	if (sim.arret.type !== 'fin') return sim.arret;
	const arrivee = sim.etats[sim.etats.length - 1].case;
	if (meme(arrivee, cible)) return { type: 'atteint' };
	if (sim.etats.slice(1).some((e) => meme(e.case, cible)))
		return { type: 'cibleTraversee', arrivee };
	return { type: 'arretAilleurs', arrivee };
}

function refPlusCourt(
	g: Grille,
	depart: EtatRobot,
	cible: CaseGrille,
	famille: FamilleInstructions,
): number | null {
	if (meme(depart.case, cible)) return 0;
	const cle = (e: EtatRobot) =>
		famille === 'absolue'
			? `${e.case.col},${e.case.lig}`
			: `${e.case.col},${e.case.lig},${e.orientation}`;
	const vus = new Set([cle(depart)]);
	let front: EtatRobot[] = [depart];
	for (let d = 1; front.length > 0; d++) {
		const suivant: EtatRobot[] = [];
		for (const e of front)
			for (const ins of paletteDe(famille)) {
				const s = refSimuler(g, e, [ins]);
				if (s.arret.type !== 'fin') continue;
				const x = s.etats[1];
				if (meme(x.case, cible)) return d;
				if (!vus.has(cle(x))) {
					vus.add(cle(x));
					suivant.push(x);
				}
			}
		front = suivant;
	}
	return null;
}

/** Les chemins « en L » de `a` à `b` (cases hors départ, étoile comprise) : d'abord la
    ligne puis la colonne, ou l'inverse ; un seul si `a` et `b` sont alignés. */
function cheminsEnL(a: CaseGrille, b: CaseGrille): CaseGrille[][] {
	const horizontal = (de: CaseGrille, col: number): CaseGrille[] => {
		const out: CaseGrille[] = [];
		for (let x = de.col; x !== col;) out.push(c((x += col > x ? 1 : -1), de.lig));
		return out;
	};
	const vertical = (de: CaseGrille, lig: number): CaseGrille[] => {
		const out: CaseGrille[] = [];
		for (let y = de.lig; y !== lig;) out.push(c(de.col, (y += lig > y ? 1 : -1)));
		return out;
	};
	const lignePuisColonne = [...horizontal(a, b.col), ...vertical(c(b.col, a.lig), b.lig)];
	const colonnePuisLigne = [...vertical(a, b.lig), ...horizontal(c(a.col, b.lig), b.col)];
	return a.col === b.col || a.lig === b.lig
		? [lignePuisColonne]
		: [lignePuisColonne, colonnePuisLigne];
}

/** Un virage est-il pris pendant que le robot regarde vers le bas (trajet juste) ? */
function virageVersLeBas(ex: ExerciceDeplacement, suite: readonly Instruction[]): boolean {
	const ref = refSimuler(grilleRef(ex), departRef(ex), suite);
	return suite.some((ins, i) => estVirage(ins) && ref.etats[i]?.orientation === 'bas');
}

/* ============================================================
   Exercices construits À LA MAIN
   ============================================================ */

/** Grille de l'exemple du contrat : 5 × 5, interdites B3 et C3, départ B5 vers le haut,
    étoile en D2. Plus court absolu = 5 (2 à droite, 3 en haut) → N = 7.

          A  B  C  D  E
       1  .  .  .  .  .
       2  .  .  .  ★  .
       3  .  X  X  .  .
       4  .  .  .  .  .
       5  .  R  .  .  .                                                               */
const PROG: ExerciceProgrammer = {
	type: 'deplacement',
	famille: 'absolue',
	colonnes: 5,
	lignes: 5,
	depart: B5,
	orientation: 'haut',
	interdites: [B3, C3],
	tache: {
		nature: 'programmer',
		cible: D2,
		max: 7,
		exemple: ['droite', 'droite', 'haut', 'haut', 'haut'],
	},
};

/** Même grille en relatif. Plus court = 7 (5 pas, et 2 virages au moins puisque le haut
    direct passe par B3) → N = 9. Exemple stocké : tourne à droite, C5, D5, tourne à
    gauche, D4, D3, D2. */
const PROG_REL: ExerciceProgrammer = {
	...PROG,
	famille: 'relative',
	tache: {
		nature: 'programmer',
		cible: D2,
		max: 9,
		exemple: ['tourneDroite', 'avance', 'avance', 'tourneGauche', 'avance', 'avance', 'avance'],
	},
};

/** Relatif, 6 × 6, départ C1 tourné vers le BAS.
    Juste : C2, C3, tourne à gauche (bas → droite), D3, E3.
    - case de départ comptée : avance, tourne à gauche, avance → C2, D2 ;
    - gauche/droite inversées (virage pris vers le bas) : tourne à droite (bas → gauche) → B3, A3 ;
    - rotation oubliée : 4 × avance → C5 ;
    - « tourne » qui avance : C2, C3, (droite) D3, E3, F3 ;
    - droite = côté de la grille : tourne à gauche fixe « gauche » → B3, A3 (même case que l'inversion) ;
    - instruction sautée : E2 (un des deux premiers « avance »), C5 (le virage), D3 (un des derniers). */
const SUIVRE_REL: ExerciceSuivre = {
	type: 'deplacement',
	famille: 'relative',
	colonnes: 6,
	lignes: 6,
	depart: c(2, 0),
	orientation: 'bas',
	interdites: [],
	tache: {
		nature: 'suivre',
		suite: ['avance', 'avance', 'tourneGauche', 'avance', 'avance'],
		arrivee: E3,
	},
};

/** Absolu, 5 × 5, départ C5. Juste : C4, C3, D3, E3.
    - case de départ comptée : haut, droite → C4, D4 ;
    - gauche/droite inversées : haut, haut, gauche, gauche → A3 ;
    - instruction sautée : E4 (un « haut » de moins) ou D3 (une « droite » de moins). */
const SUIVRE_ABS: ExerciceSuivre = {
	type: 'deplacement',
	famille: 'absolue',
	colonnes: 5,
	lignes: 5,
	depart: C5,
	orientation: 'haut',
	interdites: [],
	tache: { nature: 'suivre', suite: ['haut', 'haut', 'droite', 'droite'], arrivee: E3 },
};

/** Relatif, robot tourné vers le HAUT : C4, C3, tourne à droite, D3, E3. Aucun virage
    n'est pris vers le bas : l'inversion gauche/droite visée ne change rien. */
const SUIVRE_REL_HAUT: ExerciceSuivre = {
	...SUIVRE_ABS,
	famille: 'relative',
	tache: {
		nature: 'suivre',
		suite: ['avance', 'avance', 'tourneDroite', 'avance', 'avance'],
		arrivee: E3,
	},
};

/** Absolu, départ B5 : B4, B3, C3, D3, E3. Inverser donne B3, A3, puis la colonne
    avant A : la variante sort de la grille. */
const SUIVRE_ABS_SORTIE: ExerciceSuivre = {
	...SUIVRE_ABS,
	depart: B5,
	tache: { nature: 'suivre', suite: ['haut', 'haut', 'droite', 'droite', 'droite'], arrivee: E3 },
};

/** SUIVRE_ABS avec A3 interdite (le trajet juste ne la touche pas) : l'inversion
    gauche/droite y entre. */
const SUIVRE_ABS_INTERDITE: ExerciceSuivre = { ...SUIVRE_ABS, interdites: [A3] };

/** Absolu, départ C5 : D5, C5, C4, C3. Inverser donne B5, C5, C4, C3 = la bonne case. */
const SUIVRE_ABS_X: ExerciceSuivre = {
	...SUIVRE_ABS,
	tache: { nature: 'suivre', suite: ['droite', 'gauche', 'haut', 'haut'], arrivee: C3 },
};

/** Deux erreurs ciblées sur LA MÊME case. Absolu, 9 colonnes × 5 lignes, départ E5.
    Juste : → G5, ↑ G3, → I3, ← ×5 D3, → F3, ↓ F5.
    Case de départ comptée (chaque série perd un pas) : D, H, D, G×4, D, B → D5.
    Gauche/droite inversées : G, G, H, H, G, G, D×5, G, G, B, B → D5 aussi. */
const SUIVRE_COLLISION: ExerciceSuivre = {
	type: 'deplacement',
	famille: 'absolue',
	colonnes: 9,
	lignes: 5,
	depart: E5,
	orientation: 'haut',
	interdites: [],
	tache: {
		nature: 'suivre',
		suite: [
			'droite',
			'droite',
			'haut',
			'haut',
			'droite',
			'droite',
			'gauche',
			'gauche',
			'gauche',
			'gauche',
			'gauche',
			'droite',
			'droite',
			'bas',
			'bas',
		],
		arrivee: F5,
	},
};

/* Messages du contrat (§ 2.2). */
const MSG = {
	departCompte:
		'La case de départ ne compte pas. On compte 1 quand le robot arrive sur la case suivante.',
	gdAbsolu:
		'Regarde le sens de chaque flèche : gauche et droite sont les tiennes, comme quand tu lis.',
	gdRelatif:
		'Quand le robot regarde vers le bas, sa droite est du côté gauche de la grille. Imagine que tu es à sa place.',
	rotationOubliee: "Vérifie chaque « Tourne » : le robot change de sens avant d'avancer.",
	tourneAvance: '« Tourne » fait pivoter le robot sur place. Il reste sur la même case.',
	general: (arrivee: string) => `Le robot arrive en ${arrivee}. Suis le trajet numéro par numéro.`,
	exemple: "Voici un chemin possible. Il peut y en avoir d'autres.",
};

const FLECHES = /[\u2190-\u21ff\u25b2-\u25c5\u27f0-\u27ff\u2900-\u297f\u2b00-\u2bff]/u;
const MOTS_INTERDITS = /\bdevant\b|\bderrière\b|\ben avant\b|\ben arrière\b/i;

/* ============================================================
   Noms de case et libellés
   ============================================================ */
describe('noms de case et libellés d’instruction', () => {
	it('nomCase : lettre de colonne + numéro de ligne, ligne 1 en haut', () => {
		expect(nomCase(A1)).toBe('A1');
		expect(nomCase(B5)).toBe('B5');
		expect(nomCase(c(4, 0))).toBe('E1');
		expect(nomCase(c(5, 5))).toBe('F6');
	});

	it('nomCaseParle : « colonne B, ligne 5 »', () => {
		expect(nomCaseParle(B5)).toBe('colonne B, ligne 5');
		expect(nomCaseParle(A1)).toBe('colonne A, ligne 1');
	});

	it('caseDepuisNom : espaces et casse ignorés, case hors grille refusée', () => {
		expect(caseDepuisNom('B5', 5, 5)).toEqual(B5);
		expect(caseDepuisNom('  b5 ', 5, 5)).toEqual(B5);
		expect(caseDepuisNom('F6', 6, 6)).toEqual(c(5, 5));
		expect(caseDepuisNom('F6', 5, 5)).toBeNull(); // colonne F absente d'une grille 5 × 5
		expect(caseDepuisNom('A6', 5, 5)).toBeNull(); // ligne 6 absente
		expect(caseDepuisNom('A0', 5, 5)).toBeNull();
		expect(caseDepuisNom('B', 5, 5)).toBeNull();
		expect(caseDepuisNom('', 5, 5)).toBeNull();
	});

	it('aller-retour nom ↔ case sur les 36 cases d’une grille 6 × 6', () => {
		for (let col = 0; col < 6; col++)
			for (let lig = 0; lig < 6; lig++)
				expect(caseDepuisNom(nomCase(c(col, lig)), 6, 6)).toEqual(c(col, lig));
	});

	it('D18 : majuscule sur le bouton, minuscules en cours de texte', () => {
		expect(TOUTES.map(libelleInstruction)).toEqual([
			'Haut',
			'Bas',
			'Gauche',
			'Droite',
			'Avance',
			'Tourne à gauche',
			'Tourne à droite',
		]);
		expect(TOUTES.map(motInstruction)).toEqual([
			'haut',
			'bas',
			'gauche',
			'droite',
			'avance',
			'tourne à gauche',
			'tourne à droite',
		]);
	});

	it('grilleDe / departDe lisent l’exercice', () => {
		expect(grilleDe(PROG)).toEqual({ colonnes: 5, lignes: 5, interdites: [B3, C3] });
		expect(departDe(PROG)).toEqual({ case: B5, orientation: 'haut' });
	});
});

/* ============================================================
   decrireGrille — une description, deux rendus (critères 11 et 13)
   ============================================================ */
describe('decrireGrille — écrit et parlé (critères 11 et 13)', () => {
	it('écrit, programmer : texte exact du contrat', () => {
		expect(n(decrireGrille(PROG, 'ecrit'))).toBe(
			"Grille de 5 colonnes (A à E) et 5 lignes (1 à 5, ligne 1 en haut). Le robot part de la case B5, tourné vers le haut de la grille. L'étoile est en D2. Cases interdites : B3, C3.",
		);
	});

	it('parlé, programmer : texte exact du contrat, sans « A à E » ni nom de case compact', () => {
		const p = n(decrireGrille(PROG, 'parle'));
		expect(p).toBe(
			"Grille de 5 colonnes, de la lettre A à la lettre E, et 5 lignes, de 1 à 5, ligne 1 en haut. Le robot part de la colonne B, ligne 5, tourné vers le haut de la grille. L'étoile est en colonne D, ligne 2. Cases interdites : colonne B, ligne 3 ; colonne C, ligne 3.",
		);
		expect(p).not.toMatch(/\b[A-F] à [A-F]\b/);
		expect(p).not.toMatch(/\b[A-I]\d\b/);
	});

	it('suivre : ni étoile ni case interdite, mais l’orientation (écrit et parlé)', () => {
		expect(n(decrireGrille(SUIVRE_REL, 'ecrit'))).toBe(
			'Grille de 6 colonnes (A à F) et 6 lignes (1 à 6, ligne 1 en haut). Le robot part de la case C1, tourné vers le bas de la grille.',
		);
		expect(n(decrireGrille(SUIVRE_REL, 'parle'))).toBe(
			'Grille de 6 colonnes, de la lettre A à la lettre F, et 6 lignes, de 1 à 6, ligne 1 en haut. Le robot part de la colonne C, ligne 1, tourné vers le bas de la grille.',
		);
	});

	it('une seule case interdite : au singulier', () => {
		const ex: ExerciceProgrammer = { ...PROG, interdites: [B3] };
		expect(n(decrireGrille(ex, 'ecrit'))).toMatch(/L'étoile est en D2\. Case interdite : B3\.$/);
		expect(n(decrireGrille(ex, 'parle'))).toMatch(/Case interdite : colonne B, ligne 3\.$/);
	});

	it('cases interdites dans l’ordre de lecture : ligne par ligne, puis de gauche à droite', () => {
		const ex: ExerciceProgrammer = { ...PROG, interdites: [A4, C3, C2, B3] };
		expect(n(decrireGrille(ex, 'ecrit'))).toMatch(/Cases interdites : C2, B3, C3, A4\.$/);
		expect(n(decrireGrille(ex, 'parle'))).toMatch(
			/Cases interdites : colonne C, ligne 2 ; colonne B, ligne 3 ; colonne C, ligne 3 ; colonne A, ligne 4\.$/,
		);
	});

	it('critère 11 : l’orientation de départ est toujours dite, dans les deux familles et les deux rendus', () => {
		for (const o of HORAIRE)
			for (const famille of ['absolue', 'relative'] as const) {
				const ex: ExerciceProgrammer = { ...PROG, famille, orientation: o };
				expect(n(decrireGrille(ex, 'ecrit')), `${famille} ${o}`).toContain(
					`Le robot part de la case B5, tourné ${SENS[o]}.`,
				);
				expect(n(decrireGrille(ex, 'parle')), `${famille} ${o}`).toContain(
					`Le robot part de la colonne B, ligne 5, tourné ${SENS[o]}.`,
				);
			}
	});

	it('critère 13 : aucun « devant », « derrière », « en avant », « en arrière », aucune flèche, jamais « arrivée » ni « trajet »', () => {
		const exercices: ExerciceDeplacement[] = [
			PROG,
			PROG_REL,
			SUIVRE_REL,
			SUIVRE_ABS,
			SUIVRE_COLLISION,
		];
		for (const famille of ['absolue', 'relative'] as const)
			for (let q = 0; q < 8; q++) {
				exercices.push(tirerSuivre(famille, q, mulberry32(700 + q)));
				exercices.push(tirerProgrammer(famille, q, mulberry32(800 + q)));
			}
		for (const ex of exercices)
			for (const forme of ['ecrit', 'parle'] as const) {
				const t = decrireGrille(ex, forme);
				const ctx = `${forme} : ${t}`;
				expect(t, ctx).not.toMatch(MOTS_INTERDITS);
				expect(t, ctx).not.toMatch(FLECHES);
				expect(t, ctx).not.toMatch(/arrivée|trajet/i);
				expect(n(t), ctx).toContain(`tourné ${SENS[ex.orientation]}`);
			}
	});

	it('suivre : la description ne donne jamais la case d’arrivée (c’est la question)', () => {
		const exercices: ExerciceSuivre[] = [SUIVRE_REL, SUIVRE_ABS];
		for (const famille of ['absolue', 'relative'] as const)
			for (let graine = 1; graine <= 15; graine++)
				exercices.push(tirerSuivre(famille, graine % 8, mulberry32(graine)));
		for (const ex of exercices) {
			const arrivee = tacheSuivre(ex).arrivee;
			expect(decrireGrille(ex, 'ecrit')).not.toMatch(new RegExp(`\\b${nom(arrivee)}\\b`));
			expect(n(decrireGrille(ex, 'parle'))).not.toContain(
				`colonne ${nom(arrivee)[0]}, ligne ${arrivee.lig + 1}`,
			);
			expect(decrireGrille(ex, 'ecrit')).not.toMatch(/étoile/);
		}
	});

	it('parleExercice : la description parlée, puis une phrase par instruction en suivre ; rien de plus en programmer', () => {
		const d = n(decrireGrille(SUIVRE_REL, 'parle'));
		const p = n(parleExercice(SUIVRE_REL));
		expect(p.startsWith(d)).toBe(true);
		expect(p.slice(d.length).trim()).toBe(
			'Instruction 1 : avance. Instruction 2 : avance. Instruction 3 : tourne à gauche. Instruction 4 : avance. Instruction 5 : avance.',
		);
		expect(n(parleExercice(PROG))).toBe(n(decrireGrille(PROG, 'parle')));
	});

	it('critère 3 : la consigne de « programmer » affiche N', () => {
		expect(n(consigneEcran(PROG))).toBe(
			"Programme le robot pour qu'il s'arrête sur l'étoile, avec 7 instructions au maximum. Il doit éviter les cases interdites et rester dans la grille.",
		);
		expect(n(consigneEcran(PROG_REL))).toContain('avec 9 instructions au maximum');
		expect(n(consigneEcran(SUIVRE_REL))).toBe(
			"Suis les instructions dans l'ordre. Touche la case où le robot arrive.",
		);
	});
});

/* ============================================================
   Erreurs simulées et diagnostic (critère 2)
   ============================================================ */
describe('casesErronees — programmes mal lus, simulés sur la grille (critère 2)', () => {
	it('les erreurs visées : départ compté et gauche/droite inversées partout, rotation oubliée en relatif', () => {
		expect([...ERREURS_VISEES.absolue].sort()).toEqual(['departCompte', 'gaucheDroiteInversees']);
		expect([...ERREURS_VISEES.relative].sort()).toEqual([
			'departCompte',
			'gaucheDroiteInversees',
			'rotationOubliee',
		]);
	});

	it('relatif, robot tourné vers le bas : une case par erreur, calculée à la main', () => {
		const attendu: Record<ErreurSuivre, string[]> = {
			departCompte: ['D2'],
			gaucheDroiteInversees: ['A3'],
			rotationOubliee: ['C5'],
			tourneAvance: ['F3'],
			droiteCoteGrille: ['A3'],
			instructionSautee: ['C5', 'D3', 'E2'],
		};
		for (const e of TOUTES_ERREURS)
			expect(noms(casesErronees(SUIVRE_REL, e)), e).toEqual(attendu[e]);
	});

	it('absolu : départ compté, inversion, instruction sautée ; les erreurs de virage sont vides', () => {
		expect(noms(casesErronees(SUIVRE_ABS, 'departCompte'))).toEqual(['D4']);
		expect(noms(casesErronees(SUIVRE_ABS, 'gaucheDroiteInversees'))).toEqual(['A3']);
		expect(noms(casesErronees(SUIVRE_ABS, 'instructionSautee'))).toEqual(['D3', 'E4']);
		for (const e of ['rotationOubliee', 'tourneAvance', 'droiteCoteGrille'] as const)
			expect(casesErronees(SUIVRE_ABS, e), e).toEqual([]);
	});

	it('critère 2 : l’inversion gauche/droite ne vise QUE les virages pris robot tourné vers le bas', () => {
		// Vers le haut, inverser chaque virage donnerait A3 ; la règle ne change rien,
		// donc la variante retombe sur la bonne case et disparaît.
		expect(casesErronees(SUIVRE_REL_HAUT, 'gaucheDroiteInversees')).toEqual([]);
		expect(noms(casesErronees(SUIVRE_REL_HAUT, 'departCompte'))).toEqual(['D4']);
	});

	it('une variante qui sort de la grille ou entre dans une case interdite est écartée', () => {
		expect(casesErronees(SUIVRE_ABS_SORTIE, 'gaucheDroiteInversees')).toEqual([]);
		expect(noms(casesErronees(SUIVRE_ABS_SORTIE, 'departCompte'))).toEqual(['D4']);
		expect(casesErronees(SUIVRE_ABS_INTERDITE, 'gaucheDroiteInversees')).toEqual([]);
		expect(noms(casesErronees(SUIVRE_ABS_INTERDITE, 'departCompte'))).toEqual(['D4']);
	});

	it('une variante qui retombe sur la bonne case est écartée', () => {
		expect(casesErronees(SUIVRE_ABS_X, 'gaucheDroiteInversees')).toEqual([]);
	});

	it('sans doublon, et dans un ordre déterministe', () => {
		for (const ex of [SUIVRE_REL, SUIVRE_ABS, SUIVRE_COLLISION])
			for (const e of TOUTES_ERREURS) {
				const cs = casesErronees(ex, e).map(nom);
				expect(new Set(cs).size, e).toBe(cs.length);
				expect(casesErronees(ex, e).map(nom), e).toEqual(cs);
			}
	});
});

describe('diagnostiquer — toutes les erreurs qui mènent à la case choisie, dans l’ordre du type', () => {
	it('relatif, robot tourné vers le bas', () => {
		expect(diagnostiquer(SUIVRE_REL, D2)).toEqual(['departCompte']);
		expect(diagnostiquer(SUIVRE_REL, A3)).toEqual(['gaucheDroiteInversees', 'droiteCoteGrille']);
		expect(diagnostiquer(SUIVRE_REL, C5)).toEqual(['rotationOubliee', 'instructionSautee']);
		expect(diagnostiquer(SUIVRE_REL, F3)).toEqual(['tourneAvance']);
		expect(diagnostiquer(SUIVRE_REL, E2)).toEqual(['instructionSautee']);
		expect(diagnostiquer(SUIVRE_REL, A1)).toEqual([]);
		expect(diagnostiquer(SUIVRE_REL, E3)).toEqual([]); // la bonne case n'est l'erreur de personne
	});

	it('deux erreurs ciblées sur la même case', () => {
		expect(diagnostiquer(SUIVRE_COLLISION, D5)).toEqual(['departCompte', 'gaucheDroiteInversees']);
	});
});

describe('retourSuivre — message ciblé si UNE seule erreur ciblée correspond, général sinon', () => {
	it('bonne case : bravo, la case est redite', () => {
		const r = retourSuivre(SUIVRE_REL, E3);
		expect(r.juste).toBe(true);
		expect(r.erreur).toBeNull();
		expect(n(r.message)).toBe('Bravo, le robot arrive bien en E3 !');
		expect(n(r.resume)).toBe('Bravo, le robot arrive bien en E3.');
	});

	it('case de départ comptée : message ciblé, résumé avec les deux cases', () => {
		const r = retourSuivre(SUIVRE_REL, D2);
		expect(r).toMatchObject({ juste: false, erreur: 'departCompte' });
		expect(n(r.message)).toBe(MSG.departCompte);
		expect(n(r.resume)).toBe("Ce n'est pas ça. Le robot arrive en E3 ; tu as choisi D2.");
	});

	it('gauche/droite inversées (relatif) : « droiteCoteGrille », sur la même case, ne compte pas', () => {
		const r = retourSuivre(SUIVRE_REL, A3);
		expect(r.erreur).toBe('gaucheDroiteInversees');
		expect(n(r.message)).toBe(MSG.gdRelatif);
	});

	it('rotation oubliée : « instructionSautee », sur la même case, ne compte pas', () => {
		const r = retourSuivre(SUIVRE_REL, C5);
		expect(r.erreur).toBe('rotationOubliee');
		expect(n(r.message)).toBe(MSG.rotationOubliee);
	});

	it('« tourne » qui avance : message ciblé', () => {
		const r = retourSuivre(SUIVRE_REL, F3);
		expect(r.erreur).toBe('tourneAvance');
		expect(n(r.message)).toBe(MSG.tourneAvance);
	});

	it('gauche/droite inversées (absolu) : le message des flèches', () => {
		const r = retourSuivre(SUIVRE_ABS, A3);
		expect(r.erreur).toBe('gaucheDroiteInversees');
		expect(n(r.message)).toBe(MSG.gdAbsolu);
		expect(retourSuivre(SUIVRE_ABS, D4).erreur).toBe('departCompte');
	});

	it('seule « instructionSautee » correspond : message général, aucune erreur nommée', () => {
		for (const [ex, x] of [
			[SUIVRE_REL, E2],
			[SUIVRE_ABS, E4],
		] as const) {
			const r = retourSuivre(ex, x);
			expect(r.juste).toBe(false);
			expect(r.erreur).toBeNull();
			expect(n(r.message)).toBe(MSG.general('E3'));
		}
	});

	it('aucune erreur ne correspond : message général', () => {
		const r = retourSuivre(SUIVRE_REL, A1);
		expect(r.erreur).toBeNull();
		expect(n(r.message)).toBe(MSG.general('E3'));
		expect(n(r.resume)).toBe("Ce n'est pas ça. Le robot arrive en E3 ; tu as choisi A1.");
	});

	it('deux erreurs ciblées sur la même case : message général, aucune erreur nommée', () => {
		const r = retourSuivre(SUIVRE_COLLISION, D5);
		expect(r.juste).toBe(false);
		expect(r.erreur).toBeNull();
		expect(n(r.message)).toBe(MSG.general('F5'));
	});
});

/* ============================================================
   retourProgrammer — critères 4, 5, 6
   ============================================================ */
describe('retourProgrammer — tout chemin valide est juste (critère 4)', () => {
	it('le chemin le plus court : bravo, sans exemple', () => {
		const r = retourProgrammer(PROG, ['droite', 'droite', 'haut', 'haut', 'haut']);
		expect(r.juste).toBe(true);
		expect(r.issue).toEqual({ type: 'atteint' });
		expect(r.montrerExemple).toBe(false);
		expect(n(r.message)).toBe("Bravo, ton robot s'arrête sur l'étoile !");
		expect(n(r.resume)).toBe("Bravo, ton robot s'arrête sur l'étoile !");
	});

	it('un autre chemin, et un chemin de N instructions : justes aussi, sans « plus court »', () => {
		// B4, C4, D4, D3, D2.
		expect(retourProgrammer(PROG, ['haut', 'droite', 'droite', 'haut', 'haut']).juste).toBe(true);
		// C5, D5, E5, E4, E3, E2, D2 : 7 instructions = N.
		const long = retourProgrammer(PROG, [
			'droite',
			'droite',
			'droite',
			'haut',
			'haut',
			'haut',
			'gauche',
		]);
		expect(long.juste).toBe(true);
		expect(long.message).not.toMatch(/court/i);
		// Relatif : B4, tourne à droite, C4, D4, tourne à gauche, D3, D2.
		expect(
			retourProgrammer(PROG_REL, [
				'avance',
				'tourneDroite',
				'avance',
				'avance',
				'tourneGauche',
				'avance',
				'avance',
			]).juste,
		).toBe(true);
	});

	it('case interdite à l’instruction 2 : numéro = index + 1, puis l’exemple', () => {
		const r = retourProgrammer(PROG, ['haut', 'haut']);
		expect(r.juste).toBe(false);
		expect(r.issue).toEqual({ type: 'interdite', index: 1, case: B3 });
		expect(r.montrerExemple).toBe(true);
		expect(
			n(r.message).startsWith(
				"À l'instruction 2, le robot entre dans une case interdite. La prochaine fois, change ta suite à partir de cette instruction.",
			),
		).toBe(true);
		expect(n(r.message)).toContain(MSG.exemple);
		expect(n(r.resume)).toBe("À l'instruction 2, le robot entre dans une case interdite.");
	});

	it('sortie de la grille à l’instruction 4', () => {
		const r = retourProgrammer(PROG, ['droite', 'droite', 'droite', 'droite']);
		expect(r.issue).toEqual({ type: 'sortie', index: 3, vers: 'droite' });
		expect(
			n(r.message).startsWith(
				"À l'instruction 4, le robot sort de la grille. La prochaine fois, change ta suite à partir de cette instruction.",
			),
		).toBe(true);
		expect(n(r.resume)).toBe("À l'instruction 4, le robot sort de la grille.");
	});

	it('arrêt ailleurs : la case d’arrêt et l’étoile sont nommées', () => {
		const r = retourProgrammer(PROG, ['droite', 'haut']); // C5, C4
		expect(r.issue).toEqual({ type: 'arretAilleurs', arrivee: C4 });
		expect(n(r.message).startsWith("Ton robot s'arrête en C4. L'étoile est en D2.")).toBe(true);
		expect(n(r.resume)).toBe("Ton robot s'arrête en C4.");
		expect(n(retourProgrammer(PROG_REL, ['tourneGauche', 'avance']).message)).toMatch(
			/^Ton robot s'arrête en A5\. L'étoile est en D2\./,
		);
	});

	it('critère 4 : passer sur l’étoile puis repartir, c’est faux', () => {
		const r = retourProgrammer(PROG, ['droite', 'droite', 'haut', 'haut', 'haut', 'haut']); // … D2, D1
		expect(r.juste).toBe(false);
		expect(r.issue).toEqual({ type: 'cibleTraversee', arrivee: D1 });
		expect(
			n(r.message).startsWith(
				"Ton robot passe sur l'étoile, puis il repart. Il doit s'arrêter dessus.",
			),
		).toBe(true);
		expect(n(r.resume)).toBe("Ton robot passe sur l'étoile, puis il repart.");
	});

	it('critère 6 : une suite mélangée est fausse même si elle arrive sur l’étoile', () => {
		// C5, D5, D4, D3, puis « avance » (tourné vers le haut) → D2.
		const melange = retourProgrammer(PROG, ['droite', 'droite', 'haut', 'haut', 'avance']);
		expect(melange.juste).toBe(false);
		expect(melange.montrerExemple).toBe(true);
		expect(retourProgrammer(PROG_REL, ['droite', 'droite', 'haut', 'haut', 'haut']).juste).toBe(
			false,
		);
	});
});

/* ============================================================
   D19 — arbitrages du 31/12/2026 (762-amendements.md)
   ============================================================ */
describe('D19 — arbitrages des ambiguïtés du contrat', () => {
	it('D19.1 : un pas isolé est perdu par « case de départ comptée » (absolu)', () => {
		// C5 : haut → C4, droite ×2 → E4, haut ×2 → E2. Séries : [haut] [droite ×2] [haut ×2].
		// Chaque série perd un pas : droite, haut → D5, D4. (Garder le pas isolé donnerait D3.)
		const ex: ExerciceSuivre = {
			...SUIVRE_ABS,
			tache: { nature: 'suivre', suite: ['haut', 'droite', 'droite', 'haut', 'haut'], arrivee: E2 },
		};
		expect(noms(casesErronees(ex, 'departCompte'))).toEqual(['D4']);
		expect(retourSuivre(ex, D4).erreur).toBe('departCompte');
	});

	it('D19.1 : une variante qui reste sur la case de départ est candidate (elle diffère de l’arrivée)', () => {
		// C5 : haut, droite → C4, D4. Deux pas isolés, tous deux perdus : le robot reste en C5.
		const ex: ExerciceSuivre = {
			...SUIVRE_ABS,
			tache: { nature: 'suivre', suite: ['haut', 'droite'], arrivee: D4 },
		};
		expect(noms(casesErronees(ex, 'departCompte'))).toEqual(['C5']);
		expect(diagnostiquer(ex, C5)).toContain('departCompte');
	});

	it('D19.1 : en relatif, le premier « avance » isolé est perdu, le virage est gardé', () => {
		// C5 vers le haut : avance → C4, tourne à droite, avance ×2 → D4, E4.
		// Variante : tourne à droite, avance → D5. (Garder l'avance isolée donnerait D4.)
		const ex: ExerciceSuivre = {
			...SUIVRE_REL_HAUT,
			tache: {
				nature: 'suivre',
				suite: ['avance', 'tourneDroite', 'avance', 'avance'],
				arrivee: E4,
			},
		};
		expect(noms(casesErronees(ex, 'departCompte'))).toEqual(['D5']);
	});

	it('D19.2 : c’est l’orientation de la VARIANTE qui décide de l’inversion suivante', () => {
		// 6 × 6, C1 vers le bas ; avance ×2, (tourne à droite, avance) ×2, tourne à droite, avance ×2.
		// Juste : C2, C3, gauche, B3, haut, B2, droite, C2, D2.
		// Variante : C3 ; 1er virage vers le bas → inversé (droite) ; D3 ; 2e virage, la
		// variante regarde à droite → gardé (bas) ; D4 ; 3e virage, la variante regarde vers le
		// bas → inversé (droite) ; E4, F4. Décider sur le trajet juste (qui regarde vers le
		// haut au 3e virage) donnerait B4.
		const ex: ExerciceSuivre = {
			...SUIVRE_REL,
			tache: {
				nature: 'suivre',
				suite: [
					'avance',
					'avance',
					'tourneDroite',
					'avance',
					'tourneDroite',
					'avance',
					'tourneDroite',
					'avance',
					'avance',
				],
				arrivee: D2,
			},
		};
		expect(noms(casesErronees(ex, 'gaucheDroiteInversees'))).toEqual(['F4']);
	});

	it('D19.3 : la phrase du chemin possible termine le message de chaque échec, jamais celui d’une réussite', () => {
		const echecs: Instruction[][] = [
			['haut', 'haut'], // case interdite
			['droite', 'droite', 'droite', 'droite'], // sortie
			['droite', 'haut'], // arrêt ailleurs
			['droite', 'droite', 'haut', 'haut', 'haut', 'haut'], // étoile traversée
			['droite', 'droite', 'haut', 'haut', 'avance'], // familles mélangées
		];
		for (const s of echecs) {
			const r = retourProgrammer(PROG, s);
			expect(r.juste, s.join(' ')).toBe(false);
			expect(n(r.message).endsWith(MSG.exemple), s.join(' ')).toBe(true);
		}
		expect(
			n(retourProgrammer(PROG, ['droite', 'droite', 'haut', 'haut', 'haut']).message),
		).not.toContain('chemin possible');
	});

	it('D19.4 : une suite plus longue que N est fausse, même si elle s’arrête sur l’étoile (absolu)', () => {
		// N = 7. Une suite absolue qui atteint D2 depuis B5 a une longueur impaire (distance 5) :
		// la plus proche au-dessus de N en compte 9. C5, D5, E5, E4, E3, E2, E1, D1, D2.
		const s: Instruction[] = [
			'droite',
			'droite',
			'droite',
			'haut',
			'haut',
			'haut',
			'haut',
			'gauche',
			'bas',
		];
		const r = retourProgrammer(PROG, s);
		expect(r.issue).toEqual({ type: 'atteint' });
		expect(r.juste).toBe(false);
		expect(r.montrerExemple).toBe(true);
		expect(n(r.message)).toBe(`Il faut 7 instructions au maximum. ${MSG.exemple}`);
		expect(n(r.resume)).toBe('Il faut 7 instructions au maximum.');
		expect(corrigerDeplacement(PROG, { nature: 'programmer', suite: s }).juste).toBe(false);
	});

	it('D19.4 : N + 1 instructions qui finissent sur l’étoile, c’est faux ; N, c’est juste (relatif)', () => {
		// N = 9. Exemple (7) précédé de « tourne à droite, tourne à gauche » : 9, juste.
		// Puis un dernier virage sur l'étoile : 10, faux.
		const neuf: Instruction[] = [
			'tourneDroite',
			'tourneGauche',
			...tacheProgrammer(PROG_REL).exemple,
		];
		expect(retourProgrammer(PROG_REL, neuf).juste).toBe(true);
		const dix: Instruction[] = [...neuf, 'tourneDroite'];
		const r = retourProgrammer(PROG_REL, dix);
		expect(r.issue).toEqual({ type: 'atteint' });
		expect(r.juste).toBe(false);
		expect(n(r.message)).toBe(`Il faut 9 instructions au maximum. ${MSG.exemple}`);
	});
});

describe('corrigerDeplacement — LA correction de tous les chemins', () => {
	it('suivre : donnée « Case … », attendue « Case … », retour de retourSuivre', () => {
		const faux = corrigerDeplacement(SUIVRE_REL, { nature: 'suivre', case: D2 });
		expect(faux).toMatchObject({
			vide: false,
			juste: false,
			donnee: 'Case D2',
			attendue: 'Case E3',
		});
		expect(faux.message).toBe(retourSuivre(SUIVRE_REL, D2).message);
		expect(corrigerDeplacement(SUIVRE_REL, { nature: 'suivre', case: E3 })).toMatchObject({
			vide: false,
			juste: true,
			donnee: 'Case E3',
		});
	});

	it('programmer : donnée = donneeProgrammer, attendue = l’exemple', () => {
		const r = corrigerDeplacement(PROG, { nature: 'programmer', suite: ['haut', 'haut'] });
		expect(r.vide).toBe(false);
		expect(r.juste).toBe(false);
		expect(n(r.donnee)).toBe("Haut, haut (case interdite B3 à l'instruction 2)");
		expect(n(r.attendue)).toBe('Par exemple : droite, droite, haut, haut, haut');
	});

	it('réponse vide, ou de nature différente de la tâche : vide, rien à journaliser sauf l’attendue', () => {
		const videSuivre = {
			vide: true,
			juste: false,
			message: '',
			resume: '',
			donnee: '',
			attendue: 'Case E3',
		};
		expect(corrigerDeplacement(SUIVRE_REL, { nature: 'suivre', case: null })).toEqual(videSuivre);
		expect(corrigerDeplacement(SUIVRE_REL, { nature: 'programmer', suite: ['avance'] })).toEqual(
			videSuivre,
		);
		const videProg = corrigerDeplacement(PROG, { nature: 'programmer', suite: [] });
		expect(videProg).toMatchObject({
			vide: true,
			juste: false,
			message: '',
			resume: '',
			donnee: '',
		});
		expect(corrigerDeplacement(PROG, { nature: 'suivre', case: D2 }).vide).toBe(true);
	});
});

/* ============================================================
   Trajet montré après validation (critère 5)
   ============================================================ */
describe('trajetLisible — une étape par instruction exécutée, puis la conclusion', () => {
	it('chemin juste en absolu', () => {
		const t = trajetLisible(PROG, ['droite', 'droite', 'haut', 'haut', 'haut']);
		expect(t.etapes.map(n)).toEqual([
			'Droite : C5.',
			'Droite : D5.',
			'Haut : D4.',
			'Haut : D3.',
			'Haut : D2.',
		]);
		expect(n(t.conclusion)).toBe("Le robot s'arrête sur l'étoile, en D2.");
	});

	it('case interdite : l’étape fautive le dit, les instructions suivantes ne sont pas listées', () => {
		const t = trajetLisible(PROG, ['haut', 'haut', 'droite']);
		expect(t.etapes.map(n)).toEqual([
			'Haut : B4.',
			"Haut : B3 est une case interdite. Le trajet s'arrête.",
		]);
		expect(n(t.conclusion)).toBe("Le robot s'arrête en B4. L'étoile est en D2.");
	});

	it('sortie de la grille', () => {
		const t = trajetLisible(PROG, ['droite', 'droite', 'droite', 'droite']);
		expect(t.etapes.map(n)).toEqual([
			'Droite : C5.',
			'Droite : D5.',
			'Droite : E5.',
			"Droite : le robot sortirait de la grille. Le trajet s'arrête.",
		]);
		expect(n(t.conclusion)).toBe("Le robot s'arrête en E5. L'étoile est en D2.");
	});

	it('critère 12 : un virage dit que le robot reste sur sa case et vers où il regarde', () => {
		const t = trajetLisible(PROG_REL, ['avance', 'tourneDroite']);
		expect(t.etapes.map(n)).toEqual([
			'Avance : B4.',
			'Tourne à droite : le robot reste en B4 et regarde vers le côté droit de la grille.',
		]);
		expect(n(trajetLisible(PROG_REL, ['avance', 'avance']).etapes[1])).toBe(
			"Avance : B3 est une case interdite. Le trajet s'arrête.",
		);
	});

	it('suivre, robot tourné vers le bas : tourne à gauche → il regarde le côté droit ; conclusion « arrive en »', () => {
		const t = trajetLisible(SUIVRE_REL, tacheSuivre(SUIVRE_REL).suite);
		expect(t.etapes.map(n)).toEqual([
			'Avance : C2.',
			'Avance : C3.',
			'Tourne à gauche : le robot reste en C3 et regarde vers le côté droit de la grille.',
			'Avance : D3.',
			'Avance : E3.',
		]);
		expect(n(t.conclusion)).toBe('Le robot arrive en E3.');
	});

	it('étoile traversée : la conclusion dit où il s’arrête et où est l’étoile', () => {
		expect(
			n(trajetLisible(PROG, ['droite', 'droite', 'haut', 'haut', 'haut', 'haut']).conclusion),
		).toBe("Le robot s'arrête en D1. L'étoile est en D2.");
	});
});

/* ============================================================
   Composition : compteur et annonces (critère 14)
   ============================================================ */
describe('compteurTexte et ANNONCES (critère 14)', () => {
	it('compteur : singulier pour 0 et 1', () => {
		expect(n(compteurTexte(0, 8))).toBe('0 instruction sur 8 au maximum');
		expect(n(compteurTexte(1, 8))).toBe('1 instruction sur 8 au maximum');
		expect(n(compteurTexte(3, 8))).toBe('3 instructions sur 8 au maximum');
	});

	it('annonces : textes exacts, instruction en minuscules', () => {
		expect(n(ANNONCES.ajout('haut', 3, 8))).toBe('Ajouté : haut. 3 sur 8.');
		expect(n(ANNONCES.ajout('tourneGauche', 1, 9))).toBe('Ajouté : tourne à gauche. 1 sur 9.');
		expect(n(ANNONCES.effacement('haut', 2, 8))).toBe('Effacé : haut. 2 sur 8.');
		expect(n(ANNONCES.toutEffacer(8))).toBe('Suite effacée. 0 sur 8.');
		expect(n(ANNONCES.pleine(8))).toBe(
			'Tu as utilisé tes 8 instructions. Efface une instruction pour changer.',
		);
		expect(n(ANNONCES.vide())).toBe("Il n'y a rien à effacer.");
	});

	it('critère 14 : aucune annonce ne donne une case, une position ou une alerte', () => {
		const annonces: string[] = [ANNONCES.vide()];
		for (let max = 5; max <= 10; max++) {
			annonces.push(ANNONCES.toutEffacer(max), ANNONCES.pleine(max));
			for (const ins of TOUTES)
				for (let k = 0; k <= max; k++)
					annonces.push(ANNONCES.ajout(ins, k, max), ANNONCES.effacement(ins, k, max));
		}
		expect(annonces.length).toBeGreaterThan(400);
		for (const a of annonces) {
			expect(a).not.toMatch(/\b[A-J]\d{1,2}\b/);
			expect(a).not.toMatch(/case|ligne|colonne|position|étoile|interdit|sort|grille|attention/i);
		}
	});
});

/* ============================================================
   Journal de l'encadrant (critère 8)
   ============================================================ */
describe('journal — énoncé lisible hors de l’appli, donnée et attendue (critère 8)', () => {
	it('suivre : description, instructions en minuscules, question ; jamais la réponse', () => {
		const e = n(enonceJournal(SUIVRE_REL));
		expect(e.startsWith(n(decrireGrille(SUIVRE_REL, 'ecrit')))).toBe(true);
		expect(e).toContain('Instructions : avance, avance, tourne à gauche, avance, avance.');
		expect(e.endsWith('Sur quelle case arrive le robot ? @')).toBe(true);
		for (const morceau of ['6 colonnes', '6 lignes', 'C1', 'vers le bas de la grille'])
			expect(e).toContain(morceau);
		expect(e).not.toMatch(/\bE3\b/);
	});

	it('programmer : taille, départ et sens, étoile, N et la palette de la famille', () => {
		const e = n(enonceJournal(PROG));
		expect(e.startsWith(n(decrireGrille(PROG, 'ecrit')))).toBe(true);
		expect(e).toContain(
			"Écrire 7 instructions au maximum (haut, bas, gauche, droite) pour amener le robot sur l'étoile.",
		);
		for (const morceau of ['5 colonnes', '5 lignes', 'B5', 'vers le haut de la grille', 'D2'])
			expect(e).toContain(morceau);
		expect(n(enonceJournal(PROG_REL))).toContain(
			"Écrire 9 instructions au maximum (avance, tourne à gauche, tourne à droite) pour amener le robot sur l'étoile.",
		);
	});

	it('donneeProgrammer : la suite donnée, première lettre en majuscule, puis ce qui s’est passé', () => {
		expect(n(donneeProgrammer(PROG, ['haut', 'haut']))).toBe(
			"Haut, haut (case interdite B3 à l'instruction 2)",
		);
		expect(n(donneeProgrammer(PROG, ['droite', 'droite', 'droite', 'droite']))).toBe(
			"Droite, droite, droite, droite (sort de la grille à l'instruction 4)",
		);
		expect(n(donneeProgrammer(PROG, ['droite', 'haut']))).toBe("Droite, haut (s'arrête en C4)");
		expect(n(donneeProgrammer(PROG, ['droite', 'droite', 'haut', 'haut', 'haut', 'haut']))).toBe(
			"Droite, droite, haut, haut, haut, haut (passe sur l'étoile puis s'arrête en D1)",
		);
		expect(n(donneeProgrammer(PROG_REL, ['tourneGauche', 'avance']))).toBe(
			"Tourne à gauche, avance (s'arrête en A5)",
		);
	});

	it('attendueDeplacement : la case en suivre, l’exemple stocké en programmer', () => {
		expect(n(attendueDeplacement(SUIVRE_REL))).toBe('Case E3');
		expect(n(attendueDeplacement(PROG))).toBe('Par exemple : droite, droite, haut, haut, haut');
		expect(n(attendueDeplacement(PROG_REL))).toBe(
			'Par exemple : tourne à droite, avance, avance, tourne à gauche, avance, avance, avance',
		);
	});
});

describe('itemDeplacement — item de repli', () => {
	it('suivre : énoncé du journal, réponse = nom de la case, aller-retour de correction', () => {
		const item = itemDeplacement(SUIVRE_REL);
		expect(item.text).toBe(enonceJournal(SUIVRE_REL));
		expect(item.parle).toBe(parleExercice(SUIVRE_REL));
		expect(item.answer).toBe('E3');
		expect(item.kind).toBe('text');
		expect(item.figure?.balisage).toContain('<svg');
		expect(item.deplacement?.exercice).toEqual(SUIVRE_REL);
		expect(checkItemAnswer(item, String(item.answer))).toBe(true);
		expect(checkItemAnswer(item, 'e3')).toBe(true);
		expect(checkItemAnswer(item, 'D2')).toBe(false);
	});

	it('programmer : réponse = l’attendue, aller-retour de correction', () => {
		const item = itemDeplacement(PROG);
		expect(item.answer).toBe(attendueDeplacement(PROG));
		expect(checkItemAnswer(item, String(item.answer))).toBe(true);
	});

	it('aller-retour sur des exercices tirés, des deux natures et des deux familles', () => {
		for (const famille of ['absolue', 'relative'] as const)
			for (let q = 0; q < 8; q++)
				for (const ex of [
					tirerSuivre(famille, q, mulberry32(q + 1)),
					tirerProgrammer(famille, q, mulberry32(q + 1)),
				]) {
					const item = itemDeplacement(ex);
					expect(
						checkItemAnswer(item, String(item.answer)),
						`${famille} q${q} ${ex.tache.nature}`,
					).toBe(true);
					if (estSuivreRef(ex)) expect(item.answer).toBe(nom(tacheSuivre(ex).arrivee));
				}
	});
});

/* ============================================================
   Tirage (§ 2.3) — invariants par échantillon
   ============================================================ */

const PALIER_REF = (q: number): 0 | 1 | 2 => (q <= 1 ? 0 : q <= 4 ? 1 : 2);
const TAILLE_REF = (q: number): number => (q >= 6 ? 6 : 5);

/** Écarts d'un exercice « suivre » aux invariants du contrat ; liste vide = conforme. */
function ecartsSuivre(ex: ExerciceDeplacement, famille: FamilleInstructions, q: number): string[] {
	const v: string[] = [];
	if (ex.type !== 'deplacement') v.push('type');
	if (ex.famille !== famille) v.push(`famille ${ex.famille}`);
	const t = TAILLE_REF(q);
	if (ex.colonnes !== t || ex.lignes !== t)
		v.push(`grille ${ex.colonnes}×${ex.lignes} au lieu de ${t}×${t}`);
	if (!estSuivreRef(ex)) return [...v, 'nature ≠ suivre'];
	const { suite, arrivee } = tacheSuivre(ex);
	if (famille === 'absolue' && ex.orientation !== 'haut')
		v.push(`orientation ${ex.orientation} en absolu`);
	if (ex.interdites.length > 0) v.push('cases interdites en suivre');
	if (!suite.every((i) => paletteDe(famille).includes(i))) v.push('critère 6 : suite mélangée');
	const ref = refSimuler(grilleRef(ex), departRef(ex), suite);
	if (ref.arret.type !== 'fin') return [...v, `simulation arrêtée : ${ref.arret.type}`];
	const fin = ref.etats[ref.etats.length - 1].case;
	if (!meme(fin, arrivee)) v.push(`arrivée stockée ${nom(arrivee)}, simulée ${nom(fin)}`);
	if (meme(fin, ex.depart)) v.push('arrivée = départ');
	const visitees = [
		ex.depart,
		...ref.etats
			.slice(1)
			.filter((_, i) => !estVirage(suite[i]))
			.map((e) => e.case),
	];
	if (new Set(visitees.map(nom)).size !== visitees.length) v.push('une case visitée deux fois');
	const lg = suite.length;
	const virages = suite.filter(estVirage).length;
	const palier = PALIER_REF(q);
	if (famille === 'absolue') {
		const [min, max] = [
			[4, 4],
			[5, 6],
			[7, 8],
		][palier];
		if (lg < min || lg > max) v.push(`longueur ${lg} hors [${min}, ${max}]`);
		if (!suite.some((i) => i === 'gauche' || i === 'droite')) v.push('ni gauche ni droite');
	} else {
		const [min, max, vmin, vmax] = [
			[3, 4, 1, 1],
			[5, 6, 2, 2],
			[7, 8, 2, 3],
		][palier];
		if (lg < min || lg > max) v.push(`longueur ${lg} hors [${min}, ${max}]`);
		if (virages < vmin || virages > vmax) v.push(`${virages} virages hors [${vmin}, ${vmax}]`);
		if (suite.some((ins, i) => i > 0 && estVirage(ins) && estVirage(suite[i - 1])))
			v.push('deux virages consécutifs');
		if (suite[lg - 1] !== 'avance') v.push('dernière instruction ≠ avance');
	}
	// Critère 2 : la bonne case n'est jamais une case erronée…
	for (const e of TOUTES_ERREURS)
		if (casesErronees(ex, e).some((x) => meme(x, arrivee)))
			v.push(`critère 2 : ${e} propose la bonne case`);
	if (!retourSuivre(ex, arrivee).juste) v.push('la bonne case est jugée fausse');
	// … et deux erreurs visées distinctes ont chacune une case qui les cible (D6).
	const ciblables = ERREURS_VISEES[famille].filter((e) =>
		casesErronees(ex, e).some((x) => retourSuivre(ex, x).erreur === e),
	);
	if (ciblables.length < 2) v.push(`critère 2 : erreurs ciblables [${ciblables.join(', ')}]`);
	if (
		famille === 'relative' &&
		virageVersLeBas(ex, suite) &&
		!ciblables.includes('gaucheDroiteInversees')
	)
		v.push('critère 2 : virage pris vers le bas sans case « gauche/droite inversées » ciblable');
	return v;
}

/** Écarts d'un exercice « programmer » aux invariants du contrat. */
function ecartsProgrammer(
	ex: ExerciceDeplacement,
	famille: FamilleInstructions,
	q: number,
): string[] {
	const v: string[] = [];
	if (ex.type !== 'deplacement') v.push('type');
	if (ex.famille !== famille) v.push(`famille ${ex.famille}`);
	const t = TAILLE_REF(q);
	if (ex.colonnes !== t || ex.lignes !== t)
		v.push(`grille ${ex.colonnes}×${ex.lignes} au lieu de ${t}×${t}`);
	if (ex.tache.nature !== 'programmer') return [...v, `nature ${ex.tache.nature}`];
	const { cible, max, exemple } = tacheProgrammer(ex);
	const dans = (x: CaseGrille) =>
		x.col >= 0 && x.lig >= 0 && x.col < ex.colonnes && x.lig < ex.lignes;
	if (!dans(cible)) v.push('étoile hors grille');
	if (meme(cible, ex.depart)) v.push('étoile = départ');
	if (new Set(ex.interdites.map(nom)).size !== ex.interdites.length)
		v.push('case interdite en double');
	for (const x of ex.interdites) {
		if (!dans(x)) v.push(`interdite ${nom(x)} hors grille`);
		if (meme(x, ex.depart)) v.push('interdite = départ');
		if (meme(x, cible)) v.push('interdite = étoile');
	}
	const L = refPlusCourt(grilleRef(ex), departRef(ex), cible, famille);
	if (L === null) return [...v, 'étoile inaccessible'];
	const [lmin, lmax, imin, imax] = [
		[3, 4, 2, 2],
		[5, 6, 3, 4],
		[7, 8, 4, 5],
	][PALIER_REF(q)];
	if (L < lmin || L > lmax) v.push(`plus court ${L} hors [${lmin}, ${lmax}]`);
	if (ex.interdites.length < imin || ex.interdites.length > imax)
		v.push(`${ex.interdites.length} interdites hors [${imin}, ${imax}]`);
	if (max !== Math.min(10, L + 2)) v.push(`N = ${max}, attendu min(10, ${L} + 2)`);
	if (exemple.length !== L) v.push(`exemple de ${exemple.length} instructions, plus court ${L}`);
	if (!exemple.every((i) => paletteDe(famille).includes(i))) v.push('critère 6 : exemple mélangé');
	if (refIssue(refSimuler(grilleRef(ex), departRef(ex), exemple), cible).type !== 'atteint')
		v.push('l’exemple ne s’arrête pas sur l’étoile');
	if (q >= 2)
		for (const ch of cheminsEnL(ex.depart, cible))
			if (!ch.some((x) => ex.interdites.some((y) => meme(x, y))))
				v.push(`chemin en L libre : ${ch.map(nom).join(' ')}`);
	return v;
}

describe('tirage — paliers, taille de grille, progression de la série', () => {
	it('questionDansSerie : de q = 0 à q = 7 sur une série de 10', () => {
		expect(Array.from({ length: 10 }, (_, i) => questionDansSerie(i, 10))).toEqual([
			0, 0, 1, 2, 3, 4, 4, 5, 6, 7,
		]);
		expect(Array.from({ length: 8 }, (_, i) => questionDansSerie(i, 8))).toEqual([
			0, 1, 2, 3, 4, 5, 6, 7,
		]);
	});

	it('palierDe et tailleGrille', () => {
		expect([0, 1, 2, 3, 4, 5, 6, 7].map(palierDe)).toEqual([0, 0, 1, 1, 1, 2, 2, 2]);
		expect([0, 1, 2, 3, 4, 5, 6, 7].map(tailleGrille)).toEqual([5, 5, 5, 5, 5, 5, 6, 6]);
	});

	it('l’aléa vient du `r` injecté : jamais Math.random, mêmes graines → mêmes exercices, graines différentes → exercices variés', () => {
		const espion = vi.spyOn(Math, 'random');
		try {
			for (const famille of ['absolue', 'relative'] as const) {
				expect(tirerSuivre(famille, 3, mulberry32(7))).toEqual(
					tirerSuivre(famille, 3, mulberry32(7)),
				);
				expect(tirerProgrammer(famille, 3, mulberry32(7))).toEqual(
					tirerProgrammer(famille, 3, mulberry32(7)),
				);
				expect(tirerSerie(famille, 'suivre', 8, mulberry32(7))).toEqual(
					tirerSerie(famille, 'suivre', 8, mulberry32(7)),
				);
				const varies = new Set(
					Array.from({ length: 20 }, (_, g) =>
						JSON.stringify(tirerSuivre(famille, 3, mulberry32(g + 1))),
					),
				);
				expect(varies.size, famille).toBeGreaterThanOrEqual(10);
			}
			expect(espion).not.toHaveBeenCalled();
		} finally {
			espion.mockRestore();
		}
	});
});

describe('tirage « suivre » — invariants sur 480 exercices (critères 2 et 6)', () => {
	it('grille, famille, longueur, virages, trajet sans retour, erreurs visées ciblables', () => {
		const ecarts: string[] = [];
		let versLeBas = 0;
		for (const famille of ['absolue', 'relative'] as const)
			for (let q = 0; q < 8; q++)
				for (let graine = 1; graine <= 30; graine++) {
					const ex = tirerSuivre(famille, q, mulberry32(graine * 101 + q));
					for (const e of ecartsSuivre(ex, famille, q))
						ecarts.push(`${famille} q${q} graine ${graine} : ${e}`);
					if (famille === 'relative' && virageVersLeBas(ex, tacheSuivre(ex).suite)) versLeBas++;
				}
		expect(ecarts).toEqual([]);
		// Plancher : la règle « gauche/droite inversées vers le bas » a bien été éprouvée.
		expect(versLeBas).toBeGreaterThanOrEqual(30);
	});
});

describe('tirage « programmer » — invariants sur 480 exercices (critères 3, 4, 6)', () => {
	it('N = plus court + 2 plafonné à 10, cases interdites, exemple le plus court, chemins évidents barrés', () => {
		const ecarts: string[] = [];
		for (const famille of ['absolue', 'relative'] as const)
			for (let q = 0; q < 8; q++)
				for (let graine = 1; graine <= 30; graine++) {
					const ex = tirerProgrammer(famille, q, mulberry32(graine * 103 + q));
					for (const e of ecartsProgrammer(ex, famille, q))
						ecarts.push(`${famille} q${q} graine ${graine} : ${e}`);
					const { cible, exemple } = tacheProgrammer(ex);
					if (
						JSON.stringify(exemple) !==
						JSON.stringify(plusCourtChemin(grilleDe(ex), departDe(ex), cible, famille))
					)
						ecarts.push(`${famille} q${q} graine ${graine} : exemple ≠ plusCourtChemin`);
				}
		expect(ecarts).toEqual([]);
	});

	it('cheminsEvidents : les deux chemins en L, cases hors départ ; un seul si départ et étoile sont alignés', () => {
		const chemins = (a: CaseGrille, b: CaseGrille) =>
			cheminsEvidents(a, b)
				.map((ch) => ch.map(nom).join(' '))
				.sort();
		expect(chemins(B5, D2)).toEqual(['B4 B3 B2 C2 D2', 'C5 D5 D4 D3 D2']);
		expect(chemins(B5, c(1, 1))).toEqual(['B4 B3 B2']);
		expect(chemins(A1, c(3, 0))).toEqual(['B1 C1 D1']);
	});
});

describe('tirage — critère 4 sur des suites tirées de longueur ≤ N', () => {
	/** Variante d'une suite : échange de deux voisines, aller-retour inséré, instruction
	    remplacée ou retirée. Le juge est l'oracle, pas l'intention de la mutation. */
	function muter(
		s: readonly Instruction[],
		famille: FamilleInstructions,
		r: () => number,
	): Instruction[] {
		const out = [...s];
		const i = Math.floor(r() * (out.length + 1));
		const palette = paletteDe(famille);
		switch (Math.floor(r() * 4)) {
			case 0:
				if (out.length >= 2) {
					const j = Math.min(i, out.length - 2);
					[out[j], out[j + 1]] = [out[j + 1], out[j]];
				}
				break;
			case 1: {
				const d = HORAIRE[Math.floor(r() * 4)];
				const aller: Instruction[] =
					famille === 'absolue' ? [d, OPPOSE[d]] : ['tourneGauche', 'tourneDroite'];
				out.splice(i, 0, ...aller);
				break;
			}
			case 2:
				if (out.length > 0)
					out[Math.min(i, out.length - 1)] = palette[Math.floor(r() * palette.length)];
				break;
			default:
				if (out.length > 0) out.splice(Math.min(i, out.length - 1), 1);
		}
		return out;
	}

	/** Même trajet, mais une instruction prise dans l'autre famille (« avance » ⇄ la
	    flèche du sens où regarde le robot) : arrive sur l'étoile, et reste fausse. */
	function melangee(ex: ExerciceDeplacement, s: readonly Instruction[]): Instruction[] | null {
		const ref = refSimuler(grilleRef(ex), departRef(ex), s);
		for (let i = 0; i < s.length; i++) {
			const o = ref.etats[i].orientation;
			if (ex.famille === 'relative' && s[i] === 'avance')
				return [...s.slice(0, i), o, ...s.slice(i + 1)];
			if (ex.famille === 'absolue' && s[i] === o)
				return [...s.slice(0, i), 'avance', ...s.slice(i + 1)];
		}
		return null;
	}

	it('juste ⇔ suite de la famille qui s’arrête sur l’étoile sans sortir ni toucher d’interdite, quel que soit le chemin', () => {
		let justesAutres = 0;
		let fausses = 0;
		let melangeesSurEtoile = 0;
		for (const famille of ['absolue', 'relative'] as const)
			for (let q = 0; q < 8; q++)
				for (let graine = 1; graine <= 12; graine++) {
					const ex = tirerProgrammer(famille, q, mulberry32(graine * 97 + q));
					const { cible, max, exemple } = tacheProgrammer(ex);
					const r = mulberry32(50000 + graine * 97 + q);
					const palette = paletteDe(famille);
					const candidates: Instruction[][] = [[...exemple]];
					for (let k = 0; k < 8; k++) candidates.push(muter(exemple, famille, r));
					for (let k = 0; k < 4; k++)
						candidates.push(
							Array.from(
								{ length: 1 + Math.floor(r() * max) },
								() => palette[Math.floor(r() * palette.length)],
							),
						);
					const m = melangee(ex, exemple);
					if (m) candidates.push(m);
					for (const s of candidates.filter((x) => x.length <= max)) {
						const ctx = `${famille} q${q} graine ${graine} : ${s.join(' ')}`;
						const issue = refIssue(refSimuler(grilleRef(ex), departRef(ex), s), cible);
						const deLaFamille = s.every((i) => palette.includes(i));
						const attendu = deLaFamille && issue.type === 'atteint';
						const obtenu = retourProgrammer(ex, s);
						expect(obtenu.juste, ctx).toBe(attendu);
						expect(obtenu.issue, ctx).toEqual(issue);
						expect(obtenu.montrerExemple, ctx).toBe(!attendu);
						expect(corrigerDeplacement(ex, { nature: 'programmer', suite: s }).juste, ctx).toBe(
							attendu,
						);
						if (attendu && JSON.stringify(s) !== JSON.stringify(exemple)) justesAutres++;
						if (!attendu) fausses++;
						if (!deLaFamille && issue.type === 'atteint') melangeesSurEtoile++;
					}
				}
		// Planchers : des chemins justes AUTRES que l'exemple, des fausses, des mélangées
		// qui arrivent sur l'étoile — sinon la propriété serait vraie à vide.
		expect(justesAutres).toBeGreaterThanOrEqual(60);
		expect(fausses).toBeGreaterThanOrEqual(200);
		expect(melangeesSurEtoile).toBeGreaterThanOrEqual(90);
	});
});

describe('tirerSerie et secoursDeplacement', () => {
	it('série : q = questionDansSerie(i, count), jamais deux exercices identiques', () => {
		const ecarts: string[] = [];
		for (const famille of ['absolue', 'relative'] as const)
			for (const nature of ['suivre', 'programmer'] as const)
				for (const count of [8, 10])
					for (let graine = 1; graine <= 4; graine++) {
						const serie = tirerSerie(famille, nature, count, mulberry32(graine * 7 + count));
						const ctx = `${famille} ${nature} ${count} graine ${graine}`;
						if (serie.length !== count) ecarts.push(`${ctx} : ${serie.length} exercices`);
						serie.forEach((ex, i) => {
							const q = Math.min(7, Math.floor((i * 8) / count));
							const e =
								nature === 'suivre'
									? ecartsSuivre(ex, famille, q)
									: ecartsProgrammer(ex, famille, q);
							for (const x of e) ecarts.push(`${ctx} [${i}] q${q} : ${x}`);
						});
						if (new Set(serie.map((ex) => JSON.stringify(ex))).size !== serie.length)
							ecarts.push(`${ctx} : deux exercices identiques`);
					}
		expect(ecarts).toEqual([]);
	});

	it('série relative « suivre » : au moins round(3 × count / 8) exercices avec un virage pris vers le bas', () => {
		for (const count of [8, 10, 16])
			for (let graine = 1; graine <= 6; graine++) {
				const serie = tirerSerie('relative', 'suivre', count, mulberry32(graine * 13 + count));
				const nb = serie.filter((ex) => virageVersLeBas(ex, tacheSuivre(ex).suite)).length;
				expect(nb, `count ${count} graine ${graine}`).toBeGreaterThanOrEqual(
					Math.round((3 * count) / 8),
				);
			}
	});

	it('secours : valide pour les 32 combinaisons, déterministe, sans toucher à l’aléa global', () => {
		const ecarts: string[] = [];
		const espion = vi.spyOn(Math, 'random');
		try {
			for (const famille of ['absolue', 'relative'] as const)
				for (const nature of ['suivre', 'programmer'] as const)
					for (let q = 0; q < 8; q++) {
						const ex = secoursDeplacement(famille, nature, q);
						const e =
							nature === 'suivre' ? ecartsSuivre(ex, famille, q) : ecartsProgrammer(ex, famille, q);
						for (const x of e) ecarts.push(`${famille} ${nature} q${q} : ${x}`);
						if (JSON.stringify(secoursDeplacement(famille, nature, q)) !== JSON.stringify(ex))
							ecarts.push(`${famille} ${nature} q${q} : non déterministe`);
					}
			expect(espion).not.toHaveBeenCalled();
		} finally {
			espion.mockRestore();
		}
		expect(ecarts).toEqual([]);
		const attendu = withSeed(99, () => randFloat());
		const obtenu = withSeed(99, () => {
			secoursDeplacement('relative', 'suivre', 3);
			return randFloat();
		});
		expect(obtenu).toBe(attendu);
	});
});
