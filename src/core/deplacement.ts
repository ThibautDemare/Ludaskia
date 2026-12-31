/* ============================================================
   Déplacements sur grille (#762) — MOTEUR GÉNÉRIQUE.
   ------------------------------------------------------------
   Logique PURE, sans texte de leçon ni rendu : une grille (colonnes × lignes, cases
   interdites), un robot (case + orientation), deux familles d'instructions
   (flèches absolues, instructions relatives au robot), la simulation d'une
   suite, son issue vers une cible et le plus court chemin. Les primitives de case
   (égalité, nom « B5 », lettre de colonne, lecture d'un nom) et de virage vivent ici
   et nulle part ailleurs : la leçon, la vue et la figure les importent.

   Conventions : `col` 0 = colonne A, `lig` 0 = ligne 1, en HAUT de la grille.
   Un quart de tour à droite suit le sens horaire (haut → droite → bas → gauche).
   Une flèche absolue déplace le robot dans SON sens sans le faire pivoter ; un
   virage le fait pivoter sur place. Aucune instruction ne fait les deux.

   Critère 9 : ce module n'importe ni le catalogue, ni les exercices, ni les
   données, ni le stockage, ni le journal, ni l'interface. Il ne sait rien de la
   leçon (textes, erreurs visées) : `deplacement-lecon.ts` s'en charge. Un
   mini-jeu pourra le réutiliser tel quel.
   ============================================================ */

export type Direction = 'haut' | 'droite' | 'bas' | 'gauche';
export type InstructionAbsolue = Direction;
export type InstructionRelative = 'avance' | 'tourneGauche' | 'tourneDroite';
export type Instruction = InstructionAbsolue | InstructionRelative;
export type FamilleInstructions = 'absolue' | 'relative';

export interface CaseGrille {
	readonly col: number;
	readonly lig: number;
}

export interface Grille {
	readonly colonnes: number;
	readonly lignes: number;
	readonly interdites: readonly CaseGrille[];
}

export interface EtatRobot {
	readonly case: CaseGrille;
	readonly orientation: Direction;
}

/** Les instructions de chaque famille, dans l'ordre de la palette. */
export const INSTRUCTIONS: {
	readonly absolue: readonly InstructionAbsolue[];
	readonly relative: readonly InstructionRelative[];
} = {
	absolue: ['haut', 'bas', 'gauche', 'droite'],
	relative: ['tourneGauche', 'avance', 'tourneDroite'],
};

/** Sens horaire : l'indice suivant est un quart de tour à droite. */
const HORAIRE: readonly Direction[] = ['haut', 'droite', 'bas', 'gauche'];

const DECALAGE: Readonly<Record<Direction, { readonly dc: number; readonly dl: number }>> = {
	haut: { dc: 0, dl: -1 },
	bas: { dc: 0, dl: 1 },
	gauche: { dc: -1, dl: 0 },
	droite: { dc: 1, dl: 0 },
};

function estDirection(i: Instruction): i is Direction {
	return i === 'haut' || i === 'bas' || i === 'gauche' || i === 'droite';
}

export function familleDe(i: Instruction): FamilleInstructions {
	return estDirection(i) ? 'absolue' : 'relative';
}

/** Toutes les instructions sont de `famille` (suite vide → vrai). Critère 6. */
export function estDeFamille(suite: readonly Instruction[], famille: FamilleInstructions): boolean {
	return suite.every((i) => familleDe(i) === famille);
}

export function memeCase(a: CaseGrille, b: CaseGrille): boolean {
	return a.col === b.col && a.lig === b.lig;
}

/** Lettre d'une colonne : 0 → « A ». */
export function lettreColonne(col: number): string {
	return String.fromCharCode(65 + col);
}

/** `{col: 1, lig: 4}` → « B5 » (lettre de colonne, puis numéro de ligne ; ligne 1 en haut). */
export function nomCase(c: CaseGrille): string {
	return `${lettreColonne(c.col)}${c.lig + 1}`;
}

/** Case désignée par un nom (espaces et casse ignorés), ou `null` hors grille. */
export function caseDepuisNom(saisie: string, colonnes: number, lignes: number): CaseGrille | null {
	const m = /^([a-z])(\d{1,2})$/i.exec(saisie.replace(/\s+/g, ''));
	if (!m) return null;
	const col = m[1].toUpperCase().charCodeAt(0) - 65;
	const lig = Number(m[2]) - 1;
	if (col < 0 || lig < 0 || col >= colonnes || lig >= lignes) return null;
	return { col, lig };
}

export type Virage = Extract<InstructionRelative, 'tourneGauche' | 'tourneDroite'>;

/** Virage sur place : le robot pivote sans changer de case. */
export function estVirage(i: Instruction): i is Virage {
	return i === 'tourneGauche' || i === 'tourneDroite';
}

export function dansGrille(g: Grille, c: CaseGrille): boolean {
	return c.col >= 0 && c.lig >= 0 && c.col < g.colonnes && c.lig < g.lignes;
}

export function estInterdite(g: Grille, c: CaseGrille): boolean {
	return g.interdites.some((x) => memeCase(x, c));
}

/** Case voisine, éventuellement hors grille : haut = ligne au-dessus, bas = ligne au-dessous. */
export function voisine(c: CaseGrille, d: Direction): CaseGrille {
	return { col: c.col + DECALAGE[d].dc, lig: c.lig + DECALAGE[d].dl };
}

/** Quart de tour. « droite » = sens horaire : haut → droite → bas → gauche → haut. */
export function tourner(o: Direction, cote: 'gauche' | 'droite'): Direction {
	return HORAIRE[(HORAIRE.indexOf(o) + (cote === 'droite' ? 1 : 3)) % 4];
}

/** Une instruction, sans aucun contrôle de grille. */
export function appliquer(e: EtatRobot, i: Instruction): EtatRobot {
	if (i === 'tourneGauche') return { case: e.case, orientation: tourner(e.orientation, 'gauche') };
	if (i === 'tourneDroite') return { case: e.case, orientation: tourner(e.orientation, 'droite') };
	const sens: Direction = i === 'avance' ? e.orientation : i;
	return { case: voisine(e.case, sens), orientation: e.orientation };
}

export type Arret =
	| { readonly type: 'fin' }
	| { readonly type: 'sortie'; readonly index: number; readonly vers: Direction }
	| { readonly type: 'interdite'; readonly index: number; readonly case: CaseGrille };

export interface Simulation {
	readonly etats: readonly EtatRobot[];
	readonly arret: Arret;
}

/** Sens du pas que ferait l'instruction, ou `null` pour un virage. */
function sensDuPas(e: EtatRobot, i: Instruction): Direction | null {
	if (estVirage(i)) return null;
	return i === 'avance' ? e.orientation : i;
}

/**
 * Exécute la suite depuis `depart`. Un état par instruction exécutée, départ compris.
 * Une instruction qui mènerait hors de la grille ou sur une case interdite n'est PAS
 * exécutée : l'arrêt porte son indice (base 0). Les familles mélangées sont simulées
 * (c'est la leçon qui impose une famille).
 */
export function simuler(g: Grille, depart: EtatRobot, suite: readonly Instruction[]): Simulation {
	const etats: EtatRobot[] = [depart];
	let courant = depart;
	for (let index = 0; index < suite.length; index++) {
		const i = suite[index];
		const suivant = appliquer(courant, i);
		const sens = sensDuPas(courant, i);
		if (sens !== null) {
			if (!dansGrille(g, suivant.case))
				return { etats, arret: { type: 'sortie', index, vers: sens } };
			if (estInterdite(g, suivant.case))
				return { etats, arret: { type: 'interdite', index, case: suivant.case } };
		}
		etats.push(suivant);
		courant = suivant;
	}
	return { etats, arret: { type: 'fin' } };
}

export type IssueCible =
	| { readonly type: 'atteint' }
	| { readonly type: 'sortie'; readonly index: number; readonly vers: Direction }
	| { readonly type: 'interdite'; readonly index: number; readonly case: CaseGrille }
	| { readonly type: 'cibleTraversee'; readonly arrivee: CaseGrille }
	| { readonly type: 'arretAilleurs'; readonly arrivee: CaseGrille };

/**
 * Issue d'une simulation vers une cible, par priorité : sortie / case interdite (même si
 * la cible a été traversée avant) ; atteint si le DERNIER état est sur la cible ; cible
 * traversée si un état k ≥ 1 y est passé ; sinon arrêt ailleurs.
 */
export function issueVersCible(sim: Simulation, cible: CaseGrille): IssueCible {
	if (sim.arret.type !== 'fin') return sim.arret;
	const arrivee = sim.etats[sim.etats.length - 1].case;
	if (memeCase(arrivee, cible)) return { type: 'atteint' };
	if (sim.etats.slice(1).some((e) => memeCase(e.case, cible)))
		return { type: 'cibleTraversee', arrivee };
	return { type: 'arretAilleurs', arrivee };
}

/** Une instruction depuis `e`, si elle reste dans la grille et hors des cases interdites. */
function pasPermis(g: Grille, e: EtatRobot, i: Instruction): EtatRobot | null {
	const s = appliquer(e, i);
	if (sensDuPas(e, i) === null) return s;
	return dansGrille(g, s.case) && !estInterdite(g, s.case) ? s : null;
}

const cleCase = (c: CaseGrille): string => `${c.col},${c.lig}`;

/** Préfixe le meilleur pour un état (case, dernier sens) : changements, puis ordre de la palette. */
interface Prefixe {
	readonly changements: number;
	readonly suite: readonly Direction[];
}

function rangAbsolu(d: Direction): number {
	return INSTRUCTIONS.absolue.indexOf(d);
}

/** `a` meilleur que `b` : moins de changements de sens, puis plus petit dans l'ordre de la palette. */
function prefixeMeilleur(a: Prefixe, b: Prefixe): boolean {
	if (a.changements !== b.changements) return a.changements < b.changements;
	for (let k = 0; k < a.suite.length; k++) {
		const ra = rangAbsolu(a.suite[k]);
		const rb = rangAbsolu(b.suite[k]);
		if (ra !== rb) return ra < rb;
	}
	return false;
}

/**
 * Absolu : parcours en largeur sur les cases, couche par couche. Pour chaque (case, dernier
 * sens), on garde le meilleur préfixe (moins de changements de sens, puis ordre de la
 * palette) ; tout préfixe d'un plus court chemin étant lui-même un plus court chemin, le
 * choix est optimal.
 */
function plusCourtAbsolu(g: Grille, depart: CaseGrille, cible: CaseGrille): Direction[] | null {
	const vues = new Set<string>([cleCase(depart)]);
	let couche = new Map<string, { case: CaseGrille; prefixe: Prefixe }>([
		['depart', { case: depart, prefixe: { changements: 0, suite: [] } }],
	]);
	while (couche.size > 0) {
		const suivante = new Map<string, { case: CaseGrille; prefixe: Prefixe }>();
		const nouvelles = new Set<string>();
		for (const { case: x, prefixe } of couche.values())
			for (const d of INSTRUCTIONS.absolue) {
				const y = voisine(x, d);
				if (!dansGrille(g, y) || estInterdite(g, y) || vues.has(cleCase(y))) continue;
				nouvelles.add(cleCase(y));
				const dernier = prefixe.suite[prefixe.suite.length - 1];
				const candidat: Prefixe = {
					changements: prefixe.changements + (dernier !== undefined && dernier !== d ? 1 : 0),
					suite: [...prefixe.suite, d],
				};
				const cle = `${cleCase(y)}|${d}`;
				const actuel = suivante.get(cle);
				if (!actuel || prefixeMeilleur(candidat, actuel.prefixe))
					suivante.set(cle, { case: y, prefixe: candidat });
			}
		for (const k of nouvelles) vues.add(k);
		const arrivees = [...suivante.values()].filter((v) => memeCase(v.case, cible));
		if (arrivees.length > 0) {
			let meilleur = arrivees[0].prefixe;
			for (const a of arrivees.slice(1))
				if (prefixeMeilleur(a.prefixe, meilleur)) meilleur = a.prefixe;
			return [...meilleur.suite];
		}
		couche = suivante;
	}
	return null;
}

/** Relatif : parcours en largeur sur (case, orientation), ordre avance, tourne à gauche, tourne à droite. */
const ORDRE_RELATIF: readonly InstructionRelative[] = ['avance', 'tourneGauche', 'tourneDroite'];

function plusCourtRelatif(
	g: Grille,
	depart: EtatRobot,
	cible: CaseGrille,
): InstructionRelative[] | null {
	const cle = (e: EtatRobot): string => `${cleCase(e.case)},${e.orientation}`;
	const parent = new Map<string, { avant: string; instruction: InstructionRelative } | null>([
		[cle(depart), null],
	]);
	const remonter = (k: string): InstructionRelative[] => {
		const suite: InstructionRelative[] = [];
		for (let p = parent.get(k); p; p = parent.get(p.avant)) suite.unshift(p.instruction);
		return suite;
	};
	let front: EtatRobot[] = [depart];
	while (front.length > 0) {
		const suivant: EtatRobot[] = [];
		for (const e of front)
			for (const i of ORDRE_RELATIF) {
				const s = pasPermis(g, e, i);
				if (!s || parent.has(cle(s))) continue;
				parent.set(cle(s), { avant: cle(e), instruction: i });
				if (memeCase(s.case, cible)) return remonter(cle(s));
				suivant.push(s);
			}
		front = suivant;
	}
	return null;
}

/**
 * Plus court chemin de la famille demandée (une instruction = coût 1, virages compris),
 * sans case interdite ni sortie. `null` si la cible est inaccessible, `[]` si départ = cible.
 * Déterministe : en absolu, le moins de changements de sens parmi les plus courts, puis
 * l'ordre de `INSTRUCTIONS.absolue` ; en relatif, l'ordre avance, tourne à gauche, tourne à
 * droite.
 */
export function plusCourtChemin(
	g: Grille,
	depart: EtatRobot,
	cible: CaseGrille,
	famille: FamilleInstructions,
): Instruction[] | null {
	if (memeCase(depart.case, cible)) return [];
	return famille === 'absolue'
		? plusCourtAbsolu(g, depart.case, cible)
		: plusCourtRelatif(g, depart, cible);
}
