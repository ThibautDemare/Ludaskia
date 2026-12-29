/* ============================================================
   Calculs avec des parenthèses (#825) : leçon CM1 de calcul mental.

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Les attendus
   viennent des CRITÈRES GELÉS de l'issue, des deux commentaires datés du 29/12/2026 et
   des arbitrages du fil principal sur le contrat technique (signe « - » ASCII, correction
   ciblée sur le calcul fait de gauche à droite, hors sprint, résultat 0 admis). Du contrat,
   seuls les NOMS et les SIGNATURES sont repris.

   Rien n'est recalculé par les fonctions du module : l'énoncé AFFICHÉ est relu par un
   lecteur propre au test (`lire`), et la bonne valeur, le calcul de gauche à droite
   (critère 5) et la lecture sans parenthèses (critère 6) sont recalculés ici, à partir de
   ce qui est lu.

   Critères 2 (journal) et 3 (fiche imprimée) : en e2e. La lecture vocale générale
   (texteParle) vit dans `tts-text-parentheses.test.ts`, qui ne dépend pas de ce module.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	FORMES_EN_FIN,
	FORMES_EN_TETE,
	FORMES_PARENTHESES,
	estAdmissible,
	estExempleEtayage,
	exerciceParentheses,
	formeDe,
	tirerExpression,
	tirerExpressionSeule,
	tirerSerieParentheses,
} from '../src/data/maths/calcul-parentheses';
import type { FormeParentheses } from '../src/data/maths/calcul-parentheses';
import {
	estEligibleSprintHorsNiveau,
	genLessonItem,
	getLessonById,
	getLessonsByCategory,
	getLessonsBySubject,
} from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { genItems } from '../src/core/build';
import { texteCorrection } from '../src/core/correction-saisie';
import { etayagePour } from '../src/core/etayage';
import { consignePourNiveau } from '../src/core/exercise';
import type { Exercise } from '../src/core/exercise';
import { checkItemAnswer, texteItemParle } from '../src/core/items';
import { ordreLecons } from '../src/core/ordre';
import { texteParle } from '../src/core/tts-text';
import { commKey, randFloat, withSeed } from '../src/core/utils';

const ID = 'math-calcul-parentheses';
const MOINS_TYPO = '\u2212';

type ExText = Extract<Exercise, { type: 'text' }>;
type Op = '+' | '-' | '×';
type Place = 'tete' | 'fin';
/** Une expression telle que le test la RELIT sur l'énoncé, nombres dans l'ordre d'écriture. */
interface Lu {
	place: Place;
	interne: Op;
	externe: Op;
	a: number;
	b: number;
	c: number;
}

/* ---------- Lecteur d'énoncé, propre au test ---------- */

const estOp = (s: string): s is Op => s === '+' || s === '-' || s === '×';
const OP = '([+×-])';
const RE_FIN = new RegExp(`^(\\d+)\\s+${OP}\\s+\\((\\d+)\\s+${OP}\\s+(\\d+)\\)\\s+=\\s+@$`);
const RE_TETE = new RegExp(`^\\((\\d+)\\s+${OP}\\s+(\\d+)\\)\\s+${OP}\\s+(\\d+)\\s+=\\s+@$`);

/** Relit « a op (b op c) = @ » ou « (a op b) op c = @ ». Lève sur tout autre énoncé :
 *  expression sans parenthèse (critère 7), parenthèses imbriquées (critère 6), décimal
 *  (critère 8), signe moins typographique (lecture du 29/12), division (hors périmètre). */
function lire(question: string): Lu {
	const f = RE_FIN.exec(question);
	if (f && estOp(f[2]) && estOp(f[4]))
		return { place: 'fin', externe: f[2], interne: f[4], a: +f[1], b: +f[3], c: +f[5] };
	const t = RE_TETE.exec(question);
	if (t && estOp(t[2]) && estOp(t[4]))
		return { place: 'tete', interne: t[2], externe: t[4], a: +t[1], b: +t[3], c: +t[5] };
	throw new Error(`énoncé illisible : « ${question} »`);
}

/** Expression écrite à la main dans un test (« 6 × (4 + 3) »). */
const expr = (s: string): Lu => lire(`${s} = @`);

const ecrire = (e: Lu): string =>
	e.place === 'fin'
		? `${e.a} ${e.externe} (${e.b} ${e.interne} ${e.c})`
		: `(${e.a} ${e.interne} ${e.b}) ${e.externe} ${e.c}`;

/* ---------- Calculs refaits par le test ---------- */

function applique(x: number, op: Op, y: number): number {
	if (op === '+') return x + y;
	if (op === '-') return x - y;
	return x * y;
}
/** Les deux nombres de la parenthèse, dans l'ordre d'écriture. */
const operandesParenthese = (e: Lu): [number, number] =>
	e.place === 'fin' ? [e.b, e.c] : [e.a, e.b];
const parenthese = (e: Lu): number => {
	const [x, y] = operandesParenthese(e);
	return applique(x, e.interne, y);
};
/** Les deux nombres de la dernière opération du bon calcul, parenthèse calculée. */
const derniereOperation = (e: Lu): [number, number] =>
	e.place === 'fin' ? [e.a, parenthese(e)] : [parenthese(e), e.c];
const juste = (e: Lu): number => {
	const [g, d] = derniereOperation(e);
	return applique(g, e.externe, d);
};
/** La suite écrite x1 o1 x2 o2 x3, parenthèses effacées. */
const suite = (e: Lu): [number, Op, number, Op, number] =>
	e.place === 'fin' ? [e.a, e.externe, e.b, e.interne, e.c] : [e.a, e.interne, e.b, e.externe, e.c];
/** Critère 5 : de gauche à droite, sans tenir compte des parenthèses. */
const gaucheADroite = (e: Lu): number => {
	const [x1, o1, x2, o2, x3] = suite(e);
	return applique(applique(x1, o1, x2), o2, x3);
};
/** Critère 6 : l'écriture sans parenthèses, avec la priorité usuelle (× d'abord). */
const sansParentheses = (e: Lu): number => {
	const [x1, o1, x2, o2, x3] = suite(e);
	return o2 === '×' && o1 !== '×'
		? applique(x1, o1, x2 * x3)
		: applique(applique(x1, o1, x2), o2, x3);
};

/** Forme d'une expression, au sens « mêmes calculs à commutation près » : deux
 *  expressions de même forme canonique « se confondent » (commentaire du 29/12 :
 *  6 × (4 + 3), (4 + 3) × 6, 6 × (3 + 4)). */
function canonique(e: Lu): string {
	const noeud = (op: Op, g: string, d: string): string =>
		op !== '-' && d < g ? `${op}[${d},${g}]` : `${op}[${g},${d}]`;
	const [x, y] = operandesParenthese(e);
	const dedans = noeud(e.interne, String(x), String(y));
	return e.place === 'fin'
		? noeud(e.externe, String(e.a), dedans)
		: noeud(e.externe, dedans, String(e.c));
}
/** L'exemple de l'étayage (commentaire du 29/12), jamais tiré, jumeaux compris. */
const ETAYAGE = canonique(expr('5 × (2 + 6)'));

/* ---------- Les six formes (critère 4 et lecture du 29/12) ---------- */

interface Forme {
	place: Place;
	interne: Op;
	externe: Op;
}
const SIX_FORMES: Forme[] = [
	{ place: 'fin', externe: '×', interne: '+' }, // a × (b + c), critère 4
	{ place: 'tete', interne: '-', externe: '×' }, // (a - b) × c, critère 4
	{ place: 'fin', externe: '-', interne: '+' }, // a - (b + c), critère 4
	{ place: 'tete', interne: '+', externe: '×' }, // (a + b) × c, lecture du 29/12
	{ place: 'fin', externe: '×', interne: '-' }, // a × (b - c), lecture du 29/12
	{ place: 'fin', externe: '-', interne: '-' }, // a - (b - c), lecture du 29/12
];
const memeForme = (x: Forme, y: Forme): boolean =>
	x.place === y.place && x.interne === y.interne && x.externe === y.externe;
const nomForme = (f: Forme): string =>
	f.place === 'fin' ? `a ${f.externe} (b ${f.interne} c)` : `(a ${f.interne} b) ${f.externe} c`;

/** Structure d'un identifiant de forme du module (« a×(b+c) », « (a-b)×c »), relue sur
 *  la chaîne de l'identifiant. */
function structureDeForme(id: string): Forme | undefined {
	const f = /^a([+×-])\(b([+×-])c\)$/.exec(id);
	if (f && estOp(f[1]) && estOp(f[2])) return { place: 'fin', externe: f[1], interne: f[2] };
	const t = /^\(a([+×-])b\)([+×-])c$/.exec(id);
	if (t && estOp(t[1]) && estOp(t[2])) return { place: 'tete', interne: t[1], externe: t[2] };
	return undefined;
}

/** Écarts d'une expression aux critères 4 à 8 et aux lectures du 29/12 ; vide si tout tient. */
function ecartsCriteres(e: Lu): string[] {
	const ecarts: string[] = [];
	const nom = ecrire(e);
	const nombres: [string, number][] = [
		['a', e.a],
		['b', e.b],
		['c', e.c],
	];
	for (const [k, v] of nombres)
		if (!Number.isInteger(v) || v < 2 || v > 99)
			ecarts.push(`${k} = ${v} hors de 2 à 99 (critère 4, lecture du 29/12) : ${nom}`);
	if (!SIX_FORMES.some((f) => memeForme(f, e))) ecarts.push(`forme non admise : ${nom}`);
	const p = parenthese(e);
	if (p < 2) ecarts.push(`la parenthèse vaut ${p} (ni 0, ni 1, ni négatif : critère 8) : ${nom}`);
	const r = juste(e);
	if (r < 0 || r > 1000) ecarts.push(`résultat ${r} hors de 0 à 1 000 (critères 4 et 8) : ${nom}`);
	if (e.externe === '×' && Math.min(...derniereOperation(e)) > 10)
		ecarts.push(`multiplication finale sans facteur ≤ 10 (lecture du 29/12) : ${nom}`);
	if (e.place === 'fin' && gaucheADroite(e) === r)
		ecarts.push(`de gauche à droite, même résultat (critère 5) : ${nom}`);
	if (sansParentheses(e) === r) ecarts.push(`parenthèses inutiles (critère 6) : ${nom}`);
	return ecarts;
}

/* ---------- Correction rédigée (commentaires du 29/12, arbitrage 5) ---------- */

const SIGNE_RE: Record<Op, string> = { '+': '\\+', '-': '-', '×': '×' };
const nb = (n: number): string => `(?<![\\d,])${n}(?![\\d,])`;
/** « x op y = r », les deux sens admis pour + et ×. */
function motifEtape(x: number, op: Op, y: number, r: number): RegExp {
	const sens = (g: number, d: number): string => `${nb(g)}\\s*${SIGNE_RE[op]}\\s*${nb(d)}`;
	const membres = op === '-' ? sens(x, y) : `(?:${sens(x, y)}|${sens(y, x)})`;
	return new RegExp(`${membres}\\s*=\\s*${nb(r)}`, 'g');
}

interface Etapes {
	ecarts: string[];
	/** Position de l'étape de la parenthèse, -1 si absente. */
	debut: number;
}
/** Les deux étapes du BON calcul, une par phrase, la parenthèse d'abord ; jamais
 *  d'écriture en chaîne, signe « - » ASCII. Les négatifs ont leur test à part. */
function etapes(texte: string, e: Lu, quoi: string): Etapes {
	const ecarts: string[] = [];
	const [x, y] = operandesParenthese(e);
	const [g, d] = derniereOperation(e);
	const re1 = motifEtape(x, e.interne, y, parenthese(e));
	const re2 = motifEtape(g, e.externe, d, juste(e));
	const m1 = re1.exec(texte);
	let debut = -1;
	if (!m1) ecarts.push(`${quoi} : l'étape ${x} ${e.interne} ${y} = ${parenthese(e)} manque`);
	else {
		debut = m1.index;
		re2.lastIndex = m1.index + m1[0].length;
		const m2 = re2.exec(texte);
		re2.lastIndex = 0;
		if (!m2)
			ecarts.push(
				re2.test(texte)
					? `${quoi} : la parenthèse n'est pas calculée en premier`
					: `${quoi} : l'étape ${g} ${e.externe} ${d} = ${juste(e)} manque`,
			);
		else if (!texte.slice(m1.index + m1[0].length, m2.index).includes('.'))
			ecarts.push(`${quoi} : les deux étapes sont dans la même phrase`);
	}
	if (/=\s*\d+\s*[+×÷\-\u2212]/.test(texte)) ecarts.push(`${quoi} : écriture en chaîne`);
	if (texte.includes(MOINS_TYPO)) ecarts.push(`${quoi} : signe « − » au lieu de « - » (29/12)`);
	return { ecarts: ecarts.map((x2) => `${x2} : « ${texte} » (${ecrire(e)})`), debut };
}

/* ---------- Lecture vocale attendue (arbitrage 2 : lecture du contrat) ---------- */

const MOT: Record<Op, string> = { '+': 'plus', '-': 'moins', '×': 'fois' };
const lectureAttendue = (e: Lu): string =>
	e.place === 'fin'
		? `${e.a} ${MOT[e.externe]} ouvre la parenthèse ${e.b} ${MOT[e.interne]} ${e.c} ferme la parenthèse égale`
		: `ouvre la parenthèse ${e.a} ${MOT[e.interne]} ${e.b} ferme la parenthèse ${MOT[e.externe]} ${e.c} égale`;

/* ---------- Tirages ---------- */

/** PRNG déterministe local (mulberry32) : le générateur `r` injecté des tests. */
function prng(graine: number): () => number {
	let a = graine >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
/** `r` constants : bornes de [0, 1) et milieu. Le tirage doit terminer et rester valide. */
const R_CONSTANTS: [string, () => number][] = [
	['0', () => 0],
	['0,5', () => 0.5],
	['1 - ε', () => 1 - Number.EPSILON],
];

function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`leçon ${ID} absente du catalogue`);
	return l;
}

function enText(ex: Exercise): ExText {
	if (ex.type !== 'text') throw new Error(`format « ${ex.type} », saisie attendue`);
	return ex;
}

const FORMES: readonly FormeParentheses[] = [...FORMES_EN_FIN, ...FORMES_EN_TETE];

let cacheModule: ExText[] | undefined;
/** Par le module, `r` injecté : 2 000 tirages isolés et 150 séries de 8. */
function echantillonModule(): ExText[] {
	if (!cacheModule) {
		const r = prng(825);
		const seuls = Array.from({ length: 2000 }, () =>
			enText(exerciceParentheses(tirerExpressionSeule(r))),
		);
		const series = Array.from({ length: 150 }, (_, g) =>
			tirerSerieParentheses(8, prng(g + 1)).map((e) => enText(exerciceParentheses(e))),
		).flat();
		cacheModule = [...seuls, ...series];
	}
	return cacheModule;
}

let cacheCatalogue: ExText[] | undefined;
/** Par l'entrée publique du catalogue (`generate`), aléa global sous graine fixe. */
function echantillonCatalogue(): ExText[] {
	if (!cacheCatalogue) {
		const l = lecon();
		cacheCatalogue = withSeed(825, () =>
			Array.from({ length: 3000 }, () => enText(l.exerciseType.generate({ level: 'cm1' }))),
		);
	}
	return cacheCatalogue;
}

const ECHANTILLONS: [string, () => ExText[]][] = [
	['module, r injecté', echantillonModule],
	['catalogue, generate', echantillonCatalogue],
];

const premiers = (ecarts: string[], n = 8): string[] => ecarts.slice(0, n);

/** Écarts d'un exercice tiré : énoncé, domaine, réponse stockée, exemple d'étayage. */
function ecartsExercice(ex: ExText): string[] {
	const q = `« ${ex.question} »`;
	if (ex.question.includes(MOINS_TYPO)) return [`signe « − » au lieu de « - » (29/12) : ${q}`];
	if (
		(ex.question.match(/\(/g) ?? []).length !== 1 ||
		(ex.question.match(/\)/g) ?? []).length !== 1
	)
		return [`il faut exactement une paire de parenthèses (critères 6 et 7) : ${q}`];
	let e: Lu;
	try {
		e = lire(ex.question);
	} catch (err) {
		return [err instanceof Error ? err.message : String(err)];
	}
	const ecarts = ecartsCriteres(e);
	if (ex.answer !== String(juste(e)))
		ecarts.push(`réponse stockée « ${ex.answer} », ${juste(e)} attendu : ${q}`);
	if (canonique(e) === ETAYAGE) ecarts.push(`exemple de l'étayage tiré : ${q}`);
	return ecarts;
}

/* ============================================================
   Critère 1 : au catalogue CM1, Calcul mental, à sa place
   ============================================================ */

describe('critère 1 : la leçon au catalogue CM1, en Calcul mental', () => {
	it('critère 1 : leçon de maths CM1 seule, catégorie Calcul mental, absente du CE2', () => {
		const l = lecon();
		expect(l.label).toBe('Calculs avec des parenthèses');
		expect(l.subject).toBe('math');
		expect(l.category).toBe('math-calcul-mental');
		expect(l.levels).toEqual(['cm1']);
		expect(getLessonsByCategory('math-calcul-mental', 'cm1').map((x) => x.id)).toContain(ID);
		expect(getLessonsBySubject('math', 'ce2').map((x) => x.id)).not.toContain(ID);
	});

	it('critère 1 (commentaire du 29/12) : entre math-multiples-2-3-5 et math-decomposer-multiplication, absente de l’ordre CE2', () => {
		const ordre = ordreLecons('math', 'cm1');
		const i = ordre.indexOf(ID);
		expect(i, 'absente de l’ordre CM1').toBeGreaterThan(0);
		expect(ordre[i - 1]).toBe('math-multiples-2-3-5');
		expect(ordre[i + 1]).toBe('math-decomposer-multiplication');
		expect(ordreLecons('math', 'ce2')).not.toContain(ID);
	});

	it('commentaire du 29/12 : hors du sprint chronométré (deux étapes à garder en tête)', () => {
		expect(lecon().excludeFromSprint).toBe(true);
		expect(estEligibleSprintHorsNiveau(lecon())).toBe(false);
	});

	it('consigne d’action : elle dit de calculer et de commencer par les parenthèses', () => {
		const consigne = consignePourNiveau(lecon().exerciseType, 'cm1') ?? '';
		expect(consigne).toMatch(/^Calcule\b/);
		expect(consigne).toMatch(/parenthèse/i);
	});
});

/* ============================================================
   Les six formes : 18 combinaisons place × opérations (critères 4, 5, 6)
   ============================================================ */

describe('formes admises : les six de la lecture du 29/12, et elles seules', () => {
	it('les identifiants de forme du module décrivent exactement les six formes', () => {
		const ids = Object.keys(FORMES_PARENTHESES);
		expect(ids).toHaveLength(6);
		const structures = ids.map((id) => structureDeForme(id));
		for (const [i, s] of structures.entries()) {
			expect(s, `identifiant illisible « ${ids[i]} »`).toBeDefined();
			if (s)
				expect(
					SIX_FORMES.some((f) => memeForme(f, s)),
					ids[i],
				).toBe(true);
		}
		expect(new Set(structures.map((s) => (s ? nomForme(s) : '?'))).size).toBe(6);
		for (const id of FORMES_EN_FIN) expect(structureDeForme(id)?.place, id).toBe('fin');
		for (const id of FORMES_EN_TETE) expect(structureDeForme(id)?.place, id).toBe('tete');
		expect(FORMES_EN_FIN.length + FORMES_EN_TETE.length).toBe(6);
	});

	/* Les 18 combinaisons (2 places × 3 opérations dans la parenthèse × 3 dehors). Le test
	   a montré à la main que, avec des nombres d'au moins 2, le critère 6 en écarte 12 :
	   a + (b - c) = a + b - c, (a + b) - c = a + b - c, a - (b × c) = a - b × c, etc. */
	const PLACES: Place[] = ['fin', 'tete'];
	const OPERATIONS: Op[] = ['+', '-', '×'];
	const COMBINAISONS: Forme[] = PLACES.flatMap((place) =>
		OPERATIONS.flatMap((interne) => OPERATIONS.map((externe) => ({ place, interne, externe }))),
	);
	const GRILLE = [0, 1, 2, 3, 9, 10, 11, 20, 50, 99, 100];

	it.each(COMBINAISONS.map((f) => [nomForme(f), f] as const))(
		'%s : estAdmissible n’accepte que ce que les critères permettent ; formeDe la reconnaît ssi elle est l’une des six',
		(_nom, f) => {
			const six = SIX_FORMES.some((s) => memeForme(s, f));
			const triplets: [number, number, number][] = [];
			for (const a of GRILLE)
				for (const b of GRILLE) for (const c of GRILLE) triplets.push([a, b, c]);
			const r = prng(18);
			for (let i = 0; i < 2000; i++)
				triplets.push([
					2 + Math.floor(r() * 98),
					2 + Math.floor(r() * 98),
					2 + Math.floor(r() * 98),
				]);
			const ecarts: string[] = [];
			let admissibles = 0;
			for (const [a, b, c] of triplets) {
				const e: Lu = { ...f, a, b, c };
				if (!estAdmissible(e)) continue;
				admissibles++;
				ecarts.push(...ecartsCriteres(e));
			}
			expect(premiers(ecarts), `${ecarts.length} expression(s) admise(s) à tort`).toEqual([]);
			const temoin: Lu = { ...f, a: 6, b: 4, c: 3 };
			if (six) {
				expect(admissibles, 'forme admise sans aucun cas admissible').toBeGreaterThan(0);
				const id = formeDe(temoin);
				expect(id).toBeDefined();
				const s = id ? structureDeForme(id) : undefined;
				expect(s && memeForme(s, f), `formeDe rend « ${id} »`).toBe(true);
			} else {
				expect(admissibles).toBe(0);
				expect(formeDe(temoin)).toBeUndefined();
			}
		},
	);

	it.each([
		['6 × (4 + 3)', 'exemple du commentaire du 29/12'],
		['(12 - 5) × 4', 'parenthèse en tête, critère 4'],
		['40 - (12 + 9)', 'critère 4'],
		['30 - (15 - 6)', 'lecture du 29/12'],
		['7 × (20 - 8)', 'lecture du 29/12'],
		['(9 + 6) × 3', 'lecture du 29/12'],
		['7 × (20 + 8)', '« oui » du 29/12 : 7 ≤ 10'],
		['12 × (3 + 4)', 'la parenthèse calculée (7) est le facteur ≤ 10'],
		['15 - (8 + 7)', 'résultat 0 admis (arbitrage 6)'],
	])('admise : %s (%s)', (s) => {
		expect(ecartsCriteres(expr(s)), 'cas mal choisi par le test').toEqual([]);
		expect(estAdmissible(expr(s))).toBe(true);
	});

	it.each([
		['12 × (20 + 8)', '« non » du 29/12 : produit de deux nombres à 2 chiffres'],
		['10 + (8 - 3)', 'exclue par le critère 6'],
		['(10 + 8) - 3', 'exclue par le critère 6'],
		['20 - (4 × 3)', 'exclue par le critère 6 (priorité usuelle)'],
		['6 × (4 - 3)', 'la parenthèse vaut 1'],
		['20 - (5 - 5)', 'la parenthèse vaut 0'],
		['1 × (4 + 3)', 'un opérande vaut 1'],
		['6 × (0 + 3)', 'un opérande vaut 0'],
		['100 - (20 + 3)', 'nombre à 3 chiffres'],
		['10 - (19 - 2)', 'résultat négatif'],
		['(5 - 12) × 4', 'parenthèse négative'],
		['10 × (99 + 2)', 'résultat au-delà de 1 000'],
	])('refusée : %s (%s)', (s) => {
		expect(estAdmissible(expr(s))).toBe(false);
	});
});

/* ============================================================
   Domaine des items tirés (critères 4 à 8)
   ============================================================ */

describe('items tirés : critères 4 à 8 sur un large échantillon', () => {
	it.each(ECHANTILLONS)(
		'%s : énoncé à une paire de parenthèses, six formes, nombres de 2 à 99, parenthèse ≥ 2, résultat de 0 à 1 000, facteur ≤ 10, critères 5 et 6, réponse stockée juste',
		(_nom, echantillon) => {
			const ecarts = echantillon().flatMap(ecartsExercice);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)('%s : les six formes sont tirées', (_nom, echantillon) => {
		const tirees = new Set(echantillon().map((ex) => nomForme(lire(ex.question))));
		expect([...tirees].sort()).toEqual(SIX_FORMES.map(nomForme).sort());
	});

	it('commentaire du 29/12 : environ un tirage isolé sur quatre a sa parenthèse en tête (20 % à 30 %)', () => {
		const tete = echantillonCatalogue().filter((ex) => lire(ex.question).place === 'tete');
		const part = tete.length / echantillonCatalogue().length;
		expect(part).toBeGreaterThanOrEqual(0.2);
		expect(part).toBeLessThanOrEqual(0.3);
	});

	it.each(FORMES.map((f) => [f]))(
		'%s : tirerExpression rend la forme demandée, valide, même avec un r constant',
		(forme) => {
			const voulue = structureDeForme(forme);
			expect(voulue).toBeDefined();
			const ecarts: string[] = [];
			const tirages: [string, () => number][] = [
				...R_CONSTANTS,
				...[1, 2, 3].map((g): [string, () => number] => [`graine ${g}`, prng(g)]),
			];
			for (const [nom, r] of tirages) {
				for (let i = 0; i < 50; i++) {
					const ex = enText(exerciceParentheses(tirerExpression(forme, r)));
					const e = lire(ex.question);
					if (voulue && !memeForme(voulue, e)) ecarts.push(`r ${nom} : ${ex.question}`);
					ecarts.push(...ecartsExercice(ex).map((x) => `r ${nom} : ${x}`));
				}
			}
			expect(premiers(ecarts)).toEqual([]);
		},
	);
});

/* ============================================================
   Série d'une fiche (commentaire du 29/12)
   ============================================================ */

describe('série : un quart en tête, aucune expression qui se confond, rien de perdu au dédoublonnage', () => {
	const tete = (serie: { question: string }[]): number =>
		serie.filter((ex) => lire(ex.question).place === 'tete').length;

	it('environ un quart des items a sa parenthèse en tête, toujours minoritaires, au même compte pour toute graine (0 à 20 items)', () => {
		for (let n = 0; n <= 20; n++) {
			const comptes = new Set<number>();
			for (let g = 1; g <= 10; g++) {
				const serie = tirerSerieParentheses(n, prng(g)).map((e) => enText(exerciceParentheses(e)));
				expect(serie, `série de ${n}`).toHaveLength(n);
				comptes.add(tete(serie));
			}
			expect(comptes.size, `série de ${n} : compte variable ${[...comptes]}`).toBe(1);
			const [t] = [...comptes];
			expect(Math.abs(t - n / 4), `série de ${n} : ${t} en tête`).toBeLessThan(1);
			if (n > 0) expect(t, `série de ${n} : ${t} en tête, pas minoritaires`).toBeLessThan(n / 2);
		}
	});

	it('fiche de 8 : deux parenthèses en tête', () => {
		for (let g = 1; g <= 20; g++) {
			const serie = tirerSerieParentheses(8, prng(g)).map((e) => enText(exerciceParentheses(e)));
			expect(tete(serie)).toBe(2);
		}
	});

	it('plan de série du contrat (§ 7) : une série de 8 montre les six formes', () => {
		for (let g = 1; g <= 50; g++) {
			const formes = new Set(
				tirerSerieParentheses(8, prng(g)).map((e) =>
					nomForme(lire(enText(exerciceParentheses(e)).question)),
				),
			);
			expect(formes.size, `graine ${g}`).toBe(6);
		}
	});

	/* Deux sens à « se confondre » : pour l'enfant, le même calcul à commutation près
	   (commentaire du 29/12) ; pour la fiche, la clé de dédoublonnage de core/build.ts
	   (`commKey` de l'énoncé et réponse), qui retirerait l'item. Cette clé ne lit que la
	   PREMIÈRE somme de l'énoncé : 6 × (4 + 3) et 49 - (4 + 3) (42 tous deux) y collisionnent
	   aussi, sans être le même calcul. À l'inverse, elle ne voit ni « - » ni un produit collé
	   à une parenthèse : 7 × (8 - 3) et (8 - 3) × 7, le même calcul, y passent tous deux. Une
	   garde fondée sur cette seule clé ne tient donc pas le commentaire du 29/12 (mesuré sur
	   un témoin). */
	function doublons(serie: ExText[]): string[] {
		const ecarts: string[] = [];
		const canon = new Map<string, string>();
		const cles = new Map<string, string>();
		for (const ex of serie) {
			const c = canonique(lire(ex.question));
			const k = `${commKey(ex.question)}¦${ex.answer}`;
			const dejaC = canon.get(c);
			const dejaK = cles.get(k);
			if (dejaC) ecarts.push(`même calcul : « ${dejaC} » et « ${ex.question} »`);
			else if (dejaK) ecarts.push(`dédoublonnés par la fiche : « ${dejaK} » et « ${ex.question} »`);
			canon.set(c, ex.question);
			cles.set(k, ex.question);
		}
		return ecarts;
	}

	it('aucune paire qui se confond, ni pour l’enfant ni pour la fiche (séries de 8 et de 20)', () => {
		const ecarts: string[] = [];
		for (const n of [8, 20])
			for (let g = 1; g <= 300; g++)
				ecarts.push(
					...doublons(
						tirerSerieParentheses(n, prng(g)).map((e) => enText(exerciceParentheses(e))),
					).map((x) => `n = ${n}, graine ${g} : ${x}`),
				);
		expect(premiers(ecarts), `${ecarts.length} doublon(s)`).toEqual([]);
	});

	it.each(R_CONSTANTS)(
		'r constant %s : séries de 3 et de 8 complètes, valides, sans doublon',
		(_nom, r) => {
			for (const n of [3, 8]) {
				const serie = tirerSerieParentheses(n, r).map((e) => enText(exerciceParentheses(e)));
				expect(serie).toHaveLength(n);
				expect(premiers(serie.flatMap(ecartsExercice))).toEqual([]);
				expect(doublons(serie)).toEqual([]);
			}
		},
	);

	/* Mesuré sur un témoin sans garde : 17 fiches amputées sur 5 000 graines. À 200 graines
	   le test restait vert ; à 2 000, il rougit. Les tests à r constant, plus haut, restent
	   la garde principale. */
	it('boîte noire : la fiche (genItems) rend 8 items et le bilan 3, pour 2 000 graines', () => {
		const l = lecon();
		const courtes: string[] = [];
		for (let g = 1; g <= 2000; g++) {
			const fiche = withSeed(g, () => genItems(l, 8, 'cm1'));
			const bilan = withSeed(g, () => genItems(l, 3, 'cm1'));
			if (fiche.length !== 8) courtes.push(`graine ${g} : fiche de ${fiche.length}`);
			if (bilan.length !== 3) courtes.push(`graine ${g} : bilan de ${bilan.length}`);
		}
		expect(premiers(courtes)).toEqual([]);
	});
});

/* ============================================================
   Correction rédigée après une erreur (commentaires du 29/12, arbitrage 5)
   ============================================================ */

describe('correction générale : deux étapes, une par phrase, jamais en chaîne', () => {
	it('exemple du commentaire du 29/12 : 6 × (4 + 3)', () => {
		const ex = enText(exerciceParentheses(expr('6 × (4 + 3)')));
		expect(ex.question).toBe('6 × (4 + 3) = @');
		expect(ex.answer).toBe('42');
		expect(ex.correction?.generale).toBe(
			"D'abord la parenthèse : 4 + 3 = 7. Ensuite : 6 × 7 = 42.",
		);
	});

	it.each(ECHANTILLONS)(
		'%s : la parenthèse nommée puis calculée, puis l’opération finale, deux « = » en tout, sans négatif',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			for (const ex of echantillon()) {
				const e = lire(ex.question);
				const texte = ex.correction?.generale;
				if (!texte) {
					ecarts.push(`pas de correction générale : ${ex.question}`);
					continue;
				}
				const { ecarts: ecartsEtapes, debut } = etapes(texte, e, 'générale');
				ecarts.push(...ecartsEtapes);
				if ((texte.match(/=/g) ?? []).length !== 2)
					ecarts.push(`pas exactement deux « = » : « ${texte} »`);
				if (debut >= 0 && !/parenthèse/i.test(texte.slice(0, debut)))
					ecarts.push(`la première étape n'est pas annoncée comme la parenthèse : « ${texte} »`);
			}
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it('une erreur autre que le calcul de gauche à droite reçoit la correction générale', () => {
		const ecarts: string[] = [];
		for (const ex of echantillonModule().slice(0, 500)) {
			const e = lire(ex.question);
			const r = juste(e);
			const autre = [r + 1, r + 2].find((v) => v !== gaucheADroite(e)) ?? r + 3;
			if (texteCorrection(ex.correction, String(autre)) !== ex.correction?.generale)
				ecarts.push(`${autre} pour ${ex.question}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

describe('correction ciblée : le calcul fait de gauche à droite (arbitrage 5)', () => {
	it.each(ECHANTILLONS)(
		'%s : parenthèse en fin, le résultat de gauche à droite reçoit un texte ciblé qui le dit, puis déroule les étapes',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			let vus = 0;
			for (const ex of echantillon()) {
				const e = lire(ex.question);
				if (e.place !== 'fin') continue;
				const g = gaucheADroite(e);
				// Un résultat négatif ne se tape pas au clavier numérique : pas d'exigence de
				// ciblée dessus (seule l'absence de négatif affiché est exigée, plus bas).
				if (g < 0) continue;
				vus++;
				const texte = texteCorrection(ex.correction, String(g));
				if (!texte) {
					ecarts.push(`aucun texte pour ${g} : ${ex.question}`);
					continue;
				}
				if (texte === ex.correction?.generale) {
					ecarts.push(`texte non ciblé pour ${g} : ${ex.question}`);
					continue;
				}
				if (!/gauche à droite/i.test(texte))
					ecarts.push(`ne dit pas « de gauche à droite » : « ${texte} »`);
				ecarts.push(...etapes(texte, e, 'ciblée').ecarts);
			}
			expect(vus, 'aucune parenthèse en fin dans l’échantillon').toBeGreaterThan(100);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	/* Relecture langue (#825) : la ciblée ne dit pas qu'un nombre « est » un calcul
	   (« 27, c'est le calcul fait de gauche à droite… »). Formulation retenue : « Tu trouves 27
	   si tu calcules de gauche à droite, sans commencer par la parenthèse. », puis la
	   correction générale telle quelle. */
	const C_EST_LE_CALCUL = /c['\u2019]est le calcul/i;

	/** Écarts de formulation d'une ciblée, pour la valeur `g` trouvée de gauche à droite. */
	function ecartsFormulationCiblee(texte: string, generale: string, g: number): string[] {
		const ecarts: string[] = [];
		if (!texte.startsWith('Tu trouves')) ecarts.push(`ne commence pas par « Tu trouves »`);
		if (C_EST_LE_CALCUL.test(texte)) ecarts.push(`dit encore « c'est le calcul »`);
		if (!texte.endsWith(generale) || texte.length === generale.length) {
			ecarts.push(`ne se termine pas par la correction générale exacte`);
			return ecarts.map((e) => `${e} : « ${texte} »`);
		}
		// La phrase ciblée seule : la générale contient d'autres nombres, la valeur doit être
		// dite AVANT elle, et avant « si tu calcules de gauche à droite ».
		const phrase = texte.slice(0, texte.length - generale.length);
		if (!new RegExp(`${nb(g)}.*si tu calcules de gauche à droite`).test(phrase))
			ecarts.push(`ne dit pas ${g} puis « si tu calcules de gauche à droite »`);
		return ecarts.map((e) => `${e} : « ${texte} »`);
	}

	it('relecture langue, exemple 6 × (4 + 3) : « Tu trouves 27 si tu calcules de gauche à droite… », puis la générale', () => {
		const ex = enText(exerciceParentheses(expr('6 × (4 + 3)')));
		const generale = "D'abord la parenthèse : 4 + 3 = 7. Ensuite : 6 × 7 = 42.";
		expect(ex.correction?.generale).toBe(generale);
		// 6 × 4 = 24, puis 24 + 3 = 27 : le calcul fait de gauche à droite.
		const texte = texteCorrection(ex.correction, '27') ?? '';
		expect(ecartsFormulationCiblee(texte, generale, 27)).toEqual([]);
	});

	it.each(ECHANTILLONS)(
		'%s : relecture langue, toute ciblée commence par « Tu trouves <valeur> si tu calcules de gauche à droite », sans « c’est le calcul », et finit par la générale',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			let vus = 0;
			for (const ex of echantillon()) {
				const e = lire(ex.question);
				const g = gaucheADroite(e);
				if (e.place !== 'fin' || g < 0) continue;
				vus++;
				const generale = ex.correction?.generale ?? '';
				const texte = texteCorrection(ex.correction, String(g)) ?? '';
				ecarts.push(...ecartsFormulationCiblee(texte, generale, g));
			}
			expect(vus, 'aucune parenthèse en fin dans l’échantillon').toBeGreaterThan(100);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : parenthèse en tête, aucune ciblée (de gauche à droite, le calcul est juste)',
		(_nom, echantillon) => {
			const avecCiblee = echantillon().filter(
				(ex) => lire(ex.question).place === 'tete' && (ex.correction?.ciblees ?? []).length > 0,
			);
			expect(avecCiblee.map((ex) => ex.question).slice(0, 8)).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : aucun texte de correction n’affiche de nombre négatif (critère 8), ni « − »',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			for (const ex of echantillon()) {
				const textes = [
					ex.correction?.generale ?? '',
					...(ex.correction?.ciblees ?? []).map((c) => c.texte),
				];
				for (const t of textes) {
					// Un « - » entre deux nombres espacés est une soustraction ; tout autre « -5 »
					// est un négatif (critère 8, qui vaut aussi pour ce qu'on montre après l'erreur).
					const sansSoustractions = t.replace(/\d\s+-\s+\d/g, '');
					if (/[-\u2212]\s?\d/.test(sansSoustractions) || t.includes(MOINS_TYPO))
						ecarts.push(`« ${t} » (${ex.question})`);
				}
			}
			expect(premiers(ecarts)).toEqual([]);
		},
	);
});

/* ============================================================
   L'item de fiche : correction de la saisie
   ============================================================ */

describe('item de fiche : checkItemAnswer', () => {
	it('la bonne valeur recalculée est acceptée ; le calcul de gauche à droite (fin) et la lecture sans parenthèses (tête) sont refusés', () => {
		const l = lecon();
		const ecarts: string[] = [];
		for (let g = 1; g <= 150; g++) {
			const item = withSeed(g, () => genLessonItem(l, 'cm1'));
			const e = lire(item.text);
			const q = item.text;
			if (!checkItemAnswer(item, String(juste(e)))) ecarts.push(`bonne réponse refusée : ${q}`);
			if (checkItemAnswer(item, '')) ecarts.push(`champ vide accepté : ${q}`);
			const faux = e.place === 'fin' ? gaucheADroite(e) : sansParentheses(e);
			if (faux >= 0 && checkItemAnswer(item, String(faux))) ecarts.push(`${faux} accepté : ${q}`);
			if (!item.correction?.generale) ecarts.push(`l'item n'a pas reçu la correction : ${q}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('l’item porte la même correction que l’exercice tiré sous la même graine', () => {
		const l = lecon();
		for (let g = 1; g <= 20; g++) {
			const ex = enText(withSeed(g, () => l.exerciseType.generate({ level: 'cm1' })));
			const item = withSeed(g, () => genLessonItem(l, 'cm1'));
			expect(item.text).toBe(ex.question);
			expect(item.correction).toEqual(ex.correction);
		}
	});
});

/* ============================================================
   Lecture vocale des items (arbitrage 2)
   ============================================================ */

describe('lecture vocale : les parenthèses de chaque énoncé sont dites', () => {
	it.each(ECHANTILLONS)('%s : texte lu = lecture attendue, mot pour mot', (_nom, echantillon) => {
		const ecarts: string[] = [];
		for (const ex of echantillon().slice(0, 1000)) {
			const dit = texteParle(ex.parle ?? ex.question);
			const attendu = lectureAttendue(lire(ex.question));
			if (dit !== attendu) ecarts.push(`« ${dit} » au lieu de « ${attendu} »`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('par l’item du catalogue (bouton Écouter, nom du champ) : une ouverture, une fermeture, plus aucun « ( »', () => {
		const l = lecon();
		for (let g = 1; g <= 30; g++) {
			const item = withSeed(g, () => genLessonItem(l, 'cm1'));
			const dit = texteItemParle(item);
			expect(dit).toBe(lectureAttendue(lire(item.text)));
			expect(dit.match(/ouvre la parenthèse/g) ?? []).toHaveLength(1);
			expect(dit.match(/ferme la parenthèse/g) ?? []).toHaveLength(1);
			expect(dit).not.toMatch(/[()]/);
		}
	});
});

/* ============================================================
   Étayage (commentaire du 29/12)
   ============================================================ */

describe('étayage : la règle, puis 5 × (2 + 6) en trois étapes, jamais tiré', () => {
	it('règle du commentaire du 29/12, puis trois étapes : la parenthèse 2 + 6 = 8, puis 5 × 8 = 40', () => {
		const contenu = etayagePour(lecon(), 'cm1');
		expect(contenu, 'aucun étayage au CM1').toBeDefined();
		expect(contenu?.regle).toBe(
			"On calcule toujours d'abord ce qui est entre parenthèses, que la parenthèse soit au début ou à la fin du calcul.",
		);
		const lesEtapes = contenu?.etapes ?? [];
		expect(lesEtapes).toHaveLength(3);
		const texte = lesEtapes.join(' ');
		const i0 = texte.indexOf('5 × (2 + 6)');
		const i1 = texte.search(/2 \+ 6 = 8/);
		const i2 = texte.search(/5 × 8 = 40/);
		expect(i0, 'l’exemple 5 × (2 + 6) manque').toBeGreaterThanOrEqual(0);
		expect(i1, '2 + 6 = 8 manque ou précède l’exemple').toBeGreaterThan(i0);
		expect(i2, '5 × 8 = 40 manque ou précède 2 + 6 = 8').toBeGreaterThan(i1);
		// L'étayage est lu à voix haute : la parenthèse de l'exemple doit s'entendre.
		expect(texteParle(texte)).toContain('5 fois ouvre la parenthèse 2 plus 6 ferme la parenthèse');
	});

	it('estExempleEtayage reconnaît l’exemple et ses jumeaux par commutation, pas ses voisins', () => {
		for (const s of ['5 × (2 + 6)', '5 × (6 + 2)', '(2 + 6) × 5', '(6 + 2) × 5'])
			expect(estExempleEtayage(expr(s)), s).toBe(true);
		for (const s of ['5 × (2 + 7)', '6 × (2 + 6)', '(2 + 6) × 4', '5 × (8 - 2)'])
			expect(estExempleEtayage(expr(s)), s).toBe(false);
	});

	it('jamais tiré : 40 000 tirages par forme où il pourrait tomber, plus les séries', () => {
		const tires: string[] = [];
		for (const forme of FORMES) {
			const s = structureDeForme(forme);
			if (!s || s.interne !== '+' || s.externe !== '×') continue;
			const r = prng(490);
			for (let i = 0; i < 40000; i++) {
				const q = enText(exerciceParentheses(tirerExpression(forme, r))).question;
				if (canonique(lire(q)) === ETAYAGE) tires.push(q);
			}
		}
		for (const ex of echantillonModule())
			if (canonique(lire(ex.question)) === ETAYAGE) tires.push(ex.question);
		expect(tires.slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   Déterminisme : tout l'aléa passe par `r`
   ============================================================ */

describe('déterminisme du tirage', () => {
	it('même r injecté, même expression et même série', () => {
		for (const g of [1, 7, 825, 2026]) {
			expect(tirerExpressionSeule(prng(g))).toEqual(tirerExpressionSeule(prng(g)));
			expect(tirerSerieParentheses(8, prng(g))).toEqual(tirerSerieParentheses(8, prng(g)));
		}
	});

	it('le tirage injecté ne consomme pas l’aléa global', () => {
		const temoin = withSeed(5, () => randFloat());
		const apres = withSeed(5, () => {
			tirerExpressionSeule(prng(9));
			tirerSerieParentheses(8, prng(9));
			return randFloat();
		});
		expect(apres).toBe(temoin);
	});

	it('la construction de l’exercice est pure (aucun aléa caché)', () => {
		// Graines globales dont les premiers tirages tombent de part et d'autre de 1/4, 1/3
		// et 1/2 (repris de fraction-grandeur.test.ts, où ce choix a été vérifié par mutation).
		const r = prng(3);
		for (let i = 0; i < 30; i++) {
			const e = tirerExpressionSeule(r);
			const [a, ...autres] = [1, 4, 7, 8].map((g) =>
				JSON.stringify(withSeed(g, () => exerciceParentheses(e))),
			);
			for (const x of autres) expect(x).toBe(a);
		}
	});

	it('même graine globale, même item du catalogue (la fiche et son corrigé coïncident)', () => {
		const tirer = (): string => withSeed(42, () => JSON.stringify(genLessonItem(lecon(), 'cm1')));
		expect(tirer()).toBe(tirer());
	});
});
