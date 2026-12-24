/* ============================================================
   Leçons de calcul mental rouvertes au CM1 (#753) — les bords.
   ------------------------------------------------------------
   Auteur des tests distinct de l'auteur du code. Complète `cm1-reouverture-calcul.test.ts`
   (critères numérotés, au CE2 et au CM1 explicites) sur ce qu'il ne prend pas :

   1. l'appel SANS niveau (`ficheCalculMental(id)`, `bilanQ(k)`, `genLessonItem(lesson)`),
      et les niveaux voisins (CP, CE1, CM2, 6e) : chacun doit jouer la plage du niveau que
      le catalogue résout pour la leçon (`effectiveLevel`), jamais un mélange ;
   2. la décomposition au CM1 : bornes des deux facteurs, sur les deux chemins (fiche et
      entraînement), et largeur des cases de produits partiels sur la fiche ;
   3. les étayages CM1 : exemple dans la plage CM1, égalités arithmétiquement justes ;
   4. la cohérence catalogue ↔ versions CM1, sur TOUTES les leçons de `LESSONS` et non
      sur une liste d'ids écrite en dur : une leçon ouverte au CM1 sans version CM1
      servirait les items CE2 au CM1 (critère 2), une version CM1 d'une leçon fermée au
      CM1 ne serait jamais servie.

   Plages dérivées de l'issue (critères 11 à 16, précisés par le commentaire du 24/12/2026)
   et des libellés CE2, jamais des générateurs. Les plages CE2 sont l'UNION de celles du
   bilan et de la fiche CE2 (le commentaire du 24/12 les donne toutes les deux).
   ============================================================ */
import { beforeEach, describe, expect, it } from 'vitest';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import type { LessonDef, SchoolLevel } from '../src/core/catalog';
import { buildLessonFiche } from '../src/core/build';
import { createRenderContext } from '../src/core/items';
import type { Item } from '../src/core/items';
import { bilanQ, ficheCalculMental, LESSONS } from '../src/core/lessons';
import { VERSIONS_CM1 } from '../src/core/lessons-cm1-rouvertes';
import { effectiveLevel, LEVEL_ORDER } from '../src/core/levels';
import { etayagePour } from '../src/core/etayage';
import { ETAYAGES_CALCUL_MENTAL } from '../src/data/maths/calcul-mental-etayage';
import { withSeed } from '../src/core/utils';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';

beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Opérations ---------- */
interface Op {
	a: number;
	op: '+' | '-' | '×';
	b: number;
	texte: string;
}

const lireOp = (it: Item): Op => {
	const m = /^(\d+) ([+\-×]) (\d+) = @$/.exec(it.text);
	if (!m) throw new Error(`énoncé illisible : « ${it.text} »`);
	return { a: Number(m[1]), op: m[2] as Op['op'], b: Number(m[3]), texte: it.text };
};

/* Une multiplication se lit dans les deux sens : la plage ne dit pas lequel des deux
   facteurs s'écrit en premier (sauf la décomposition, testée à part). */
const mulDansUnSens = (o: Op, p: (n: number, m: number) => boolean): boolean =>
	o.op === '×' && (p(o.a, o.b) || p(o.b, o.a));

const PRES_DES_DIZAINES = [8, 9, 18, 19, 28, 29, 38, 39];
const DIZAINES_CM1 = [50, 60, 70, 80, 90];
const CENTAINES_CM1 = [200, 300, 400, 500, 600, 700, 800, 900];
const DECOMPOSES_CM1 = [11, 12, 21, 22];
const entre = (n: number, min: number, max: number) => n >= min && n <= max;
const chiffres = (n: number) => String(n).length;

type Plage = (o: Op) => boolean;

/* Plages CE2 : bilan ∪ fiche (issue, commentaire du 24/12/2026) et libellés CE2. */
const CE2: Record<string, Plage> = {
	// « Ajouter 9, 19, 29 (et 8, 18, 28) » ; départ jusqu'à 70.
	'math-ajouter-9-19-29': (o) => o.op === '+' && o.a <= 70 && [8, 9, 18, 19, 28, 29].includes(o.b),
	// « Soustraire 9, 19, 29, 39 et un petit nombre » ; départ jusqu'à 90, et 11-20 moins 2-8.
	'math-soustraire-9-19-29': (o) =>
		o.op === '-' &&
		((o.a <= 90 && [9, 19, 29, 39].includes(o.b)) || (entre(o.a, 11, 20) && entre(o.b, 2, 8))),
	// × 10 jusqu'à 99, × 100 jusqu'à 40 ; jamais × 1 000.
	'math-multiplier-10-100': (o) =>
		mulDansUnSens(o, (n, m) => (m === 10 && n <= 99) || (m === 100 && n <= 40)),
	// × 4 jusqu'à 25, × 8 jusqu'à 15.
	'math-multiplier-4-8': (o) =>
		mulDansUnSens(o, (n, m) => (m === 4 && n <= 25) || (m === 8 && n <= 15)),
	// « Multiplier par 20, par 30, par 40 ».
	'math-multiplier-20-30-40': (o) => mulDansUnSens(o, (_n, m) => [20, 30, 40].includes(m)),
	// Le CE2 multiplie un nombre à 1 chiffre.
	'math-decomposer-multiplication': (o) => o.op === '×' && Math.min(o.a, o.b) <= 9,
};

/* Plages CM1 : critères 11 à 16 (#753), critère 11 précisé le 24/12/2026. */
const CM1: Record<string, Plage> = {
	'math-ajouter-9-19-29': (o) =>
		o.op === '+' && chiffres(o.a) === 3 && PRES_DES_DIZAINES.includes(o.b) && o.a + o.b <= 999,
	'math-soustraire-9-19-29': (o) =>
		o.op === '-' && chiffres(o.a) === 3 && PRES_DES_DIZAINES.includes(o.b) && o.a - o.b >= 0,
	'math-multiplier-10-100': (o) =>
		mulDansUnSens(
			o,
			(n, m) =>
				[10, 100, 1000].includes(m) &&
				entre(chiffres(n), 2, 4) &&
				n > 40 &&
				(m !== 10 || chiffres(n) >= 3) &&
				n * m <= 999999,
		),
	'math-multiplier-4-8': (o) =>
		mulDansUnSens(
			o,
			(n, m) => entre(chiffres(n), 2, 3) && ((m === 4 && n >= 26) || (m === 8 && n >= 16)),
		),
	'math-multiplier-20-30-40': (o) =>
		mulDansUnSens(o, (n, m) => entre(n, 2, 9) && [...DIZAINES_CM1, ...CENTAINES_CM1].includes(m)),
	// Second facteur = celui qu'on coupe en dizaines et unités.
	'math-decomposer-multiplication': (o) =>
		o.op === '×' && entre(o.a, 11, 49) && DECOMPOSES_CM1.includes(o.b),
};

const REOUVERTES = Object.keys(CM1);
const lecon = (id: string): LessonDef => getLessonById(id) as LessonDef;
const plageDe = (niveau: SchoolLevel | undefined): Record<string, Plage> =>
	niveau === 'cm1' ? CM1 : CE2;

/* Items d'une fiche construite, lus dans le contexte de rendu (où chaque champ dépose
   l'item qu'il corrige). */
const itemsDeFiche = (
	construire: (ctx: ReturnType<typeof createRenderContext>) => unknown,
): Item[] => {
	const ctx = createRenderContext();
	construire(ctx);
	return Object.values(ctx.items);
};

const horsPlage = (ops: Op[], plage: Plage): string[] =>
	ops
		.filter((o) => !plage(o))
		.map((o) => o.texte)
		.slice(0, 5);

describe('témoins des plages', () => {
	it('chaque plage CM1 refuse les exemples CE2 de sa leçon, et réciproquement', () => {
		const op = (a: number, s: Op['op'], b: number): Op => ({ a, op: s, b, texte: '' });
		const exemples: Record<string, [Op, Op]> = {
			'math-ajouter-9-19-29': [op(47, '+', 19), op(396, '+', 29)],
			'math-soustraire-9-19-29': [op(46, '-', 19), op(412, '-', 18)],
			'math-multiplier-10-100': [op(55, '×', 10), op(350, '×', 100)],
			'math-multiplier-4-8': [op(12, '×', 8), op(35, '×', 8)],
			'math-multiplier-20-30-40': [op(8, '×', 30), op(3, '×', 400)],
			'math-decomposer-multiplication': [op(9, '×', 13), op(34, '×', 22)],
		};
		for (const id of REOUVERTES) {
			const [ce2, cm1] = exemples[id];
			expect([CE2[id](ce2), CM1[id](ce2), CE2[id](cm1), CM1[id](cm1)], id).toEqual([
				true,
				false,
				false,
				true,
			]);
		}
		// Bords propres au CM1 (critère 11 précisé) : 55 × 10 est du CE2, 40 × 100 aussi.
		expect(CM1['math-multiplier-10-100'](op(99, '×', 10))).toBe(false);
		expect(CM1['math-multiplier-10-100'](op(40, '×', 1000))).toBe(false);
		expect(CM1['math-multiplier-10-100'](op(1000, '×', 1000))).toBe(false);
	});
});

/* ============================================================
   1. Sans niveau, et aux niveaux voisins
   ============================================================ */
describe('#753 — sans niveau, la fiche et le bilan restent ceux du CE2', () => {
	for (const id of REOUVERTES) {
		it(`${id} : ficheCalculMental(id) a l'en-tête et les plages du CE2`, () => {
			const sans = ficheCalculMental(id);
			const ce2 = ficheCalculMental(id, 'ce2');
			expect(sans && ce2).toBeTruthy();
			expect([sans!.title, sans!.sub, sans!.consigne]).toEqual([
				ce2!.title,
				ce2!.sub,
				ce2!.consigne,
			]);
			const ops = withSeed(75301, () =>
				Array.from({ length: 20 }, () => itemsDeFiche((ctx) => sans!.build(ctx))).flat(),
			).map(lireOp);
			expect(ops.length).toBeGreaterThan(20 * 5);
			expect(horsPlage(ops, CE2[id])).toEqual([]);
		});

		it(`${id} : bilanQ(k) et genLessonItem(lesson) tirent dans la plage du CE2`, () => {
			const k = ficheCalculMental(id)!.num;
			const ops = withSeed(75302, () =>
				Array.from({ length: 400 }, () => [bilanQ(k)!, genLessonItem(lecon(id))]).flat(),
			).map(lireOp);
			expect(horsPlage(ops, CE2[id])).toEqual([]);
		});
	}
});

describe('#753 — à chaque niveau, fiche, bilan et exercice jouent le niveau résolu par le catalogue', () => {
	for (const id of REOUVERTES) {
		it(`${id} : CP, CE1, CE2 → plage CE2 ; CM1, CM2, 6e → plage CM1`, () => {
			const k = ficheCalculMental(id)!.num;
			const ecarts: string[] = [];
			for (const niveau of LEVEL_ORDER) {
				const plage = plageDe(effectiveLevel(lecon(id), niveau))[id];
				const fiche = ficheCalculMental(id, niveau)!;
				const ops = withSeed(75303, () => [
					...Array.from({ length: 10 }, () => itemsDeFiche((ctx) => fiche.build(ctx))).flat(),
					...Array.from({ length: 200 }, () => bilanQ(k, niveau)!),
					...Array.from({ length: 200 }, () => genLessonItem(lecon(id), niveau)),
					...itemsDeFiche((ctx) => buildLessonFiche(id, niveau, ctx)),
				]).map(lireOp);
				for (const t of horsPlage(ops, plage)) ecarts.push(`${niveau} : ${t}`);
			}
			expect(ecarts).toEqual([]);
		});
	}
});

/* ============================================================
   2. Décomposition au CM1
   ============================================================ */
const DECOMPOSER = 'math-decomposer-multiplication';

describe('#753 critère 13 — décomposition au CM1 : bornes des deux facteurs', () => {
	const verifierBornes = (ops: Op[]) => {
		expect(ops.length).toBeGreaterThan(500);
		expect(horsPlage(ops, CM1[DECOMPOSER])).toEqual([]);
		// Les bornes sont ATTEINTES et les quatre seconds facteurs apparaissent : une plage
		// rétrécie (11 à 25, ou seulement 21 et 22) se verrait.
		const as = ops.map((o) => o.a);
		expect([Math.min(...as), Math.max(...as)]).toEqual([11, 49]);
		expect([...new Set(ops.map((o) => o.b))].sort((x, y) => x - y)).toEqual(DECOMPOSES_CM1);
	};

	it('entraînement (genLessonItem au CM1) : premier facteur de 11 à 49, second dans {11, 12, 21, 22}', () => {
		const ops = withSeed(75304, () =>
			Array.from({ length: 2000 }, () => genLessonItem(lecon(DECOMPOSER), 'cm1')),
		).map(lireOp);
		verifierBornes(ops);
	});

	it('fiche CM1 : mêmes bornes sur chaque ligne', () => {
		const ops = withSeed(75305, () =>
			Array.from({ length: 200 }, () =>
				itemsDeFiche((ctx) => buildLessonFiche(DECOMPOSER, 'cm1', ctx)),
			).flat(),
		).map(lireOp);
		verifierBornes(ops);
	});
});

/* Cases `.ans-free` d'une ligne de décomposition, dans l'ordre du rendu :
   (□ × □) + (□ × □) = □ + □ — les deux dernières reçoivent les produits partiels. */
const lignesDeFiche = (balisage: string): string[][] =>
	balisage
		.split('<div class="op">')
		.slice(1)
		.map((ligne) => [...ligne.matchAll(/<input class="(ans-free[^"]*)"/g)].map((m) => m[1]));
const estLarge = (classes: string) => classes.split(/\s+/).includes('ans-free-large');

describe('#753 — fiche de décomposition : cases des produits partiels élargies au CM1 seulement', () => {
	for (const printMode of [false, true]) {
		const support = printMode ? "à l'impression" : "à l'écran";

		it(`CM1 ${support} : exactement 2 cases larges par ligne, celles des produits partiels`, () => {
			const lignes = withSeed(75306, () =>
				Array.from({ length: 30 }, () =>
					lignesDeFiche(
						buildLessonFiche(DECOMPOSER, 'cm1', createRenderContext({ printMode })).balisage,
					),
				).flat(),
			);
			expect(lignes.length).toBeGreaterThanOrEqual(30 * 6);
			const ecarts = lignes
				.map((cases) => cases.map((c) => (estLarge(c) ? 'L' : '.')).join(''))
				.filter((motif) => motif !== '....LL');
			expect(ecarts.slice(0, 5)).toEqual([]);
		});

		it(`CE2 ${support} : aucune case large (fiche au CE2 et fiche sans niveau)`, () => {
			const balisages = withSeed(75307, () =>
				Array.from({ length: 30 }, () => [
					buildLessonFiche(DECOMPOSER, 'ce2', createRenderContext({ printMode })).balisage,
					ficheCalculMental(DECOMPOSER)!.build(createRenderContext({ printMode })).balisage,
				]).flat(),
			);
			const lignes = balisages.flatMap(lignesDeFiche);
			expect(lignes.length).toBeGreaterThanOrEqual(60 * 6);
			// Le témoin positif : la structure à six cases est bien là, seule la largeur change.
			expect(lignes.filter((cases) => cases.length !== 6)).toEqual([]);
			expect(lignes.filter((cases) => cases.some(estLarge)).slice(0, 3)).toEqual([]);
		});
	}
});

/* ============================================================
   3. Étayages CM1
   ============================================================ */
const textesDe = (c: { titre: string; regle?: string; etapes?: string[] }): string[] => [
	c.titre,
	...(c.regle ? [c.regle] : []),
	...(c.etapes ?? []),
];

/* Nombre écrit dans une phrase : chiffres, milliers séparés par U+202F. */
const NOMBRE = '\\d+(?:\\u202F\\d{3})*';
const OPERATEUR = '[×+\\-−÷]';
const lireNombre = (s: string) => Number(s.replace(/\u202F/g, ''));

/* Toutes les opérations binaires « a op b » écrites dans un texte. */
const operationsEcrites = (texte: string): Op[] =>
	[
		...texte.matchAll(
			new RegExp(`(?<![\\d\\u202F])(${NOMBRE}) (${OPERATEUR}) (${NOMBRE})(?![\\d])`, 'g'),
		),
	].map((m) => ({
		a: lireNombre(m[1]),
		op: (m[2] === '−' ? '-' : m[2]) as Op['op'],
		b: lireNombre(m[3]),
		texte: m[0],
	}));

/* Les opérations « en forme d'exercice » de la leçon : même opérateur et second nombre
   pris dans la liste de la leçon (les calculs intermédiaires, comme 396 + 30, n'en sont
   pas). C'est parmi elles que se trouve l'exemple. */
const FORME: Record<string, (o: Op) => boolean> = {
	'math-ajouter-9-19-29': (o) => o.op === '+' && PRES_DES_DIZAINES.includes(o.b),
	'math-soustraire-9-19-29': (o) => o.op === '-' && PRES_DES_DIZAINES.includes(o.b),
	'math-multiplier-10-100': (o) => o.op === '×' && [10, 100, 1000].includes(o.b),
	'math-multiplier-4-8': (o) => o.op === '×' && [4, 8].includes(o.b),
	'math-multiplier-20-30-40': (o) =>
		o.op === '×' && [20, 30, 40, ...DIZAINES_CM1, ...CENTAINES_CM1].includes(o.b),
	// Un second nombre à 2 chiffres qui a des unités à couper (34 × 20 est un produit partiel).
	'math-decomposer-multiplication': (o) => o.op === '×' && entre(o.b, 11, 99) && o.b % 10 !== 0,
};

describe('#753 — étayages CM1 des leçons rouvertes', () => {
	it('math-decomposer-multiplication et math-multiplier-4-8 ont une entrée CM1 dédiée', () => {
		for (const id of ['math-decomposer-multiplication', 'math-multiplier-4-8']) {
			expect(
				(lecon(id).etayage ?? []).some((e) => e.niveau === 'cm1'),
				id,
			).toBe(true);
		}
	});

	for (const id of REOUVERTES) {
		it(`${id} : le panneau CM1 n'est pas celui du CE2, et son exemple est dans la plage CM1`, () => {
			const cm1 = etayagePour(lecon(id), 'cm1');
			const ce2 = etayagePour(lecon(id), 'ce2');
			expect(cm1).toBeDefined();
			expect(textesDe(cm1!)).not.toEqual(textesDe(ce2!));
			const exemples = textesDe(cm1!).flatMap(operationsEcrites).filter(FORME[id]);
			expect(exemples.length, "aucun exemple en forme d'exercice").toBeGreaterThan(0);
			expect(horsPlage(exemples, CM1[id])).toEqual([]);
		});
	}
});

/* Égalités écrites : « a op b = c », « c = a op b », chaînes « a op b = c op d = e ». */
const TERME = `${NOMBRE}(?: *${OPERATEUR} *${NOMBRE})*`;
const EGALITE = new RegExp(`(?<![\\d\\u202F])${TERME}(?: *= *${TERME})+`, 'g');

const evaluer = (terme: string): number => {
	const jetons = [...terme.matchAll(new RegExp(`(${NOMBRE})|(${OPERATEUR})`, 'g'))].map(
		(m) => m[0],
	);
	// Priorité : × et ÷ d'abord, puis + et - de gauche à droite.
	const sommes: number[] = [lireNombre(jetons[0])];
	const signes: string[] = [];
	for (let i = 1; i < jetons.length; i += 2) {
		const op = jetons[i];
		const n = lireNombre(jetons[i + 1]);
		if (op === '×') sommes[sommes.length - 1] *= n;
		else if (op === '÷') sommes[sommes.length - 1] /= n;
		else {
			signes.push(op);
			sommes.push(n);
		}
	}
	return sommes.slice(1).reduce((acc, n, i) => (signes[i] === '+' ? acc + n : acc - n), sommes[0]);
};

describe('#753 — étayages de calcul mental : chaque égalité écrite est juste', () => {
	it("témoin : l'évaluateur lit les milliers et respecte la priorité", () => {
		expect(evaluer('47 × 1\u202F000')).toBe(47000);
		expect(evaluer('2 + 3 × 4')).toBe(14);
		expect(evaluer('426 - 1')).toBe(425);
		expect(evaluer('1\u202F100 ÷ 2')).toBe(550);
		expect('Moitié de 20 = 10, et 9 × 3 = 27.'.match(EGALITE)).toEqual(['20 = 10', '9 × 3 = 27']);
	});

	it('toutes les entrées (CE2 et CM1) : titre, règle, étapes', () => {
		const egalites: string[] = [];
		const fausses: string[] = [];
		for (const [id, entrees] of Object.entries(ETAYAGES_CALCUL_MENTAL))
			for (const e of entrees)
				for (const texte of textesDe(e.contenu))
					for (const egalite of texte.match(EGALITE) ?? []) {
						const termes = egalite.split(/ *= */);
						// « Moitié de 20 = 10 » : sans opérateur, ce n'est pas un calcul écrit.
						if (!termes.some((t) => new RegExp(OPERATEUR).test(t))) continue;
						egalites.push(egalite);
						const valeurs = termes.map(evaluer);
						if (valeurs.some((v) => v !== valeurs[0]))
							fausses.push(`${id}${e.niveau ? ` (${e.niveau})` : ''} : « ${egalite} »`);
					}
		// Plancher : une trentaine d'égalités écrites ; un balayage qui n'en lit aucune serait vert à vide.
		expect(egalites.length).toBeGreaterThan(30);
		expect(fausses).toEqual([]);
	});
});

/* ---------- Cohérence catalogue ↔ versions CM1 ---------- */
/* Écarts, sur chaque leçon CE2 historique (`LESSONS`), entre ce que le catalogue ouvre
   (`levels`) et ce que le moteur sert au CM1 (`ficheCalculMental(id, 'cm1')`). Les leçons
   CM1 seules (`LESSONS_CM1`) sont hors du gate : elles n'ont pas de fiche CE2 à remplacer.
   Lit les données VIVANTES à chaque appel, pour que les mutations plus bas la mettent à
   l'épreuve. */
const ecartsReouverture = (): string[] => {
	const ecarts: string[] = [];
	for (const { id } of LESSONS) {
		const lecon = getLessonById(id);
		if (!lecon) {
			ecarts.push(`${id} : absente du catalogue`);
			continue;
		}
		const ouverteCM1 = lecon.levels.includes('cm1');
		const ce2 = ficheCalculMental(id, 'ce2');
		const cm1 = ficheCalculMental(id, 'cm1');
		const aUneVersionCM1 = cm1 !== undefined && cm1 !== ce2;
		if (ouverteCM1 && !aUneVersionCM1)
			ecarts.push(
				`${id} : ouverte au CM1 au catalogue SANS version CM1 (servirait les items CE2 au CM1)`,
			);
		if (!ouverteCM1 && aUneVersionCM1)
			ecarts.push(`${id} : version CM1 JAMAIS servie (\`levels\` sans 'cm1' au catalogue)`);
		if (aUneVersionCM1 && cm1.num !== ce2?.num)
			ecarts.push(
				`${id} : version CM1 n° ${cm1.num} ≠ fiche CE2 n° ${ce2?.num} (\`bilanQ\` la cherche par numéro)`,
			);
	}
	// Une version dont l'id n'est celui d'aucune leçon CE2 n'est jamais servie par la fiche.
	const idsCE2 = new Set(LESSONS.map((l) => l.id));
	for (const v of VERSIONS_CM1)
		if (!idsCE2.has(v.id))
			ecarts.push(`${v.id} : version CM1 JAMAIS servie (aucune leçon CE2 de cet id)`);
	return ecarts;
};

/* Mutation en mémoire, toujours restaurée : jamais de modification de `src/`. */
const sousMutation = (muter: () => () => void, constat: () => void): void => {
	const restaurer = muter();
	try {
		constat();
	} finally {
		restaurer();
	}
	// Restauration vérifiée : une mutation qui fuirait fausserait les tests suivants.
	expect(ecartsReouverture()).toEqual([]);
};

const indexVersion = (id: string): number => {
	const i = VERSIONS_CM1.findIndex((v) => v.id === id);
	if (i < 0) throw new Error(`témoin introuvable : pas de version CM1 pour ${id}`);
	return i;
};

describe('#753 critère 2 — catalogue et versions CM1 : ouverte au CM1 si et seulement si une version CM1 existe', () => {
	it('chaque leçon CE2 historique : `levels` contient cm1 ⇔ version CM1, et même numéro que la fiche CE2', () => {
		expect(ecartsReouverture()).toEqual([]);
	});

	it('le gate lit vraiment les données : chaque leçon CE2 de `LESSONS` est au catalogue', () => {
		// Sans ce témoin, un gate qui ne retrouverait aucune leçon resterait vert à vide.
		expect(LESSONS.length).toBeGreaterThan(10);
		expect(
			LESSONS.filter((l) => getLessonById(l.id)?.levels.includes('cm1')).length,
		).toBeGreaterThan(0);
	});

	describe('falsifiabilité (mutations en mémoire, restaurées)', () => {
		it('version CM1 retirée alors que le catalogue ouvre la leçon au CM1 → signalée', () => {
			const id = 'math-ajouter-9-19-29';
			sousMutation(
				() => {
					const i = indexVersion(id);
					const [retiree] = VERSIONS_CM1.splice(i, 1);
					return () => void VERSIONS_CM1.splice(i, 0, retiree);
				},
				() =>
					expect(ecartsReouverture()).toEqual([
						expect.stringMatching(new RegExp(`^${id} : ouverte au CM1 .*SANS version CM1`)),
					]),
			);
		});

		it("'cm1' retiré des `levels` d'une leçon qui a une version CM1 → signalée", () => {
			const id = 'math-multiplier-4-8';
			sousMutation(
				() => {
					const lecon = getLessonById(id);
					if (!lecon) throw new Error(`témoin introuvable : ${id}`);
					const avant = lecon.levels;
					lecon.levels = avant.filter((n) => n !== 'cm1');
					return () => {
						lecon.levels = avant;
					};
				},
				() =>
					expect(ecartsReouverture()).toEqual([
						expect.stringMatching(new RegExp(`^${id} : version CM1 JAMAIS servie`)),
					]),
			);
		});

		it('version CM1 au numéro différent de la fiche CE2 → signalée', () => {
			const id = 'math-decomposer-multiplication';
			sousMutation(
				() => {
					const i = indexVersion(id);
					const avant = VERSIONS_CM1[i];
					VERSIONS_CM1[i] = { ...avant, num: avant.num + 100 };
					return () => {
						VERSIONS_CM1[i] = avant;
					};
				},
				() =>
					expect(ecartsReouverture()).toEqual([
						expect.stringMatching(new RegExp(`^${id} : version CM1 n° \\d+ ≠ fiche CE2`)),
					]),
			);
		});

		it("version CM1 à l'id d'aucune leçon CE2 → signalée", () => {
			sousMutation(
				() => {
					VERSIONS_CM1.push({ ...VERSIONS_CM1[0], id: 'math-sans-lecon-ce2', num: 999 });
					return () => void VERSIONS_CM1.pop();
				},
				() =>
					expect(ecartsReouverture()).toEqual([
						expect.stringMatching(/^math-sans-lecon-ce2 : version CM1 JAMAIS servie/),
					]),
			);
		});
	});
});
