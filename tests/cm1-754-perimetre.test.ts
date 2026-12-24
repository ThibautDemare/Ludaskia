/* ============================================================
   #754 — Périmètre au CM1 (`mes-perimetre-cotes` rouverte). Critères 5, 6, 7, 20, 21,
   traduits AVANT le code. Les attendus se recalculent depuis la FIGURE elle-même
   (sommets du polygone et cotes lues dans le SVG), jamais depuis le générateur :
   - une figure « à l'échelle » a le même rapport cote / longueur dessinée sur tous ses
     côtés cotés ; ce rapport donne la longueur de TOUS les côtés, cotés ou non ;
   - le périmètre attendu est la somme de ces longueurs ;
   - dans le problème inverse, le côté cherché est le périmètre moins les autres côtés.
   Pas de DOM : la figure est une chaîne SVG.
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

const PERIMETRE = lecon('mes-perimetre-cotes');
const TIRAGES = 2_000;

function tirer(level: 'ce2' | 'cm1', graine: number, n = TIRAGES): Simple[] {
	return withSeed(graine, () =>
		Array.from({ length: n }, () => simple(PERIMETRE.exerciseType.generate({ level }))),
	);
}

/* ---------- Lecture de la figure ---------- */

interface Cote {
	valeur: string; // texte de la cote (« 7 », « ? »…)
	x: number;
	y: number;
}
interface Cote2 {
	longueurPx: number;
	cote?: string; // texte posé sur ce côté, absent si non coté
}
interface Figure {
	sommets: Pt[];
	cotes: Cote[];
	cotes2: Cote2[]; // un par côté, dans l'ordre des sommets
	nonAssociees: string[]; // cotes qu'aucun côté ne porte (figure incohérente)
}

function lireFigure(svg: string): Figure | null {
	const poly = /<polygon points="([^"]+)"/.exec(svg);
	if (!poly) return null;
	const sommets = poly[1]
		.trim()
		.split(/\s+/)
		.map((p) => p.split(',').map(Number) as Pt);
	const cotes: Cote[] = [];
	const re = /<text x="([-\d.]+)" y="([-\d.]+)"[^>]*>([^<]*)<\/text>/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(svg)) !== null) cotes.push({ x: +m[1], y: +m[2], valeur: m[3].trim() });

	// Un côté porte sa cote au milieu, décalée perpendiculairement (vers l'extérieur).
	// On associe chaque cote au côté dont ce point d'ancrage est le plus proche, en
	// essayant les deux sens de la normale (pas de dépendance au sens choisi).
	const n = sommets.length;
	const cotes2: Cote2[] = sommets.map((a, i) => {
		const b = sommets[(i + 1) % n];
		return { longueurPx: Math.hypot(b[0] - a[0], b[1] - a[1]) };
	});
	const nonAssociees: string[] = [];
	for (const c of cotes) {
		let meilleur = -1;
		let dMin = Infinity;
		for (let i = 0; i < n; i++) {
			const a = sommets[i];
			const b = sommets[(i + 1) % n];
			const mx = (a[0] + b[0]) / 2;
			const my = (a[1] + b[1]) / 2;
			const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
			const nx = -(b[1] - a[1]) / len;
			const ny = (b[0] - a[0]) / len;
			for (const s of [1, -1]) {
				for (const dec of [10, 12, 15, 18, 20]) {
					const d = Math.hypot(c.x - (mx + s * nx * dec), c.y - (my + s * ny * dec));
					if (d < dMin) {
						dMin = d;
						meilleur = i;
					}
				}
			}
		}
		if (meilleur >= 0 && dMin < 2.5 && cotes2[meilleur].cote === undefined)
			cotes2[meilleur].cote = c.valeur;
		else nonAssociees.push(c.valeur);
	}
	return { sommets, cotes, cotes2, nonAssociees };
}

/** Figure sur quadrillage (le moteur la marque de la classe « figure-quadrillage »). */
const surQuadrillage = (svg: string): boolean => /quadrillage/.test(svg);

const estEntier = (s: string | undefined): boolean => !!s && /^\d+$/.test(s);

/** Rapports cote / longueur dessinée des côtés cotés numériquement. */
function rapports(f: Figure): number[] {
	return f.cotes2.filter((c) => estEntier(c.cote)).map((c) => Number(c.cote) / c.longueurPx);
}

/** « Aucune cote qui contredit le dessin » : un seul rapport cote / longueur (à 5 % près). */
function aLEchelle(f: Figure): boolean {
	const r = rapports(f);
	if (r.length === 0) return false;
	return Math.max(...r) / Math.min(...r) <= 1.05;
}

/** Longueurs réelles de tous les côtés, déduites de l'échelle de la figure. */
function longueursReelles(f: Figure): number[] {
	const r = rapports(f);
	const k = r.reduce((s, x) => s + x, 0) / r.length;
	return f.cotes2.map((c) => c.longueurPx * k);
}

/* ---------- Lecture de l'énoncé ---------- */

const enonce = (ex: Simple): string => ex.question;
/** Périmètre DONNÉ dans l'énoncé (problème inverse), sinon null. */
function perimetreDonne(ex: Simple): number | null {
	const m = /périmètre[^@?!]*?(\d+)\s*(?:mm|cm|dm|m|km)(?!\p{L})/iu.exec(enonce(ex));
	return m ? Number(m[1]) : null;
}
const UNITE = /(?<!\p{L})(mm|cm|dm|m|dam|hm|km)(?!\p{L})/gu;
function unites(ex: Simple): Set<string> {
	return new Set([...enonce(ex).matchAll(UNITE)].map((m) => m[1]));
}

/* ---------- Critère 5 : le problème inverse ---------- */

describe('#754 critère 5 — au CM1, le problème inverse (périmètre donné, un côté cherché)', () => {
	const cm1 = tirer('cm1', 5_001);
	const inverses = cm1.filter((ex) => perimetreDonne(ex) !== null);

	it('critère 5 : une partie des items CM1 donne le périmètre et fait trouver un côté', () => {
		expect(inverses.length, 'aucun item CM1 ne donne le périmètre').toBeGreaterThan(TIRAGES * 0.1);
	});

	it("critère 5 : les deux formes sont présentes — un côté d'un polygone aux autres côtés cotés, et la largeur d'un rectangle dont on donne la longueur", () => {
		const largeur = inverses.filter((ex) => /largeur/i.test(enonce(ex)));
		const polygone = inverses.filter((ex) => !/largeur/i.test(enonce(ex)));
		expect(largeur.length, 'aucune « largeur d’un rectangle »').toBeGreaterThan(0);
		expect(
			polygone.length,
			'aucun « côté d’un polygone dont les autres sont cotés »',
		).toBeGreaterThan(0);
	});

	it('critère 5 : la réponse attendue est juste — périmètre moins les autres côtés', () => {
		expect(inverses.length).toBeGreaterThan(0);
		for (const ex of inverses) {
			const P = perimetreDonne(ex)!;
			const rep = Number(ex.answer);
			expect(Number.isInteger(rep) && rep > 0, `${enonce(ex)} → ${ex.answer}`).toBe(true);
			const f = ex.figure ? lireFigure(ex.figure.balisage) : null;
			if (f && rapports(f).length > 0) {
				// Avec une figure : P = somme des longueurs réelles de tous les côtés, et la
				// réponse est la longueur réelle d'un côté NON coté numériquement.
				const reels = longueursReelles(f);
				const somme = reels.reduce((s, x) => s + x, 0);
				expect(
					Math.abs(somme - P),
					`figure incohérente avec P = ${P} : ${enonce(ex)}`,
				).toBeLessThan(0.5);
				const candidats = f.cotes2
					.map((c, i) => ({ c, l: reels[i] }))
					.filter(({ c }) => !estEntier(c.cote))
					.map(({ l }) => l);
				expect(
					candidats.some((l) => Math.abs(l - rep) < 0.5),
					`${enonce(ex)} → ${rep} ne correspond à aucun côté non coté`,
				).toBe(true);
			} else {
				// Sans figure exploitable : rectangle dont la longueur est dans l'énoncé.
				const L = /longueur[^@?!\d]*(\d+)/i.exec(enonce(ex));
				expect(L, `ni figure cotée ni longueur dans : ${enonce(ex)}`).not.toBeNull();
				expect(rep).toBe(P / 2 - Number(L![1]));
			}
		}
	});
});

/* ---------- Critère 6 : côtés non cotés à déduire ---------- */

/** Côtés horizontaux / verticaux d'une figure rectiligne. */
function orientation(f: Figure, i: number): 'h' | 'v' | 'o' {
	const a = f.sommets[i];
	const b = f.sommets[(i + 1) % f.sommets.length];
	if (Math.abs(a[1] - b[1]) < 0.01) return 'h';
	if (Math.abs(a[0] - b[0]) < 0.01) return 'v';
	return 'o';
}

/** Les côtés non cotés se DÉDUISENT de la figure :
    - figure rectiligne (L…) : dans chaque direction, la somme des côtés vaut deux fois
      l'encombrement ; il suffit que le plus long côté de la direction soit coté, ou que
      tous les autres le soient ;
    - sinon : chaque côté non coté a la longueur d'un côté coté (côtés égaux codés). */
function deductible(f: Figure): boolean {
	const n = f.sommets.length;
	const orient = f.cotes2.map((_, i) => orientation(f, i));
	if (orient.every((o) => o !== 'o')) {
		for (const dir of ['h', 'v'] as const) {
			const cotes = f.cotes2.filter((_, i) => orient[i] === dir);
			const max = Math.max(...cotes.map((c) => c.longueurPx));
			const plusLong = cotes.filter((c) => Math.abs(c.longueurPx - max) < 0.5);
			const autres = cotes.filter((c) => Math.abs(c.longueurPx - max) >= 0.5);
			const ok = plusLong.some((c) => estEntier(c.cote)) || autres.every((c) => estEntier(c.cote));
			if (!ok) return false;
		}
		return n > 0;
	}
	const cotesLongueurs = f.cotes2.filter((c) => estEntier(c.cote)).map((c) => c.longueurPx);
	return f.cotes2.every(
		(c) => estEntier(c.cote) || cotesLongueurs.some((l) => Math.abs(l - c.longueurPx) / l < 0.01),
	);
}

describe('#754 critère 6 — au CM1, des côtés non cotés à déduire de la figure', () => {
	const cm1 = tirer('cm1', 6_001);
	const directs = cm1.filter((ex) => perimetreDonne(ex) === null && ex.figure);
	const lus = directs
		.map((ex) => ({ ex, f: lireFigure(ex.figure!.balisage) }))
		.filter((x): x is { ex: Simple; f: Figure } => x.f !== null);
	const incomplets = lus.filter(({ f }) => f.cotes2.some((c) => !estEntier(c.cote)));

	it('critère 6 : une partie des figures CM1 a des côtés non cotés', () => {
		expect(incomplets.length, 'toutes les figures CM1 sont entièrement cotées').toBeGreaterThan(0);
	});

	it('critère 6 : il y a des polygones en L incomplets ET des figures à côtés égaux non cotés', () => {
		const enL = incomplets.filter(({ f }) => f.sommets.length === 6);
		const egaux = incomplets.filter(({ f }) => f.sommets.length !== 6);
		expect(enL.length, 'aucun L à côtés à déduire').toBeGreaterThan(0);
		expect(egaux.length, 'aucune figure à côtés égaux non cotés').toBeGreaterThan(0);
	});

	it('critère 6 : chaque côté non coté se déduit de la figure, et le périmètre attendu est juste', () => {
		expect(incomplets.length, 'aucune figure à côtés non cotés à vérifier').toBeGreaterThan(0);
		for (const { ex, f } of incomplets) {
			expect(
				deductible(f),
				`côté non déductible : ${f.cotes2.map((c) => c.cote ?? '_').join(' ')}`,
			).toBe(true);
			const somme = longueursReelles(f).reduce((s, x) => s + x, 0);
			expect(
				Math.abs(somme - Number(ex.answer)),
				`${ex.answer} ≠ ${somme.toFixed(2)}`,
			).toBeLessThan(0.5);
		}
	});
});

describe('témoins du critère 6 — la règle « déductible » distingue les deux cas', () => {
	const fig = (points: Pt[], labels: string[]): Figure =>
		lireFigure(renderFigure({ kind: 'polygoneCote', points, labels }).balisage)!;
	const L: Pt[] = [
		[0, 0],
		[10, 0],
		[10, 4],
		[7, 4],
		[7, 8],
		[0, 8],
	];

	it('L : base non cotée mais 3 + 7 cotés en haut → déductible', () => {
		expect(deductible(fig(L, ['', '4', '3', '4', '7', '8']))).toBe(true);
	});
	it('L : base ET marche horizontale non cotées → pas déductible', () => {
		expect(deductible(fig(L, ['', '4', '', '4', '7', '8']))).toBe(false);
	});
	it('triangle isocèle dont un côté égal n’est pas coté → déductible ; triangle quelconque → non', () => {
		const iso: Pt[] = [
			[0, 0],
			[6, 0],
			[3, 7],
		];
		const quelconque: Pt[] = [
			[0, 0],
			[8, 0],
			[2, 5],
		];
		expect(deductible(fig(iso, ['6', '', '8']))).toBe(true);
		expect(deductible(fig(quelconque, ['8', '', '5']))).toBe(false);
	});
});

/* ---------- Critère 7 : entiers, une seule unité ---------- */

describe('#754 critère 7 — longueurs entières, une seule unité par item', () => {
	const cm1 = tirer('cm1', 7_001);

	it('critère 7 : toute longueur (énoncé, cotes, réponse) est un nombre entier', () => {
		for (const ex of cm1) {
			expect(String(ex.answer), enonce(ex)).toMatch(/^\d+$/);
			expect(enonce(ex), 'nombre décimal dans l’énoncé').not.toMatch(/\d\s*[,.]\s*\d/);
			const f = ex.figure ? lireFigure(ex.figure.balisage) : null;
			for (const c of f?.cotes ?? []) {
				if (/\d/.test(c.valeur)) expect(c.valeur, 'cote non entière').toMatch(/^\d+$/);
			}
		}
	});

	it('critère 7 : une seule unité de longueur par item', () => {
		for (const ex of cm1) {
			expect([...unites(ex)].length, enonce(ex)).toBeLessThanOrEqual(1);
		}
	});

	it('témoin : le relevé d’unités voit deux unités mêlées', () => {
		const ex: Simple = {
			type: 'text',
			question: 'Un côté de 2 m et un de 30 cm. @ cm',
			answer: '0',
		};
		expect([...unites(ex)].sort()).toEqual(['cm', 'm']);
	});
});

/* ---------- Critère 20 : aucune formule nommée ---------- */

const FORMULE = [
	/formule/i,
	/\(\s*L\s*\+\s*l\s*\)/,
	/\bL\s*[×x*]\s*2\b/,
	/longueur\s*\+\s*largeur\s*\)?\s*[×x*]/i,
	/\b2\s*[×x*]\s*\(/,
	/côté\s*[×x*]\s*4|\b4\s*[×x*]\s*(le\s+)?côté/i,
];
function citeUneFormule(ex: Simple): boolean {
	const textes = [
		ex.question,
		'parle' in ex ? ex.parle : '',
		'explication' in ex ? ex.explication : '',
	];
	return textes.some((t) => !!t && FORMULE.some((re) => re.test(t)));
}

describe('#754 critère 20 — aucun item ne fait réciter, compléter ou appliquer une formule nommée', () => {
	for (const level of ['ce2', 'cm1'] as const) {
		it(`critère 20 : aucune formule de périmètre dans les items ${level}`, () => {
			const fautifs = tirer(level, 20_001).filter(citeUneFormule);
			expect(fautifs.map(enonce).slice(0, 3)).toEqual([]);
		});
	}

	it('témoin : le détecteur voit une formule nommée', () => {
		const ex: Simple = {
			type: 'text',
			question: 'Applique la formule (L + l) × 2. @ cm',
			answer: '0',
		};
		expect(citeUneFormule(ex)).toBe(true);
	});
});

/* ---------- Critère 21 : pas de comptage de carreaux, cotes fidèles au dessin ---------- */

describe('#754 critère 21 — au CM1, ni carreaux à compter ni cote qui contredit le dessin', () => {
	const cm1 = tirer('cm1', 21_001);

	it('critère 21 : aucune figure CM1 sur quadrillage ; toute figure porte au moins une cote numérique', () => {
		for (const ex of cm1) {
			if (!ex.figure) continue;
			expect(surQuadrillage(ex.figure.balisage), 'figure sur quadrillage').toBe(false);
			const f = lireFigure(ex.figure.balisage);
			expect(f, `figure illisible : ${enonce(ex)}`).not.toBeNull();
			expect(rapports(f!).length, 'figure sans aucune cote').toBeGreaterThan(0);
		}
	});

	it('critère 21 : aucune cote qui contredit le dessin (un seul rapport cote / longueur dessinée)', () => {
		for (const ex of cm1) {
			if (!ex.figure) continue;
			const f = lireFigure(ex.figure.balisage)!;
			expect(f.nonAssociees, `cote posée hors de tout côté : ${enonce(ex)}`).toEqual([]);
			expect(aLEchelle(f), `cotes ${f.cotes2.map((c) => c.cote ?? '_').join(' ')}`).toBe(true);
		}
	});

	it('témoin : une figure dont les cotes contredisent le dessin est repérée', () => {
		// Rectangle dessiné 10 × 2, coté 3 et 8 : la longueur dessinée la plus courte porte
		// la plus grande cote.
		const svg = renderFigure({
			kind: 'polygoneCote',
			points: [
				[0, 0],
				[10, 0],
				[10, 2],
				[0, 2],
			],
			labels: ['3', '8', '3', '8'],
		}).balisage;
		const f = lireFigure(svg)!;
		expect(f.nonAssociees).toEqual([]);
		expect(aLEchelle(f)).toBe(false);
	});

	it('témoin : une figure sur quadrillage est repérée', () => {
		const quad = lecon('mes-perimetre-quadrillage');
		const ex = withSeed(1, () => simple(quad.exerciseType.generate({ level: 'ce2' })));
		expect(surQuadrillage(ex.figure?.balisage ?? '')).toBe(true);
	});
});
