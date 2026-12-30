/* ============================================================
   Égalités à trous (#826, tranche A) : « Je trouve le nombre manquant » (□) et « La lettre
   qui cache un nombre » (n, a, b).

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources : critères 4
   et 9 de l'issue (gelés), commentaires datés des 29 et 30/12/2026, arbitrages du 30/12
   (D7 corrections, D8 corrections ciblées, D10 « de tête », D14 exemples d'étayage exclus
   par fait numérique, D15 précisions sur D8 et l'écriture des nombres) et remontées de relecture
   du 30/12 (T1 « Donc la lettre n vaut R. », T2 correction de □ ÷ a). Du contrat technique : les
   noms, les signatures, le domaine (§ 2.2) et les comptes de série (§ 2.3).

   Rien n'est recalculé par le module : l'énoncé AFFICHÉ est relu par un lecteur propre au
   test (`lire`), la réponse est trouvée par l'opération inverse puis VÉRIFIÉE en la remettant
   dans l'égalité, et les textes de correction attendus sont rédigés ici, à partir de ce qui
   est lu.

   Hors de ce fichier : le rendu (case dessinée, indice de présentation : signatures non
   arrêtées), le journal et la fiche imprimée (e2e), la règle `□` → « combien » de
   `texteParle` (`tts-text-case.test.ts`).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	correctionEgalite,
	ecrireEgalite,
	estEgaliteAdmissible,
	estExempleEtayageEgalite,
	exerciceEgalite,
	reponseEgalite,
	tirerEgalite,
	tirerLettre,
	tirerSerieEgalites,
} from '../src/data/maths/egalites-trous';
import type { EgaliteTrous, SymboleInconnue } from '../src/data/maths/egalites-trous';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { genItems } from '../src/core/build';
import { texteCorrection } from '../src/core/correction-saisie';
import { etayagePour } from '../src/core/etayage';
import type { Exercise } from '../src/core/exercise';
import { checkItemAnswer, texteItemParle } from '../src/core/items';
import { formatNombre } from '../src/core/nombres';
import { randFloat, withSeed } from '../src/core/utils';

const L1 = 'math-nombre-manquant';
const L2 = 'math-lettre-inconnue';
const LETTRES = ['n', 'a', 'b'];

type ExText = Extract<Exercise, { type: 'text' }>;
type Op = '+' | '-' | '×' | '÷';

/** Une égalité telle que le test la RELIT sur l'énoncé. */
interface Lu {
	op: Op;
	/** Le nombre écrit dans l'opération (25 dans □ + 25 = 80). */
	connu: number;
	/** Le nombre seul de l'autre côté du « = » (80). */
	resultat: number;
	inconnueEnPremier: boolean;
	retournee: boolean;
	/** □, ou la lettre. */
	symbole: string;
	/** L'égalité telle qu'écrite, sans « , donc … ». */
	egalite: string;
}

/* ---------- Lecteur d'énoncé, propre au test ---------- */

// Un nombre, avec ou sans espace insécable des milliers. Le lecteur accepte les deux ; la
// forme exigée (D15 : celle de `formatNombre`) a son test à part.
const NB = '\\d+(?:[\\u00a0\\u202f]\\d{3})*';
const TERME = `(${NB}|□|[A-Za-z])`;
const SIGNE = '([+×÷-])';
const RE_DROITE = new RegExp(`^${TERME}\\s+${SIGNE}\\s+${TERME}\\s+=\\s+(${NB})$`);
const RE_RETOURNEE = new RegExp(`^(${NB})\\s+=\\s+${TERME}\\s+${SIGNE}\\s+${TERME}$`);
const RE_QUESTION = /^(.*),\s+donc\s+(□|[A-Za-z])\s+=\s+@$/;

const nombre = (s: string): number => Number(s.replace(/[\s\u00a0\u202f]/g, ''));
const estSymbole = (s: string): boolean => s === '□' || /^[A-Za-z]$/.test(s);
const estOp = (s: string): s is Op => s === '+' || s === '-' || s === '×' || s === '÷';

/** Relit « X op Y = C » ou « C = X op Y ». Lève si l'inconnue manque, est des deux côtés,
 *  ou n'est pas l'un des deux termes de l'opération (critère 9). */
function lireEgalite(egalite: string): Lu {
	const d = RE_DROITE.exec(egalite);
	const r = d ? null : RE_RETOURNEE.exec(egalite);
	const m = d ? [d[1], d[2], d[3], d[4]] : r ? [r[2], r[3], r[4], r[1]] : undefined;
	if (!m) throw new Error(`égalité illisible : « ${egalite} »`);
	const [x, op, y, c] = m;
	if (!estOp(op)) throw new Error(`opération inconnue : « ${egalite} »`);
	if (estSymbole(x) === estSymbole(y))
		throw new Error(`il faut une inconnue et un nombre dans l'opération : « ${egalite} »`);
	const sx = estSymbole(x);
	return {
		op,
		connu: nombre(sx ? y : x),
		resultat: nombre(c),
		inconnueEnPremier: sx,
		retournee: r !== null,
		symbole: sx ? x : y,
		egalite,
	};
}

/** Relit l'énoncé linéaire « <égalité>, donc <inconnue> = @ ». */
function lire(question: string): Lu {
	const q = RE_QUESTION.exec(question);
	if (!q) throw new Error(`énoncé illisible (attendu « …, donc □ = @ ») : « ${question} »`);
	const e = lireEgalite(q[1]);
	if (e.symbole !== q[2])
		throw new Error(`l'inconnue demandée n'est pas celle de l'égalité : « ${question} »`);
	return e;
}

/** Égalité écrite à la main dans un test. */
const eg = (s: string): Lu => lireEgalite(s);
const versModule = (e: Lu): EgaliteTrous => ({
	op: e.op,
	connu: e.connu,
	resultat: e.resultat,
	inconnueEnPremier: e.inconnueEnPremier,
	retournee: e.retournee,
});
const symboleDe = (s: string): SymboleInconnue => {
	if (s === '□' || s === 'n' || s === 'a' || s === 'b') return s;
	throw new Error(`symbole hors contrat : ${s}`);
};

/* ---------- Calculs refaits par le test ---------- */

function applique(x: number, op: Op, y: number): number {
	if (op === '+') return x + y;
	if (op === '-') return x - y;
	if (op === '×') return x * y;
	return x / y;
}
/** L'opération inverse ; `verifiee` remet la valeur dans l'égalité. */
function reponse(e: Lu): number {
	const { connu: k, resultat: c } = e;
	if (e.op === '+') return c - k;
	if (e.op === '-') return e.inconnueEnPremier ? c + k : k - c;
	if (e.op === '×') return c / k;
	return e.inconnueEnPremier ? c * k : k / c;
}
function verifiee(e: Lu): boolean {
	const v = reponse(e);
	const [x, y] = e.inconnueEnPremier ? [v, e.connu] : [e.connu, v];
	return Number.isInteger(v) && applique(x, e.op, y) === e.resultat;
}
const dans = (v: number, min: number, max: number): boolean =>
	Number.isInteger(v) && v >= min && v <= max;

/** Écarts au domaine (critères 4 et 9, avis du 29/12, D10) ; vide si tout tient. */
function ecartsDomaine(e: Lu): string[] {
	const ec: string[] = [];
	const nom = e.egalite;
	const v = reponse(e);
	const nombres: [string, number][] = [
		['nombre donné', e.connu],
		['résultat', e.resultat],
		['réponse', v],
	];
	for (const [quoi, x] of nombres)
		if (!dans(x, 2, 1000))
			ec.push(`${quoi} ${x} hors de 2 à 1 000 (ni 0, ni 1, ni négatif) : ${nom}`);
	if (!verifiee(e)) ec.push(`la réponse ne vérifie pas l'égalité : ${nom}`);
	if (v === e.connu || v === e.resultat) ec.push(`réponse égale à un nombre donné : ${nom}`);
	if (e.op === '+' || e.op === '-') {
		const trois = [e.connu, e.resultat, v];
		if (!trois.every((x) => x <= 100) && !trois.every((x) => x % 10 === 0))
			ec.push(`ni tout ≤ 100, ni tout multiple de 10 (D10) : ${nom}`);
	}
	if (e.op === '×') {
		if (!dans(v, 2, 10)) ec.push(`× : réponse ${v} hors de 2 à 10 : ${nom}`);
		if (!dans(e.connu, 2, 10) && ![20, 25, 50].includes(e.connu))
			ec.push(`× : facteur donné ${e.connu} ni ≤ 10, ni 20, 25, 50 : ${nom}`);
	}
	if (e.op === '÷') {
		const diviseur = e.inconnueEnPremier ? e.connu : v;
		if (!dans(diviseur, 2, 9) || !dans(e.resultat, 2, 9))
			ec.push(`÷ : diviseur ${diviseur} ou quotient ${e.resultat} hors de 2 à 9 : ${nom}`);
	}
	return ec;
}

/** Triplet (opération, nombre donné, résultat) : la clé de doublon du contrat (§ 2.3). */
const triplet = (e: Lu): string => `${e.op}|${e.connu}|${e.resultat}`;
/** D14 (#490) : une égalité dont la réponse est écrite dans un étayage. Le panneau du
 *  nombre manquant écrit le fait 30 + 40 = 70, celui de la lettre 6 × 7 = 42 : toute
 *  égalité de la même famille d'opérations aux mêmes trois nombres, quels que soient
 *  opération, position et sens (40 + □ = 70, 70 - □ = 30, □ - 30 = 40, 7 × n = 42,
 *  42 ÷ □ = 6, □ ÷ 6 = 7…). */
function factEtayage(e: Lu): boolean {
	const nombres = [e.connu, e.resultat, reponse(e)].sort((a, b) => a - b).join('|');
	return e.op === '+' || e.op === '-' ? nombres === '30|40|70' : nombres === '6|7|42';
}

/* ---------- Textes de correction attendus (contrat § 2.5, D7, D8) ---------- */

/** Une phrase, ou la conclusion : « Tu trouves R. » (□) / « Donc la lettre n vaut R. »
 *  (lettre, T1 du 30/12 : « Donc a est 55 » se lisait comme deux verbes).
 *  `lettre` : conclusion absente de la version □ (□ - a et □ ÷ a, où le calcul la dit déjà),
 *  présente dans la version lettre. */
type Phrase = string | 'conclusion' | 'lettre';

function assembler(phrases: Phrase[], symbole: string, v: number): string {
	const lettre = symbole !== '□';
	return phrases
		.flatMap((p) => {
			if (p !== 'conclusion' && p !== 'lettre') return [p];
			if (lettre) return [`Donc la lettre ${symbole} vaut ${v}.`];
			return p === 'conclusion' ? [`Tu trouves ${v}.`] : [];
		})
		.join(' ');
}

/** L'égalité de l'énoncé, même sens, la réponse à la place de l'inconnue. */
const verification = (e: Lu): string => e.egalite.replace(e.symbole, String(reponse(e)));

function generaleAttendue(e: Lu): string {
	const v = reponse(e);
	const { connu: k, resultat: c } = e;
	const vf = `Vérifie : ${verification(e)}.`;
	const fait = e.inconnueEnPremier ? `${v} × ${k} = ${c}.` : `${k} × ${v} = ${c}.`;
	let p: Phrase[];
	if (e.op === '+') p = [`Enlève ${k} à ${c}.`, 'conclusion', vf];
	else if (e.op === '-' && !e.inconnueEnPremier)
		p = [
			`Cherche ce qu'il faut enlever à ${k} pour avoir ${c}.`,
			`Calcule ${k} - ${c}.`,
			'conclusion',
			vf,
		];
	else if (e.op === '-') p = [`Remets les ${k} enlevés.`, `${c} + ${k} = ${v}.`, 'lettre', vf];
	else if (e.op === '×' && k <= 10) p = [`Cherche dans la table de ${k}.`, fait, 'conclusion'];
	else if (e.op === '×')
		p = [`Compte de ${k} en ${k} jusqu'à ${c}.`, `Tu comptes ${v} fois ${k}.`, fait, 'conclusion'];
	else if (e.inconnueEnPremier)
		// T2 du 30/12 : la division se défait en disant ce qu'on fait au nombre caché.
		p = [
			`Le nombre caché, divisé par ${k}, donne ${c}.`,
			`Multiplie ${c} par ${k}.`,
			`${c} × ${k} = ${v}.`,
			'lettre',
			vf,
		];
	else p = [`Cherche dans la table de ${c}.`, `${c} × ${v} = ${k}.`, 'conclusion', vf];
	return assembler(p, e.symbole, v);
}

/** La correction ciblée (D8) : réponse visée et texte. `undefined` si D8 n'en prévoit pas,
 *  ou si la réponse visée ne se tape pas (0 ou négatif). */
function cibleeAttendue(e: Lu): { reponse: number; texte: string } | undefined {
	const v = reponse(e);
	const { connu: k, resultat: c } = e;
	const vf = `Vérifie : ${verification(e)}.`;
	if (e.op === '+')
		return {
			reponse: c + k,
			texte: assembler(
				[
					`Tu as ajouté ${k} à ${c}, mais ${c} est déjà le total.`,
					`Enlève ${k} à ${c}.`,
					'conclusion',
					vf,
				],
				e.symbole,
				v,
			),
		};
	if (e.op === '-' && e.inconnueEnPremier)
		return c - k >= 1
			? {
					reponse: c - k,
					texte: assembler(
						[
							`Tu as encore enlevé ${k}.`,
							'Il faut les remettre.',
							`${c} + ${k} = ${v}.`,
							'lettre',
							vf,
						],
						e.symbole,
						v,
					),
				}
			: undefined;
	if (e.op === '-')
		return {
			reponse: k + c,
			texte: assembler(
				[
					`Tu as ajouté, mais on enlève un nombre à ${k}.`,
					`Calcule ${k} - ${c}.`,
					'conclusion',
					vf,
				],
				e.symbole,
				v,
			),
		};
	return undefined;
}

/** L'espace insécable avant « : » a son test à part : les textes se comparent sans elle. */
const sansInsecable = (s: string | undefined): string => (s ?? '').replace(/\u00a0/g, ' ');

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
const R_CONSTANTS: [string, () => number][] = [
	['0', () => 0],
	['0,5', () => 0.5],
	['1 - ε', () => 1 - Number.EPSILON],
];

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}
function enText(ex: Exercise): ExText {
	if (ex.type !== 'text') throw new Error(`format « ${ex.type} », saisie attendue`);
	return ex;
}

const caches = new Map<string, ExText[]>();
function memo(cle: string, f: () => ExText[]): ExText[] {
	const deja = caches.get(cle);
	if (deja) return deja;
	const v = f();
	caches.set(cle, v);
	return v;
}
/** Par le module, `r` injecté : tirages isolés et séries de 8. */
const moduleL1 = (): ExText[] =>
	memo('m1', () => {
		const r = prng(826);
		const seuls = Array.from({ length: 3000 }, () => enText(exerciceEgalite(tirerEgalite(r), '□')));
		const series = Array.from({ length: 150 }, (_, g) =>
			tirerSerieEgalites(8, prng(g + 1)).map((e) => enText(exerciceEgalite(e, '□'))),
		).flat();
		return [...seuls, ...series];
	});
const moduleL2 = (): ExText[] =>
	memo('m2', () => {
		const r = prng(827);
		return Array.from({ length: 2000 }, () =>
			enText(exerciceEgalite(tirerEgalite(r), tirerLettre(r))),
		);
	});
/** Par l'entrée publique du catalogue (`generate`), aléa global sous graine fixe. */
const catalogue = (id: string, n: number) => (): ExText[] =>
	memo(`c-${id}`, () => {
		const l = lecon(id);
		return withSeed(826, () =>
			Array.from({ length: n }, () => enText(l.exerciseType.generate({ level: 'cm1' }))),
		);
	});
const catalogueL1 = catalogue(L1, 3000);
const catalogueL2 = catalogue(L2, 2000);

const ECHANTILLONS: [string, () => ExText[], string[]][] = [
	['□, module', moduleL1, ['□']],
	['□, catalogue', catalogueL1, ['□']],
	['lettre, module', moduleL2, LETTRES],
	['lettre, catalogue', catalogueL2, LETTRES],
];

const premiers = (ecarts: string[], n = 8): string[] => ecarts.slice(0, n);

/** Écarts d'un exercice tiré : énoncé, domaine, inconnue, réponse stockée, étayage. */
function ecartsExercice(ex: ExText, symboles: string[]): string[] {
	let e: Lu;
	try {
		e = lire(ex.question);
	} catch (err) {
		return [err instanceof Error ? err.message : String(err)];
	}
	const ec = ecartsDomaine(e);
	if (!symboles.includes(e.symbole)) ec.push(`inconnue « ${e.symbole} » : ${ex.question}`);
	if (ex.answer !== String(reponse(e)))
		ec.push(`réponse stockée « ${ex.answer} », ${reponse(e)} attendu : ${ex.question}`);
	if (factEtayage(e)) ec.push(`fait de l'étayage tiré (D14) : ${ex.question}`);
	// D15 : les nombres s'écrivent comme dans les autres leçons CM1 (`formatNombre`).
	for (const ecrit of e.egalite.match(new RegExp(NB, 'g')) ?? [])
		if (ecrit !== formatNombre(nombre(ecrit)))
			ec.push(`« ${ecrit} » au lieu de « ${formatNombre(nombre(ecrit))} » (D15) : ${ex.question}`);
	return ec;
}

/* ============================================================
   L'égalité écrite (critère 4, contrat § 2.1)
   ============================================================ */

describe('égalité écrite : une opération, l’inconnue à la place d’un de ses deux termes', () => {
	it.each([
		['□ + 25 = 80', '□'],
		['80 = □ + 25', '□'],
		['80 - □ = 25', '□'],
		['7 × n = 56', 'n'],
		['□ ÷ 4 = 9', '□'],
		['56 = 7 × a', 'a'],
	])('ecrireEgalite rend « %s »', (texte, s) => {
		expect(ecrireEgalite(versModule(eg(texte)), s)).toBe(texte);
	});

	it('ecrireEgalite avec la réponse à la place de l’inconnue donne l’égalité vérifiée', () => {
		expect(ecrireEgalite(versModule(eg('□ + 25 = 80')), '55')).toBe('55 + 25 = 80');
	});

	it.each([
		['□ + 25 = 80', '□', '□ + 25 = 80, donc □ = @', '55'],
		['80 = 25 + □', '□', '80 = 25 + □, donc □ = @', '55'],
		['7 × n = 56', 'n', '7 × n = 56, donc n = @', '8'],
		['36 ÷ b = 9', 'b', '36 ÷ b = 9, donc b = @', '4'],
	])(
		'exerciceEgalite(%s) : texte linéaire « %s », réponse = le nombre seul',
		(texte, s, question, answer) => {
			const ex = enText(exerciceEgalite(versModule(eg(texte)), symboleDe(s)));
			expect(ex.question).toBe(question);
			expect(ex.answer).toBe(answer);
		},
	);

	it('reponseEgalite = l’opération inverse, vérifiée en remettant la valeur dans l’égalité', () => {
		const ecarts: string[] = [];
		const valeurs = [2, 3, 7, 9, 10, 25, 30, 50, 70, 80, 100, 200, 450, 1000];
		for (const op of ['+', '-', '×', '÷'] as const)
			for (const inconnueEnPremier of [true, false])
				for (const connu of valeurs)
					for (const resultat of valeurs) {
						const e: Lu = {
							op,
							connu,
							resultat,
							inconnueEnPremier,
							retournee: false,
							symbole: '□',
							egalite: '',
						};
						if (!verifiee(e)) continue;
						const r = reponseEgalite(versModule(e));
						if (r !== reponse(e))
							ecarts.push(`${op} ${connu} ${resultat} ${inconnueEnPremier} : ${r}`);
					}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Domaine (critères 4 et 9, avis du 29/12, D10)
   ============================================================ */

describe('domaine : estEgaliteAdmissible', () => {
	const OPS: Op[] = ['+', '-', '×', '÷'];
	const GRILLE = [
		0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 20, 25, 30, 36, 42, 50, 55, 56, 70, 80, 81, 99, 100,
		101, 105, 150, 200, 230, 300, 450, 500, 700, 990, 1000, 1010,
	];

	it.each(OPS.flatMap((op) => [true, false].map((pos) => [op, pos] as const)))(
		'%s, inconnue en premier = %s : n’admet que ce que les critères permettent, et admet quelque chose',
		(op, inconnueEnPremier) => {
			const ecarts: string[] = [];
			let admises = 0;
			for (const retournee of [false, true])
				for (const connu of GRILLE)
					for (const resultat of GRILLE) {
						const e: Lu = {
							op,
							connu,
							resultat,
							inconnueEnPremier,
							retournee,
							symbole: '□',
							egalite: `${op} ${connu} ${resultat} ${inconnueEnPremier}`,
						};
						if (!estEgaliteAdmissible(versModule(e))) continue;
						admises++;
						ecarts.push(...ecartsDomaine(e));
					}
			expect(premiers(ecarts), `${ecarts.length} égalité(s) admise(s) à tort`).toEqual([]);
			expect(admises).toBeGreaterThan(0);
		},
	);

	it.each([
		['□ + 25 = 80', 'exemple du critère 4'],
		['7 × □ = 56', 'exemple du critère 4'],
		['80 = □ + 25', 'retournée'],
		['80 - □ = 25', 'inconnue retranchée'],
		['□ - 25 = 55', 'inconnue diminuée'],
		['□ + 3 = 5', 'plus petite réponse : 2'],
		['□ + 250 = 700', 'multiples de 10 au-delà de 100 (D10)'],
		['□ - 300 = 700', 'réponse 1 000 (critère 4 : jusqu’à 1 000)'],
		['25 × □ = 200', 'facteur 25'],
		['□ × 50 = 300', 'facteur 50'],
		['□ ÷ 4 = 9', 'division, inconnue divisée'],
		['36 ÷ □ = 9', 'division, inconnue diviseur'],
	])('admise : %s (%s)', (texte) => {
		expect(ecartsDomaine(eg(texte)), 'cas mal choisi par le test').toEqual([]);
		expect(estEgaliteAdmissible(versModule(eg(texte)))).toBe(true);
	});

	it.each([
		['□ + 0 = 80', 'zéro'],
		['□ + 1 = 80', 'un'],
		['□ + 40 = 80', 'réponse égale au nombre donné'],
		['80 - □ = 40', 'réponse égale au résultat'],
		['□ + 25 = 20', 'réponse négative (critère 9)'],
		['25 - □ = 30', 'réponse négative (critère 9)'],
		['□ + 125 = 230', 'au-delà de 100 sans être des dizaines (D10)'],
		['□ + 600 = 1200', 'au-delà de 1 000'],
		['7 × □ = 77', 'réponse hors des tables'],
		['12 × □ = 36', 'facteur donné 12'],
		['30 × □ = 90', 'facteur donné 30'],
		['7 × □ = 49', 'réponse égale au facteur donné'],
		['7 × □ = 50', 'pas de réponse entière'],
		['□ ÷ 10 = 5', 'diviseur 10'],
		['□ ÷ 4 = 12', 'quotient 12'],
		['49 ÷ □ = 7', 'réponse égale au quotient'],
		['60 ÷ □ = 6', 'diviseur 10'],
	])('refusée : %s (%s)', (texte) => {
		expect(estEgaliteAdmissible(versModule(eg(texte)))).toBe(false);
	});
});

/* ============================================================
   Items tirés (critères 4 et 9)
   ============================================================ */

describe('items tirés : critères 4 et 9 sur un large échantillon', () => {
	it.each(ECHANTILLONS)(
		'%s : « …, donc <inconnue> = @ », une opération, inconnue d’un seul côté, domaine tenu, réponse stockée juste, jamais un fait écrit dans l’étayage (D14)',
		(_nom, echantillon, symboles) => {
			const ecarts = echantillon().flatMap((ex) => ecartsExercice(ex, symboles));
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : les quatre opérations, les deux places de l’inconnue pour chacune, et des égalités retournées',
		(_nom, echantillon) => {
			const vus = new Set(
				echantillon().map((ex) => {
					const e = lire(ex.question);
					return `${e.op}${e.inconnueEnPremier ? ' en premier' : ' en second'}`;
				}),
			);
			for (const op of ['+', '-', '×', '÷'])
				for (const place of [' en premier', ' en second']) expect(vus).toContain(`${op}${place}`);
			expect(echantillon().some((ex) => lire(ex.question).retournee)).toBe(true);
		},
	);

	it('tirage isolé : environ un tiers de retournées, la division présente mais au plus 15 % (avis du 29/12)', () => {
		const lus = catalogueL1().map((ex) => lire(ex.question));
		const part = (f: (e: Lu) => boolean): number => lus.filter(f).length / lus.length;
		const retournees = part((e) => e.retournee);
		expect(retournees).toBeGreaterThanOrEqual(0.28);
		expect(retournees).toBeLessThanOrEqual(0.39);
		const divisions = part((e) => e.op === '÷');
		expect(divisions).toBeGreaterThan(0.05);
		expect(divisions).toBeLessThanOrEqual(0.15);
	});

	it('tirage isolé : quelques facteurs 20, 25, 50, et des additions de dizaines au-delà de 100', () => {
		const lus = [...moduleL1(), ...catalogueL1()].map((ex) => lire(ex.question));
		const produits = lus.filter((e) => e.op === '×');
		const gros = produits.filter((e) => e.connu > 10).length;
		expect(gros).toBeGreaterThan(0);
		expect(gros).toBeLessThan(produits.length / 2);
		expect(lus.some((e) => (e.op === '+' || e.op === '-') && e.resultat > 100)).toBe(true);
	});

	it.each(R_CONSTANTS)(
		'r constant %s : tirerEgalite termine et rend une égalité admissible',
		(_nom, r) => {
			for (let i = 0; i < 20; i++) {
				const ex = enText(exerciceEgalite(tirerEgalite(r), '□'));
				expect(ecartsExercice(ex, ['□'])).toEqual([]);
			}
		},
	);
});

describe('leçon à lettre (critère 4, commentaire du 29/12)', () => {
	it('lettres n, a ou b, jamais x ; les trois apparaissent ; la leçon □ garde la case', () => {
		const lettres = [...moduleL2(), ...catalogueL2()].map((ex) => lire(ex.question).symbole);
		expect(new Set(lettres)).toEqual(new Set(LETTRES));
		expect(catalogueL1().every((ex) => lire(ex.question).symbole === '□')).toBe(true);
	});

	it('toujours « 7 × n », jamais une lettre collée à un nombre', () => {
		const colles = [...moduleL2(), ...catalogueL2()]
			.map((ex) => ex.question)
			.filter((q) => /\d[A-Za-z]|[A-Za-z]\d/.test(q));
		expect(premiers(colles)).toEqual([]);
	});

	it('tirerLettre : n le plus souvent (environ 3 sur 5), a et b environ 1 sur 5 chacune', () => {
		const r = prng(5);
		const n = 5000;
		const compte = new Map<string, number>();
		for (let i = 0; i < n; i++) {
			const l = tirerLettre(r);
			compte.set(l, (compte.get(l) ?? 0) + 1);
		}
		expect([...compte.keys()].sort()).toEqual(['a', 'b', 'n']);
		const part = (l: string): number => (compte.get(l) ?? 0) / n;
		expect(part('n')).toBeGreaterThan(0.55);
		expect(part('n')).toBeLessThan(0.65);
		for (const l of ['a', 'b']) {
			expect(part(l)).toBeGreaterThan(0.15);
			expect(part(l)).toBeLessThan(0.25);
		}
	});
});

/* ============================================================
   Série d'une fiche (contrat § 2.3)
   ============================================================ */

describe('série : un tiers de retournées, 15 % de divisions au plus, aucun triplet en double', () => {
	it('comptes exacts pour 0 à 20 items, quelle que soit la graine : round(n/3) retournées, floor(15 n / 100) divisions, + - × à un près', () => {
		const ecarts: string[] = [];
		for (let n = 0; n <= 20; n++)
			for (let g = 1; g <= 10; g++) {
				const serie = tirerSerieEgalites(n, prng(g)).map((e) =>
					lire(enText(exerciceEgalite(e, '□')).question),
				);
				const quoi = `n = ${n}, graine ${g}`;
				if (serie.length !== n) ecarts.push(`${quoi} : ${serie.length} items`);
				const retournees = serie.filter((e) => e.retournee).length;
				if (retournees !== Math.round(n / 3)) ecarts.push(`${quoi} : ${retournees} retournées`);
				const divisions = serie.filter((e) => e.op === '÷').length;
				if (divisions !== Math.floor((15 * n) / 100))
					ecarts.push(`${quoi} : ${divisions} divisions`);
				const autres = (['+', '-', '×'] as const).map(
					(op) => serie.filter((e) => e.op === op).length,
				);
				if (Math.max(...autres) - Math.min(...autres) > 1)
					ecarts.push(`${quoi} : + - × = ${autres}`);
			}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('fiche de 8 : trois retournées et une division', () => {
		for (let g = 1; g <= 20; g++) {
			const serie = tirerSerieEgalites(8, prng(g));
			expect(serie.filter((e) => e.retournee)).toHaveLength(3);
			expect(serie.filter((e) => e.op === '÷')).toHaveLength(1);
		}
	});

	const doublons = (serie: Lu[]): string[] => {
		const vus = new Map<string, string>();
		const ec: string[] = [];
		for (const e of serie) {
			const deja = vus.get(triplet(e));
			if (deja) ec.push(`« ${deja} » et « ${e.egalite} »`);
			vus.set(triplet(e), e.egalite);
		}
		return ec;
	};

	it('aucun triplet (opération, nombre donné, résultat) deux fois dans une série, quels que soient place et sens (séries de 8 et de 20)', () => {
		const ecarts: string[] = [];
		for (const n of [8, 20])
			for (let g = 1; g <= 300; g++)
				ecarts.push(
					...doublons(
						tirerSerieEgalites(n, prng(g)).map((e) =>
							lire(enText(exerciceEgalite(e, '□')).question),
						),
					).map((x) => `n = ${n}, graine ${g} : ${x}`),
				);
		expect(premiers(ecarts)).toEqual([]);
	});

	it.each(R_CONSTANTS)(
		'r constant %s : séries de 3 et de 8 complètes, valides, sans doublon',
		(_nom, r) => {
			for (const n of [3, 8]) {
				const exs = tirerSerieEgalites(n, r).map((e) => enText(exerciceEgalite(e, '□')));
				expect(exs).toHaveLength(n);
				expect(premiers(exs.flatMap((ex) => ecartsExercice(ex, ['□'])))).toEqual([]);
				expect(doublons(exs.map((ex) => lire(ex.question)))).toEqual([]);
			}
		},
	);

	it.each([[L1], [L2]])(
		'boîte noire, %s : la fiche (genItems) rend 8 items et le bilan 3, pour 1 000 graines',
		(id) => {
			const l = lecon(id);
			const courtes: string[] = [];
			for (let g = 1; g <= 1000; g++) {
				const fiche = withSeed(g, () => genItems(l, 8, 'cm1'));
				const bilan = withSeed(g, () => genItems(l, 3, 'cm1'));
				if (fiche.length !== 8) courtes.push(`graine ${g} : fiche de ${fiche.length}`);
				if (bilan.length !== 3) courtes.push(`graine ${g} : bilan de ${bilan.length}`);
			}
			expect(premiers(courtes)).toEqual([]);
		},
	);
});

/* ============================================================
   Correction générale (contrat § 2.5, D7)
   ============================================================ */

describe('correction générale (D7) : une étape par phrase, la vérification à la fin', () => {
	it.each([
		// Exemples du contrat et de D7, mot pour mot.
		['□ + 25 = 80', '□', 'Enlève 25 à 80. Tu trouves 55. Vérifie : 55 + 25 = 80.'],
		['7 × n = 56', 'n', 'Cherche dans la table de 7. 7 × 8 = 56. Donc la lettre n vaut 8.'],
		['55 = □ - 25', '□', 'Remets les 25 enlevés. 55 + 25 = 80. Vérifie : 55 = 80 - 25.'],
		[
			'25 × □ = 200',
			'□',
			"Compte de 25 en 25 jusqu'à 200. Tu comptes 8 fois 25. 25 × 8 = 200. Tu trouves 8.",
		],
		[
			'36 ÷ □ = 9',
			'□',
			'Cherche dans la table de 9. 9 × 4 = 36. Tu trouves 4. Vérifie : 36 ÷ 4 = 9.',
		],
		// Dérivés à la main du tableau du contrat (§ 2.5) et de D7.
		['80 = 25 + □', '□', 'Enlève 25 à 80. Tu trouves 55. Vérifie : 80 = 25 + 55.'],
		['□ + 25 = 80', 'a', 'Enlève 25 à 80. Donc la lettre a vaut 55. Vérifie : 55 + 25 = 80.'],
		[
			'80 - □ = 25',
			'□',
			"Cherche ce qu'il faut enlever à 80 pour avoir 25. Calcule 80 - 25. Tu trouves 55. Vérifie : 80 - 55 = 25.",
		],
		[
			'□ - 25 = 55',
			'b',
			'Remets les 25 enlevés. 55 + 25 = 80. Donc la lettre b vaut 80. Vérifie : 80 - 25 = 55.',
		],
		['□ × 7 = 56', '□', 'Cherche dans la table de 7. 8 × 7 = 56. Tu trouves 8.'],
		// Fait de table jamais retourné, même quand l'égalité l'est.
		['56 = 7 × □', '□', 'Cherche dans la table de 7. 7 × 8 = 56. Tu trouves 8.'],
		[
			'□ × 50 = 300',
			'n',
			"Compte de 50 en 50 jusqu'à 300. Tu comptes 6 fois 50. 6 × 50 = 300. Donc la lettre n vaut 6.",
		],
		// T2, mot pour mot.
		[
			'□ ÷ 4 = 9',
			'□',
			'Le nombre caché, divisé par 4, donne 9. Multiplie 9 par 4. 9 × 4 = 36. Vérifie : 36 ÷ 4 = 9.',
		],
		[
			'□ ÷ 4 = 9',
			'n',
			'Le nombre caché, divisé par 4, donne 9. Multiplie 9 par 4. 9 × 4 = 36. Donc la lettre n vaut 36. Vérifie : 36 ÷ 4 = 9.',
		],
		[
			'9 = 36 ÷ □',
			'□',
			'Cherche dans la table de 9. 9 × 4 = 36. Tu trouves 4. Vérifie : 9 = 36 ÷ 4.',
		],
	])('%s (inconnue %s) : « %s »', (texte, s, attendu) => {
		const c = correctionEgalite(versModule(eg(texte)), symboleDe(s));
		expect(sansInsecable(c.generale)).toBe(attendu);
	});

	it.each(ECHANTILLONS)(
		'%s : la correction générale de chaque item est celle que le test rédige',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			let vus = 0;
			for (const ex of echantillon()) {
				const e = lire(ex.question);
				// D15 : `formatNombre` écrit sans séparateur tout nombre sous 10 000, donc
				// `String` suffit pour rédiger l'attendu, 1 000 compris.
				vus++;
				const attendu = generaleAttendue(e);
				const obtenu = sansInsecable(ex.correction?.generale);
				if (obtenu !== attendu) ecarts.push(`« ${obtenu} » au lieu de « ${attendu} »`);
			}
			expect(vus).toBeGreaterThan(1000);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : aucune correction ne contient « □ » (lue telle quelle par le lecteur d’écran)',
		(_nom, echantillon) => {
			const avec = echantillon()
				.flatMap((ex) => [
					ex.correction?.generale ?? '',
					...(ex.correction?.ciblees ?? []).map((c) => c.texte),
				])
				.filter((t) => t.includes('□'));
			expect(premiers(avec)).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : chaque « : » d’une correction suit une espace insécable',
		(_nom, echantillon) => {
			const fautifs = echantillon()
				.flatMap((ex) => [
					ex.correction?.generale ?? '',
					...(ex.correction?.ciblees ?? []).map((c) => c.texte),
				])
				.filter((t) => /(^|[^\u00a0]):/.test(t));
			expect(premiers(fautifs)).toEqual([]);
		},
	);

	it('leçon à lettre (T1) : chaque correction dit « Donc la lettre <lettre> vaut <réponse>. », jamais « Tu trouves » ni « <lettre> est »', () => {
		const ecarts: string[] = [];
		for (const ex of [...moduleL2(), ...catalogueL2()]) {
			const e = lire(ex.question);
			const textes = [
				ex.correction?.generale ?? '',
				...(ex.correction?.ciblees ?? []).map((c) => c.texte),
			];
			for (const t of textes) {
				if (
					!t.includes(`Donc la lettre ${e.symbole} vaut ${reponse(e)}.`) ||
					t.includes('Tu trouves') ||
					t.includes(` ${e.symbole} est `)
				)
					ecarts.push(`« ${t} » (${ex.question})`);
			}
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Correction ciblée (D8)
   ============================================================ */

describe('correction ciblée (D8) : l’opération de l’énoncé faite au lieu de l’inverse', () => {
	it.each([
		// Exemples de D8, mot pour mot.
		[
			'□ + 25 = 80',
			'□',
			105,
			'Tu as ajouté 25 à 80, mais 80 est déjà le total. Enlève 25 à 80. Tu trouves 55. Vérifie : 55 + 25 = 80.',
		],
		[
			'□ - 25 = 55',
			'□',
			30,
			'Tu as encore enlevé 25. Il faut les remettre. 55 + 25 = 80. Vérifie : 80 - 25 = 55.',
		],
		[
			'80 - □ = 25',
			'□',
			105,
			'Tu as ajouté, mais on enlève un nombre à 80. Calcule 80 - 25. Tu trouves 55. Vérifie : 80 - 55 = 25.',
		],
		// D15, conclusion réécrite par T1 : version lettre de la ciblée de □ - a.
		[
			'□ - 25 = 55',
			'n',
			30,
			'Tu as encore enlevé 25. Il faut les remettre. 55 + 25 = 80. Donc la lettre n vaut 80. Vérifie : 80 - 25 = 55.',
		],
		// Dérivés : toutes positions et sens (D8), version lettre.
		[
			'80 = 25 + □',
			'□',
			105,
			'Tu as ajouté 25 à 80, mais 80 est déjà le total. Enlève 25 à 80. Tu trouves 55. Vérifie : 80 = 25 + 55.',
		],
		[
			'□ + 25 = 80',
			'n',
			105,
			'Tu as ajouté 25 à 80, mais 80 est déjà le total. Enlève 25 à 80. Donc la lettre n vaut 55. Vérifie : 55 + 25 = 80.',
		],
	])('%s (inconnue %s), réponse %s : « %s »', (texte, s, visee, attendu) => {
		const c = correctionEgalite(versModule(eg(texte)), symboleDe(s));
		expect(sansInsecable(texteCorrection(c, String(visee)))).toBe(attendu);
	});

	it.each(ECHANTILLONS)(
		'%s : formes + et -, la réponse visée reçoit le texte ciblé ; une autre erreur reçoit la générale',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			let cibles = 0;
			for (const ex of echantillon()) {
				const e = lire(ex.question);
				const v = reponse(e);
				const attendue = cibleeAttendue(e);
				if (attendue) {
					cibles++;
					const obtenu = sansInsecable(texteCorrection(ex.correction, String(attendue.reponse)));
					if (obtenu !== attendue.texte)
						ecarts.push(`${attendue.reponse} : « ${obtenu} » au lieu de « ${attendue.texte} »`);
				}
				const autre = [v + 1, v + 2, v + 3].find((x) => x !== attendue?.reponse) ?? v + 4;
				if (texteCorrection(ex.correction, String(autre)) !== ex.correction?.generale)
					ecarts.push(`${autre} ne reçoit pas la générale : ${ex.question}`);
			}
			expect(cibles).toBeGreaterThan(300);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);
});

/* ============================================================
   Item de fiche : correction de la saisie
   ============================================================ */

describe('item de fiche : checkItemAnswer', () => {
	it.each([[L1], [L2]])(
		'%s : la réponse recalculée est acceptée, une voisine et le champ vide refusés',
		(id) => {
			const l = lecon(id);
			const ecarts: string[] = [];
			for (let g = 1; g <= 150; g++) {
				const item = withSeed(g, () => genLessonItem(l, 'cm1'));
				const e = lire(item.text);
				const v = reponse(e);
				if (!checkItemAnswer(item, String(v))) ecarts.push(`bonne réponse refusée : ${item.text}`);
				if (checkItemAnswer(item, String(v + 1))) ecarts.push(`${v + 1} accepté : ${item.text}`);
				if (checkItemAnswer(item, '')) ecarts.push(`champ vide accepté : ${item.text}`);
				if (!item.correction?.generale)
					ecarts.push(`l'item n'a pas reçu la correction : ${item.text}`);
			}
			expect(premiers(ecarts)).toEqual([]);
		},
	);
});

/* ============================================================
   Lecture vocale des items (contrat § 2.4)
   ============================================================ */

const MOT: Record<Op, string> = { '+': 'plus', '-': 'moins', '×': 'fois', '÷': 'divisé par' };
function lectureEgalite(e: Lu, inconnue: string): string {
	const [x, y] = e.inconnueEnPremier ? [inconnue, String(e.connu)] : [String(e.connu), inconnue];
	const operation = `${x} ${MOT[e.op]} ${y}`;
	return e.retournee ? `${e.resultat} égale ${operation}` : `${operation} égale ${e.resultat}`;
}
const nombresDits = (dit: string): string[] => dit.match(/\d+/g) ?? [];

describe('lecture vocale : l’égalité est dite, la réponse jamais', () => {
	it('leçon □ : la case se dit « combien », à sa place, et rien d’autre n’est ajouté', () => {
		const l = lecon(L1);
		const ecarts: string[] = [];
		for (let g = 1; g <= 200; g++) {
			const item = withSeed(g, () => genLessonItem(l, 'cm1'));
			const e = lire(item.text);
			const dit = texteItemParle(item);
			const attendu = lectureEgalite(e, 'combien');
			const lu = dit
				.toLowerCase()
				.replace(/\s*\?$/, '')
				.trim();
			if (lu !== attendu) ecarts.push(`« ${dit} » au lieu de « ${attendu} »`);
			if (dit.includes('□')) ecarts.push(`« □ » transmis à la voix : « ${dit} »`);
			if (nombresDits(dit).includes(String(reponse(e)))) ecarts.push(`réponse dite : « ${dit} »`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('leçon à lettre : l’égalité est dite avec sa lettre, puis la lettre à trouver est nommée', () => {
		const l = lecon(L2);
		const ecarts: string[] = [];
		for (let g = 1; g <= 200; g++) {
			const item = withSeed(g, () => genLessonItem(l, 'cm1'));
			const e = lire(item.text);
			const dit = texteItemParle(item);
			const debut = lectureEgalite(e, e.symbole);
			if (!dit.toLowerCase().startsWith(debut))
				ecarts.push(`« ${dit} » ne commence pas par « ${debut} »`);
			const reste = dit.slice(debut.length);
			if (!new RegExp(`(^|\\s)${e.symbole}(\\s|\\?|\\.|$)`).test(reste))
				ecarts.push(`la lettre ${e.symbole} n'est pas nommée après l'égalité : « ${dit} »`);
			if (nombresDits(dit).includes(String(reponse(e)))) ecarts.push(`réponse dite : « ${dit} »`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Étayage (contrat § 2.6, #490)
   ============================================================ */

describe('étayage : □ + 30 = 70 et 6 × n = 42, ni eux ni leurs faits jamais tirés (D14)', () => {
	it.each([
		[L1, '□ + 30 = 70'],
		[L2, '6 × n = 42'],
	])(
		'%s : au CM1, une règle et trois étapes au plus, autour de l’exemple « %s »',
		(id, exemple) => {
			const contenu = etayagePour(lecon(id), 'cm1');
			expect(contenu, 'aucun étayage au CM1').toBeDefined();
			expect(contenu?.regle).toBeTruthy();
			const etapes = contenu?.etapes ?? [];
			expect(etapes.length).toBeGreaterThan(0);
			expect(etapes.length).toBeLessThanOrEqual(3);
			expect(etapes.join(' ')).toContain(exemple);
		},
	);

	// T1 du 30/12 : « partout », étayage compris. Le reste de la phrase relève de T4 (jugement).
	it('leçon à lettre (T1) : l’étayage conclut « Donc la lettre n vaut 7. », jamais « Donc n est »', () => {
		const etapes = (etayagePour(lecon(L2), 'cm1')?.etapes ?? []).join(' ');
		expect(etapes).toContain('Donc la lettre n vaut 7.');
		expect(etapes).not.toMatch(/Donc [a-z] est /);
	});

	it('estExempleEtayageEgalite reconnaît les deux exemples dans toutes leurs places et sens, pas leurs voisins', () => {
		for (const s of [
			'□ + 30 = 70',
			'30 + □ = 70',
			'70 = □ + 30',
			'70 = 30 + □',
			'6 × □ = 42',
			'□ × 6 = 42',
			'42 = 6 × □',
			'42 = □ × 6',
		])
			expect(estExempleEtayageEgalite(versModule(eg(s))), s).toBe(true);
		for (const s of ['□ + 30 = 80', '□ + 25 = 70', '6 × □ = 48', '6 × □ = 36'])
			expect(estExempleEtayageEgalite(versModule(eg(s))), s).toBe(false);
	});

	/* D14 : les égalités dont la réponse est écrite dans un panneau. Toutes sont dans le
	   domaine (vérifié ici par le test lui-même) : sans exclusion, elles seraient tirables. */
	const FAITS_ETAYAGE = [
		'□ + 30 = 70',
		'40 + □ = 70',
		'70 = □ + 40',
		'70 - □ = 30',
		'70 - □ = 40',
		'□ - 30 = 40',
		'40 = □ - 30',
		'□ - 40 = 30',
		'6 × □ = 42',
		'7 × n = 42',
		'42 = □ × 7',
		'42 ÷ □ = 6',
		'42 ÷ □ = 7',
		'□ ÷ 6 = 7',
		'7 = □ ÷ 6',
		'□ ÷ 7 = 6',
	];

	it('D14 : les faits 30 + 40 = 70 et 6 × 7 = 42 sont reconnus sous toutes leurs formes, et tous dans le domaine', () => {
		for (const s of FAITS_ETAYAGE) {
			expect(factEtayage(eg(s)), s).toBe(true);
			expect(ecartsDomaine(eg(s)), `${s} : précondition, dans le domaine`).toEqual([]);
		}
		for (const s of ['□ + 30 = 80', '□ + 40 = 80', '6 × □ = 48', '7 × □ = 56', '□ ÷ 6 = 8'])
			expect(factEtayage(eg(s)), s).toBe(false);
	});

	/* Mesuré le 30/12/2026 sur un témoin qui exclut la famille ×/÷ mais, pour +/-, le seul
	   triplet du contrat (§ 2.6) : faits +/- tirés 0 à 3 fois sur 20 000 tirages isolés selon
	   la graine (aucune fois pour l'une des cinq graines mesurées), 13 à 18 fois sur 200 000,
	   une fois sur 300 séries de 20. D'où les 200 000 tirages. */
	it('D14 : jamais tirés, quels que soient opération, position et sens (200 000 tirages isolés, les séries, le catalogue)', () => {
		const tires: string[] = [];
		const r = prng(490);
		for (let i = 0; i < 200000; i++) {
			const e = lire(enText(exerciceEgalite(tirerEgalite(r), '□')).question);
			if (factEtayage(e)) tires.push(e.egalite);
		}
		for (let g = 1; g <= 300; g++)
			for (const e of tirerSerieEgalites(20, prng(g))) {
				const lu = lire(enText(exerciceEgalite(e, '□')).question);
				if (factEtayage(lu)) tires.push(lu.egalite);
			}
		for (const ex of [...catalogueL1(), ...catalogueL2()]) {
			const lu = lire(ex.question);
			if (factEtayage(lu)) tires.push(lu.egalite);
		}
		expect(tires.slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   Déterminisme : tout l'aléa passe par `r`
   ============================================================ */

describe('déterminisme du tirage', () => {
	it('même r injecté, même égalité, même lettre, même série', () => {
		for (const g of [1, 7, 826, 2026]) {
			expect(tirerEgalite(prng(g))).toEqual(tirerEgalite(prng(g)));
			expect(tirerLettre(prng(g))).toBe(tirerLettre(prng(g)));
			expect(tirerSerieEgalites(8, prng(g))).toEqual(tirerSerieEgalites(8, prng(g)));
		}
	});

	it('le tirage injecté ne consomme pas l’aléa global', () => {
		const temoin = withSeed(5, () => randFloat());
		const apres = withSeed(5, () => {
			tirerEgalite(prng(9));
			tirerLettre(prng(9));
			tirerSerieEgalites(8, prng(9));
			return randFloat();
		});
		expect(apres).toBe(temoin);
	});

	it('la construction de l’exercice est pure (aucun aléa caché)', () => {
		const r = prng(3);
		for (let i = 0; i < 30; i++) {
			const e = tirerEgalite(r);
			for (const s of ['□', 'n'] as const) {
				const [a, ...autres] = [1, 4, 7, 8].map((g) =>
					JSON.stringify(withSeed(g, () => exerciceEgalite(e, s))),
				);
				for (const x of autres) expect(x).toBe(a);
			}
		}
	});

	it.each([[L1], [L2]])(
		'%s : même graine globale, même item (la fiche et son corrigé coïncident)',
		(id) => {
			const tirer = (): string =>
				withSeed(42, () => JSON.stringify(genLessonItem(lecon(id), 'cm1')));
			expect(tirer()).toBe(tirer());
		},
	);
});
