/* ============================================================
   #754 — Axes de symétrie d'un polygone (src/core/figures/symetrie.ts) : « combien
   d'axes ? » et « ce trait est-il un axe ? ». Complète tests/cm1-754-symetrie.test.ts,
   qui tient les critères 8, 9 et 23 à travers la leçon : ici, on éprouve les fonctions
   de calcul elles-mêmes.

   Les attendus viennent de la GÉOMÉTRIE (un carré a 4 axes, un parallélogramme
   quelconque aucun, un cerf-volant un seul, sur une diagonale…), jamais de la table des
   sommets du code. Cas tricky : formes presque régulières (rapport 1,01), rotations
   quelconques, sommets pris dans un autre ordre, échelle, et cohérence entre la réponse
   calculée et le trait réellement DESSINÉ (le défaut du CE2 : une « diagonale du
   rectangle » qui était celle du carré englobant).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	estAxeDeSymetrie,
	nombreAxesDeSymetrie,
	nombreAxesForme,
	renderSymAxes,
	sommetsFormeAxes,
	traitEstAxe,
	type FormeAxes,
	type TraitAxes,
} from '../src/core/figures/symetrie';

type Pt = [number, number];

/* ---------- Géométrie du test (oracle indépendant) ---------- */

const rad = (deg: number): number => (deg * Math.PI) / 180;
function tourner(pts: Pt[], deg: number): Pt[] {
	const c = Math.cos(rad(deg));
	const s = Math.sin(rad(deg));
	return pts.map(([x, y]): Pt => [x * c - y * s, x * s + y * c]);
}
const transformer = (pts: Pt[], k: number, dx: number, dy: number): Pt[] =>
	pts.map(([x, y]): Pt => [x * k + dx, y * k + dy]);
const decaler = (pts: Pt[], k: number): Pt[] => pts.map((_, i) => pts[(i + k) % pts.length]);
const inverser = (pts: Pt[]): Pt[] => [...pts].reverse();
function regulier(n: number): Pt[] {
	return Array.from({ length: n }, (_, i): Pt => [
		Math.cos((2 * Math.PI * i) / n),
		Math.sin((2 * Math.PI * i) / n),
	]);
}

function refleter(p: Pt, a: Pt, b: Pt): Pt {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
	return [2 * (a[0] + t * dx) - p[0], 2 * (a[1] + t * dy) - p[1]];
}
/** Pire écart entre le reflet d'un sommet et le sommet le plus proche : 0 pour un axe. */
function ecartReflet(pts: Pt[], a: Pt, b: Pt): number {
	return Math.max(
		...pts.map((p) => {
			const q = refleter(p, a, b);
			return Math.min(...pts.map((s) => Math.hypot(s[0] - q[0], s[1] - q[1])));
		}),
	);
}
/** Distance d'un point à la droite (a, b). */
function distDroite(p: Pt, a: Pt, b: Pt): number {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.hypot(dx, dy);
}
const milieu = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** Strictement convexe : tous les virages dans le même sens, aucun plat. */
function estConvexe(pts: Pt[]): boolean {
	const n = pts.length;
	const virages = pts.map((p, i) => {
		const q = pts[(i + 1) % n];
		const r = pts[(i + 2) % n];
		return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]);
	});
	return virages.every((v) => v > 1e-9) || virages.every((v) => v < -1e-9);
}

/* ---------- Attendus de premiers principes ---------- */

/* Un `Record` sur l'union : une forme ajoutée au moteur fait échouer le typecheck tant
   que ce test ne déclare pas, lui-même, son nombre d'axes. */
const AXES_ATTENDUS: Record<FormeAxes, number> = {
	carre: 4,
	rectangle: 2, // non carré : les deux médiatrices des côtés, pas les diagonales
	losange: 2, // non carré : les deux diagonales
	triangleEquilateral: 3,
	triangleIsocele: 1, // non équilatéral : la hauteur issue du sommet principal
	trapezeIsocele: 1, // la droite des milieux des deux bases
	cerfVolant: 1, // une seule diagonale
	parallelogramme: 0, // quelconque : symétrie centrale, aucun axe
	triangleQuelconque: 0,
	triangleRectangle: 0, // non isocèle
};
const FORMES = Object.keys(AXES_ATTENDUS) as FormeAxes[];

const TRAITS_QUAD: TraitAxes[] = ['diag02', 'diag13', 'milieux02', 'milieux13'];
const TRAITS_TRI: TraitAxes[] = ['sommet0', 'sommet1', 'sommet2'];
const traitsDe = (forme: FormeAxes): TraitAxes[] =>
	sommetsFormeAxes(forme).length === 4 ? TRAITS_QUAD : TRAITS_TRI;
const vrais = (forme: FormeAxes, traits: TraitAxes[]): TraitAxes[] =>
	traits.filter((t) => traitEstAxe(forme, t));

/* ---------- Nombre d'axes des formes de la leçon ---------- */

describe("nombre d'axes des formes de la leçon (attendus de premiers principes)", () => {
	it.each(FORMES.map((f) => [f, AXES_ATTENDUS[f]] as const))('« %s » a %i axe(s)', (forme, n) => {
		expect(nombreAxesForme(forme)).toBe(n);
	});

	it('le compte ne dépend ni de la rotation, ni du sommet de départ, ni du sens de parcours', () => {
		const ecarts: string[] = [];
		for (const forme of FORMES) {
			const base = sommetsFormeAxes(forme);
			const variantes: Array<[string, Pt[]]> = [
				['tel quel', base],
				['départ décalé de 1', decaler(base, 1)],
				['départ décalé de 2', decaler(base, 2)],
				['sens inverse', inverser(base)],
				['sens inverse décalé', decaler(inverser(base), 1)],
			];
			for (const [nom, pts] of variantes)
				for (const deg of [0, 13, 30, 45, 60, 90, 117.5, 180, 271, 333])
					if (nombreAxesDeSymetrie(tourner(pts, deg)) !== AXES_ATTENDUS[forme])
						ecarts.push(`${forme}, ${nom}, ${deg}° → ${nombreAxesDeSymetrie(tourner(pts, deg))}`);
		}
		expect(ecarts).toEqual([]);
	});

	it("le compte ne dépend ni de l'échelle ni de la position de la figure", () => {
		for (const forme of FORMES)
			for (const [k, dx, dy] of [
				[0.001, 0, 0],
				[1000, 0, 0],
				[1, 5000, -3000],
				[0.01, -40, 70],
			] as const)
				expect(
					nombreAxesDeSymetrie(transformer(tourner(sommetsFormeAxes(forme), 21), k, dx, dy)),
					`${forme} ×${k} +(${dx}, ${dy})`,
				).toBe(AXES_ATTENDUS[forme]);
		// La tolérance suit la taille : un rectangle presque carré reste à 2 axes, minuscule
		// ou immense.
		const presqueCarre: Pt[] = [
			[0, 0],
			[1.01, 0],
			[1.01, 1],
			[0, 1],
		];
		for (const k of [1e-5, 1e5])
			expect(nombreAxesDeSymetrie(transformer(presqueCarre, k, 0, 0)), `×${k}`).toBe(2);
	});

	/* Garde de PRÉCONDITION. Le calcul compare des ENSEMBLES de sommets (le reflet de
	   chaque sommet retombe-t-il sur un sommet ?). C'est exact pour un polygone convexe,
	   faux pour certains polygones creux : une figure à encoche peut avoir un ensemble de
	   sommets symétrique sans que ses côtés le soient (voir le témoin ci-dessous). Ajouter
	   une flèche ou un L au moteur exigerait de comparer aussi les côtés. */
	it('toutes les formes de la leçon sont convexes (précondition du calcul sur les sommets)', () => {
		for (const forme of FORMES) expect(estConvexe(sommetsFormeAxes(forme)), forme).toBe(true);
	});

	it("témoin : un pentagone à encoche n'est pas convexe, et ses sommets se répondent sur x = 1 alors que la figure n'y est pas symétrique", () => {
		// Carré 2 × 2 dont le côté droit est creusé jusqu'au centre : un seul axe (y = 1).
		const encoche: Pt[] = [
			[0, 0],
			[2, 0],
			[1, 1],
			[2, 2],
			[0, 2],
		];
		expect(estConvexe(encoche)).toBe(false);
		expect(ecartReflet(encoche, [0, 1], [2, 1])).toBeLessThan(1e-9); // axe horizontal : oui
		// Axe vertical x = 1 : les sommets se répondent, pourtant l'encoche passe à gauche.
		expect(ecartReflet(encoche, [1, 0], [1, 2])).toBeLessThan(1e-9);
	});
});

/* ---------- Nombre d'axes de polygones construits ici ---------- */

describe("nombre d'axes — polygones construits par le test, hors table du moteur", () => {
	const carre3: Pt[] = [
		[0, 0],
		[3, 0],
		[3, 3],
		[0, 3],
	];
	const presqueCarre: Pt[] = [
		[0, 0],
		[1.01, 0],
		[1.01, 1],
		[0, 1],
	];
	// Diagonales 1,01 et 1 : un losange presque carré.
	const losangePresqueCarre: Pt[] = [
		[0, -0.5],
		[0.505, 0],
		[0, 0.5],
		[-0.505, 0],
	];

	it('carré de côté 3 tourné de 37° : 4 axes', () => {
		expect(nombreAxesDeSymetrie(tourner(carre3, 37))).toBe(4);
	});

	it('rectangle presque carré (rapport 1,01) : 2 axes et pas 4, droit ou tourné', () => {
		expect(nombreAxesDeSymetrie(presqueCarre)).toBe(2);
		expect(nombreAxesDeSymetrie(tourner(presqueCarre, 23))).toBe(2);
	});

	it('losange presque carré (diagonales dans un rapport 1,01) : 2 axes et pas 4', () => {
		expect(nombreAxesDeSymetrie(losangePresqueCarre)).toBe(2);
		expect(nombreAxesDeSymetrie(tourner(losangePresqueCarre, 71))).toBe(2);
	});

	it('triangle presque équilatéral (hauteur + 1 %) : isocèle, donc 1 axe et pas 3', () => {
		expect(
			nombreAxesDeSymetrie([
				[0, 0],
				[1, 0],
				[0.5, (Math.sqrt(3) / 2) * 1.01],
			]),
		).toBe(1);
	});

	it('triangle presque isocèle (sommet décalé de 1 % de la base) : 0 axe', () => {
		expect(
			nombreAxesDeSymetrie([
				[0, 0],
				[1, 0],
				[0.51, 1.4],
			]),
		).toBe(0);
	});

	it('triangle rectangle isocèle : 1 axe (la hauteur issue de l’angle droit)', () => {
		expect(
			nombreAxesDeSymetrie(
				tourner(
					[
						[0, 0],
						[2, 0],
						[0, 2],
					],
					10,
				),
			),
		).toBe(1);
	});

	it('figure creuse symétrique (L aux bras égaux) : 1 axe, sa diagonale', () => {
		const l: Pt[] = [
			[0, 0],
			[2, 0],
			[2, 1],
			[1, 1],
			[1, 2],
			[0, 2],
		];
		expect(nombreAxesDeSymetrie(l)).toBe(1);
	});

	it('polygones réguliers : chaque axe compté une fois (pentagone 5, hexagone 6, carré 4)', () => {
		expect(nombreAxesDeSymetrie(regulier(5))).toBe(5);
		expect(nombreAxesDeSymetrie(tourner(regulier(6), 7))).toBe(6);
		expect(nombreAxesDeSymetrie(regulier(4))).toBe(4);
	});

	it('trapèze isocèle tourné, cerf-volant, parallélogramme : 1, 1 et 0', () => {
		expect(
			nombreAxesDeSymetrie(
				tourner(
					[
						[0, 0],
						[4, 0],
						[3, 2],
						[1, 2],
					],
					52,
				),
			),
		).toBe(1);
		expect(
			nombreAxesDeSymetrie([
				[0, -1],
				[1, 0],
				[0, 3],
				[-1, 0],
			]),
		).toBe(1);
		expect(
			nombreAxesDeSymetrie([
				[0, 0],
				[3, 0],
				[4, 2],
				[1, 2],
			]),
		).toBe(0);
	});
});

/* ---------- « Ce trait est-il un axe ? » ---------- */

describe('ce trait est-il un axe ? — diagonales et droites des milieux (critère 9 et au-delà)', () => {
	it('diagonales : rectangle non (aucune des deux), losange oui (les deux), carré oui, parallélogramme non', () => {
		expect(vrais('rectangle', ['diag02', 'diag13'])).toEqual([]);
		expect(vrais('losange', ['diag02', 'diag13'])).toEqual(['diag02', 'diag13']);
		expect(vrais('carre', ['diag02', 'diag13'])).toEqual(['diag02', 'diag13']);
		expect(vrais('parallelogramme', ['diag02', 'diag13'])).toEqual([]);
	});

	it('droites des milieux de côtés opposés : rectangle oui (les deux), losange non, carré oui, parallélogramme non', () => {
		expect(vrais('rectangle', ['milieux02', 'milieux13'])).toEqual(['milieux02', 'milieux13']);
		expect(vrais('losange', ['milieux02', 'milieux13'])).toEqual([]);
		expect(vrais('carre', ['milieux02', 'milieux13'])).toEqual(['milieux02', 'milieux13']);
		expect(vrais('parallelogramme', ['milieux02', 'milieux13'])).toEqual([]);
	});

	it('cerf-volant : une seule de ses diagonales, aucune droite des milieux ; trapèze isocèle : une seule droite des milieux, aucune diagonale', () => {
		expect(vrais('cerfVolant', ['diag02', 'diag13'])).toHaveLength(1);
		expect(vrais('cerfVolant', ['milieux02', 'milieux13'])).toEqual([]);
		expect(vrais('trapezeIsocele', ['milieux02', 'milieux13'])).toHaveLength(1);
		expect(vrais('trapezeIsocele', ['diag02', 'diag13'])).toEqual([]);
	});

	it('triangles (sommet → milieu du côté opposé) : équilatéral 3 sur 3, isocèle 1, quelconque et rectangle non isocèle 0', () => {
		expect(vrais('triangleEquilateral', TRAITS_TRI)).toHaveLength(3);
		expect(vrais('triangleIsocele', TRAITS_TRI)).toHaveLength(1);
		expect(vrais('triangleQuelconque', TRAITS_TRI)).toEqual([]);
		expect(vrais('triangleRectangle', TRAITS_TRI)).toEqual([]);
	});

	it("un trait sans objet pour la forme (diagonale d'un triangle, sommet d'un quadrilatère) n'est jamais un axe", () => {
		for (const forme of FORMES) {
			const horsSujet = sommetsFormeAxes(forme).length === 4 ? TRAITS_TRI : TRAITS_QUAD;
			for (const t of horsSujet) expect(traitEstAxe(forme, t), `${forme} / ${t}`).toBe(false);
		}
	});

	/* Tout axe d'un quadrilatère convexe passe par deux sommets opposés ou par les milieux
	   de deux côtés opposés ; tout axe d'un triangle, par un sommet et le milieu du côté
	   opposé. Les traits proposés couvrent donc TOUS les axes : leur décompte doit égaler
	   le nombre d'axes, pour chaque forme. */
	it("pour chaque forme, le nombre de traits qui sont des axes égale son nombre d'axes", () => {
		for (const forme of FORMES)
			expect(vrais(forme, traitsDe(forme)), forme).toHaveLength(AXES_ATTENDUS[forme]);
	});
});

describe("estAxeDeSymetrie — c'est la DROITE qui compte, pas les deux points qui la portent", () => {
	const carre: Pt[] = [
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1],
	];

	it('la médiatrice x = 0,5 est un axe, quels que soient les deux points choisis dessus et leur ordre', () => {
		expect(estAxeDeSymetrie(carre, [0.5, -10], [0.5, 20])).toBe(true);
		expect(estAxeDeSymetrie(carre, [0.5, 20], [0.5, -10])).toBe(true);
		expect(estAxeDeSymetrie(carre, [0.5, 0.2], [0.5, 0.3])).toBe(true);
		expect(estAxeDeSymetrie(carre, [-3, -3], [7, 7])).toBe(true); // diagonale prolongée
	});

	it('une droite décalée de 1 % du côté, ou inclinée de 0,5°, n’est pas un axe', () => {
		expect(estAxeDeSymetrie(carre, [0.51, 0], [0.51, 1])).toBe(false);
		const [p, q] = tourner(
			[
				[0, -0.5],
				[0, 0.5],
			],
			0.5,
		).map(([x, y]): Pt => [x + 0.5, y + 0.5]);
		expect(estAxeDeSymetrie(carre, p, q)).toBe(false);
	});
});

/* ---------- Cohérence du dessin et de la réponse ---------- */

function polygoneDessine(svg: string): Pt[] {
	const m = /<polygon points="([^"]+)"/.exec(svg);
	if (!m) throw new Error('aucun polygone dans la figure');
	return m[1].split(' ').map((s): Pt => {
		const [x, y] = s.split(',').map(Number);
		return [x, y];
	});
}
function traitDessine(svg: string): [Pt, Pt] {
	const lignes = [
		...svg.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g),
	];
	if (lignes.length === 0) throw new Error('aucun trait dans la figure');
	const m = lignes[lignes.length - 1];
	return [
		[Number(m[1]), Number(m[2])],
		[Number(m[3]), Number(m[4])],
	];
}

describe('le trait DESSINÉ est celui dont la leçon donne la réponse', () => {
	const ROTATIONS = [0, 17, 45, 90, 133, 200, 271];
	const TOL = 0.25; // px : les coordonnées sont arrondies au centième

	it('le trait dessiné est un axe de la figure dessinée si et seulement si la réponse dit « oui », à toute rotation', () => {
		const faux: string[] = [];
		for (const forme of FORMES)
			for (const trait of traitsDe(forme))
				for (const rot of ROTATIONS) {
					const svg = renderSymAxes(forme, rot, trait);
					const [a, b] = traitDessine(svg);
					const ecart = ecartReflet(polygoneDessine(svg), a, b);
					const dessineAxe = ecart < TOL;
					if (dessineAxe !== traitEstAxe(forme, trait))
						faux.push(`${forme} / ${trait} / ${rot}° : écart ${ecart.toFixed(2)} px`);
				}
		expect(faux).toEqual([]);
	});

	it('une diagonale passe par deux sommets opposés, une droite des milieux par deux milieux de côtés opposés, un trait de triangle par un sommet et le milieu du côté opposé', () => {
		const faux: string[] = [];
		for (const forme of FORMES)
			for (const trait of traitsDe(forme))
				for (const rot of [0, 33, 145]) {
					const svg = renderSymAxes(forme, rot, trait);
					const [a, b] = traitDessine(svg);
					const p = polygoneDessine(svg);
					const n = p.length;
					const cote = (i: number): Pt => milieu(p[i], p[(i + 1) % n]);
					const k = Number(trait.slice(-1));
					const par: Pt[] = trait.startsWith('diag')
						? [p[0 + (trait === 'diag13' ? 1 : 0)], p[2 + (trait === 'diag13' ? 1 : 0)]]
						: trait.startsWith('milieux')
							? [cote(trait === 'milieux13' ? 1 : 0), cote(trait === 'milieux13' ? 3 : 2)]
							: [p[k], milieu(p[(k + 1) % 3], p[(k + 2) % 3])];
					const d = Math.max(...par.map((q) => distDroite(q, a, b)));
					if (d > TOL)
						faux.push(`${forme} / ${trait} / ${rot}° : à ${d.toFixed(2)} px de ses points`);
				}
		expect(faux).toEqual([]);
	});
});
