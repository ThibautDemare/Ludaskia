/* ============================================================
   Suites de nombres (#826, tranche A) : « Je continue la suite de nombres ».

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources : critères 6
   et 10 de l'issue (gelés), commentaires datés des 29 et 30/12/2026 (quatre termes
   montrés, suites multiplicatives environ un quart, décroissantes jusqu'à 1 au moins),
   arbitrages du 30/12 (D8 corrections ciblées, D9 proportions, textes et séparateur,
   D14 suites × 2 exclues). Du contrat technique : noms, signatures, domaine (§ 4.2).

   Les quatre termes AFFICHÉS sont relus par un lecteur propre au test ; la règle en est
   déduite (écart constant, ou quotient constant), puis le terme suivant et les textes de
   correction attendus sont recalculés ici.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	correctionSuite,
	estExempleEtayageSuite,
	estSuiteAdmissible,
	estSuiteAmbigue,
	exerciceSuite,
	termesSuite,
	tirerSerieSuites,
	tirerSuite,
} from '../src/data/maths/suites-nombres';
import type { SuiteNombres } from '../src/data/maths/suites-nombres';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { genItems } from '../src/core/build';
import { texteCorrection } from '../src/core/correction-saisie';
import { etayagePour } from '../src/core/etayage';
import { consignePourNiveau } from '../src/core/exercise';
import type { Exercise } from '../src/core/exercise';
import { checkItemAnswer, texteItemParle } from '../src/core/items';
import { randFloat, withSeed } from '../src/core/utils';

const L4 = 'math-suite-nombres';

type ExText = Extract<Exercise, { type: 'text' }>;
type OpSuite = '+' | '-' | '×';
/** Une suite telle que le test la RELIT : les quatre termes montrés et la règle déduite. */
interface Lu {
	termes: number[];
	op: OpSuite;
	pas: number;
	texte: string;
}
type Famille = '×2' | '×3' | '+ ambiguë' | '+' | '-';

/* ---------- Lecteur d'énoncé, propre au test ---------- */

// D9 : séparateur `separateurSuite('nombres')`, dont l'espace avant « ; » (simple ou
// insécable) n'est pas imposée ici : le lecteur la ramène à une espace simple.
const RE_SUITE = /^(\d+) ; (\d+) ; (\d+) ; (\d+) ; @$/;

/** Règle de quatre termes : écart constant non nul, ou quotient entier constant > 1. */
function regle(t: number[], texte: string): { op: OpSuite; pas: number } {
	const ecarts = [t[1] - t[0], t[2] - t[1], t[3] - t[2]];
	if (ecarts.every((d) => d === ecarts[0]) && ecarts[0] !== 0)
		return ecarts[0] > 0 ? { op: '+', pas: ecarts[0] } : { op: '-', pas: -ecarts[0] };
	const q = t[0] > 0 ? t[1] / t[0] : NaN;
	if (Number.isInteger(q) && q > 1 && t[2] === t[1] * q && t[3] === t[2] * q)
		return { op: '×', pas: q };
	throw new Error(`aucune règle simple : « ${texte} »`);
}

/** Relit « t0 ; t1 ; t2 ; t3 ; @ » : quatre termes, puis le seul terme suivant (critère 10). */
function lire(question: string): Lu {
	const m = RE_SUITE.exec(question.replace(/\u00a0/g, ' '));
	if (!m)
		throw new Error(`énoncé illisible (quatre termes séparés par « ; », puis @) : « ${question} »`);
	const termes = [m[1], m[2], m[3], m[4]].map(Number);
	return { termes, ...regle(termes, question), texte: question };
}

function suivant(s: Lu, x: number): number {
	if (s.op === '+') return x + s.pas;
	if (s.op === '-') return x - s.pas;
	return x * s.pas;
}
const t4 = (s: Lu): number => suivant(s, s.termes[3]);
const ambigue = (s: Lu): boolean =>
	s.termes[1] === 2 * s.termes[0] || s.termes[1] === 3 * s.termes[0];
function famille(s: Lu): Famille {
	if (s.op === '×') return s.pas === 2 ? '×2' : '×3';
	if (s.op === '-') return '-';
	return ambigue(s) ? '+ ambiguë' : '+';
}
const dans = (v: number, min: number, max: number): boolean =>
	Number.isInteger(v) && v >= min && v <= max;

/** Écarts au domaine (critères 6, 9, 10, § 4.2, D9) ; vide si tout tient. */
function ecartsDomaine(s: Lu): string[] {
	const ec: string[] = [];
	const nom = s.texte;
	const [d] = s.termes;
	const cinq = [...s.termes, t4(s)];
	if (!dans(d, 1, 1000)) ec.push(`départ ${d} : ${nom}`);
	if (s.op === '+') {
		if (!dans(s.pas, 2, 25)) ec.push(`+ ${s.pas} hors de 2 à 25 : ${nom}`);
		if (d > 100) ec.push(`+ : départ ${d} au-delà de 100 : ${nom}`);
	}
	if (s.op === '-') {
		if (!dans(s.pas, 2, 25)) ec.push(`- ${s.pas} hors de 2 à 25 : ${nom}`);
		if (!dans(t4(s), 1, 100)) ec.push(`- : terme suivant ${t4(s)} hors de 1 à 100 (D9) : ${nom}`);
	}
	if (s.op === '×') {
		if (s.pas !== 2 && s.pas !== 3) ec.push(`× ${s.pas} : ${nom}`);
		if (s.pas === 2 && d > 60) ec.push(`× 2 : départ ${d} au-delà de 60 : ${nom}`);
		if (s.pas === 3 && d > 12) ec.push(`× 3 : départ ${d} au-delà de 12 : ${nom}`);
	}
	for (const x of cinq) if (!dans(x, 1, 1000)) ec.push(`terme ${x} hors de 1 à 1 000 : ${nom}`);
	// Critère 6 : sur une suite ambiguë, le troisième terme départage les deux règles.
	if (ambigue(s)) {
		const autre =
			s.op === '×'
				? s.termes[1] + (s.termes[1] - s.termes[0])
				: s.termes[1] * (s.termes[1] / s.termes[0]);
		if (autre === s.termes[2]) ec.push(`le troisième terme ne départage pas : ${nom}`);
	}
	return ec;
}

const cle = (s: Lu): string => `${s.termes[0]}|${s.op}|${s.pas}`;
/** D14 (#490) : l'étayage écrit 4 ; 8 ; 16 ; 32, puis 64. Les suites × 2 qui commencent à
 *  1, 2 ou 4 y ont leurs termes et leur réponse (1 ; 2 ; 4 ; 8 → 16, 2 ; 4 ; 8 ; 16 → 32). */
const ETAYAGES = new Set(['1|×|2', '2|×|2', '4|×|2']);
const estFaitEtayage = (s: Lu): boolean => ETAYAGES.has(cle(s));

/* ---------- Textes de correction attendus (§ 4.4, D8, D9) ---------- */

function generaleAttendue(s: Lu): string {
	const [a, b, c, d] = s.termes;
	const e = t4(s);
	if (s.op === '×')
		return `De ${a} à ${b}, on peut ajouter ${b - a} ou multiplier par ${s.pas}. Regarde le troisième nombre : ${c}. ${b} × ${s.pas} = ${c}, donc on multiplie par ${s.pas}. ${d} × ${s.pas} = ${e}.`;
	if (s.op === '+' && ambigue(s))
		return `De ${a} à ${b}, on peut ajouter ${s.pas} ou multiplier par ${b / a}. Regarde le troisième nombre : ${c}. ${b} + ${s.pas} = ${c}, donc on ajoute ${s.pas}. ${d} + ${s.pas} = ${e}.`;
	if (s.op === '+')
		return `Regarde comment on passe d'un nombre au suivant. Ici, on ajoute ${s.pas} à chaque fois. ${d} + ${s.pas} = ${e}.`;
	return `Regarde comment on passe d'un nombre au suivant. Ici, on enlève ${s.pas} à chaque fois. ${d} - ${s.pas} = ${e}.`;
}

/** D8 : la règle concurrente appliquée à une suite ambiguë. */
function cibleeAttendue(s: Lu): { reponse: number; texte: string } | undefined {
	const [a, b, c, d] = s.termes;
	const e = t4(s);
	if (s.op === '×')
		return {
			reponse: d + (b - a),
			texte: `Ajouter ${b - a} marche de ${a} à ${b}, mais pas de ${b} à ${c}. Ici, on multiplie par ${s.pas}. ${d} × ${s.pas} = ${e}.`,
		};
	if (s.op === '+' && ambigue(s))
		return {
			reponse: d * (b / a),
			texte: `Multiplier par ${b / a} marche de ${a} à ${b}, mais pas de ${b} à ${c}. Ici, on ajoute ${s.pas}. ${d} + ${s.pas} = ${e}.`,
		};
	return undefined;
}
const sansInsecable = (s: string | undefined): string => (s ?? '').replace(/\u00a0/g, ' ');

/* ---------- Tirages ---------- */

function prng(graine: number): () => number {
	let a = graine >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const R_CONSTANTS: [string, () => number][] = [
	['0', () => 0],
	['0,5', () => 0.5],
	['1 - ε', () => 1 - Number.EPSILON],
];

function suite(depart: number, op: OpSuite, pas: number): SuiteNombres {
	if (op !== '×') return { depart, regle: { op, pas } };
	const m = pas === 2 ? 2 : pas === 3 ? 3 : undefined;
	if (!m) throw new Error(`× ${pas} hors contrat`);
	return { depart, regle: { op, pas: m } };
}
function lecon(): LessonDef {
	const l = getLessonById(L4);
	if (!l) throw new Error(`leçon ${L4} absente du catalogue`);
	return l;
}
function enText(ex: Exercise): ExText {
	if (ex.type !== 'text') throw new Error(`format « ${ex.type} », saisie attendue`);
	return ex;
}

let cacheModule: ExText[] | undefined;
const echantillonModule = (): ExText[] => {
	if (!cacheModule) {
		const r = prng(826);
		const seuls = Array.from({ length: 4800 }, () => enText(exerciceSuite(tirerSuite(r))));
		const series = Array.from({ length: 150 }, (_, g) =>
			tirerSerieSuites(8, prng(g + 1)).map((s) => enText(exerciceSuite(s))),
		).flat();
		cacheModule = [...seuls, ...series];
	}
	return cacheModule;
};
let cacheCatalogue: ExText[] | undefined;
const echantillonCatalogue = (): ExText[] => {
	if (!cacheCatalogue) {
		const l = lecon();
		cacheCatalogue = withSeed(826, () =>
			Array.from({ length: 4800 }, () => enText(l.exerciseType.generate({ level: 'cm1' }))),
		);
	}
	return cacheCatalogue;
};
const ECHANTILLONS: [string, () => ExText[]][] = [
	['module, r injecté', echantillonModule],
	['catalogue, generate', echantillonCatalogue],
];
const premiers = (ecarts: string[], n = 8): string[] => ecarts.slice(0, n);

function ecartsExercice(ex: ExText): string[] {
	let s: Lu;
	try {
		s = lire(ex.question);
	} catch (err) {
		return [err instanceof Error ? err.message : String(err)];
	}
	const ec = ecartsDomaine(s);
	if (ex.answer !== String(t4(s)))
		ec.push(`réponse stockée « ${ex.answer} », ${t4(s)} attendu : ${ex.question}`);
	if (estFaitEtayage(s)) ec.push(`suite écrite dans l'étayage tirée (D14) : ${ex.question}`);
	return ec;
}

/* ============================================================
   L'énoncé (critères 6 et 10, D9)
   ============================================================ */

describe('énoncé : quatre termes montrés, seul le terme suivant est demandé', () => {
	it('exemple : 2 ; 4 ; 8 ; 16 ; @ (D9 : séparateur des nombres, espace avant « ; » non imposée), réponse 32', () => {
		const ex = enText(exerciceSuite(suite(2, '×', 2)));
		expect(sansInsecable(ex.question)).toBe('2 ; 4 ; 8 ; 16 ; @');
		expect(ex.answer).toBe('32');
	});

	it('termesSuite : les quatre termes montrés puis la réponse, refaits à la main', () => {
		expect(termesSuite(suite(2, '×', 2))).toEqual([2, 4, 8, 16, 32]);
		expect(termesSuite(suite(2, '×', 3))).toEqual([2, 6, 18, 54, 162]);
		expect(termesSuite(suite(5, '+', 4))).toEqual([5, 9, 13, 17, 21]);
		expect(termesSuite(suite(50, '-', 7))).toEqual([50, 43, 36, 29, 22]);
	});

	it('critère 10 : la consigne demande le nombre suivant, sans rang éloigné ni règle à rédiger', () => {
		const consigne = consignePourNiveau(lecon().exerciseType, 'cm1') ?? '';
		expect(consigne).toMatch(/suivant/);
		expect(consigne).not.toMatch(/\d+\s*e\b|\bterme\b|\brègle\b|étape/i);
	});

	it('lecture vocale : les quatre termes dans l’ordre, et pas le terme suivant', () => {
		const ecarts: string[] = [];
		for (let g = 1; g <= 150; g++) {
			const item = withSeed(g, () => genLessonItem(lecon(), 'cm1'));
			const s = lire(item.text);
			const dit = texteItemParle(item);
			if (JSON.stringify(dit.match(/\d+/g) ?? []) !== JSON.stringify(s.termes.map(String)))
				ecarts.push(`« ${dit} » : ${s.termes.join(', ')} attendus`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Domaine et ambiguïté (§ 4.2, § 4.3, D9)
   ============================================================ */

describe('domaine : estSuiteAdmissible et estSuiteAmbigue', () => {
	it.each([
		['3, × 2', suite(3, '×', 2)],
		['60, × 2 (borne)', suite(60, '×', 2)],
		['12, × 3 (borne)', suite(12, '×', 3)],
		['100, + 25 (bornes)', suite(100, '+', 25)],
		['1, + 2', suite(1, '+', 2)],
		['29, - 7 : finit à 1 (D9)', suite(29, '-', 7)],
		['50, - 7', suite(50, '-', 7)],
	])('admise : %s', (_nom, s) => {
		const lu: Lu = {
			termes: termesManuels(s).slice(0, 4),
			op: s.regle.op,
			pas: s.regle.pas,
			texte: _nom,
		};
		expect(ecartsDomaine(lu), 'cas mal choisi par le test').toEqual([]);
		expect(estSuiteAdmissible(s)).toBe(true);
	});

	it.each([
		['départ 0', suite(0, '+', 3)],
		['61, × 2', suite(61, '×', 2)],
		['13, × 3', suite(13, '×', 3)],
		['+ 1', suite(5, '+', 1)],
		['+ 26', suite(5, '+', 26)],
		['- 1', suite(50, '-', 1)],
		['départ 101 en +', suite(101, '+', 2)],
		['28, - 7 : finit à 0 (D9 : 1 au moins)', suite(28, '-', 7)],
		['20, - 7 : négatif (critère 9)', suite(20, '-', 7)],
		['120, - 2 : terme suivant au-delà de 100', suite(120, '-', 2)],
	])('refusée : %s', (_nom, s) => {
		expect(estSuiteAdmissible(s)).toBe(false);
	});

	it('estSuiteAmbigue : vrai ssi les deux premiers termes admettent aussi l’autre règle', () => {
		for (const s of [suite(2, '×', 2), suite(5, '×', 3), suite(3, '+', 3), suite(4, '+', 8)])
			expect(estSuiteAmbigue(s), JSON.stringify(s)).toBe(true);
		for (const s of [suite(5, '+', 4), suite(50, '-', 7), suite(3, '+', 5)])
			expect(estSuiteAmbigue(s), JSON.stringify(s)).toBe(false);
	});
});

/** Termes refaits à la main depuis la représentation du module (cas écrits dans le test). */
function termesManuels(s: SuiteNombres): number[] {
	const t = [s.depart];
	for (let i = 0; i < 4; i++) {
		const x = t[t.length - 1];
		t.push(
			s.regle.op === '+' ? x + s.regle.pas : s.regle.op === '-' ? x - s.regle.pas : x * s.regle.pas,
		);
	}
	return t;
}

/* ============================================================
   Items tirés
   ============================================================ */

describe('items tirés : critères 6, 9, 10 sur un large échantillon', () => {
	it.each(ECHANTILLONS)(
		'%s : quatre termes, règle simple, domaine tenu, troisième terme qui départage, réponse stockée juste, jamais un fait écrit dans l’étayage (D14)',
		(_nom, echantillon) => {
			const ecarts = echantillon().flatMap(ecartsExercice);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it('tirage isolé (D9) : × 2 1/6, × 3 1/12, + ambiguë 1/8, + 5/12, - 5/24', () => {
		const lus = echantillonCatalogue().map((ex) => lire(ex.question));
		const part = (f: Famille): number => lus.filter((s) => famille(s) === f).length / lus.length;
		const attendu: [Famille, number][] = [
			['×2', 1 / 6],
			['×3', 1 / 12],
			['+ ambiguë', 1 / 8],
			['+', 5 / 12],
			['-', 5 / 24],
		];
		for (const [f, p] of attendu)
			expect(Math.abs(part(f) - p), `${f} : ${part(f)}`).toBeLessThan(0.03);
	});

	it('les + ambiguës des deux sortes (pas = départ, pas = deux fois le départ) apparaissent', () => {
		const lus = [...echantillonModule(), ...echantillonCatalogue()].map((ex) => lire(ex.question));
		const plus = lus.filter((s) => famille(s) === '+ ambiguë');
		expect(plus.some((s) => s.pas === s.termes[0])).toBe(true);
		expect(plus.some((s) => s.pas === 2 * s.termes[0])).toBe(true);
	});

	it.each(R_CONSTANTS)(
		'r constant %s : tirerSuite termine et rend une suite admissible',
		(_nom, r) => {
			for (let i = 0; i < 20; i++)
				expect(ecartsExercice(enText(exerciceSuite(tirerSuite(r))))).toEqual([]);
		},
	);
});

/* ============================================================
   Série (D9)
   ============================================================ */

describe('série (D9) : round(n/4) suites ×, round(n/8) + ambiguës, le reste + et - à 2 pour 1', () => {
	it('comptes exacts pour 0 à 20 items, quelle que soit la graine', () => {
		const ecarts: string[] = [];
		for (let n = 0; n <= 20; n++)
			for (let g = 1; g <= 10; g++) {
				const serie = tirerSerieSuites(n, prng(g)).map((s) =>
					lire(enText(exerciceSuite(s)).question),
				);
				const quoi = `n = ${n}, graine ${g}`;
				if (serie.length !== n) ecarts.push(`${quoi} : ${serie.length} items`);
				const compte = (f: (s: Lu) => boolean): number => serie.filter(f).length;
				const fois = compte((s) => s.op === '×');
				const plusAmb = compte((s) => famille(s) === '+ ambiguë');
				const plus = compte((s) => famille(s) === '+');
				const moins = compte((s) => s.op === '-');
				const reste = n - Math.round(n / 4) - Math.round(n / 8);
				if (fois !== Math.round(n / 4)) ecarts.push(`${quoi} : ${fois} suites ×`);
				if (plusAmb !== Math.round(n / 8)) ecarts.push(`${quoi} : ${plusAmb} + ambiguës`);
				if (plus !== Math.round((2 * reste) / 3) || moins !== reste - Math.round((2 * reste) / 3))
					ecarts.push(`${quoi} : ${plus} + et ${moins} - pour ${reste}`);
			}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('fiche de 8 : deux suites ×, une + ambiguë, trois + et deux -', () => {
		for (let g = 1; g <= 20; g++) {
			const f = tirerSerieSuites(8, prng(g)).map((s) =>
				famille(lire(enText(exerciceSuite(s)).question)),
			);
			expect(f.filter((x) => x === '×2' || x === '×3')).toHaveLength(2);
			expect(f.filter((x) => x === '+ ambiguë')).toHaveLength(1);
			expect(f.filter((x) => x === '+')).toHaveLength(3);
			expect(f.filter((x) => x === '-')).toHaveLength(2);
		}
	});

	const doublons = (serie: Lu[]): string[] => {
		const vus = new Set<string>();
		const ec: string[] = [];
		for (const s of serie) {
			if (vus.has(cle(s))) ec.push(s.texte);
			vus.add(cle(s));
		}
		return ec;
	};

	it('jamais deux fois la même suite (départ, règle) dans une série (8 et 20 items, 300 graines)', () => {
		const ecarts: string[] = [];
		for (const n of [8, 20])
			for (let g = 1; g <= 300; g++)
				ecarts.push(
					...doublons(
						tirerSerieSuites(n, prng(g)).map((s) => lire(enText(exerciceSuite(s)).question)),
					).map((x) => `n = ${n}, graine ${g} : ${x}`),
				);
		expect(premiers(ecarts)).toEqual([]);
	});

	it.each(R_CONSTANTS)(
		'r constant %s : séries de 3 et de 8 complètes, valides, sans doublon',
		(_nom, r) => {
			for (const n of [3, 8]) {
				const exs = tirerSerieSuites(n, r).map((s) => enText(exerciceSuite(s)));
				expect(exs).toHaveLength(n);
				expect(premiers(exs.flatMap(ecartsExercice))).toEqual([]);
				expect(doublons(exs.map((ex) => lire(ex.question)))).toEqual([]);
			}
		},
	);

	it('boîte noire : la fiche (genItems) rend 8 items et le bilan 3, pour 1 000 graines', () => {
		const l = lecon();
		const courtes: string[] = [];
		for (let g = 1; g <= 1000; g++) {
			const fiche = withSeed(g, () => genItems(l, 8, 'cm1'));
			const bilan = withSeed(g, () => genItems(l, 3, 'cm1'));
			if (fiche.length !== 8) courtes.push(`graine ${g} : fiche de ${fiche.length}`);
			if (bilan.length !== 3) courtes.push(`graine ${g} : bilan de ${bilan.length}`);
		}
		expect(premiers(courtes)).toEqual([]);
	});
});

/* ============================================================
   Corrections (§ 4.4, D8, D9)
   ============================================================ */

describe('correction générale (D9) : comment on passe d’un nombre au suivant, et comment le troisième départage', () => {
	it.each([
		// Exemples de D9 et du contrat, mot pour mot.
		[
			suite(2, '×', 2),
			'De 2 à 4, on peut ajouter 2 ou multiplier par 2. Regarde le troisième nombre : 8. 4 × 2 = 8, donc on multiplie par 2. 16 × 2 = 32.',
		],
		[
			suite(3, '+', 3),
			'De 3 à 6, on peut ajouter 3 ou multiplier par 2. Regarde le troisième nombre : 9. 6 + 3 = 9, donc on ajoute 3. 12 + 3 = 15.',
		],
		// Dérivés à la main des mêmes gabarits.
		[
			suite(5, '+', 4),
			"Regarde comment on passe d'un nombre au suivant. Ici, on ajoute 4 à chaque fois. 17 + 4 = 21.",
		],
		[
			suite(50, '-', 7),
			"Regarde comment on passe d'un nombre au suivant. Ici, on enlève 7 à chaque fois. 29 - 7 = 22.",
		],
		[
			suite(2, '×', 3),
			'De 2 à 6, on peut ajouter 4 ou multiplier par 3. Regarde le troisième nombre : 18. 6 × 3 = 18, donc on multiplie par 3. 54 × 3 = 162.',
		],
		[
			suite(4, '+', 8),
			'De 4 à 12, on peut ajouter 8 ou multiplier par 3. Regarde le troisième nombre : 20. 12 + 8 = 20, donc on ajoute 8. 28 + 8 = 36.',
		],
	])('%j : « %s »', (s, attendu) => {
		expect(sansInsecable(correctionSuite(s).generale)).toBe(attendu);
	});

	it.each(ECHANTILLONS)(
		'%s : la correction générale de chaque item est celle que le test rédige',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			for (const ex of echantillon()) {
				const attendu = generaleAttendue(lire(ex.question));
				const obtenu = sansInsecable(ex.correction?.generale);
				if (obtenu !== attendu) ecarts.push(`« ${obtenu} » au lieu de « ${attendu} »`);
			}
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it('chaque « : » d’une correction suit une espace insécable', () => {
		const fautifs = echantillonCatalogue()
			.flatMap((ex) => [
				ex.correction?.generale ?? '',
				...(ex.correction?.ciblees ?? []).map((c) => c.texte),
			])
			.filter((t) => /(^|[^\u00a0]):/.test(t));
		expect(premiers(fautifs)).toEqual([]);
	});
});

describe('correction ciblée (D8) : la règle concurrente appliquée à une suite ambiguë', () => {
	it.each([
		// Exemples de D8, mot pour mot.
		[
			suite(2, '×', 2),
			18,
			'Ajouter 2 marche de 2 à 4, mais pas de 4 à 8. Ici, on multiplie par 2. 16 × 2 = 32.',
		],
		[
			suite(2, '+', 2),
			16,
			'Multiplier par 2 marche de 2 à 4, mais pas de 4 à 6. Ici, on ajoute 2. 8 + 2 = 10.',
		],
		// Dérivés.
		[
			suite(2, '×', 3),
			58,
			'Ajouter 4 marche de 2 à 6, mais pas de 6 à 18. Ici, on multiplie par 3. 54 × 3 = 162.',
		],
		[
			suite(4, '+', 8),
			84,
			'Multiplier par 3 marche de 4 à 12, mais pas de 12 à 20. Ici, on ajoute 8. 28 + 8 = 36.',
		],
	])('%j, réponse %s : « %s »', (s, visee, attendu) => {
		expect(sansInsecable(texteCorrection(correctionSuite(s), String(visee)))).toBe(attendu);
	});

	it.each(ECHANTILLONS)(
		'%s : sur une suite ambiguë, la règle concurrente reçoit le texte ciblé ; une autre erreur reçoit la générale',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			let cibles = 0;
			for (const ex of echantillon()) {
				const s = lire(ex.question);
				const attendue = cibleeAttendue(s);
				if (attendue) {
					cibles++;
					const obtenu = sansInsecable(texteCorrection(ex.correction, String(attendue.reponse)));
					if (obtenu !== attendue.texte)
						ecarts.push(`${attendue.reponse} : « ${obtenu} » au lieu de « ${attendue.texte} »`);
				}
				const v = t4(s);
				const autre = [v + 1, v + 2, v + 3].find((x) => x !== attendue?.reponse) ?? v + 4;
				if (texteCorrection(ex.correction, String(autre)) !== ex.correction?.generale)
					ecarts.push(`${autre} ne reçoit pas la générale : ${ex.question}`);
			}
			expect(cibles).toBeGreaterThan(300);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it('item de fiche : le terme suivant recalculé est accepté, une voisine et le champ vide refusés', () => {
		const ecarts: string[] = [];
		for (let g = 1; g <= 150; g++) {
			const item = withSeed(g, () => genLessonItem(lecon(), 'cm1'));
			const v = t4(lire(item.text));
			if (!checkItemAnswer(item, String(v))) ecarts.push(`bonne réponse refusée : ${item.text}`);
			if (checkItemAnswer(item, String(v + 1))) ecarts.push(`${v + 1} accepté : ${item.text}`);
			if (checkItemAnswer(item, '')) ecarts.push(`champ vide accepté : ${item.text}`);
			if (!item.correction?.generale)
				ecarts.push(`l'item n'a pas reçu la correction : ${item.text}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Étayage (§ 4.5, #490)
   ============================================================ */

describe('étayage : 4 ; 8 ; 16 ; 32, ni elle ni les suites × 2 qu’elle écrit jamais tirées (D14)', () => {
	it('au CM1, une règle et trois étapes au plus, autour de la suite 4, 8, 16, 32', () => {
		const contenu = etayagePour(lecon(), 'cm1');
		expect(contenu, 'aucun étayage au CM1').toBeDefined();
		expect(contenu?.regle).toBeTruthy();
		const etapes = contenu?.etapes ?? [];
		expect(etapes.length).toBeGreaterThan(0);
		expect(etapes.length).toBeLessThanOrEqual(3);
		expect(etapes.join(' ')).toMatch(/4\s*; 8\s*; 16\s*; 32/);
	});

	it('estExempleEtayageSuite reconnaît l’exemple, pas ses voisins', () => {
		expect(estExempleEtayageSuite(suite(4, '×', 2))).toBe(true);
		for (const s of [suite(4, '+', 4), suite(4, '×', 3), suite(5, '×', 2)])
			expect(estExempleEtayageSuite(s), JSON.stringify(s)).toBe(false);
	});

	it('D14 : les suites × 2 depuis 1, 2 et 4 sont dans le domaine (sans exclusion, elles seraient tirables)', () => {
		for (const d of [1, 2, 4]) {
			const t = termesManuels(suite(d, '×', 2));
			const lu: Lu = { termes: t.slice(0, 4), op: '×', pas: 2, texte: `× 2 depuis ${d}` };
			expect(estFaitEtayage(lu)).toBe(true);
			expect(ecartsDomaine(lu), 'précondition').toEqual([]);
		}
	});

	it('D14 : aucune suite × 2 commençant à 1, 2 ou 4 (20 000 tirages isolés, les séries, le catalogue)', () => {
		const tires: string[] = [];
		const r = prng(490);
		for (let i = 0; i < 20000; i++) {
			const s = lire(enText(exerciceSuite(tirerSuite(r))).question);
			if (estFaitEtayage(s)) tires.push(s.texte);
		}
		for (let g = 1; g <= 300; g++)
			for (const x of tirerSerieSuites(20, prng(g))) {
				const s = lire(enText(exerciceSuite(x)).question);
				if (estFaitEtayage(s)) tires.push(s.texte);
			}
		for (const ex of echantillonCatalogue())
			if (estFaitEtayage(lire(ex.question))) tires.push(ex.question);
		expect(tires.slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   Déterminisme
   ============================================================ */

describe('déterminisme du tirage', () => {
	it('même r injecté, même suite et même série', () => {
		for (const g of [1, 7, 826, 2026]) {
			expect(tirerSuite(prng(g))).toEqual(tirerSuite(prng(g)));
			expect(tirerSerieSuites(8, prng(g))).toEqual(tirerSerieSuites(8, prng(g)));
		}
	});

	it('le tirage injecté ne consomme pas l’aléa global', () => {
		const temoin = withSeed(5, () => randFloat());
		const apres = withSeed(5, () => {
			tirerSuite(prng(9));
			tirerSerieSuites(8, prng(9));
			return randFloat();
		});
		expect(apres).toBe(temoin);
	});

	it('la construction de l’exercice est pure (aucun aléa caché)', () => {
		const r = prng(3);
		for (let i = 0; i < 30; i++) {
			const s = tirerSuite(r);
			const [a, ...autres] = [1, 4, 7, 8].map((g) =>
				JSON.stringify(withSeed(g, () => exerciceSuite(s))),
			);
			for (const x of autres) expect(x).toBe(a);
		}
	});

	it('même graine globale, même item du catalogue', () => {
		const tirer = (): string => withSeed(42, () => JSON.stringify(genLessonItem(lecon(), 'cm1')));
		expect(tirer()).toBe(tirer());
	});
});
