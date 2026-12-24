/* ============================================================
   Réouverture au CM1 de « Je range les nombres » et de six leçons de calcul
   mental (#753, première tranche).
   ------------------------------------------------------------
   Écrits AVANT l'implémentation, à partir des critères numérotés de l'issue (le
   numéro est repris dans chaque nom de test). Les attendus viennent des critères,
   jamais du code : seules les plages CE2 sont relevées dans le code actuel, parce
   que le critère 22 exige justement qu'elles ne bougent pas.

   Trois chemins produisent les items d'une leçon, et chacun est éprouvé à part
   (un générateur CM1 branché sur un seul chemin laisserait les autres au CE2) :
   - `genLessonItem(leçon, niveau)` : bilan, révision, sprint ;
   - `exerciseType.generate({ level })` : exercice (séance partagée, invariants) ;
   - `buildLessonFiche(id, niveau, ctx)` : la leçon jouée à l'écran (calcul mental)
     et sa fiche.

   « Une partie des items » se vérifie sur un large échantillon (le cas apparaît)
   et n'est pas systématique (le cas inverse apparaît aussi). Tirages sous graine
   fixe (`withSeed`) : un échec se rejoue à l'identique.

   Critères négatifs (24, 25) : leur test exige d'abord que l'échantillon soit
   VRAIMENT du CM1. Sinon ils passeraient aujourd'hui sur des items CE2 et ne
   garderaient rien (cas #702).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getAllLessons, getLessonById, genLessonItem } from '../src/core/catalog';
import type { LessonDef, SchoolLevel } from '../src/core/catalog';
import { buildLessonFiche } from '../src/core/build';
import { checkItemAnswer, createRenderContext } from '../src/core/items';
import type { Item } from '../src/core/items';
import { consignePourNiveau } from '../src/core/exercise';
import type { Exercise } from '../src/core/exercise';
import type { SafeHtml } from '../src/core/html';
import { labelLecon, lessonsForLevel } from '../src/core/levels';
import { withSeed } from '../src/core/utils';

const GRAINE = 753;
const TIRAGES = 2000; // par chemin (genLessonItem, generate)
const FICHES = 200; // fiches construites par leçon et par niveau

const RANGER = 'num-ranger';
const CALCUL = [
	'math-multiplier-10-100',
	'math-multiplier-4-8',
	'math-decomposer-multiplication',
	'math-multiplier-20-30-40',
	'math-ajouter-9-19-29',
	'math-soustraire-9-19-29',
] as const;
type IdCalcul = (typeof CALCUL)[number];
const TOUTES: readonly string[] = [RANGER, ...CALCUL];

const CATEGORIE: Record<string, string> = {
	[RANGER]: 'math-numeration',
	'math-multiplier-10-100': 'math-calcul-mental',
	'math-multiplier-4-8': 'math-calcul-mental',
	'math-decomposer-multiplication': 'math-calcul-mental',
	'math-multiplier-20-30-40': 'math-calcul-mental',
	'math-ajouter-9-19-29': 'math-calcul-mental',
	'math-soustraire-9-19-29': 'math-calcul-mental',
};

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon absente du catalogue : ${id}`);
	return l;
}

/* ---------- Lecture des nombres ----------
   Un nombre peut s'écrire groupé par milliers avec une espace ordinaire, insécable
   (U+00A0) ou fine insécable (U+202F). Les deux derniers sont écrits en échappement,
   jamais en clair (ESLint `no-irregular-whitespace`). */
const SEP = '[ \\u00a0\\u202f]';
const NOMBRE = `\\d{1,3}(?:${SEP}\\d{3})+|\\d+`;
const lireNombre = (s: string): number => Number(s.trim().replace(/[ \u00a0\u202f]/g, ''));
const ecrireAvecEspaces = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const intervalle = (min: number, max: number): number[] =>
	Array.from({ length: max - min + 1 }, (_, i) => min + i);
const trie = (xs: Iterable<number>): number[] => [...new Set(xs)].sort((x, y) => x - y);

/* ---------- Tirages bruts, par chemin ---------- */
type Chemin = 'genLessonItem' | 'generate' | 'fiche';
const CHEMINS: readonly Chemin[] = ['genLessonItem', 'generate', 'fiche'];

interface Tirage {
	chemin: Chemin;
	texte: string;
	reponse: string;
	item?: Item;
	exercice?: Exercise;
	fiche?: number; // rang de la fiche (chemin « fiche » seulement)
}

const memo = new Map<string, Tirage[]>();
function tirer(id: string, niveau: SchoolLevel): Tirage[] {
	const cle = `${id}@${niveau}`;
	const connu = memo.get(cle);
	if (connu) return connu;
	const l = lecon(id);
	const out: Tirage[] = [];
	withSeed(GRAINE, () => {
		for (let i = 0; i < TIRAGES; i++) {
			const item = genLessonItem(l, niveau);
			out.push({ chemin: 'genLessonItem', texte: item.text, reponse: String(item.answer), item });
		}
	});
	withSeed(GRAINE + 1, () => {
		for (let i = 0; i < TIRAGES; i++) {
			const exercice = l.exerciseType.generate({ level: niveau });
			const texte =
				exercice.type === 'text' || exercice.type === 'tuilesOrdre'
					? exercice.question
					: `<exercice ${exercice.type}>`;
			const reponse = exercice.type === 'text' ? exercice.answer : '';
			out.push({ chemin: 'generate', texte, reponse, exercice });
		}
	});
	withSeed(GRAINE + 2, () => {
		for (let f = 0; f < FICHES; f++) {
			const ctx = createRenderContext();
			buildLessonFiche(id, niveau, ctx);
			for (const item of Object.values(ctx.items)) {
				out.push({
					chemin: 'fiche',
					texte: item.text,
					reponse: String(item.answer),
					item,
					fiche: f,
				});
			}
		}
	});
	memo.set(cle, out);
	return out;
}

const decrire = (x: { chemin: Chemin; texte: string }): string => `[${x.chemin}] ${x.texte}`;
const premiers = <T extends { chemin: Chemin; texte: string }>(xs: T[]): string[] =>
	xs.slice(0, 5).map(decrire);

/* ---------- Calcul mental : « a op b = @ » ---------- */
type Op = '+' | '-' | '×';
interface Operation {
	chemin: Chemin;
	texte: string;
	a: number;
	op: Op;
	b: number;
	reponse: number;
	fiche?: number;
}
const RE_OPERATION = new RegExp(
	`^\\s*(${NOMBRE})\\s*([+×\\-\\u2212])\\s*(${NOMBRE})\\s*=\\s*@\\s*$`,
);

function lireOperation(t: Pick<Tirage, 'chemin' | 'texte' | 'reponse' | 'fiche'>): Operation {
	const m = RE_OPERATION.exec(t.texte);
	if (!m)
		throw new Error(
			`[${t.chemin}] énoncé illisible comme « a op b = @ » : ${JSON.stringify(t.texte)}`,
		);
	const op: Op = m[2] === '×' ? '×' : m[2] === '+' ? '+' : '-';
	return {
		chemin: t.chemin,
		texte: t.texte,
		a: lireNombre(m[1]),
		op,
		b: lireNombre(m[3]),
		reponse: lireNombre(t.reponse),
		fiche: t.fiche,
	};
}
const operations = (id: IdCalcul, niveau: SchoolLevel): Operation[] =>
	tirer(id, niveau).map(lireOperation);
const calcule = (o: Operation): number =>
	o.op === '+' ? o.a + o.b : o.op === '-' ? o.a - o.b : o.a * o.b;

/* ---------- Plages CE2 relevées dans le code actuel (critère 22 : elles sont figées) ---------- */
interface Plage {
	op: Op;
	a: readonly [number, number];
	aExclus?: readonly number[];
	b: readonly number[];
	parFiche?: number;
}
const DECOMPO_CE2 = [...intervalle(12, 19), ...intervalle(21, 29)];

/* Entraînement CE2 (bilan, révision, exercice) : un seul générateur, `bilanQ`. */
const ENTRAINEMENT_CE2: Record<IdCalcul, readonly Plage[]> = {
	'math-ajouter-9-19-29': [{ op: '+', a: [20, 60], b: [8, 9, 18, 19, 28, 29] }],
	'math-soustraire-9-19-29': [{ op: '-', a: [40, 85], b: [9, 19, 29, 39] }],
	'math-multiplier-10-100': [{ op: '×', a: [2, 40], b: [10, 100] }],
	'math-multiplier-4-8': [{ op: '×', a: [3, 15], b: [4, 8] }],
	'math-multiplier-20-30-40': [{ op: '×', a: [2, 12], b: [20, 30, 40] }],
	'math-decomposer-multiplication': [{ op: '×', a: [3, 9], b: DECOMPO_CE2 }],
};

/* Fiche CE2 (leçon jouée à l'écran, impression) : générateur À PART, aux plages parfois
   plus larges que l'entraînement (×10 jusqu'à 99, ×4 jusqu'à 25, ajouter jusqu'à 70). */
const FICHE_CE2: Record<IdCalcul, readonly Plage[]> = {
	'math-ajouter-9-19-29': [{ op: '+', a: [20, 70], b: [8, 9, 18, 19, 28, 29], parFiche: 12 }],
	'math-soustraire-9-19-29': [
		{ op: '-', a: [40, 90], b: [9, 19, 29, 39], parFiche: 8 },
		{ op: '-', a: [11, 20], b: intervalle(2, 8), parFiche: 4 },
	],
	'math-multiplier-10-100': [
		{ op: '×', a: [2, 99], b: [10], parFiche: 6 },
		{ op: '×', a: [2, 40], b: [100], parFiche: 6 },
	],
	'math-multiplier-4-8': [
		{ op: '×', a: [3, 25], aExclus: [8], b: [4], parFiche: 6 },
		{ op: '×', a: [3, 15], aExclus: [4], b: [8], parFiche: 6 },
	],
	'math-multiplier-20-30-40': [{ op: '×', a: [2, 12], b: [20, 30, 40], parFiche: 12 }],
	'math-decomposer-multiplication': [{ op: '×', a: [3, 9], b: DECOMPO_CE2, parFiche: 6 }],
};

const EN_TETE_FICHE_CE2: Record<IdCalcul, { titre: string; sous: string; consigne: string }> = {
	'math-ajouter-9-19-29': {
		titre: 'MENTAL 5 — Ajouter 9, 19, 29 (et 8, 18, 28)',
		sous: 'Astuce : +9 = +10 puis -1 · +8 = +10 puis -2.',
		consigne: "Calcule en utilisant l'astuce.",
	},
	'math-soustraire-9-19-29': {
		titre: 'MENTAL 6 — Soustraire 9, 19, 29, 39 et un petit nombre',
		sous: 'Astuce : -9 = -10 puis +1.',
		consigne: 'Calcule chaque soustraction.',
	},
	'math-multiplier-10-100': {
		titre: 'MENTAL 12 — Multiplier par 10, par 100',
		sous: "×10 j'ajoute un zéro · ×100 j'ajoute deux zéros.",
		consigne: 'Calcule.',
	},
	'math-multiplier-4-8': {
		titre: 'MENTAL 13 — Multiplier par 4, par 8',
		sous: '×4 = double du double · ×8 = double du double du double.',
		consigne: 'Calcule.',
	},
	'math-multiplier-20-30-40': {
		titre: 'MENTAL 14 — Multiplier par 20, par 30, par 40',
		sous: 'Astuce : je multiplie par le chiffre, puis par 10.',
		consigne: 'Calcule.',
	},
	'math-decomposer-multiplication': {
		titre: 'MENTAL 15 — Décomposer pour calculer une multiplication',
		sous: 'Ex : 6 × 14 = (6×10) + (6×4) = 60 + 24 = 84.',
		consigne: 'Décompose puis calcule. Écris les étapes.',
	},
};

const LIBELLE_CE2: Record<string, string> = {
	[RANGER]: 'Je range les nombres',
	'math-multiplier-10-100': 'Multiplier par 10, par 100',
	'math-multiplier-4-8': 'Multiplier par 4, par 8',
	'math-decomposer-multiplication': 'Décomposer pour calculer une multiplication',
	'math-multiplier-20-30-40': 'Multiplier par 20, par 30, par 40',
	'math-ajouter-9-19-29': 'Ajouter 9, 19, 29 (et 8, 18, 28)',
	'math-soustraire-9-19-29': 'Soustraire 9, 19, 29, 39 et un petit nombre',
};
const CONSIGNE_CE2: Record<string, string> = {
	[RANGER]: "Range les nombres dans l'ordre demandé : du plus petit au plus grand, ou l'inverse.",
	'math-multiplier-10-100': 'Calcule de tête le produit par 10 ou par 100.',
	'math-multiplier-4-8': 'Calcule de tête le produit par 4 ou par 8.',
	'math-decomposer-multiplication': 'Calcule le produit en le décomposant.',
	'math-multiplier-20-30-40': 'Calcule de tête le produit par 20, par 30 ou par 40.',
	'math-ajouter-9-19-29': 'Calcule de tête la somme.',
	'math-soustraire-9-19-29': 'Calcule de tête le résultat.',
};

/* Appartenance POSITIONNELLE (a op b, tel que le CE2 l'écrit) : sert au gel du critère 22. */
function appartient(o: Operation, p: Plage): boolean {
	return (
		o.op === p.op &&
		p.b.includes(o.b) &&
		o.a >= p.a[0] &&
		o.a <= p.a[1] &&
		!(p.aExclus ?? []).includes(o.a)
	);
}
/* Appartenance À L'ORDRE PRÈS pour + et × : « 40 × 3 » est le même calcul que « 3 × 40 »
   (critère 2 : l'enfant ne doit pas retrouver ce qu'il a déjà fait). */
function dansPlages(o: Operation, plages: readonly Plage[]): boolean {
	const inverse: Operation = { ...o, a: o.b, b: o.a };
	return plages.some((p) => appartient(o, p) || (o.op !== '-' && appartient(inverse, p)));
}
const horsCE2 = (id: IdCalcul, ops: Operation[]): Operation[] =>
	ops.filter((o) => !dansPlages(o, ENTRAINEMENT_CE2[id]) && !dansPlages(o, FICHE_CE2[id]));
/* Précondition des tests qui passeraient sur des items CE2 (critères négatifs, réponse
   juste) : sur CHAQUE chemin, l'échantillon CM1 contient des items hors des deux plages
   CE2. Sans elle, le repli actuel du CM1 sur le CE2 les rendrait verts à vide. */
function exigerEchantillonCM1(id: IdCalcul): void {
	for (const chemin of CHEMINS) {
		const ops = operations(id, 'cm1').filter((o) => o.chemin === chemin);
		expect(
			horsCE2(id, ops).length,
			`[${chemin}] précondition : des items CM1 hors des plages CE2`,
		).toBeGreaterThan(0);
	}
}

/* Nombre multiplié et multiplicateur, quel que soit le côté où le multiplicateur est écrit. */
function facteurs(
	o: Operation,
	multiplicateurs: readonly number[],
): { mult: number; nombre: number } | null {
	if (multiplicateurs.includes(o.b)) return { mult: o.b, nombre: o.a };
	if (multiplicateurs.includes(o.a)) return { mult: o.a, nombre: o.b };
	return null;
}

/* ---------- Rangement : séries de nombres ---------- */
interface Serie {
	chemin: Chemin;
	texte: string;
	nombres: number[];
	croissant: boolean;
	item?: Item;
	exercice?: Exercise;
}
function sensCroissant(question: string): boolean {
	// « décroissant » contient « croissant » : tester le sens descendant d'abord.
	if (/grand au plus petit|décroissant/.test(question)) return false;
	if (/petit au plus grand|croissant/.test(question)) return true;
	throw new Error(`sens du rangement illisible : ${JSON.stringify(question)}`);
}
/* Le repli écrit (bilan, fiche) liste les tuiles entre parenthèses, séparées par « ; ». */
function lireSerie(t: Tirage): Serie {
	const ex = t.exercice;
	if (ex && ex.type === 'tuilesOrdre') {
		return {
			chemin: t.chemin,
			texte: ex.question,
			nombres: ex.tuiles.map(lireNombre),
			croissant: sensCroissant(ex.question),
			exercice: ex,
		};
	}
	const m = /^(.*)\(([^()]*)\)\s*@\s*$/.exec(t.texte);
	if (!m) throw new Error(`[${t.chemin}] série illisible : ${JSON.stringify(t.texte)}`);
	return {
		chemin: t.chemin,
		texte: t.texte,
		nombres: m[2].split(';').map(lireNombre),
		croissant: sensCroissant(m[1]),
		item: t.item,
	};
}
const series = (niveau: SchoolLevel): Serie[] => tirer(RANGER, niveau).map(lireSerie);
const ordreAttendu = (s: Serie): number[] =>
	[...s.nombres].sort((x, y) => (s.croissant ? x - y : y - x));

/* Critère 8 : deux nombres DISTINCTS de même longueur et mêmes trois premiers chiffres. */
function deuxMemeDebut(nombres: number[]): boolean {
	const cles = [...new Set(nombres)].map((n) => `${String(n).length}:${String(n).slice(0, 3)}`);
	return new Set(cles).size < cles.length;
}
/* Critère 7 : la série franchit la charnière là où elle piège, c'est-à-dire avec un nombre
   juste sous la barre (chiffre de tête 9, un chiffre de moins) ET un nombre juste au-dessus
   (chiffre de tête 1) : « 9 > 1 » doit céder devant « plus de chiffres ». Une série à
   longueurs franchement mêlées (4 523 / 56 000) ne compte pas. */
const franchitPres = (nombres: number[], barre: number): boolean =>
	nombres.some((n) => n >= 0.9 * barre && n < barre) &&
	nombres.some((n) => n >= barre && n < 2 * barre);
const enjambe = (nombres: number[], barre: number): boolean =>
	Math.min(...nombres) < barre && Math.max(...nombres) >= barre;

/* ---------- Décomposition d'une multiplication (fiche corrigée) ---------- */
const lireFiche = (html: SafeHtml): HTMLElement => {
	const conteneur = document.createElement('div');
	conteneur.innerHTML = html.balisage;
	return conteneur;
};
const texteDe = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
/* Recolle les milliers (« 2 025 » → « 2025 ») puis réduit les espaces. */
const recoller = (s: string): string =>
	s
		.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();

function lignesCorrigees(id: string, niveau: SchoolLevel, nbFiches: number): string[] {
	const lignes: string[] = [];
	withSeed(GRAINE + 3, () => {
		for (let f = 0; f < nbFiches; f++) {
			const ctx = createRenderContext({ printMode: true, corrigeMode: true });
			const fiche = lireFiche(buildLessonFiche(id, niveau, ctx));
			fiche.querySelectorAll('.op').forEach((op) => lignes.push(recoller(op.textContent ?? '')));
		}
	});
	return lignes;
}

interface Decomposition {
	a: number;
	b: number;
	p1: [number, number];
	p2: [number, number];
}
/* « A × B = (x × y) + (x' × y') … » ; null si la ligne n'a pas cette forme ADDITIVE. */
function lireDecomposition(ligne: string): Decomposition | null {
	const m =
		/^(\d+)\s*×\s*(\d+)\s*=\s*\(\s*(\d+)\s*×\s*(\d+)\s*\)\s*\+\s*\(\s*(\d+)\s*×\s*(\d+)\s*\)/.exec(
			recoller(ligne),
		);
	if (!m) return null;
	const n = (i: number): number => Number(m[i]);
	return { a: n(1), b: n(2), p1: [n(3), n(4)], p2: [n(5), n(6)] };
}
const teteDe = (ligne: string): [number, number] | null => {
	const m = /^(\d+)\s*×\s*(\d+)\s*=/.exec(recoller(ligne));
	return m ? [Number(m[1]), Number(m[2])] : null;
};
/* Critère 13 : un facteur commun x (l'un des deux nombres), l'autre nombre coupé en
   dizaines (multiple de 10) + unités (1 à 9). 45 × 21 = (45 × 20) + (45 × 1). */
function decompositionDizainesUnites(d: Decomposition): boolean {
	const orientations = (p: [number, number]): [number, number][] => [p, [p[1], p[0]]];
	for (const [x1, y1] of orientations(d.p1)) {
		for (const [x2, y2] of orientations(d.p2)) {
			if (x1 !== x2) continue;
			const autre = x1 === d.a ? d.b : x1 === d.b ? d.a : null;
			if (autre === null) continue;
			for (const [diz, uni] of [
				[y1, y2],
				[y2, y1],
			]) {
				if (diz >= 10 && diz % 10 === 0 && uni >= 1 && uni <= 9 && diz + uni === autre) return true;
			}
		}
	}
	return false;
}
const deuxChiffres = (n: number): boolean => n >= 10 && n <= 99;
const SOUSTRACTION = /[-\u2212]/;

/* Critère 24 : un nombre décimal s'écrit chiffre, virgule (ou point), chiffre. */
const contientDecimal = (s: string): boolean => /\d[.,]\d/.test(s);
const PLAFOND = 999_999;

/* ============================================================
   Outils du test : chaque détecteur est joué sur un témoin qui porte exactement la
   violation, et sur un témoin qui ne la porte pas. Sans eux, un détecteur devenu
   trop permissif laisserait passer les critères en silence.
   ============================================================ */
describe('#753 — outils du test (témoins)', () => {
	it('« 12 345 » se lit comme UN nombre, avec une espace ordinaire, insécable ou fine', () => {
		for (const esp of [' ', '\u00a0', '\u202f']) {
			const o = lireOperation({
				chemin: 'generate',
				texte: `12${esp}345 × 1${esp}000 = @`,
				reponse: `12${esp}345${esp}000`,
			});
			expect([o.a, o.op, o.b, o.reponse]).toEqual([12345, '×', 1000, 12345000]);
		}
		expect(lireOperation({ chemin: 'generate', texte: '412 - 18 = @', reponse: '394' }).op).toBe(
			'-',
		);
		const s = lireSerie({
			chemin: 'genLessonItem',
			texte: 'Range ces nombres du plus grand au plus petit. (12 345 ; 9998 ; 100 000 ; 12 340) @',
			reponse: '',
		});
		expect(s.nombres).toEqual([12345, 9998, 100000, 12340]);
		expect(s.croissant).toBe(false);
	});

	it("la plage CE2 reconnaît un calcul à l'ordre près pour × et +, jamais pour -", () => {
		const plage: Plage[] = [{ op: '×', a: [2, 12], b: [20, 30, 40] }];
		const op = (a: number, o: Op, b: number): Operation => ({
			chemin: 'generate',
			texte: '',
			a,
			op: o,
			b,
			reponse: 0,
		});
		expect(dansPlages(op(3, '×', 40), plage)).toBe(true);
		expect(dansPlages(op(40, '×', 3), plage)).toBe(true);
		expect(dansPlages(op(3, '×', 50), plage)).toBe(false);
		const moins: Plage[] = [{ op: '-', a: [40, 85], b: [9] }];
		expect(dansPlages(op(9, '-', 50), moins)).toBe(false);
	});

	it('critère 7 : la charnière compte quand elle piège (9 998 / 10 003), pas sur des longueurs mêlées', () => {
		expect(franchitPres([9998, 10003, 12000, 9100], 10000)).toBe(true);
		expect(franchitPres([4523, 56000, 830000, 70000], 10000)).toBe(false);
		expect(franchitPres([99990, 100002, 100010, 99000], 100000)).toBe(true);
	});

	it('critère 8 : la paire exige même longueur ET mêmes trois premiers chiffres', () => {
		expect(deuxMemeDebut([12345, 12349, 50000, 60000])).toBe(true);
		expect(deuxMemeDebut([1234, 12345, 123456, 99999])).toBe(false); // même tête, longueurs différentes
		expect(deuxMemeDebut([12345, 12445, 50000, 60000])).toBe(false);
		expect(deuxMemeDebut([12345, 12345, 50000, 60000])).toBe(false); // un doublon n'est pas une paire
	});

	it('décomposition : (45 × 20) + (45 × 1) acceptée ; soustraction et découpages faux refusés', () => {
		const ok = (l: string) => {
			const d = lireDecomposition(l);
			return d !== null && decompositionDizainesUnites(d);
		};
		expect(ok('45 × 21 = (45 × 20) + (45 × 1) = 900 + 45 = 945')).toBe(true);
		expect(ok('45 × 21 = (40 × 21) + (5 × 21) = 840 + 105 = 945')).toBe(true);
		expect(ok('6 × 14 = (6 × 10) + (6 × 4) = 60 + 24 = 84')).toBe(true);
		expect(ok('45 × 19 = (45 × 20) - (45 × 1) = 900 - 45 = 855')).toBe(false);
		expect(ok('45 × 21 = (45 × 10) + (45 × 11) = 450 + 495 = 945')).toBe(false);
		expect(ok('45 × 21 = (45 × 20) + (40 × 1) = 900 + 40 = 940')).toBe(false);
		expect(SOUSTRACTION.test('45 × 19 = (45 × 20) - (45 × 1)')).toBe(true);
		expect(SOUSTRACTION.test('45 × 19 = (45 × 10) + (45 × 9)')).toBe(false);
	});

	it('critère 24 : un décimal et un nombre au-delà de 999 999 sont repérés', () => {
		expect(contientDecimal('3,5 × 10 = @')).toBe(true);
		expect(contientDecimal('2.5 + 9 = @')).toBe(true);
		expect(contientDecimal('350 × 10 = @')).toBe(false);
		expect(
			contientDecimal('Range ces nombres du plus petit au plus grand. (12 345 ; 12 346) @'),
		).toBe(false);
		const o = lireOperation({ chemin: 'generate', texte: '1 000 × 1 000 = @', reponse: '1000000' });
		expect(o.reponse > PLAFOND).toBe(true);
	});
});

/* ============================================================
   Critère 1 — chaque leçon figure au catalogue CM1 de sa catégorie et s'y joue
   avec les items CM1.
   ============================================================ */
describe('#753 critère 1 — au catalogue CM1, avec des items CM1', () => {
	for (const id of TOUTES) {
		it(`critère 1 — ${id} est proposée au CM1 dans « ${CATEGORIE[id]} »`, () => {
			const l = lecon(id);
			expect(l.category).toBe(CATEGORIE[id]);
			expect([...l.levels].sort()).toEqual(['ce2', 'cm1']);
			const cm1 = lessonsForLevel(getAllLessons(), 'cm1')
				.filter((x) => x.category === CATEGORIE[id])
				.map((x) => x.id);
			expect(cm1).toContain(id);
		});
	}

	for (const id of CALCUL) {
		it(`critère 1 — ${id} : au CM1, la réponse attendue est le résultat exact du calcul`, () => {
			exigerEchantillonCM1(id);
			expect(premiers(operations(id, 'cm1').filter((o) => o.reponse !== calcule(o)))).toEqual([]);
		});
	}
});

/* ============================================================
   Critère 2 — aucun item CM1 n'est un item que la version CE2 peut tirer.
   La version CE2 a DEUX générateurs : l'entraînement et la fiche (leçon jouée à
   l'écran). Les deux sont confrontés séparément, pour que l'écart se lise.
   ============================================================ */
describe('#753 critère 2 — au CM1, rien de ce que le CE2 peut tirer', () => {
	for (const id of CALCUL) {
		it(`critère 2 — ${id} : aucun item CM1 dans la plage d'entraînement CE2`, () => {
			for (const chemin of CHEMINS) {
				const ops = operations(id, 'cm1').filter((o) => o.chemin === chemin);
				expect(ops.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
				expect(
					premiers(ops.filter((o) => dansPlages(o, ENTRAINEMENT_CE2[id]))),
					`[${chemin}]`,
				).toEqual([]);
			}
		});

		it(`critère 2 — ${id} : aucun item CM1 dans les plages de la fiche CE2`, () => {
			for (const chemin of CHEMINS) {
				const ops = operations(id, 'cm1').filter((o) => o.chemin === chemin);
				expect(ops.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
				expect(premiers(ops.filter((o) => dansPlages(o, FICHE_CE2[id]))), `[${chemin}]`).toEqual(
					[],
				);
			}
		});
	}

	it('critère 2 — num-ranger : chaque série CM1 dépasse 9 999, le plafond du CE2', () => {
		for (const chemin of CHEMINS) {
			const ss = series('cm1').filter((s) => s.chemin === chemin);
			expect(ss.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			expect(premiers(ss.filter((s) => Math.max(...s.nombres) <= 9999)), `[${chemin}]`).toEqual([]);
		}
	});
});

/* ============================================================
   Critère 3 — au CM1, le libellé et la consigne décrivent la version CM1.
   N'est exigé que ce que le texte CE2 rendrait faux ou incomplet au CM1. Pour
   num-ranger, math-multiplier-4-8 et math-decomposer-multiplication, libellé et
   consigne CE2 restent vrais au CM1 : rien d'observable à exiger.
   ============================================================ */
describe('#753 critère 3 — libellé et consigne CM1', () => {
	const MILLE = /\b1[ \u00a0\u202f]?000\b/;

	it('critère 3 — math-multiplier-10-100 : au CM1, libellé et consigne mentionnent 1 000', () => {
		const l = lecon('math-multiplier-10-100');
		expect(labelLecon(l, 'cm1')).toMatch(MILLE);
		expect(consignePourNiveau(l.exerciseType, 'cm1') ?? '').toMatch(MILLE);
	});

	it('critère 3 — math-multiplier-20-30-40 : au CM1, libellé et consigne parlent de dizaines et de centaines', () => {
		const l = lecon('math-multiplier-20-30-40');
		for (const texte of [labelLecon(l, 'cm1'), consignePourNiveau(l.exerciseType, 'cm1') ?? '']) {
			expect(texte).toMatch(/dizaine/i);
			expect(texte).toMatch(/centaine/i);
		}
	});

	for (const id of ['math-ajouter-9-19-29', 'math-soustraire-9-19-29']) {
		it(`critère 3 — ${id} : au CM1, le libellé ne reprend pas la liste incomplète du CE2`, () => {
			expect(labelLecon(lecon(id), 'cm1')).not.toBe(LIBELLE_CE2[id]);
		});
	}
});

/* ============================================================
   Critères 6 à 9 — num-ranger au CM1.
   ============================================================ */
describe('#753 critères 6 à 9 — num-ranger au CM1', () => {
	it('critère 6 — les nombres ont de 4 à 6 chiffres et ne dépassent pas 999 999', () => {
		for (const chemin of CHEMINS) {
			const ss = series('cm1').filter((s) => s.chemin === chemin);
			expect(ss.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			const fautives = ss.filter((s) =>
				s.nombres.some((n) => !(Number.isInteger(n) && n >= 1000 && n <= PLAFOND)),
			);
			expect(premiers(fautives), `[${chemin}]`).toEqual([]);
		}
	});

	it('critère 7 — une partie des séries franchit 9 999 / 10 000 ou 99 999 / 100 000, pas toutes', () => {
		for (const chemin of CHEMINS) {
			const ss = series('cm1').filter((s) => s.chemin === chemin);
			const charnieres = ss.filter(
				(s) => franchitPres(s.nombres, 10000) || franchitPres(s.nombres, 100000),
			);
			expect(
				charnieres.length,
				`[${chemin}] aucune série ne franchit une charnière`,
			).toBeGreaterThan(0);
			const sansCharniere = ss.filter(
				(s) => !enjambe(s.nombres, 10000) && !enjambe(s.nombres, 100000),
			);
			expect(
				sansCharniere.length,
				`[${chemin}] toutes les séries enjambent une charnière`,
			).toBeGreaterThan(0);
		}
	});

	it('critère 8 — chaque série a deux nombres de même longueur et mêmes trois premiers chiffres', () => {
		for (const chemin of CHEMINS) {
			const ss = series('cm1').filter((s) => s.chemin === chemin);
			expect(ss.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			expect(premiers(ss.filter((s) => !deuxMemeDebut(s.nombres))), `[${chemin}]`).toEqual([]);
		}
	});

	/* Critère 9 : les deux fonctions qui corrigent une réponse ÉCRITE de la leçon —
	   `checkItemAnswer` sur l'item (bilan, fiche, séance partagée) et
	   `ExerciseType.check` sur l'exercice. La révision de num-ranger rejoue le widget de
	   tuiles (pas de réponse écrite). L'enfant sépare les nombres par « ; », le
	   séparateur que l'énoncé lui montre. Une liste séparée par de SIMPLES espaces
	   (« 12 345 12 346 ») est ambiguë par nature : elle n'est pas éprouvée ici. */
	const grandesSeries = (chemins: readonly Chemin[]): Serie[] =>
		series('cm1')
			.filter((s) => chemins.includes(s.chemin) && Math.max(...s.nombres) >= 10000)
			.slice(0, 60);
	const avecEspaces = (xs: number[]): string => xs.map(ecrireAvecEspaces).join(' ; ');
	const sansEspace = (xs: number[]): string => xs.map(String).join(' ; ');
	/* Chaque nombre coupé en deux à l'espace des milliers : « 12 ; 345 ; 12 ; 346 ». */
	const coupes = (xs: number[]): string =>
		xs
			.map((n) =>
				n >= 1000 ? `${Math.floor(n / 1000)} ; ${String(n % 1000).padStart(3, '0')}` : String(n),
			)
			.join(' ; ');

	const correcteurs: {
		nom: string;
		chemins: readonly Chemin[];
		corrige: (s: Serie, saisie: string) => boolean;
	}[] = [
		{
			nom: 'bilan et fiche (checkItemAnswer)',
			chemins: ['genLessonItem', 'fiche'],
			corrige: (s, saisie) => {
				if (!s.item) throw new Error('série sans item');
				return checkItemAnswer(s.item, saisie);
			},
		},
		{
			nom: 'correction de la leçon (ExerciseType.check)',
			chemins: ['generate'],
			corrige: (s, saisie) => {
				if (!s.exercice) throw new Error('série sans exercice');
				return lecon(RANGER).exerciseType.check(s.exercice, saisie);
			},
		},
	];

	for (const { nom, chemins, corrige } of correcteurs) {
		it(`critère 9 — ${nom} : la bonne réponse écrite « 12 345 ; … » est acceptée`, () => {
			const ss = grandesSeries(chemins);
			expect(ss.length, 'précondition : des séries CM1 avec un nombre ≥ 10 000').toBeGreaterThan(0);
			const refusees = ss.filter((s) => !corrige(s, avecEspaces(ordreAttendu(s))));
			expect(
				refusees.slice(0, 5).map((s) => `${s.texte} → ${avecEspaces(ordreAttendu(s))}`),
			).toEqual([]);
		});

		it(`critère 9 — ${nom} : la même réponse sans espace des milliers reste acceptée`, () => {
			const ss = grandesSeries(chemins);
			expect(ss.length, 'précondition : des séries CM1 avec un nombre ≥ 10 000').toBeGreaterThan(0);
			const refusees = ss.filter((s) => !corrige(s, sansEspace(ordreAttendu(s))));
			expect(
				refusees.slice(0, 5).map((s) => `${s.texte} → ${sansEspace(ordreAttendu(s))}`),
			).toEqual([]);
		});

		it(`critère 9 — ${nom} : « 12 345 » n'est jamais lu comme deux nombres`, () => {
			const ss = grandesSeries(chemins);
			expect(ss.length, 'précondition : des séries CM1 avec un nombre ≥ 10 000').toBeGreaterThan(0);
			// Lus comme deux nombres, « 12 ; 345 » et « 12 345 » donneraient la même suite de chiffres.
			const coupesAcceptees = ss.filter((s) => corrige(s, coupes(ordreAttendu(s))));
			expect(
				coupesAcceptees.slice(0, 5).map((s) => `${s.texte} → ${coupes(ordreAttendu(s))}`),
			).toEqual([]);
			// Témoin de sévérité : l'ordre faux reste refusé, avec les espaces des milliers.
			const permutees = ss.filter((s) => corrige(s, avecEspaces(permute(ordreAttendu(s)))));
			expect(permutees.slice(0, 5).map((s) => s.texte)).toEqual([]);
		});
	}
});

/* ============================================================
   Critères 10 et 11 — math-multiplier-10-100 au CM1.
   ============================================================ */
describe('#753 critères 10 et 11 — multiplier par 10, 100, 1 000 au CM1', () => {
	const ID = 'math-multiplier-10-100';
	const MULT = [10, 100, 1000];

	it('critère 10 — les trois multiplicateurs 10, 100 et 1 000 apparaissent, et seulement eux', () => {
		for (const chemin of CHEMINS) {
			const ops = operations(ID, 'cm1').filter((o) => o.chemin === chemin);
			expect(
				premiers(ops.filter((o) => facteurs(o, MULT) === null)),
				`[${chemin}] autre multiplicateur`,
			).toEqual([]);
			const vus = trie(ops.map((o) => facteurs(o, MULT)?.mult ?? 0));
			expect(vus, `[${chemin}]`).toEqual(MULT);
		}
	});

	it('critère 11 — le nombre multiplié a de 2 à 4 chiffres et dépasse 40', () => {
		for (const chemin of CHEMINS) {
			const ops = operations(ID, 'cm1').filter((o) => o.chemin === chemin);
			expect(ops.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			const fautifs = ops.filter((o) => {
				const f = facteurs(o, MULT);
				return f === null || f.nombre <= 40 || f.nombre > 9999;
			});
			expect(premiers(fautifs), `[${chemin}]`).toEqual([]);
		}
	});

	/* Compté parmi les nombres du domaine CM1 (> 40) : les nombres CE2 (≤ 40) contiennent
	   déjà 10, 20, 30, 40, ce qui rendrait le test vert sans aucune version CM1. */
	it('critère 11 — une partie des nombres multipliés se termine déjà par 0 (350 × 100), pas tous', () => {
		for (const chemin of CHEMINS) {
			const nombres = operations(ID, 'cm1')
				.filter((o) => o.chemin === chemin)
				.map((o) => facteurs(o, MULT)?.nombre ?? NaN)
				.filter((n) => n > 40);
			expect(
				nombres.filter((n) => n % 10 === 0).length,
				`[${chemin}] aucun nombre en 0`,
			).toBeGreaterThan(0);
			expect(nombres.filter((n) => n % 10 !== 0).length, `[${chemin}] tous en 0`).toBeGreaterThan(
				0,
			);
		}
	});

	it('critère 11 — le résultat ne dépasse pas 999 999', () => {
		exigerEchantillonCM1(ID);
		const ops = operations(ID, 'cm1');
		expect(premiers(ops.filter((o) => calcule(o) > PLAFOND || o.reponse > PLAFOND))).toEqual([]);
	});
});

/* ============================================================
   Critère 12 — math-multiplier-4-8 au CM1.
   ============================================================ */
describe('#753 critère 12 — multiplier par 4, par 8 au CM1', () => {
	const ID = 'math-multiplier-4-8';

	it('critère 12 — le nombre multiplié par 4 ou par 8 a 2 ou 3 chiffres et vaut au moins 16', () => {
		for (const chemin of CHEMINS) {
			const ops = operations(ID, 'cm1').filter((o) => o.chemin === chemin);
			expect(ops.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			const fautifs = ops.filter((o) => {
				const f = facteurs(o, [4, 8]);
				return f === null || f.nombre < 16 || f.nombre > 999;
			});
			expect(premiers(fautifs), `[${chemin}]`).toEqual([]);
			// La leçon multiplie par 4 ET par 8 : les deux apparaissent.
			expect(trie(ops.map((o) => facteurs(o, [4, 8])?.mult ?? 0)), `[${chemin}]`).toEqual([4, 8]);
		}
	});
});

/* ============================================================
   Critères 13 et 25 — math-decomposer-multiplication au CM1.
   La décomposition ATTENDUE ne s'observe que dans le corrigé de la fiche (les cases
   révélées) : l'item du bilan ne porte que le produit.
   ============================================================ */
describe('#753 critères 13 et 25 — décomposer une multiplication au CM1', () => {
	const ID = 'math-decomposer-multiplication';

	it("critère 13 — le produit associe deux nombres à 2 chiffres, dont l'un au moins a des unités", () => {
		for (const chemin of CHEMINS) {
			const ops = operations(ID, 'cm1').filter((o) => o.chemin === chemin);
			expect(ops.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			const fautifs = ops.filter(
				(o) =>
					o.op !== '×' ||
					!deuxChiffres(o.a) ||
					!deuxChiffres(o.b) ||
					(o.a % 10 === 0 && o.b % 10 === 0),
			);
			expect(premiers(fautifs), `[${chemin}]`).toEqual([]);
		}
	});

	it("critère 13 — la décomposition attendue sépare dizaines et unités de l'un des deux nombres (45 × 21 = 45 × 20 + 45 × 1)", () => {
		const lignes = lignesCorrigees(ID, 'cm1', 60);
		expect(lignes.length, 'aucune ligne de décomposition dans le corrigé CM1').toBeGreaterThan(0);
		const fautives = lignes.filter((l) => {
			const tete = teteDe(l);
			const d = lireDecomposition(l);
			return (
				tete === null ||
				!deuxChiffres(tete[0]) ||
				!deuxChiffres(tete[1]) ||
				d === null ||
				!decompositionDizainesUnites(d)
			);
		});
		expect(fautives.slice(0, 5)).toEqual([]);
	});

	it('critère 25 — aucune décomposition CM1 ne passe par une soustraction (45 × 19 = 45 × 20 - 45)', () => {
		const lignes = lignesCorrigees(ID, 'cm1', 60);
		const cm1 = lignes.filter((l) => {
			const tete = teteDe(l);
			return tete !== null && deuxChiffres(tete[0]) && deuxChiffres(tete[1]);
		});
		expect(
			cm1.length,
			'précondition : des décompositions CM1 (deux nombres à 2 chiffres)',
		).toBeGreaterThan(0);
		expect(lignes.filter((l) => SOUSTRACTION.test(l)).slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   Critère 14 — math-multiplier-20-30-40 au CM1.
   ============================================================ */
describe('#753 critère 14 — multiplier par des dizaines et des centaines au CM1', () => {
	const ID = 'math-multiplier-20-30-40';
	const DIZAINES = [50, 60, 70, 80, 90];
	const CENTAINES = [200, 300, 400, 500, 600, 700, 800, 900];
	const RONDS = [...DIZAINES, ...CENTAINES];
	/* Le nombre de 2 à 9 et le nombre rond, quel que soit l'ordre d'écriture. */
	const rond = (o: Operation): number | null => {
		if (o.op !== '×') return null;
		if (RONDS.includes(o.b) && o.a >= 2 && o.a <= 9) return o.b;
		if (RONDS.includes(o.a) && o.b >= 2 && o.b <= 9) return o.a;
		return null;
	};

	it('critère 14 — un nombre de 2 à 9 multiplie un nombre entier de dizaines (50 à 90) ou de centaines (200 à 900)', () => {
		for (const chemin of CHEMINS) {
			const ops = operations(ID, 'cm1').filter((o) => o.chemin === chemin);
			expect(ops.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			expect(premiers(ops.filter((o) => rond(o) === null)), `[${chemin}]`).toEqual([]);
		}
	});

	/* « Au moins un tiers » : seuil à 0,30 pour absorber le bruit d'échantillonnage d'un
	   tirage qui viserait exactement 1/3 (écart type ≈ 0,01 sur 2 000 tirages). */
	it('critère 14 — dizaines et centaines apparaissent, les centaines font au moins un tiers des items', () => {
		for (const chemin of CHEMINS) {
			const ronds = operations(ID, 'cm1')
				.filter((o) => o.chemin === chemin)
				.map(rond);
			const centaines = ronds.filter((r) => r !== null && CENTAINES.includes(r)).length;
			const dizaines = ronds.filter((r) => r !== null && DIZAINES.includes(r)).length;
			expect(dizaines, `[${chemin}] aucune dizaine`).toBeGreaterThan(0);
			expect(ronds.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			expect(centaines / ronds.length, `[${chemin}] part des centaines`).toBeGreaterThanOrEqual(
				0.3,
			);
		}
	});
});

/* ============================================================
   Critères 15 et 16 — ajouter / soustraire 8, 9, 18, 19, 28, 29, 38, 39 au CM1.
   ============================================================ */
describe('#753 critères 15 et 16 — ajouter et soustraire au CM1', () => {
	const HUIT = [8, 9, 18, 19, 28, 29, 38, 39];
	const cas: { id: IdCalcul; op: Op; verbe: string }[] = [
		{ id: 'math-ajouter-9-19-29', op: '+', verbe: 'ajouté' },
		{ id: 'math-soustraire-9-19-29', op: '-', verbe: 'soustrait' },
	];
	/* Nombre de départ (3 chiffres) et nombre ajouté/soustrait. Pour +, l'ordre d'écriture
	   est libre ; pour -, le départ est forcément à gauche. */
	const lire = (o: Operation): { depart: number; petit: number } | null => {
		if (HUIT.includes(o.b)) return { depart: o.a, petit: o.b };
		if (o.op === '+' && HUIT.includes(o.a)) return { depart: o.b, petit: o.a };
		return null;
	};

	for (const { id, op, verbe } of cas) {
		it(`critère 15 — ${id} : chacun des huit nombres 8, 9, 18, 19, 28, 29, 38, 39 est ${verbe}, et seulement eux`, () => {
			for (const chemin of CHEMINS) {
				const ops = operations(id, 'cm1').filter((o) => o.chemin === chemin);
				expect(premiers(ops.filter((o) => o.op !== op || lire(o) === null)), `[${chemin}]`).toEqual(
					[],
				);
				expect(trie(ops.map((o) => lire(o)?.petit ?? 0)), `[${chemin}]`).toEqual(HUIT);
			}
		});

		it(`critère 16 — ${id} : le nombre de départ a 3 chiffres, le résultat reste entre 0 et 999`, () => {
			for (const chemin of CHEMINS) {
				const ops = operations(id, 'cm1').filter((o) => o.chemin === chemin);
				expect(ops.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
				const fautifs = ops.filter((o) => {
					const l = lire(o);
					const r = calcule(o);
					return l === null || l.depart < 100 || l.depart > 999 || r < 0 || r > 999;
				});
				expect(premiers(fautifs), `[${chemin}]`).toEqual([]);
			}
		});

		it(`critère 16 — ${id} : une partie des items franchit une centaine (396 + 29, 412 - 18), pas tous`, () => {
			for (const chemin of CHEMINS) {
				const ops = operations(id, 'cm1').filter((o) => o.chemin === chemin);
				const franchit = (o: Operation): boolean => {
					const l = lire(o);
					return l !== null && Math.floor(l.depart / 100) !== Math.floor(calcule(o) / 100);
				};
				expect(ops.filter(franchit).length, `[${chemin}] aucun franchissement`).toBeGreaterThan(0);
				expect(
					ops.filter((o) => !franchit(o)).length,
					`[${chemin}] franchissement systématique`,
				).toBeGreaterThan(0);
			}
		});
	}
});

/* ============================================================
   Critère 22 — aucune leçon ne change au CE2 : mêmes plages, libellés, consignes,
   fiche. VERTS dès aujourd'hui, et doivent le rester.
   ============================================================ */
describe('#753 critère 22 — le CE2 ne change pas', () => {
	for (const id of TOUTES) {
		it(`critère 22 — ${id} : libellé et consigne CE2 inchangés`, () => {
			const l = lecon(id);
			expect(labelLecon(l, 'ce2')).toBe(LIBELLE_CE2[id]);
			expect(consignePourNiveau(l.exerciseType, 'ce2')).toBe(CONSIGNE_CE2[id]);
		});

		it(`critère 22 — ${id} : toujours au catalogue CE2 de sa catégorie`, () => {
			const ce2 = lessonsForLevel(getAllLessons(), 'ce2')
				.filter((x) => x.category === CATEGORIE[id])
				.map((x) => x.id);
			expect(ce2).toContain(id);
		});
	}

	for (const id of CALCUL) {
		it(`critère 22 — ${id} : plage d'entraînement CE2 inchangée (bilan, révision, exercice)`, () => {
			const [plage] = ENTRAINEMENT_CE2[id];
			for (const chemin of ['genLessonItem', 'generate'] as const) {
				const ops = operations(id, 'ce2').filter((o) => o.chemin === chemin);
				expect(ops.length, `[${chemin}]`).toBe(TIRAGES);
				expect(
					premiers(ops.filter((o) => !appartient(o, plage))),
					`[${chemin}] hors plage`,
				).toEqual([]);
				expect(
					premiers(ops.filter((o) => o.reponse !== calcule(o))),
					`[${chemin}] réponse fausse`,
				).toEqual([]);
				// Les bornes sont ATTEINTES : une plage rétrécie se verrait.
				const as = ops.map((o) => o.a);
				expect([Math.min(...as), Math.max(...as)], `[${chemin}] bornes`).toEqual([...plage.a]);
				expect(trie(ops.map((o) => o.b)), `[${chemin}] seconds nombres`).toEqual(trie(plage.b));
			}
		});

		it(`critère 22 — ${id} : fiche CE2 inchangée (en-tête, nombre d'items, plages)`, () => {
			const attendu = EN_TETE_FICHE_CE2[id];
			const fiche = lireFiche(
				withSeed(GRAINE, () => buildLessonFiche(id, 'ce2', createRenderContext())),
			);
			expect(texteDe(fiche.querySelector('.fiche-title'))).toBe(attendu.titre);
			expect(texteDe(fiche.querySelector('.fiche-sub'))).toBe(attendu.sous);
			expect(texteDe(fiche.querySelector('.consigne-line'))).toBe(attendu.consigne);

			const plages = FICHE_CE2[id];
			const ops = operations(id, 'ce2').filter((o) => o.chemin === 'fiche');
			expect(
				premiers(ops.filter((o) => !plages.some((p) => appartient(o, p)))),
				'hors plage',
			).toEqual([]);
			expect(premiers(ops.filter((o) => o.reponse !== calcule(o))), 'réponse fausse').toEqual([]);
			for (let f = 0; f < FICHES; f++) {
				const deLaFiche = ops.filter((o) => o.fiche === f);
				expect(
					plages.map((p) => deLaFiche.filter((o) => appartient(o, p)).length),
					`fiche ${f} : items par plage`,
				).toEqual(plages.map((p) => p.parFiche));
			}
			for (const p of plages) {
				const as = ops.filter((o) => appartient(o, p)).map((o) => o.a);
				expect([Math.min(...as), Math.max(...as)], `bornes ${p.op} ${p.b.join('/')}`).toEqual([
					...p.a,
				]);
			}
		});
	}

	it('critère 22 — math-decomposer-multiplication : corrigé CE2 inchangé, (a × dizaines) + (a × unités)', () => {
		const lignes = lignesCorrigees('math-decomposer-multiplication', 'ce2', 30);
		expect(lignes.length).toBe(30 * 6);
		const fautives = lignes.filter((l) => {
			const tete = teteDe(l);
			if (!tete) return true;
			const [a, b] = tete;
			const diz = b - (b % 10);
			const uni = b % 10;
			const attendue = `${a} × ${b} = (${a} × ${diz}) + (${a} × ${uni}) = ${a * diz} + ${a * uni} = ${a * b}`;
			return l !== attendue || a < 3 || a > 9 || !DECOMPO_CE2.includes(b);
		});
		expect(fautives.slice(0, 5)).toEqual([]);
	});

	it('critère 22 — num-ranger : séries CE2 inchangées (4 ou 5 nombres de 10 à 9 999, charnières 99/100 et 999/1 000)', () => {
		for (const chemin of CHEMINS) {
			const ss = series('ce2').filter((s) => s.chemin === chemin);
			expect(ss.length, `[${chemin}] échantillon vide`).toBeGreaterThan(0);
			const fautives = ss.filter(
				(s) =>
					s.nombres.length < 4 ||
					s.nombres.length > 5 ||
					new Set(s.nombres).size !== s.nombres.length ||
					s.nombres.some((n) => !Number.isInteger(n) || n < 10 || n > 9999),
			);
			expect(premiers(fautives), `[${chemin}]`).toEqual([]);
			const tous = ss.flatMap((s) => s.nombres);
			expect(
				tous.some((n) => n < 100),
				`[${chemin}] nombres à 2 chiffres`,
			).toBe(true);
			expect(
				tous.some((n) => n >= 1000),
				`[${chemin}] nombres à 4 chiffres`,
			).toBe(true);
			expect(
				ss.some((s) => franchitPres(s.nombres, 100)),
				`[${chemin}] charnière 99/100`,
			).toBe(true);
			expect(
				ss.some((s) => franchitPres(s.nombres, 1000)),
				`[${chemin}] charnière 999/1 000`,
			).toBe(true);
		}
	});

	it('critère 22 — num-ranger : repli écrit CE2 inchangé (énoncé, réponse canonique, saisies acceptées)', () => {
		const ss = series('ce2').filter((s) => s.chemin === 'genLessonItem');
		const fautives = ss.filter((s) => {
			if (!s.item) return true;
			const attendu = ordreAttendu(s);
			return (
				!/^Range ces nombres du plus (petit au plus grand|grand au plus petit)\. \(\d+( ; \d+){3,4}\) @$/.test(
					s.item.text,
				) ||
				s.item.answer !== attendu.join(' ') ||
				!checkItemAnswer(s.item, attendu.join(' ; ')) ||
				!checkItemAnswer(s.item, attendu.join(' ')) ||
				checkItemAnswer(s.item, permute(attendu).join(' ; '))
			);
		});
		expect(premiers(fautives)).toEqual([]);
	});
});

/* Les deux premiers échangés : un ordre faux, témoin de sévérité (critères 9 et 22). */
function permute(xs: number[]): number[] {
	return [xs[1], xs[0], ...xs.slice(2)];
}

/* ============================================================
   Critère 24 — aucun item de ces leçons ne contient de nombre décimal ni de nombre
   supérieur à 999 999, à chaque niveau.
   ============================================================ */
describe('#753 critère 24 — ni décimal, ni nombre au-delà de 999 999', () => {
	const fautesCalcul = (id: IdCalcul, niveau: SchoolLevel): string[] =>
		premiers(
			operations(id, niveau).filter(
				(o) =>
					contientDecimal(o.texte) ||
					[o.a, o.b, o.reponse].some((n) => !Number.isInteger(n) || n > PLAFOND),
			),
		);
	const fautesRanger = (niveau: SchoolLevel): string[] =>
		premiers(
			series(niveau).filter(
				(s) =>
					contientDecimal(s.texte) || s.nombres.some((n) => !Number.isInteger(n) || n > PLAFOND),
			),
		);

	it('critère 24 — au CE2', () => {
		for (const id of CALCUL) expect(fautesCalcul(id, 'ce2'), id).toEqual([]);
		expect(fautesRanger('ce2'), RANGER).toEqual([]);
	});

	it('critère 24 — au CM1 (sur un échantillon réellement CM1)', () => {
		for (const id of CALCUL) {
			exigerEchantillonCM1(id);
			expect(fautesCalcul(id, 'cm1'), id).toEqual([]);
		}
		for (const chemin of CHEMINS) {
			const ss = series('cm1').filter((s) => s.chemin === chemin);
			expect(
				ss.some((s) => Math.max(...s.nombres) > 9999),
				`[${chemin}] ${RANGER} : précondition, séries CM1`,
			).toBe(true);
		}
		expect(fautesRanger('cm1'), RANGER).toEqual([]);
	});
});
