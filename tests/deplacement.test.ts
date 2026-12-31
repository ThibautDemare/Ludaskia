/* ============================================================
   #762 — Déplacements sur grille (CM1) : le MOTEUR pur `src/core/deplacement.ts`.
   ------------------------------------------------------------
   Tests ROUGES écrits AVANT l'implémentation, depuis les critères gelés de l'issue
   (cadrage clos le 24/12/2026) et le contrat d'API du 31/12/2026 (§ 2.1).

   Conventions du contrat : cases en base 0, `col` 0 = colonne A, `lig` 0 = ligne 1, EN
   HAUT. haut = lig − 1, bas = lig + 1, gauche = col − 1, droite = col + 1. Un quart de
   tour à droite suit le sens horaire : haut → droite → bas → gauche → haut.

   Indépendance auteur ≠ testeur : chaque attendu est simulé À LA MAIN (trajet écrit en
   commentaire) ou calculé par un ORACLE écrit ici depuis ces seules conventions
   (`refSimuler`, `refIssue`, `refPlusCourt`, `refMinChangements`), jamais en relisant
   le code du moteur.

   Grille de référence G (celle de l'exemple du contrat) : 5 × 5, cases interdites B3 et
   C3, départ B5 tourné vers le haut, étoile en D2.

         A  B  C  D  E
      1  .  .  .  .  .
      2  .  .  .  ★  .
      3  .  X  X  .  .
      4  .  .  .  .  .
      5  .  R  .  .  .
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	INSTRUCTIONS,
	appliquer,
	dansGrille,
	estDeFamille,
	estInterdite,
	familleDe,
	issueVersCible,
	memeCase,
	plusCourtChemin,
	simuler,
	tourner,
	voisine,
	type CaseGrille,
	type Direction,
	type EtatRobot,
	type FamilleInstructions,
	type Grille,
	type Instruction,
	type IssueCible,
} from '../src/core/deplacement';

/* ---------- Fabriques ---------- */

const c = (col: number, lig: number): CaseGrille => ({ col, lig });
const grille = (colonnes: number, lignes: number, interdites: CaseGrille[] = []): Grille => ({
	colonnes,
	lignes,
	interdites,
});
const etat = (cg: CaseGrille, orientation: Direction): EtatRobot => ({ case: cg, orientation });
const meme = (a: CaseGrille, b: CaseGrille): boolean => a.col === b.col && a.lig === b.lig;

/* Cases nommées : lettre = colonne, numéro = ligne (ligne 1 en haut). */
const A1 = c(0, 0);
const B1 = c(1, 0);
const C1 = c(2, 0);
const A2 = c(0, 1);
const B2 = c(1, 1);
const C2 = c(2, 1);
const D2 = c(3, 1);
const B3 = c(1, 2);
const C3 = c(2, 2);
const D3 = c(3, 2);
const A4 = c(0, 3);
const B4 = c(1, 3);
const C4 = c(2, 3);
const D4 = c(3, 3);
const B5 = c(1, 4);
const C5 = c(2, 4);
const D5 = c(3, 4);
const E5 = c(4, 4);

const G = grille(5, 5, [B3, C3]);

const HORAIRE: readonly Direction[] = ['haut', 'droite', 'bas', 'gauche'];
const ABSOLUES: readonly Instruction[] = ['haut', 'bas', 'gauche', 'droite'];
const RELATIVES: readonly Instruction[] = ['avance', 'tourneGauche', 'tourneDroite'];
const TOUTES: readonly Instruction[] = [...ABSOLUES, ...RELATIVES];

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

/* ============================================================
   ORACLE — écrit depuis les conventions, pas depuis le moteur
   ============================================================ */

const DECALAGE: Record<Direction, { dc: number; dl: number }> = {
	haut: { dc: 0, dl: -1 },
	bas: { dc: 0, dl: 1 },
	gauche: { dc: -1, dl: 0 },
	droite: { dc: 1, dl: 0 },
};

function quart(o: Direction, cote: 'gauche' | 'droite'): Direction {
	return HORAIRE[(HORAIRE.indexOf(o) + (cote === 'droite' ? 1 : 3)) % 4];
}

type RefArret =
	| { type: 'fin' }
	| { type: 'sortie'; index: number; vers: Direction }
	| { type: 'interdite'; index: number; case: CaseGrille };
interface RefSim {
	etats: EtatRobot[];
	arret: RefArret;
}

/** Simulation de référence : un mouvement qui sortirait ou entrerait dans une case
    interdite N'EST PAS exécuté et arrête tout ; un virage n'arrête jamais. */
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
		etats.push(etat(pos, orientation));
	}
	return { etats, arret: { type: 'fin' } };
}

/** Issue de référence, priorité du contrat (D3). */
function refIssue(sim: RefSim, cible: CaseGrille): IssueCible {
	if (sim.arret.type !== 'fin') return sim.arret;
	const arrivee = sim.etats[sim.etats.length - 1].case;
	if (meme(arrivee, cible)) return { type: 'atteint' };
	if (sim.etats.slice(1).some((e) => meme(e.case, cible)))
		return { type: 'cibleTraversee', arrivee };
	return { type: 'arretAilleurs', arrivee };
}

/** Longueur du plus court chemin (parcours en largeur), `null` si inaccessible. En
    absolu, l'état est la case ; en relatif, la case ET l'orientation. */
function refPlusCourt(
	g: Grille,
	depart: EtatRobot,
	cible: CaseGrille,
	famille: FamilleInstructions,
): number | null {
	if (meme(depart.case, cible)) return 0;
	const palette = famille === 'absolue' ? ABSOLUES : RELATIVES;
	const cle = (e: EtatRobot) =>
		famille === 'absolue'
			? `${e.case.col},${e.case.lig}`
			: `${e.case.col},${e.case.lig},${e.orientation}`;
	const vus = new Set([cle(depart)]);
	let front: EtatRobot[] = [depart];
	for (let d = 1; front.length > 0; d++) {
		const suivant: EtatRobot[] = [];
		for (const e of front)
			for (const ins of palette) {
				const s = refSimuler(g, e, [ins]);
				if (s.arret.type !== 'fin') continue;
				const n = s.etats[1];
				if (meme(n.case, cible)) return d;
				if (!vus.has(cle(n))) {
					vus.add(cle(n));
					suivant.push(n);
				}
			}
		front = suivant;
	}
	return null;
}

/** Parmi les plus courts chemins ABSOLUS, le plus petit nombre de changements de sens.
    Programmation dynamique sur le graphe des plus courts chemins (couche par couche) :
    meilleur[case][sens d'arrivée] = changements minimaux pour y arriver par ce sens. */
function refMinChangements(g: Grille, depart: CaseGrille, cible: CaseGrille): number | null {
	if (meme(depart, cible)) return 0;
	const k = (x: CaseGrille) => `${x.col},${x.lig}`;
	const dist = new Map<string, number>([[k(depart), 0]]);
	const meilleur = new Map<string, Map<Direction, number>>();
	let front: CaseGrille[] = [depart];
	for (let d = 0; front.length > 0; d++) {
		const suivant: CaseGrille[] = [];
		for (const x of front) {
			const avant = meilleur.get(k(x));
			for (const sens of HORAIRE) {
				const s = refSimuler(g, etat(x, 'haut'), [sens]);
				if (s.arret.type !== 'fin') continue;
				const y = s.etats[1].case;
				const dy = dist.get(k(y));
				if (dy !== undefined && dy !== d + 1) continue;
				if (dy === undefined) {
					dist.set(k(y), d + 1);
					suivant.push(y);
				}
				const cout = avant
					? Math.min(...[...avant.entries()].map(([p, n]) => n + (p === sens ? 0 : 1)))
					: 0;
				const m = meilleur.get(k(y)) ?? new Map<Direction, number>();
				m.set(sens, Math.min(m.get(sens) ?? Infinity, cout));
				meilleur.set(k(y), m);
			}
		}
		front = suivant;
	}
	const fin = meilleur.get(k(cible));
	return fin ? Math.min(...fin.values()) : null;
}

const changementsDeSens = (s: readonly Instruction[]): number =>
	s.filter((ins, i) => i > 0 && ins !== s[i - 1]).length;

/** Grille tirée au hasard (4 à 7 colonnes et lignes, 0 à 6 cases interdites). */
function grilleAuHasard(r: () => number) {
	const colonnes = 4 + Math.floor(r() * 4);
	const lignes = 4 + Math.floor(r() * 4);
	const tirerCase = () => c(Math.floor(r() * colonnes), Math.floor(r() * lignes));
	const interdites: CaseGrille[] = [];
	const nb = Math.floor(r() * 7);
	for (let i = 0; i < nb; i++) {
		const x = tirerCase();
		if (!interdites.some((y) => meme(x, y))) interdites.push(x);
	}
	const libre = (): CaseGrille => {
		for (;;) {
			const x = tirerCase();
			if (!interdites.some((y) => meme(x, y))) return x;
		}
	};
	const depart = etat(libre(), HORAIRE[Math.floor(r() * 4)]);
	return { g: grille(colonnes, lignes, interdites), depart, libre };
}

/* ============================================================
   appliquer — une instruction, sans aucun contrôle de grille
   ============================================================ */
describe('appliquer — une instruction à la fois (critère 12)', () => {
	it('une flèche déplace d’une case dans SON sens, quelle que soit l’orientation, sans tourner le robot (D4)', () => {
		for (const o of HORAIRE) {
			const e = etat(C3, o);
			expect(appliquer(e, 'haut'), o).toEqual(etat(C2, o));
			expect(appliquer(e, 'bas'), o).toEqual(etat(C4, o));
			expect(appliquer(e, 'gauche'), o).toEqual(etat(B3, o));
			expect(appliquer(e, 'droite'), o).toEqual(etat(D3, o));
		}
	});

	it('« avance » suit l’orientation du robot et ne la change pas', () => {
		expect(appliquer(etat(C3, 'haut'), 'avance')).toEqual(etat(C2, 'haut'));
		expect(appliquer(etat(C3, 'bas'), 'avance')).toEqual(etat(C4, 'bas'));
		expect(appliquer(etat(C3, 'gauche'), 'avance')).toEqual(etat(B3, 'gauche'));
		expect(appliquer(etat(C3, 'droite'), 'avance')).toEqual(etat(D3, 'droite'));
	});

	it('un virage pivote d’un quart de tour SUR PLACE ; tourné vers le bas, sa droite est le côté gauche de la grille', () => {
		expect(appliquer(etat(C3, 'haut'), 'tourneDroite')).toEqual(etat(C3, 'droite'));
		expect(appliquer(etat(C3, 'haut'), 'tourneGauche')).toEqual(etat(C3, 'gauche'));
		expect(appliquer(etat(C3, 'bas'), 'tourneDroite')).toEqual(etat(C3, 'gauche'));
		expect(appliquer(etat(C3, 'bas'), 'tourneGauche')).toEqual(etat(C3, 'droite'));
		expect(appliquer(etat(C3, 'gauche'), 'tourneDroite')).toEqual(etat(C3, 'haut'));
		expect(appliquer(etat(C3, 'droite'), 'tourneDroite')).toEqual(etat(C3, 'bas'));
	});

	it('critère 12 : aucune instruction ne change À LA FOIS la case et l’orientation, et chacune fait quelque chose', () => {
		for (const o of HORAIRE)
			for (const ins of TOUTES) {
				const apres = appliquer(etat(C3, o), ins);
				const bouge = !meme(apres.case, C3);
				const tourne = apres.orientation !== o;
				expect(bouge && tourne, `${o} + ${ins}`).toBe(false);
				expect(bouge || tourne, `${o} + ${ins}`).toBe(true);
				if (bouge)
					expect(Math.abs(apres.case.col - 2) + Math.abs(apres.case.lig - 2), `${o} + ${ins}`).toBe(
						1,
					);
			}
	});

	it('aucun contrôle de grille : la case obtenue peut être hors grille', () => {
		expect(appliquer(etat(A1, 'haut'), 'avance')).toEqual(etat(c(0, -1), 'haut'));
		expect(appliquer(etat(A1, 'bas'), 'gauche')).toEqual(etat(c(-1, 0), 'bas'));
	});
});

describe('tourner et voisine', () => {
	it('un quart de tour à droite suit le sens horaire, à gauche le sens inverse', () => {
		expect(tourner('haut', 'droite')).toBe('droite');
		expect(tourner('droite', 'droite')).toBe('bas');
		expect(tourner('bas', 'droite')).toBe('gauche');
		expect(tourner('gauche', 'droite')).toBe('haut');
		expect(tourner('haut', 'gauche')).toBe('gauche');
		expect(tourner('gauche', 'gauche')).toBe('bas');
		expect(tourner('bas', 'gauche')).toBe('droite');
		expect(tourner('droite', 'gauche')).toBe('haut');
	});

	it('quatre quarts de tour du même côté reviennent au sens de départ ; gauche puis droite aussi', () => {
		for (const o of HORAIRE)
			for (const cote of ['gauche', 'droite'] as const) {
				expect(tourner(tourner(tourner(tourner(o, cote), cote), cote), cote)).toBe(o);
				expect(tourner(tourner(o, cote), cote === 'gauche' ? 'droite' : 'gauche')).toBe(o);
			}
	});

	it('voisine : haut = ligne au-dessus, bas = ligne au-dessous, y compris hors grille', () => {
		expect(voisine(C3, 'haut')).toEqual(C2);
		expect(voisine(C3, 'bas')).toEqual(C4);
		expect(voisine(C3, 'gauche')).toEqual(B3);
		expect(voisine(C3, 'droite')).toEqual(D3);
		expect(voisine(A1, 'gauche')).toEqual(c(-1, 0));
		expect(voisine(A1, 'haut')).toEqual(c(0, -1));
	});
});

describe('familles d’instructions et lecture de la grille', () => {
	it('critère 6 : deux familles disjointes, les flèches absolues et les instructions relatives', () => {
		expect([...INSTRUCTIONS.absolue].sort()).toEqual(['bas', 'droite', 'gauche', 'haut']);
		expect([...INSTRUCTIONS.relative].sort()).toEqual(['avance', 'tourneDroite', 'tourneGauche']);
		for (const ins of ABSOLUES) expect(familleDe(ins), ins).toBe('absolue');
		for (const ins of RELATIVES) expect(familleDe(ins), ins).toBe('relative');
	});

	it('estDeFamille : une suite mélangée n’est d’aucune famille ; la suite vide est des deux', () => {
		expect(estDeFamille([], 'absolue')).toBe(true);
		expect(estDeFamille([], 'relative')).toBe(true);
		expect(estDeFamille(['haut', 'gauche', 'gauche'], 'absolue')).toBe(true);
		expect(estDeFamille(['tourneGauche', 'avance'], 'relative')).toBe(true);
		expect(estDeFamille(['haut', 'avance'], 'absolue')).toBe(false);
		expect(estDeFamille(['haut', 'avance'], 'relative')).toBe(false);
		expect(estDeFamille(['haut'], 'relative')).toBe(false);
	});

	it('dansGrille : les quatre coins sont dedans, une case de plus ne l’est pas', () => {
		const g = grille(5, 4);
		expect(dansGrille(g, c(0, 0))).toBe(true);
		expect(dansGrille(g, c(4, 0))).toBe(true);
		expect(dansGrille(g, c(0, 3))).toBe(true);
		expect(dansGrille(g, c(4, 3))).toBe(true);
		expect(dansGrille(g, c(5, 0))).toBe(false);
		expect(dansGrille(g, c(0, 4))).toBe(false);
		expect(dansGrille(g, c(-1, 2))).toBe(false);
		expect(dansGrille(g, c(2, -1))).toBe(false);
	});

	it('estInterdite et memeCase ne confondent pas colonne et ligne', () => {
		expect(estInterdite(G, B3)).toBe(true);
		expect(estInterdite(G, c(2, 1))).toBe(false); // C2, colonne et ligne de B3 échangées
		expect(estInterdite(G, D3)).toBe(false);
		expect(memeCase(c(1, 2), c(1, 2))).toBe(true);
		expect(memeCase(c(1, 2), c(2, 1))).toBe(false);
	});
});

/* ============================================================
   simuler — trajectoire et arrêt
   ============================================================ */
describe('simuler — la trajectoire et la raison de l’arrêt', () => {
	it('suite exécutée jusqu’au bout : un état par instruction, départ compris', () => {
		// B5 → C5 → D5 → D4 → D3 → D2 (D3 n'est pas interdite).
		const sim = simuler(G, etat(B5, 'haut'), ['droite', 'droite', 'haut', 'haut', 'haut']);
		expect(sim.arret).toEqual({ type: 'fin' });
		expect(sim.etats).toEqual([B5, C5, D5, D4, D3, D2].map((x) => etat(x, 'haut')));
	});

	it('case interdite à l’instruction 2 : le pas n’est pas fait, la suite s’arrête là', () => {
		// B5 → B4, puis B3 est interdite ; « droite » n'est jamais jouée.
		const sim = simuler(G, etat(B5, 'haut'), ['haut', 'haut', 'droite']);
		expect(sim.arret).toEqual({ type: 'interdite', index: 1, case: B3 });
		expect(sim.etats).toEqual([etat(B5, 'haut'), etat(B4, 'haut')]);
	});

	it('sortie de la grille à l’instruction 4 : `vers` est le sens du pas tenté', () => {
		// B5 → C5 → D5 → E5, puis la colonne F n'existe pas.
		const sim = simuler(G, etat(B5, 'haut'), ['droite', 'droite', 'droite', 'droite', 'gauche']);
		expect(sim.arret).toEqual({ type: 'sortie', index: 3, vers: 'droite' });
		expect(sim.etats).toEqual([B5, C5, D5, E5].map((x) => etat(x, 'haut')));
	});

	it('en relatif, la sortie par « avance » porte le sens de la FLÈCHE du robot', () => {
		// A2 tourné à droite ; tourne à gauche → regarde vers le haut ; A1 ; puis ligne 0.
		const sim = simuler(grille(5, 5), etat(A2, 'droite'), ['tourneGauche', 'avance', 'avance']);
		expect(sim.arret).toEqual({ type: 'sortie', index: 2, vers: 'haut' });
		expect(sim.etats).toEqual([etat(A2, 'droite'), etat(A2, 'haut'), etat(A1, 'haut')]);
	});

	it('en relatif, « avance » vers une case interdite arrête aussi la suite', () => {
		const sim = simuler(G, etat(B5, 'haut'), ['avance', 'avance']);
		expect(sim.arret).toEqual({ type: 'interdite', index: 1, case: B3 });
		expect(sim.etats.length).toBe(2);
	});

	it('un virage n’arrête jamais, même dans un coin', () => {
		const sim = simuler(G, etat(A1, 'haut'), [
			'tourneGauche',
			'tourneGauche',
			'tourneDroite',
			'tourneGauche',
		]);
		expect(sim.arret).toEqual({ type: 'fin' });
		expect(sim.etats.map((e) => e.orientation)).toEqual(['haut', 'gauche', 'bas', 'gauche', 'bas']);
		expect(sim.etats.every((e) => meme(e.case, A1))).toBe(true);
	});

	it('tourné vers le bas, « tourne à droite » l’envoie vers le côté gauche de la grille', () => {
		// C3 bas → C4 ; tourne à droite : bas → gauche ; B4 ; A4.
		const sim = simuler(grille(5, 5), etat(C3, 'bas'), [
			'avance',
			'tourneDroite',
			'avance',
			'avance',
		]);
		expect(sim.arret).toEqual({ type: 'fin' });
		expect(sim.etats).toEqual([
			etat(C3, 'bas'),
			etat(C4, 'bas'),
			etat(C4, 'gauche'),
			etat(B4, 'gauche'),
			etat(A4, 'gauche'),
		]);
	});

	it('suite vide : le départ seul, arrêt « fin »', () => {
		expect(simuler(G, etat(B5, 'haut'), [])).toEqual({
			etats: [etat(B5, 'haut')],
			arret: { type: 'fin' },
		});
	});

	it('le moteur est générique : une suite mélangée est simulée (c’est la leçon qui impose une famille)', () => {
		// C3 tourné à droite : « haut » → C2, puis « avance » (vers la droite) → D2.
		const sim = simuler(grille(5, 5), etat(C3, 'droite'), ['haut', 'avance']);
		expect(sim.arret).toEqual({ type: 'fin' });
		expect(sim.etats.map((e) => e.case)).toEqual([C3, C2, D2]);
	});
});

/* ============================================================
   issueVersCible — priorité (D3)
   ============================================================ */
describe('issueVersCible — atteint, sortie, interdite, étoile traversée, arrêt ailleurs', () => {
	const V = grille(5, 5);
	const issue = (g: Grille, depart: EtatRobot, suite: Instruction[], cible: CaseGrille) =>
		issueVersCible(simuler(g, depart, suite), cible);

	it('atteint : la suite finit sur l’étoile', () => {
		expect(issue(G, etat(B5, 'haut'), ['droite', 'droite', 'haut', 'haut', 'haut'], D2)).toEqual({
			type: 'atteint',
		});
	});

	it('atteint, quelle que soit l’orientation finale (dernière instruction = un virage sur l’étoile)', () => {
		// A1 haut ; tourne à droite ; B1 ; tourne à droite → regarde vers le bas, toujours en B1.
		expect(issue(V, etat(A1, 'haut'), ['tourneDroite', 'avance', 'tourneDroite'], B1)).toEqual({
			type: 'atteint',
		});
	});

	it('sortie, même si l’étoile a été traversée avant', () => {
		// A1 → B1 (étoile) → ligne 0 : sortie à l'instruction 2.
		expect(issue(V, etat(A1, 'haut'), ['droite', 'haut'], B1)).toEqual({
			type: 'sortie',
			index: 1,
			vers: 'haut',
		});
	});

	it('case interdite, même si l’étoile a été traversée avant', () => {
		expect(issue(grille(5, 5, [C1]), etat(A1, 'haut'), ['droite', 'droite'], B1)).toEqual({
			type: 'interdite',
			index: 1,
			case: C1,
		});
	});

	it('critère 4 : passer sur l’étoile puis la quitter, c’est FAUX (« cibleTraversee »)', () => {
		expect(issue(V, etat(A1, 'haut'), ['droite', 'droite'], B1)).toEqual({
			type: 'cibleTraversee',
			arrivee: C1,
		});
	});

	it('repasser sur l’étoile et s’y arrêter, c’est atteint', () => {
		expect(issue(V, etat(A1, 'haut'), ['droite', 'droite', 'gauche'], B1)).toEqual({
			type: 'atteint',
		});
	});

	it('un virage SUR l’étoile puis un départ, c’est aussi « étoile traversée »', () => {
		// A1 haut ; tourne à droite ; B1 ; tourne à droite (bas) ; B2.
		expect(
			issue(V, etat(A1, 'haut'), ['tourneDroite', 'avance', 'tourneDroite', 'avance'], B1),
		).toEqual({ type: 'cibleTraversee', arrivee: B2 });
	});

	it('arrêt ailleurs : `arrivee` est la case du dernier état', () => {
		expect(issue(V, etat(A1, 'haut'), ['bas'], B1)).toEqual({ type: 'arretAilleurs', arrivee: A2 });
	});

	it('la case de départ ne compte pas comme un passage sur l’étoile (états k ≥ 1)', () => {
		expect(issue(V, etat(B1, 'haut'), ['bas'], B1)).toEqual({ type: 'arretAilleurs', arrivee: B2 });
	});
});

/* ============================================================
   Critère 4 — propriété sur des suites tirées (r déterministe)
   ============================================================ */
describe('critère 4 — toute suite qui s’arrête sur l’étoile sans sortir ni toucher d’interdite est juste', () => {
	it('sur 600 grilles et suites tirées : trajectoire, arrêt et issue conformes à l’oracle', () => {
		const vus: Record<IssueCible['type'], number> = {
			atteint: 0,
			sortie: 0,
			interdite: 0,
			cibleTraversee: 0,
			arretAilleurs: 0,
		};
		for (let graine = 1; graine <= 600; graine++) {
			const r = mulberry32(graine);
			const { g, depart, libre } = grilleAuHasard(r);
			const palette = r() < 0.5 ? ABSOLUES : RELATIVES;
			const suite = Array.from(
				{ length: Math.floor(r() * 11) },
				() => palette[Math.floor(r() * palette.length)],
			);
			const ref = refSimuler(g, depart, suite);
			// La cible : une case libre au hasard, la case finale, ou une case traversée.
			const mode = Math.floor(r() * 3);
			const traversees = ref.etats.slice(1, -1).map((e) => e.case);
			const cible =
				mode === 1
					? ref.etats[ref.etats.length - 1].case
					: mode === 2 && traversees.length > 0
						? traversees[Math.floor(r() * traversees.length)]
						: libre();
			const sim = simuler(g, depart, suite);
			const ctx = `graine ${graine}`;
			expect(sim.etats, ctx).toEqual(ref.etats);
			expect(sim.arret, ctx).toEqual(ref.arret);
			const attendu = refIssue(ref, cible);
			expect(issueVersCible(sim, cible), ctx).toEqual(attendu);
			vus[attendu.type]++;
		}
		// Plancher : chaque issue a été éprouvée, sinon la propriété serait vraie à vide.
		for (const [type, n] of Object.entries(vus)) expect(n, type).toBeGreaterThanOrEqual(15);
	});
});

/* ============================================================
   plusCourtChemin
   ============================================================ */
describe('plusCourtChemin — parcours en largeur, déterministe', () => {
	it('absolu, grille G : le seul plus court chemin à un seul changement de sens est droite, droite, haut, haut, haut', () => {
		// 2 pas à droite et 3 vers le haut ; « haut, haut, haut, droite, droite » passe par B3.
		expect(plusCourtChemin(G, etat(B5, 'haut'), D2, 'absolue')).toEqual([
			'droite',
			'droite',
			'haut',
			'haut',
			'haut',
		]);
	});

	it('relatif, grille G : 7 instructions (5 pas et au moins 2 virages, le haut direct étant bloqué)', () => {
		const chemin = plusCourtChemin(G, etat(B5, 'haut'), D2, 'relative');
		expect(chemin).not.toBeNull();
		const s = chemin ?? [];
		expect(s.length).toBe(7);
		expect(s.every((ins) => RELATIVES.includes(ins))).toBe(true);
		const ref = refSimuler(G, etat(B5, 'haut'), s);
		expect(refIssue(ref, D2)).toEqual({ type: 'atteint' });
	});

	it('absolu, grille vide, A1 → C3 : 4 pas en un seul changement de sens (pas de zigzag)', () => {
		const s = plusCourtChemin(grille(5, 5), etat(A1, 'haut'), C3, 'absolue') ?? [];
		expect(s.length).toBe(4);
		expect(changementsDeSens(s)).toBe(1);
	});

	it('cible emmurée : `null` dans les deux familles', () => {
		const g = grille(3, 3, [B1, A2]);
		expect(plusCourtChemin(g, etat(C3, 'haut'), A1, 'absolue')).toBeNull();
		expect(plusCourtChemin(g, etat(C3, 'haut'), A1, 'relative')).toBeNull();
	});

	it('départ = cible : suite vide', () => {
		expect(plusCourtChemin(G, etat(B5, 'bas'), B5, 'absolue')).toEqual([]);
		expect(plusCourtChemin(G, etat(B5, 'bas'), B5, 'relative')).toEqual([]);
	});

	it('déterministe : deux appels identiques rendent le même chemin', () => {
		for (const famille of ['absolue', 'relative'] as const)
			expect(plusCourtChemin(G, etat(B5, 'haut'), D2, famille)).toEqual(
				plusCourtChemin(G, etat(B5, 'haut'), D2, famille),
			);
	});

	it('sur 300 grilles tirées : longueur minimale, famille respectée, jamais d’interdite ni de sortie', () => {
		let trouves = 0;
		for (let graine = 1; graine <= 300; graine++) {
			const r = mulberry32(1000 + graine);
			const { g, depart, libre } = grilleAuHasard(r);
			const cible = libre();
			for (const famille of ['absolue', 'relative'] as const) {
				const ctx = `graine ${graine}, ${famille}`;
				const attendu = refPlusCourt(g, depart, cible, famille);
				const obtenu = plusCourtChemin(g, depart, cible, famille);
				if (attendu === null) {
					expect(obtenu, ctx).toBeNull();
					continue;
				}
				expect(obtenu, ctx).not.toBeNull();
				const s = obtenu ?? [];
				trouves++;
				expect(s.length, ctx).toBe(attendu);
				expect(
					s.every((ins) => (famille === 'absolue' ? ABSOLUES : RELATIVES).includes(ins)),
					ctx,
				).toBe(true);
				expect(refIssue(refSimuler(g, depart, s), cible), ctx).toEqual({ type: 'atteint' });
				if (famille === 'absolue')
					expect(changementsDeSens(s), ctx).toBe(refMinChangements(g, depart.case, cible));
			}
		}
		expect(trouves).toBeGreaterThanOrEqual(400);
	});
});

/* ============================================================
   Critère 9 — la simulation est une logique pure
   ============================================================ */
describe('critère 9 — le moteur n’importe ni journal, ni catalogue, ni ui/, ni DOM', () => {
	const FICHIER = 'src/core/deplacement.ts';

	/** Le source sans ses commentaires (un commentaire peut citer `ui/` sans l'importer). */
	const sansCommentaires = (src: string): string =>
		src
			.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
			.replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

	/** Chemins importés : statiques, typés, à effet, dynamiques et réexportés. */
	const importes = (src: string): string[] =>
		[
			/\bimport\s+(?:type\s+)?[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g,
			/\bimport\s*['"]([^'"]+)['"]/g,
			/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
			/\bexport\s+[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g,
		].flatMap((motif) => [...src.matchAll(motif)].map((m) => m[1]));

	const CHEMINS_INTERDITS: readonly RegExp[] = [
		/(^|\/)ui(\/|$)/,
		/(^|\/)data(\/|$)/,
		/catalog/,
		/exercise/,
		/(^|\/)items$/,
		/storage/,
		/journal/,
		/erreur/,
	];
	const DOM = /\b(document|window|localStorage|sessionStorage|navigator|HTML\w*Element)\b/;

	it('témoin : le détecteur voit chaque forme d’import et ignore les commentaires', () => {
		const src = [
			"import a from '../ui/vue';",
			"import type { B } from './catalog';",
			"import './effet';",
			"const x = import('./storage');",
			"export { y } from './items';",
		].join('\n');
		expect(importes(src).sort()).toEqual([
			'../ui/vue',
			'./catalog',
			'./effet',
			'./items',
			'./storage',
		]);
		expect(
			importes(sansCommentaires("/* import a from '../ui/b'; */\n// import c from './items';")),
		).toEqual([]);
		expect(CHEMINS_INTERDITS.some((m) => m.test('../ui/erreur-capture'))).toBe(true);
		expect(CHEMINS_INTERDITS.some((m) => m.test('./html'))).toBe(false);
	});

	it('aucun import du journal, du catalogue, des exercices, des données, du stockage ni de ui/', () => {
		const code = sansCommentaires(readFileSync(FICHIER, 'utf8'));
		expect(code).toMatch(/\bsimuler\b/); // garde contre une lecture à vide
		expect(importes(code).filter((s) => CHEMINS_INTERDITS.some((m) => m.test(s)))).toEqual([]);
	});

	it('aucun accès au DOM, aucune journalisation', () => {
		const code = sansCommentaires(readFileSync(FICHIER, 'utf8'));
		expect(code).not.toMatch(DOM);
		expect(code).not.toMatch(/capterErreur|journal/i);
	});
});
