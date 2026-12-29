/* ============================================================
   Fraction d'une grandeur (#758) : « un quart de 20 € », puis « trois quarts de 20 € ».
   Deux leçons CM1 de Numération (palier 1 : fraction unitaire ; palier 2 : fraction
   non unitaire, leçon distincte d'après la lecture datée du 28/12/2026).

   Les attendus viennent des CRITÈRES de l'issue, des deux commentaires datés (28/12 et
   29/12/2026) et de l'avis du pedagogue-primaire (plages, formulations, accord
   « fait / font »). Rien n'est recopié de l'implémentation : l'énoncé est RELU par un
   lecteur propre au test (fraction en mots ou en notation, quantité, unité), la réponse
   est recalculée à partir de ce qui est lu, et les corrections sont éprouvées sur ce
   qu'elles doivent MONTRER (la division, puis la multiplication), pas sur leur phrase.

   Le critère 12 (leçons voisines inchangées) vit dans
   `fraction-grandeur-non-regression.test.ts` : vert avant le code, il ne doit pas
   tomber avec l'import manquant de ce fichier-ci.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	exerciceFractionGrandeur,
	tirerFractionGrandeur,
} from '../src/data/maths/fraction-grandeur';
import { texteCorrection } from '../src/core/correction-saisie';
import {
	estEligibleSprintHorsNiveau,
	genLessonItem,
	getLessonById,
	getLessonsByCategory,
	getLessonsBySubject,
} from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { consignePourNiveau } from '../src/core/exercise';
import type { Exercise } from '../src/core/exercise';
import { checkItemAnswer } from '../src/core/items';
import { ordreLecons } from '../src/core/ordre';
import { texteParle } from '../src/core/tts-text';
import { randFloat, withSeed } from '../src/core/utils';
import { tirerExercices } from '../src/core/partage/tirage';
import { decoderEnvoi, encoderEnvoi } from '../src/core/partage/envoi';
import type { Envoi } from '../src/core/partage/envoi';

const P1 = 'num-frac-grandeur';
const P2 = 'num-frac-grandeur-parts';
const TIRAGES = 3000;

type ExText = Extract<Exercise, { type: 'text' }>;
type Palier = 1 | 2;

/* ---------- Plages de l'avis pédagogue (§4) ---------- */

type Symbole = '€' | 'm' | 'kg' | 'L' | 'min';
const UNITES: Record<Symbole, { min: number; max: number; mot: string }> = {
	'€': { min: 6, max: 200, mot: 'euros' },
	m: { min: 10, max: 1000, mot: 'mètres' },
	kg: { min: 4, max: 60, mot: 'kilogrammes' },
	L: { min: 4, max: 60, mot: 'litres' },
	min: { min: 10, max: 120, mot: 'minutes' },
};
const SYMBOLES: Symbole[] = ['€', 'm', 'kg', 'L', 'min'];

/* ---------- Lecteur d'énoncé, propre au test ---------- */

const NUMERATEURS: Record<string, number> = {
	un: 1,
	deux: 2,
	trois: 3,
	quatre: 4,
	cinq: 5,
	six: 6,
	sept: 7,
	huit: 8,
	neuf: 9,
};
/** Noms des dénominateurs au singulier (« tiers » est invariable). */
const DENOMINATEURS: Record<string, number> = {
	tiers: 3,
	quart: 4,
	cinquième: 5,
	sixième: 6,
	septième: 7,
	huitième: 8,
	neuvième: 9,
	dixième: 10,
};

/** La fraction telle qu'un adulte la dit : « la moitié », « un quart », « trois quarts ». */
function fractionEnMots(num: number, den: number): string {
	if (den === 2) return 'la moitié';
	const motNum = Object.keys(NUMERATEURS).find((k) => NUMERATEURS[k] === num);
	const motDen = Object.keys(DENOMINATEURS).find((k) => DENOMINATEURS[k] === den);
	if (!motNum || !motDen) throw new Error(`fraction ${num}/${den} hors du lecteur du test`);
	return `${motNum} ${num > 1 && motDen !== 'tiers' ? `${motDen}s` : motDen}`;
}

/** Relit une fraction écrite en mots ; `null` si elle est mal écrite ou mal accordée. */
function lireFractionEnMots(s: string): [number, number] | null {
	if (s === 'la moitié') return [1, 2];
	const m = /^(\S+) (\S+)$/.exec(s);
	if (!m) return null;
	const num = NUMERATEURS[m[1]];
	if (num === undefined) return null;
	const den = DENOMINATEURS[m[2]] ?? DENOMINATEURS[m[2].replace(/s$/, '')];
	if (den === undefined) return null;
	return fractionEnMots(num, den) === s ? [num, den] : null;
}

const SEP = '[ \\u00a0\\u202f]';
const NOMBRE = `\\d{1,3}(?:${SEP}\\d{3})+|\\d+`;
const RE_ENONCE = new RegExp(
	`\\b(fait|font) (.+?) de (${NOMBRE})${SEP}?(€|kg|min|m|L)(?=[\\s?.!,@]|$)`,
);

interface Enonce {
	verbe: 'fait' | 'font';
	num: number;
	den: number;
	quantite: number;
	symbole: Symbole;
	forme: 'mots' | 'notation';
}

function lireEnonce(question: string): Enonce {
	const m = RE_ENONCE.exec(question);
	if (!m) throw new Error(`énoncé illisible (verbe, fraction, quantité, unité) : « ${question} »`);
	const [, verbe, fraction, q, unite] = m;
	const symbole = SYMBOLES.find((s) => s === unite);
	if (!symbole) throw new Error(`unité « ${unite} » inconnue : « ${question} »`);
	const notation = /^(\d+)\/(\d+)$/.exec(fraction);
	const lu = notation ? [Number(notation[1]), Number(notation[2])] : lireFractionEnMots(fraction);
	if (!lu) throw new Error(`fraction mal écrite ou mal accordée « ${fraction} » : « ${question} »`);
	return {
		verbe: verbe === 'fait' ? 'fait' : 'font',
		num: lu[0],
		den: lu[1],
		quantite: Number(q.replace(new RegExp(SEP, 'g'), '')),
		symbole,
		forme: notation ? 'notation' : 'mots',
	};
}

/** Motif d'un nombre, écrit avec ou sans espace des milliers. */
function motifNombre(n: number): string {
	const s = String(n);
	const groupes: string[] = [];
	for (let fin = s.length; fin > 0; fin -= 3) groupes.unshift(s.slice(Math.max(0, fin - 3), fin));
	return `(?<!\\d)${groupes.join(`${SEP}?`)}(?!\\d)`;
}

/** « 20 ÷ 4 = 5 » (ou « 20 : 4 = 5 »). */
function motifDivision(q: number, den: number, part: number): RegExp {
	return new RegExp(`${motifNombre(q)}\\s*[÷:]\\s*${den}\\s*=\\s*${motifNombre(part)}`);
}

/** « 5 × 3 = 15 », dans un sens ou dans l'autre. */
function motifMultiplication(part: number, num: number, resultat: number): RegExp {
	const p = motifNombre(part);
	const n = motifNombre(num);
	return new RegExp(
		`(?:${p}\\s*[×x]\\s*${n}|${n}\\s*[×x]\\s*${p})\\s*=\\s*${motifNombre(resultat)}`,
	);
}

/** Le résultat suivi de son unité (« 15 € », « 15 min »). */
function motifResultatUnite(r: number, symbole: Symbole): RegExp {
	return new RegExp(`${motifNombre(r)}${SEP}?${symbole}(?![A-Za-zÀ-ÿ])`);
}

function pgcd(a: number, b: number): number {
	return b === 0 ? a : pgcd(b, a % b);
}

/* ---------- Tirages ---------- */

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}

function enText(id: string, ex: Exercise): ExText {
	if (ex.type !== 'text') throw new Error(`${id} : format « ${ex.type} », saisie attendue`);
	return ex;
}

const cache = new Map<string, ExText[]>();
/** Grand échantillon REPRODUCTIBLE (un seul flux d'aléa, graine fixe) par l'entrée
 *  publique du catalogue. */
function echantillon(id: string): ExText[] {
	let e = cache.get(id);
	if (!e) {
		const l = lecon(id);
		e = withSeed(758, () =>
			Array.from({ length: TIRAGES }, () => enText(id, l.exerciseType.generate({ level: 'cm1' }))),
		);
		cache.set(id, e);
	}
	return e;
}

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

/** `r` qui rend d'abord `n` fois une valeur extrême, puis un aléa ordinaire (pour ne pas
 *  bloquer une implémentation qui retirerait jusqu'à trouver un cas valide). */
function rExtreme(valeur: number, graine: number, n = 64): () => number {
	const suite = prng(graine);
	let i = 0;
	return () => (i++ < n ? valeur : suite());
}

/* ---------- Vérification d'un item (critères 4, 7, 10, 11) ---------- */

/** Écarts d'un item aux critères ; tableau vide si tout tient. */
function ecartsItem(id: string, ex: ExText, palier: Palier): string[] {
	const check = (s: string) => lecon(id).exerciseType.check(ex, s);
	const e: string[] = [];
	let lu: Enonce;
	try {
		lu = lireEnonce(ex.question);
	} catch (err) {
		return [err instanceof Error ? err.message : String(err)];
	}
	const { num, den, quantite, symbole } = lu;
	const q = `« ${ex.question} »`;
	if (den < 2 || den > 10) e.push(`dénominateur ${den} hors de 2 à 10 : ${q}`);
	if (num >= den) e.push(`fraction ${num}/${den} égale ou supérieure à 1 (critère 11) : ${q}`);
	if (palier === 1 && num !== 1) e.push(`fraction non unitaire au palier 1 (critère 11) : ${q}`);
	if (palier === 2 && num < 2) e.push(`numérateur ${num} au palier 2 (critère 7) : ${q}`);
	if (palier === 2 && pgcd(num, den) !== 1) e.push(`fraction ${num}/${den} réductible : ${q}`);
	if (quantite % den !== 0)
		e.push(`quantité ${quantite} non divisible par ${den} (crit. 10) : ${q}`);
	const plage = UNITES[symbole];
	if (quantite < plage.min || quantite > plage.max)
		e.push(`quantité ${quantite} ${symbole} hors de ${plage.min} à ${plage.max} : ${q}`);
	const attendu = (quantite / den) * num;
	if (!Number.isInteger(attendu)) e.push(`réponse ${attendu} non entière (critère 10) : ${q}`);
	if (ex.answer !== String(attendu))
		e.push(`réponse stockée « ${ex.answer} », ${attendu} attendu en entier seul : ${q}`);
	if (!check(String(attendu))) e.push(`la bonne réponse ${attendu} est refusée : ${q}`);
	// Critère 4, « l'unité est affichée » ; avis §7 : à côté du champ, sinon « 5 € » toléré.
	if ((ex.question.match(/@/g) ?? []).length !== 1) e.push(`il faut exactement un champ : ${q}`);
	const [avant, apres = ''] = ex.question.split('@');
	const apresUnite = apres.trimStart();
	const uniteContreLeChamp =
		avant.trimEnd().endsWith(symbole) ||
		(apresUnite.startsWith(symbole) && !/^[A-Za-zÀ-ÿ]/.test(apresUnite.slice(symbole.length)));
	if (!uniteContreLeChamp && !(check(`${attendu} ${symbole}`) && check(`${attendu}${symbole}`)))
		e.push(`unité ni affichée contre le champ ni tolérée dans la saisie : ${q}`);
	return e;
}

function premiers(ecarts: string[], n = 8): string[] {
	return ecarts.slice(0, n);
}

/* ============================================================
   Critère 1 : au catalogue CM1, dans Numération, à sa place dans l'ordre
   ============================================================ */

describe('critère 1 : les deux paliers au catalogue CM1, en Numération', () => {
	it.each([P1, P2])(
		'critère 1 : %s est une leçon de maths CM1 seule, Numération, rubrique Fractions',
		(id) => {
			const l = lecon(id);
			expect(l.subject).toBe('math');
			expect(l.category).toBe('math-numeration');
			expect(l.levels).toEqual(['cm1']);
			expect(l.rubrique).toBe('Fractions');
			expect(getLessonsByCategory('math-numeration', 'cm1').map((x) => x.id)).toContain(id);
			expect(getLessonsBySubject('math', 'ce2').map((x) => x.id)).not.toContain(id);
		},
	);

	it('critère 1 (lectures du 28/12 et du 29/12) : palier 1 juste après num-frac-collection, palier 2 juste après num-frac-addition', () => {
		const ordre = ordreLecons('math', 'cm1');
		expect(ordre.indexOf(P1), 'palier 1 absent de l’ordre CM1').toBeGreaterThan(0);
		expect(ordre.indexOf(P1)).toBe(ordre.indexOf('num-frac-collection') + 1);
		expect(ordre.indexOf(P2), 'palier 2 absent de l’ordre CM1').toBeGreaterThan(0);
		// Lecture du 29/12 : la place après num-frac-encadrer revient à #756 (pont vers les décimaux).
		expect(ordre.indexOf(P2)).toBe(ordre.indexOf('num-frac-addition') + 1);
		// « Proposé après le premier » (critère 7).
		expect(ordre.indexOf(P1)).toBeLessThan(ordre.indexOf(P2));
		expect(ordreLecons('math', 'ce2')).not.toContain(P1);
		expect(ordreLecons('math', 'ce2')).not.toContain(P2);
	});

	it('lecture du 28/12 : le palier 1 reste dans le sprint chronométré, le palier 2 en est exclu', () => {
		expect(estEligibleSprintHorsNiveau(lecon(P1))).toBe(true);
		expect(estEligibleSprintHorsNiveau(lecon(P2))).toBe(false);
	});
});

/* ============================================================
   Palier 1 : fraction unitaire (critères 4, 5, 6, 10, 11)
   ============================================================ */

describe('palier 1 : fraction unitaire d’une grandeur', () => {
	it(`critères 4, 10 et 11 : sur ${TIRAGES} tirages, unitaire, quantité divisible et dans sa plage, réponse entière, unité affichée`, () => {
		const ecarts = echantillon(P1).flatMap((ex) => ecartsItem(P1, ex, 1));
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('critère 4 : les cinq unités et tous les dénominateurs de 2 à 10 sont tirés', () => {
		const lus = echantillon(P1).map((ex) => lireEnonce(ex.question));
		expect(new Set(lus.map((l) => l.symbole))).toEqual(new Set(SYMBOLES));
		expect([...new Set(lus.map((l) => l.den))].sort((a, b) => a - b)).toEqual([
			2, 3, 4, 5, 6, 7, 8, 9, 10,
		]);
	});

	it('avis §4 : 7 et 9 restent rares devant 2, 3, 4, 5 et 10 ; 60 min et les centaines de mètres apparaissent', () => {
		const lus = echantillon(P1).map((ex) => lireEnonce(ex.question));
		const compte = (d: number) => lus.filter((l) => l.den === d).length;
		for (const rare of [7, 9])
			for (const frequent of [2, 3, 4, 5, 10])
				expect(compte(rare), `${rare} aussi fréquent que ${frequent}`).toBeLessThan(
					compte(frequent),
				);
		expect(lus.some((l) => l.symbole === 'min' && l.quantite === 60)).toBe(true);
		expect(lus.some((l) => l.symbole === 'm' && l.quantite >= 100)).toBe(true);
	});

	it('critère 5 : aucun énoncé ne porte de figure de partage', () => {
		expect(echantillon(P1).filter((ex) => ex.figure !== undefined)).toEqual([]);
		expect(withSeed(5, () => genLessonItem(lecon(P1), 'cm1')).figure).toBeUndefined();
	});

	it('critère 6 : « multiplier au lieu de diviser » est refusé, et sa correction montre la division', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P1)) {
			const { den, quantite } = lireEnonce(ex.question);
			const part = quantite / den;
			const multiplie = String(quantite * den);
			if (lecon(P1).exerciseType.check(ex, multiplie))
				ecarts.push(`${multiplie} accepté : ${ex.question}`);
			const texte = texteCorrection(ex.correction, multiplie);
			if (!texte) ecarts.push(`aucune correction pour ${multiplie} : ${ex.question}`);
			else if (!motifDivision(quantite, den, part).test(texte))
				ecarts.push(`la correction ne montre pas ${quantite} ÷ ${den} = ${part} : « ${texte} »`);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('commentaire du 29/12 : l’erreur « multiplier » reçoit un texte CIBLÉ, distinct de la correction générale', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P1)) {
			const { den, quantite } = lireEnonce(ex.question);
			const autreErreur = String(quantite / den + 1);
			const cible = texteCorrection(ex.correction, String(quantite * den));
			const generale = texteCorrection(ex.correction, autreErreur);
			if (!generale) ecarts.push(`pas de correction générale : ${ex.question}`);
			else if (cible === generale)
				ecarts.push(`texte non ciblé pour ${quantite * den} : ${ex.question}`);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('avis §5 et lecture du 28/12 : la correction générale montre la division, donne le résultat avec son unité et les deux écritures de la fraction', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P1)) {
			const { num, den, quantite, symbole } = lireEnonce(ex.question);
			const part = quantite / den;
			const texte = ex.correction?.generale ?? '';
			if (!motifDivision(quantite, den, part).test(texte))
				ecarts.push(`division absente : « ${texte} »`);
			if (!motifResultatUnite(part, symbole).test(texte))
				ecarts.push(`« ${part} ${symbole} » absent : « ${texte} »`);
			if (!texte.toLowerCase().includes(fractionEnMots(num, den).replace(/^la /, '')))
				ecarts.push(`fraction en mots absente : « ${texte} »`);
			// « un quart (1/4) » ; pour 2, seul « la moitié » est exigé (jamais « un demi »).
			if (den !== 2 && !texte.includes(`${num}/${den}`))
				ecarts.push(`notation absente : « ${texte} »`);
			if (/\bdemi/i.test(texte)) ecarts.push(`« demi » dans la correction : « ${texte} »`);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('formulation : « Combien fait » au numérateur 1, à l’écrit comme à l’oral (avis §7)', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P1)) {
			if (lireEnonce(ex.question).verbe !== 'fait') ecarts.push(ex.question);
			const oral = texteParle(ex.parle ?? '');
			if (!/\bfait\b/.test(oral) || /\bfont\b/.test(oral)) ecarts.push(`oral : ${oral}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('formulation : dénominateur 2 écrit « la moitié de », jamais « 1/2 » ni « un demi »', () => {
		const moities = echantillon(P1).filter((ex) => lireEnonce(ex.question).den === 2);
		expect(moities.length, 'aucune moitié tirée').toBeGreaterThan(0);
		for (const ex of moities) {
			expect(ex.question).toContain('la moitié de');
			expect(ex.question).not.toMatch(/(?<!\d)1\/2(?!\d)/);
			expect(ex.question).not.toMatch(/\bdemi/i);
			expect(texteParle(ex.parle ?? '')).toContain('la moitié de');
			expect(ex.parle ?? '').not.toMatch(/\bdemi/i);
		}
	});

	it('lecture du 28/12 : les mots et la notation alternent (chacun au moins 20 % des tirages)', () => {
		const formes = echantillon(P1).map((ex) => lireEnonce(ex.question).forme);
		const mots = formes.filter((f) => f === 'mots').length;
		const notation = formes.length - mots;
		expect(mots).toBeGreaterThanOrEqual(0.2 * formes.length);
		expect(notation).toBeGreaterThanOrEqual(0.2 * formes.length);
	});
});

/* ============================================================
   Palier 2 : fraction non unitaire (critères 7, 8, 9, 10, 11)
   ============================================================ */

describe('palier 2 : plusieurs parts d’une grandeur', () => {
	it(`critères 7, 10 et 11 : sur ${TIRAGES} tirages, fraction < 1, numérateur ≥ 2, irréductible, quantité divisible, réponse entière`, () => {
		const ecarts = echantillon(P2).flatMap((ex) => ecartsItem(P2, ex, 2));
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('critère 7 : les cinq unités sont tirées, et les fractions courantes de l’avis (2/3, 3/4, 2/5, 3/5, 3/10) apparaissent', () => {
		const lus = echantillon(P2).map((ex) => lireEnonce(ex.question));
		expect(new Set(lus.map((l) => l.symbole))).toEqual(new Set(SYMBOLES));
		const fractions = new Set(lus.map((l) => `${l.num}/${l.den}`));
		for (const f of ['2/3', '3/4', '2/5', '3/5', '3/10']) expect(fractions).toContain(f);
	});

	it('critère 5 : pas de figure non plus au palier 2', () => {
		expect(echantillon(P2).filter((ex) => ex.figure !== undefined)).toEqual([]);
	});

	it('critère 8 : la correction générale montre les deux étapes, la division PUIS la multiplication', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P2)) {
			const { num, den, quantite, symbole } = lireEnonce(ex.question);
			const part = quantite / den;
			const r = part * num;
			const texte = ex.correction?.generale ?? '';
			const division = motifDivision(quantite, den, part).exec(texte);
			const multiplication = motifMultiplication(part, num, r).exec(texte);
			if (!division) ecarts.push(`division ${quantite} ÷ ${den} = ${part} absente : « ${texte} »`);
			if (!multiplication) ecarts.push(`multiplication donnant ${r} absente : « ${texte} »`);
			if (division && multiplication && division.index > multiplication.index)
				ecarts.push(`la multiplication précède la division : « ${texte} »`);
			if (!motifResultatUnite(r, symbole).test(texte))
				ecarts.push(`« ${r} ${symbole} » absent : « ${texte} »`);
			if (
				!texte.includes(`${num}/${den}`) ||
				!texte.toLowerCase().includes(fractionEnMots(num, den))
			)
				ecarts.push(`la fraction n'est pas donnée dans ses deux écritures : « ${texte} »`);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('critère 9 : la réponse arrêtée à la division est refusée, et sa correction montre l’étape manquante', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P2)) {
			const { num, den, quantite } = lireEnonce(ex.question);
			const part = quantite / den;
			if (lecon(P2).exerciseType.check(ex, String(part)))
				ecarts.push(`${part} accepté : ${ex.question}`);
			const texte = texteCorrection(ex.correction, String(part));
			if (!texte) ecarts.push(`aucune correction pour ${part} : ${ex.question}`);
			else if (!motifMultiplication(part, num, part * num).test(texte))
				ecarts.push(`l'étape ${part} × ${num} = ${part * num} manque : « ${texte} »`);
			else if (texte === ex.correction?.generale)
				ecarts.push(`texte non ciblé sur l'arrêt à la division (29/12) : « ${texte} »`);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('formulation : « Combien font » au numérateur 2 et plus, à l’écrit comme à l’oral (avis §7)', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P2)) {
			if (lireEnonce(ex.question).verbe !== 'font') ecarts.push(ex.question);
			const oral = texteParle(ex.parle ?? '');
			if (!/\bfont\b/.test(oral) || /\bfait\b/.test(oral)) ecarts.push(`oral : ${oral}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('lecture du 28/12 : au palier 2, la notation domine', () => {
		const formes = echantillon(P2).map((ex) => lireEnonce(ex.question).forme);
		const notation = formes.filter((f) => f === 'notation').length;
		expect(notation).toBeGreaterThan(formes.length - notation);
	});
});

/* ============================================================
   Ce qui est lu à voix haute (les deux paliers)
   ============================================================ */

describe('texte lu : en mots, sans la réponse', () => {
	it.each([P1, P2])(
		'%s : la fraction et l’unité sont dites en mots, la quantité est dite, la réponse jamais',
		(id) => {
			const ecarts: string[] = [];
			for (const ex of echantillon(id)) {
				const { num, den, quantite, symbole } = lireEnonce(ex.question);
				if (!ex.parle) {
					ecarts.push(`pas de texte lu : ${ex.question}`);
					continue;
				}
				const oral = texteParle(ex.parle);
				if (/\d\s*\/\s*\d/.test(oral)) ecarts.push(`notation lue telle quelle : « ${oral} »`);
				if (!oral.includes(fractionEnMots(num, den)))
					ecarts.push(`« ${fractionEnMots(num, den)} » non dit : « ${oral} »`);
				if (!oral.includes(UNITES[symbole].mot))
					ecarts.push(`« ${UNITES[symbole].mot} » non dit : « ${oral} »`);
				if (/(^|\s)(€|m|kg|L|min)(?=[\s?.!,]|$)/.test(oral))
					ecarts.push(`symbole d'unité lu : « ${oral} »`);
				if (!new RegExp(`(^|\\D)${quantite}(\\D|$)`).test(oral))
					ecarts.push(`quantité non dite : « ${oral} »`);
				if (new RegExp(`(^|\\D)${ex.answer}(\\D|$)`).test(oral))
					ecarts.push(`réponse dite : « ${oral} »`);
			}
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);
});

/* ============================================================
   Sélection du texte de correction, sur les items réels
   ============================================================ */

describe('texteCorrection sur les items de la leçon', () => {
	it('saisie vide : aucun texte ; sans correction : aucun texte', () => {
		const [ex] = echantillon(P1);
		expect(texteCorrection(ex.correction, '')).toBeUndefined();
		expect(texteCorrection(undefined, '80')).toBeUndefined();
	});

	it('une erreur autre que l’erreur prévue reçoit la correction générale', () => {
		for (const id of [P1, P2]) {
			for (const ex of echantillon(id).slice(0, 200)) {
				const { den, quantite } = lireEnonce(ex.question);
				// Soustraire le dénominateur (un quart de 20 → 16) : couvert par la correction
				// générale, sans message ciblé (avis §7).
				// Écartés : le cas où ce calcul tombe juste (deux tiers de 9 = 6 = 9 - 3), et celui
				// où il rejoint l'erreur ciblée de l'arrêt à la division.
				const soustrait = String(quantite - den);
				if (soustrait === ex.answer || soustrait === String(quantite / den)) continue;
				expect(texteCorrection(ex.correction, soustrait)).toBe(ex.correction?.generale);
			}
		}
	});
});

/* ============================================================
   L'item de fiche porte la correction (fiche et révision, 29/12)
   ============================================================ */

describe('item de fiche', () => {
	it.each([P1, P2])(
		'%s : genLessonItem porte la même correction que l’exercice, et corrige la saisie',
		(id) => {
			for (let g = 1; g <= 20; g++) {
				const ex = enText(
					id,
					withSeed(g, () => lecon(id).exerciseType.generate({ level: 'cm1' })),
				);
				const item = withSeed(g, () => genLessonItem(lecon(id), 'cm1'));
				expect(item.text).toBe(ex.question);
				expect(ex.correction, 'exercice sans correction').toBeDefined();
				expect(item.correction).toEqual(ex.correction);
				const { den, quantite } = lireEnonce(ex.question);
				expect(checkItemAnswer(item, ex.answer)).toBe(true);
				expect(checkItemAnswer(item, String(quantite * den))).toBe(false);
			}
		},
	);
});

/* ============================================================
   Déterminisme : tout l'aléa passe par `r`
   ============================================================ */

describe('déterminisme du tirage', () => {
	it.each([1, 2] as const)('palier %i : même r injecté, même tirage et même exercice', (palier) => {
		for (const graine of [1, 7, 758, 2026]) {
			const a = tirerFractionGrandeur(palier, prng(graine));
			const b = tirerFractionGrandeur(palier, prng(graine));
			expect(b).toEqual(a);
			expect(JSON.stringify(exerciceFractionGrandeur(b))).toBe(
				JSON.stringify(exerciceFractionGrandeur(a)),
			);
		}
	});

	it.each([1, 2] as const)(
		'palier %i : le tirage injecté ne consomme pas l’aléa global',
		(palier) => {
			const temoin = withSeed(5, () => randFloat());
			const apres = withSeed(5, () => {
				tirerFractionGrandeur(palier, prng(9));
				return randFloat();
			});
			expect(apres).toBe(temoin);
		},
	);

	it.each([1, 2] as const)(
		'palier %i : la construction de l’exercice est pure (aucun aléa)',
		(palier) => {
			// Graines globales CHOISIES : leurs premiers tirages (0,627 ; 0,924 ; 0,012 ;
			// 0,156) tombent de part et d'autre de 1/4, 1/3 et 1/2. Avec les graines 1, 2 et
			// 3, toutes au-dessus de 0,5, un aléa caché dans la construction passait
			// (constaté par mutation).
			const r = prng(3);
			for (let i = 0; i < 30; i++) {
				const t = tirerFractionGrandeur(palier, r);
				const [a, ...autres] = [1, 4, 7, 8].map((g) =>
					JSON.stringify(withSeed(g, () => exerciceFractionGrandeur(t))),
				);
				for (const x of autres) expect(x, JSON.stringify(t)).toBe(a);
			}
		},
	);

	it.each([P1, P2])('%s : même graine, même item (la fiche et son corrigé coïncident)', (id) => {
		const tirer = () => withSeed(42, () => JSON.stringify(genLessonItem(lecon(id), 'cm1')));
		expect(tirer()).toBe(tirer());
	});

	it('r aux bornes de [0, 1) : le tirage reste valide et l’exercice relit le tirage', () => {
		const ecarts: string[] = [];
		for (const palier of [1, 2] as const) {
			for (const v of [0, 1 - Number.EPSILON]) {
				for (const graine of [1, 2, 3]) {
					const t = tirerFractionGrandeur(palier, rExtreme(v, graine));
					const ex = enText('tirage', exerciceFractionGrandeur(t));
					ecarts.push(...ecartsItem(palier === 1 ? P1 : P2, ex, palier));
					const lu = lireEnonce(ex.question);
					if (lu.num !== t.num || lu.den !== t.den || lu.quantite !== t.quantite)
						ecarts.push(`énoncé « ${ex.question} » ≠ tirage ${JSON.stringify(t)}`);
				}
			}
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Séance partagée : la correction voyage dans le lien
   ============================================================ */

function enJson(x: unknown): unknown {
	return JSON.parse(JSON.stringify(x));
}

describe('séance partagée', () => {
	it.each([P1, P2])(
		'%s : des exercices tirés, correction comprise, reviennent identiques du lien',
		async (id) => {
			for (const graine of [1, 2, 3]) {
				const exercices = withSeed(graine, () => tirerExercices(lecon(id), 8, 'cm1'));
				expect(exercices.some((x) => x.type === 'text' && x.correction !== undefined)).toBe(true);
				const envoi: Envoi = {
					id: 'AAAAAAAAAAAA',
					libelle: "Fraction d'une grandeur",
					nature: 'lecon',
					niveau: 'cm1',
					blocs: [{ lecon: id, exercices }],
				};
				const attendu = enJson(envoi);
				const decodage = await decoderEnvoi(await encoderEnvoi(envoi));
				expect(decodage.ok).toBe(true);
				if (decodage.ok) expect(enJson(decodage.valeur)).toEqual(attendu);
			}
		},
	);
});

/* ============================================================
   Remontées des relectures (#758, avant correction) : langue, étayage, corrections.
   ============================================================ */

/** Fractions écrites en mots dans un texte (« un quart », « trois quarts », « la moitié »),
 *  relues par le lecteur du test. */
function fractionsEnMots(texte: string): [number, number][] {
	const nums = Object.keys(NUMERATEURS).join('|');
	const dens = Object.keys(DENOMINATEURS)
		.flatMap((d) => (d === 'tiers' ? [d] : [`${d}s`, d]))
		.join('|');
	const motif = new RegExp(`\\b(?:la moitié|(?:${nums}) (?:${dens}))(?![A-Za-zÀ-ÿ])`, 'gi');
	return [...texte.matchAll(motif)]
		.map((m) => lireFractionEnMots(m[0].toLowerCase()))
		.filter((f): f is [number, number] => f !== null);
}

describe('remontées des relectures', () => {
	it('relecture langue : la consigne du palier 2 nomme la valeur cherchée, sans « le nombre de parts demandé » (il est donné)', () => {
		const consigne = consignePourNiveau(lecon(P2).exerciseType, 'cm1') ?? '';
		expect(consigne).toMatch(/valeur d['’]une part/i);
		expect(consigne).not.toMatch(/nombre de parts demandé/i);
	});

	it.each([P1, P2])(
		'relecture : l’étayage de %s qui parle du nombre du bas ou du haut montre la fraction en notation',
		(id) => {
			const entrees = lecon(id).etayage ?? [];
			expect(entrees.length, 'leçon sans étayage').toBeGreaterThan(0);
			const ecarts: string[] = [];
			for (const { contenu } of entrees) {
				const texte = [contenu.regle ?? '', ...(contenu.etapes ?? [])].join(' ');
				if (!/nombre du (bas|haut)/i.test(texte)) continue;
				// Sans notation affichée, « le nombre du bas » ne désigne rien : l'exemple
				// « un quart de 20 € » n'a ni haut ni bas.
				if (!/\d+\/\d+/.test(texte)) ecarts.push(`aucune fraction en notation : « ${texte} »`);
				for (const [n, d] of fractionsEnMots(texte))
					if (!texte.includes(`${n}/${d}`))
						ecarts.push(`« ${fractionEnMots(n, d)} » sans « ${n}/${d} » : « ${texte} »`);
			}
			expect(ecarts).toEqual([]);
		},
	);

	it('relecture : la correction générale du palier 1 décrit l’action (« Prendre un quart (1/4) de… ») et dit qu’on garde une part', () => {
		const ecarts: string[] = [];
		for (const ex of echantillon(P1)) {
			const { num, den } = lireEnonce(ex.question);
			const texte = ex.correction?.generale ?? '';
			if (!new RegExp(`\\bprendre ${fractionEnMots(num, den)}(?![A-Za-zÀ-ÿ])`, 'i').test(texte))
				ecarts.push(`l'action « prendre ${fractionEnMots(num, den)} » manque : « ${texte} »`);
			if (!/c['’]est partager/i.test(texte))
				ecarts.push(`« c'est partager » manque : « ${texte} »`);
			if (!/\bgard(?:e|er|ant|ons)\b[^.]*\bune\b/i.test(texte))
				ecarts.push(`ne dit pas qu'on garde une part : « ${texte} »`);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('relecture : « N fois plus » dit toujours plus que quoi (« 3 fois plus qu’un quart »), dans toute correction', () => {
		const ecarts: string[] = [];
		let occurrences = 0;
		for (const id of [P1, P2]) {
			for (const ex of echantillon(id)) {
				const textes = [
					ex.correction?.generale ?? '',
					...(ex.correction?.ciblees ?? []).map((c) => c.texte),
				];
				for (const texte of textes)
					for (const m of texte.matchAll(/fois plus\b(.{0,12})/g)) {
						occurrences++;
						if (!/^\s+qu(?:e\b|['’])/.test(m[1]))
							ecarts.push(`« fois plus » sans comparé : « ${texte} »`);
					}
			}
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s) sur ${occurrences}`).toEqual([]);
	});
});
