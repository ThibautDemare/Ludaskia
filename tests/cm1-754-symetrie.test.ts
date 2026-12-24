/* ============================================================
   #754 — Axes de symétrie au CM1 (`geo-symetrie-axiale` rouverte). Critères 8, 9, 23,
   traduits AVANT le code. Le nombre d'axes attendu se recalcule depuis la GÉOMÉTRIE de
   la figure dessinée (sommets lus dans le SVG), jamais depuis une table du code :
   - triangle : 3 côtés égaux → 3 axes ; exactement 2 → 1 ; aucun → 0 ;
   - quadrilatère : carré → 4 ; rectangle (non carré) → 2 ; losange (non carré) → 2.
   Une DIAGONALE est un trait qui passe par deux sommets opposés. Pas de DOM.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, type LessonDef } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { renderFigure } from '../src/core/figures';
import { withSeed } from '../src/core/utils';

/** Formats de ces leçons : saisie (« text ») ou QCM. Tout autre format est une erreur. */
type Simple = Extract<Exercise, { type: 'text' | 'qcm' }>;
function simple(ex: Exercise): Simple {
	if (ex.type !== 'text' && ex.type !== 'qcm') throw new Error(`format inattendu : ${ex.type}`);
	return ex;
}

type Pt = [number, number];

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon absente : ${id}`);
	return l;
}
const SYMETRIE = lecon('geo-symetrie-axiale');
const TIRAGES = 2_000;

const cm1: Simple[] = withSeed(8_001, () =>
	Array.from({ length: TIRAGES }, () =>
		simple(SYMETRIE.exerciseType.generate({ level: 'cm1', mode: 'qcm' })),
	),
);

/* ---------- Lecture de la figure ---------- */

interface FigureSym {
	polygones: Pt[][];
	autresFormes: number; // rect, ellipse, circle, path : figure non polygonale
	cercles: number; // <circle>, ou <ellipse> à rx = ry
	axes: [Pt, Pt][]; // traits en pointillé
}

function lireFigure(svg: string): FigureSym {
	const corps = svg.replace(/<title>[\s\S]*?<\/desc>/, '');
	const polygones = [...corps.matchAll(/<polygon points="([^"]+)"/g)].map((m) =>
		m[1]
			.trim()
			.split(/\s+/)
			.map((p) => p.split(',').map(Number) as Pt),
	);
	const autresFormes = (corps.match(/<(rect|ellipse|circle|path)\b/g) ?? []).length;
	const ellipsesRondes = [...corps.matchAll(/<ellipse [^>]*rx="([\d.]+)" ry="([\d.]+)"/g)].filter(
		(m) => m[1] === m[2],
	).length;
	const cercles = (corps.match(/<circle\b/g) ?? []).length + ellipsesRondes;
	const axes: [Pt, Pt][] = [];
	for (const m of corps.matchAll(/<line ([^>]*)\/>/g)) {
		const a = m[1];
		if (!/stroke-dasharray/.test(a)) continue;
		const v = (k: string) => Number(new RegExp(`\\b${k}="([-\\d.]+)"`).exec(a)?.[1]);
		const seg: [Pt, Pt] = [
			[v('x1'), v('y1')],
			[v('x2'), v('y2')],
		];
		// Le halo et le trait se superposent : un seul axe par segment.
		if (
			!axes.some(
				([p, q]) =>
					p[0] === seg[0][0] && p[1] === seg[0][1] && q[0] === seg[1][0] && q[1] === seg[1][1],
			)
		)
			axes.push(seg);
	}
	return { polygones, autresFormes, cercles, axes };
}

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const egal = (x: number, y: number): boolean => Math.abs(x - y) / Math.max(x, y) < 0.02;

type Nature =
	'equilateral' | 'isocele' | 'quelconque' | 'carre' | 'rectangle' | 'losange' | 'autre';

function nature(p: Pt[]): Nature {
	const n = p.length;
	const cotes = p.map((a, i) => dist(a, p[(i + 1) % n]));
	if (n === 3) {
		const paires = [
			[0, 1],
			[1, 2],
			[0, 2],
		].filter(([i, j]) => egal(cotes[i], cotes[j])).length;
		return paires === 3 ? 'equilateral' : paires >= 1 ? 'isocele' : 'quelconque';
	}
	if (n === 4) {
		const droits = p.every((b, i) => {
			const a = p[(i + n - 1) % n];
			const c = p[(i + 1) % n];
			const pv = (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]);
			return Math.abs(pv) / (dist(a, b) * dist(c, b)) < 0.02;
		});
		const tousEgaux = cotes.every((c) => egal(c, cotes[0]));
		if (droits && tousEgaux) return 'carre';
		if (droits) return 'rectangle';
		if (tousEgaux) return 'losange';
	}
	return 'autre';
}

/** Nombre d'axes d'après la nature géométrique (null si la figure n'est pas reconnue). */
const AXES_ATTENDUS: Partial<Record<Nature, number>> = {
	equilateral: 3,
	isocele: 1,
	quelconque: 0,
	carre: 4,
	rectangle: 2,
	losange: 2,
};

/** Polygone seul (sans autre forme) : la figure à juger, si elle est polygonale. */
function polygoneSeul(f: FigureSym): Pt[] | null {
	return f.polygones.length === 1 && f.autresFormes === 0 ? f.polygones[0] : null;
}

/** Le trait passe-t-il par deux sommets opposés du quadrilatère ? */
function estDiagonale(p: Pt[], [a, b]: [Pt, Pt]): boolean {
	if (p.length !== 4) return false;
	const len = dist(a, b);
	const aLaDroite = (s: Pt) =>
		Math.abs((b[0] - a[0]) * (a[1] - s[1]) - (a[0] - s[0]) * (b[1] - a[1])) / len < 1.5;
	return (aLaDroite(p[0]) && aLaDroite(p[2])) || (aLaDroite(p[1]) && aLaDroite(p[3]));
}

const NOMBRES: Record<string, number> = {
	aucun: 0,
	zéro: 0,
	zero: 0,
	un: 1,
	une: 1,
	deux: 2,
	trois: 3,
	quatre: 4,
};
function lireCompte(s: string): number | null {
	const t = s
		.trim()
		.toLowerCase()
		.replace(/\s*axes?(\s+de\s+symétrie)?$/, '');
	if (/^\d+$/.test(t)) return Number(t);
	return t in NOMBRES ? NOMBRES[t] : null;
}

const estCombien = (ex: Simple): boolean =>
	/combien/i.test(ex.question) && /axe/i.test(ex.question);

/* ---------- Critère 8 : combien d'axes ? ---------- */

describe('#754 critère 8 — au CM1, « combien d’axes de symétrie ? », réponses de 0 à 4', () => {
	const combien = cm1.filter(estCombien);

	it('critère 8 : la leçon CM1 pose la question « combien d’axes »', () => {
		expect(combien.length, 'aucune question « combien d’axes » au CM1').toBeGreaterThan(
			TIRAGES * 0.1,
		);
	});

	it('critère 8 : chaque réponse est un nombre de 0 à 4, et 0, 2, 3 et 4 sont tous attendus quelque part', () => {
		expect(combien.length).toBeGreaterThan(0);
		const vus = new Set<number>();
		for (const ex of combien) {
			const n = lireCompte(String(ex.answer));
			expect(n, `réponse illisible : ${ex.answer}`).not.toBeNull();
			expect(n!).toBeGreaterThanOrEqual(0);
			expect(n!).toBeLessThanOrEqual(4);
			vus.add(n!);
		}
		for (const n of [0, 2, 3, 4]) expect(vus.has(n), `aucune figure à ${n} axe(s)`).toBe(true);
	});

	it('critère 8 : la série contient le triangle équilatéral, le carré, le rectangle et le losange', () => {
		const natures = new Set(
			combien.map((ex) => {
				const p = ex.figure ? polygoneSeul(lireFigure(ex.figure.balisage)) : null;
				return p ? nature(p) : 'autre';
			}),
		);
		for (const n of ['equilateral', 'carre', 'rectangle', 'losange'] as const)
			expect(natures.has(n), `pas de ${n} dans la série`).toBe(true);
	});

	it('critère 8 : le nombre d’axes attendu est juste pour chaque figure polygonale reconnue', () => {
		let verifies = 0;
		for (const ex of combien) {
			const p = ex.figure ? polygoneSeul(lireFigure(ex.figure.balisage)) : null;
			const attendu = p ? AXES_ATTENDUS[nature(p)] : undefined;
			if (attendu === undefined) continue;
			verifies++;
			expect(lireCompte(String(ex.answer)), `${nature(p!)} → ${ex.answer}`).toBe(attendu);
		}
		expect(verifies, 'aucune figure polygonale reconnue à vérifier').toBeGreaterThan(0);
	});
});

describe('témoin du critère 8 — la nature géométrique se lit sur les figures du moteur', () => {
	it('carré, rectangle, losange, triangle isocèle et triangle quelconque sont reconnus', () => {
		const nat = (shape: 'carre' | 'rectangle' | 'losange' | 'triangleIso' | 'triangleScalene') => {
			const p = polygoneSeul(lireFigure(renderFigure({ kind: 'symJuger', shape }).balisage));
			return p ? nature(p) : null;
		};
		expect(nat('carre')).toBe('carre');
		expect(nat('rectangle')).toBe('rectangle');
		expect(nat('losange')).toBe('losange');
		expect(nat('triangleIso')).toBe('isocele');
		expect(nat('triangleScalene')).toBe('quelconque');
	});
});

/* ---------- Critère 9 : diagonales du rectangle et du losange ---------- */

describe('#754 critère 9 — « ce trait est-il un axe ? » sur les diagonales du rectangle (non) et du losange (oui)', () => {
	const ouiNon = cm1
		.filter(
			(ex) => ex.type === 'qcm' && [...ex.choices].sort().join('|') === 'Non|Oui' && ex.figure,
		)
		.map((ex) => ({ ex, f: lireFigure(ex.figure!.balisage) }))
		.filter(({ f }) => f.axes.length === 1 && polygoneSeul(f) !== null);
	const diagonales = (n: Nature) =>
		ouiNon.filter(
			({ f }) => nature(polygoneSeul(f)!) === n && estDiagonale(polygoneSeul(f)!, f.axes[0]),
		);

	it('critère 9 : le CM1 propose une vraie diagonale de rectangle, et la réponse est « Non »', () => {
		const rect = diagonales('rectangle');
		expect(
			rect.length,
			'aucune diagonale de rectangle (le trait doit passer par deux coins opposés)',
		).toBeGreaterThan(0);
		for (const { ex } of rect) expect(ex.answer).toBe('Non');
	});

	it('critère 9 : le CM1 propose une diagonale de losange, et la réponse est « Oui »', () => {
		const los = diagonales('losange');
		expect(los.length, 'aucune diagonale de losange').toBeGreaterThan(0);
		for (const { ex } of los) expect(ex.answer).toBe('Oui');
	});

	it('témoin : la reconnaissance des diagonales distingue un vrai sommet-à-sommet d’un trait qui n’en est pas un', () => {
		const lire = (shape: 'losange' | 'rectangle', axis: 'v' | 'd1') => {
			const f = lireFigure(renderFigure({ kind: 'symJuger', shape, axis }).balisage);
			return { p: polygoneSeul(f)!, axe: f.axes[0] };
		};
		const losV = lire('losange', 'v'); // le losange CE2 a ses sommets en haut et en bas
		expect(nature(losV.p)).toBe('losange');
		expect(estDiagonale(losV.p, losV.axe)).toBe(true);
		const losD = lire('losange', 'd1'); // trait à 45° : ne passe par aucun sommet
		expect(estDiagonale(losD.p, losD.axe)).toBe(false);
		expect(nature(lire('rectangle', 'v').p)).toBe('rectangle');
	});
});

/* ---------- Critère 23 : pas plus de 4 axes, pas de cercle ---------- */

describe('#754 critère 23 — aucune figure à plus de 4 axes, pas de cercle dans « combien d’axes ? »', () => {
	const combien = cm1.filter(estCombien);

	it('critère 23 : aucune figure de « combien d’axes » ne contient de cercle, et aucune réponse ne dépasse 4', () => {
		expect(combien.length, 'aucune question « combien d’axes » à vérifier').toBeGreaterThan(0);
		for (const ex of combien) {
			expect(ex.figure ? lireFigure(ex.figure.balisage).cercles : 0, ex.question).toBe(0);
			expect(lireCompte(String(ex.answer)) ?? 99).toBeLessThanOrEqual(4);
			if (ex.type === 'qcm')
				for (const c of ex.choices) expect(lireCompte(c) ?? 0, `choix ${c}`).toBeLessThanOrEqual(4);
		}
	});

	it('témoin : un cercle (ou une ellipse ronde) est repéré, une ellipse allongée ne l’est pas', () => {
		expect(lireFigure('<svg><circle cx="1" cy="1" r="5" /></svg>').cercles).toBe(1);
		expect(lireFigure('<svg><ellipse cx="1" cy="1" rx="5" ry="5" /></svg>').cercles).toBe(1);
		expect(lireFigure(renderFigure({ kind: 'symJuger', shape: 'papillon' }).balisage).cercles).toBe(
			0,
		);
	});
});
