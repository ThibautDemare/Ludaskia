/* ============================================================
   #824 — Leçon CM1 « Estimer une somme ou une différence »
   (`math-estimer-somme-difference`, src/data/maths/estimer-somme-difference.ts).

   Tests écrits AVANT l'implémentation, par un auteur distinct de celui du code. Les
   attendus viennent des critères gelés de l'issue et des deux commentaires datés du
   29/12/2026 (lectures du pédagogue, explication rectifiée, bornes par opération,
   écriture sans espace sous 10 000, place après `math-soustraire-9-19-29`), jamais
   d'une formule interne :
   - l'arrondi est recalculé ici (`arrondiAuRangDeTete`, en entiers, la moitié vers le
     haut), sans passer par `arrondiChiffreSignificatif` ;
   - chaque exercice tiré est relu DEPUIS SON ÉNONCÉ (« 6182 + 315, c'est environ… ») :
     ce que l'enfant voit est ce qui est vérifié, quelle que soit la forme interne.

   Les QUATRE propositions d'un item (commentaire « Lecture révisée : quatre
   propositions » du 29/12) : la bonne (arrondi de chaque nombre à son rang de tête,
   puis l'opération), l'autre opération sur les mêmes arrondis, le « mauvais rang » (le
   petit nombre arrondi puis lu au rang du grand : 6182 + 315 → 6000 + 3000 = 9000) et le
   « mauvais sens » (le grand nombre arrondi au millier de l'autre côté, le petit arrondi
   normalement : 6182 + 315 → 7000 + 300 = 7300 ; 7819 − 392 → 7000 − 400 = 6600). Avec
   trois, la leçon se réussissait sans arrondir : écarter le millier rond, puis prendre
   le plus grand pour une somme, le plus petit pour une différence.

   Relectures retenues le 29/12 (G1 à G4) : quatre propositions et test anti-heuristique,
   bornes verrouillées aux frontières, étayage qui annonce son exemple, consigne
   d'estimation gardée sur la fiche et le bilan imprimés.

   Les critères 2 (journal) et 3 (fiche imprimée) se jouent en e2e et au rendu imprimé ;
   on n'en garde ici que la partie logique : l'item de fiche (`genLessonItem`) porte la
   bonne réponse, et la même graine redonne les mêmes items (fiche = corrigé).
   Les invariants STRUCTURELS communs à toute leçon (generate ne lève pas, round-trip,
   QCM bien formé) sont déjà éprouvés par `catalogue-invariants.test.ts`.

   Le critère 8 (`math-ordre-grandeur-produit` ne change pas) est tenu par une empreinte
   relevée sur 4f5e266 (= origin/main du 29/12/2026), avant toute ligne de #824.
   ============================================================ */
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
	ESTIMER_SOMME_DIFFERENCE_LESSONS,
	enonceEstimation,
	estAdmissible,
	exerciceEstimation,
	explicationEstimation,
	propositionsEstimation,
	resultatExact,
	tirerItemEstimation,
} from '../src/data/maths/estimer-somme-difference';
import type { ItemEstimation } from '../src/data/maths/estimer-somme-difference';
import {
	genLessonItem,
	getLessonById,
	getLessonsByCategory,
	type LessonDef,
} from '../src/core/catalog';
import { etayagePour } from '../src/core/etayage';
import { consignePourNiveau, type Exercise, type GenerateOpts } from '../src/core/exercise';
import { checkItemAnswer } from '../src/core/items';
import { buildPrintableDOM, type PrintScope } from '../src/core/lessons';
import { withSeed } from '../src/core/utils';
import { ORDRE_LECONS, PREREQUIS } from '../src/data/ordre-pedagogique';
import {
	construireBanqueOrdreGrandeur,
	type ItemOrdreGrandeur,
} from '../src/data/maths/ordre-grandeur';

const ID = 'math-estimer-somme-difference';
const OG = 'math-ordre-grandeur-produit';

type Op = '+' | '-';
type Qcm = Extract<Exercise, { type: 'qcm' }>;

function qcm(ex: Exercise): Qcm {
	if (ex.type !== 'qcm') throw new Error(`attendu un QCM, reçu « ${ex.type} »`);
	return ex;
}

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	expect(l, `leçon ${id} absente du catalogue`).toBeDefined();
	return l!;
}

/* ---------- Références indépendantes (premiers principes) ---------- */

/** Générateur pseudo-aléatoire du TEST (xorshift32), distinct de celui de l'appli : il
    sert de `r` injecté, pour des tirages reproductibles. */
function prng(graine: number): () => number {
	let s = graine >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s >>>= 0;
		s ^= s >>> 17;
		s ^= s << 5;
		s >>>= 0;
		return s / 4294967296;
	};
}

/** Rang de tête : la plus grande puissance de 10 ≤ n (millier pour 4 chiffres, centaine
    pour 3). */
function rangDeTete(n: number): number {
	let p = 1;
	while (p * 10 <= n) p *= 10;
	return p;
}

/** Arrondi au rang de tête, la moitié vers le haut (7819 → 8000, 392 → 400, 6182 → 6000).
    En entiers, pour qu'aucun flottant ne décide d'un arrondi. */
function arrondiAuRangDeTete(n: number): number {
	const p = rangDeTete(n);
	const reste = n % p;
	return n - reste + (2 * reste >= p ? p : 0);
}

/** Arrondi au millier (pour le piège « petit nombre arrondi au millier »). */
function arrondiAuMillier(n: number): number {
	const reste = n % 1000;
	return n - reste + (2 * reste >= 1000 ? 1000 : 0);
}

const applique = (x: number, op: Op, y: number): number => (op === '+' ? x + y : x - y);
const autreOp = (op: Op): Op => (op === '+' ? '-' : '+');
const nbChiffres = (n: number): number => String(Math.abs(n)).length;
/** Le nombre `n` en entier, pas comme morceau d'un autre (« 400 » n'est pas dans « 4000 »). */
const nombreSeul = (n: number): RegExp => new RegExp(`(?<!\\d)${n}(?!\\d)`);

/** Lit l'énoncé : deux nombres en chiffres, sans séparateur (commentaire du 29/12), et le
    signe. */
function lireEnonce(question: string): { a: number; op: Op; b: number } {
	const m = /^(\d+)\s([+\-\u2212])\s(\d+)(?!\d)/.exec(question);
	if (!m) throw new Error(`énoncé illisible : « ${question} »`);
	return { a: Number(m[1]), op: m[2] === '+' ? '+' : '-', b: Number(m[3]) };
}

interface Analyse {
	a: number; // premier nombre écrit
	b: number; // second nombre écrit
	op: Op;
	grand: number;
	petit: number;
	exact: number;
	aGrand: number;
	aPetit: number;
	bonne: number;
	autreOperation: number;
	mauvaisRang: number;
	mauvaisSens: number;
}

/** Tout ce qu'un item doit proposer, recalculé depuis l'énoncé seul. */
function analyser(question: string): Analyse {
	const { a, op, b } = lireEnonce(question);
	const grand = Math.max(a, b);
	const petit = Math.min(a, b);
	const aGrand = arrondiAuRangDeTete(grand);
	const aPetit = arrondiAuRangDeTete(petit);
	// Le grand nombre arrondi au millier de l'AUTRE côté : 6182 → 7000 (au lieu de 6000),
	// 7819 → 7000 (au lieu de 8000). C'est l'erreur de qui « garde le premier chiffre ».
	const grandMauvaisSens = aGrand <= grand ? aGrand + 1000 : aGrand - 1000;
	return {
		a,
		b,
		op,
		grand,
		petit,
		exact: applique(a, op, b),
		aGrand,
		aPetit,
		bonne: applique(aGrand, op, aPetit),
		autreOperation: applique(aGrand, autreOp(op), aPetit),
		// Le petit nombre arrondi, lu au rang du grand : 315 → 300 → « 3 milliers ».
		mauvaisRang: applique(aGrand, op, aPetit * 10),
		mauvaisSens: applique(grandMauvaisSens, op, aPetit),
	};
}

/* ---------- Vérifications par critère, sur un exercice ---------- */

function verifierCritere4(ex: Qcm, ctx: string): Analyse {
	const x = analyser(ex.question);
	// Un nombre de 4 chiffres et un de 3 (critère 4 lu avec 5 et 6, commentaire du 29/12).
	expect([nbChiffres(x.a), nbChiffres(x.b)].sort(), ctx).toEqual([3, 4]);
	// Différence : le grand nombre d'abord (jamais de résultat négatif à estimer).
	if (x.op === '-') expect(x.a, `${ctx} : différence, grand d'abord`).toBe(x.grand);
	return x;
}

function verifierFormePropositions(ex: Qcm, ctx: string): void {
	expect(ex.choices, ctx).toHaveLength(4);
	expect(new Set(ex.choices).size, `${ctx} : propositions distinctes`).toBe(4);
	// Même nombre de chiffres pour toutes : 4, sans signe ni séparateur (ni négative, ni
	// à 5 chiffres, ni « 6 300 »).
	for (const c of ex.choices) expect(c, `${ctx} : « ${c} »`).toMatch(/^[1-9]\d{3}$/);
	expect(ex.choices, `${ctx} : la réponse est une des propositions`).toContain(ex.answer);
}

function verifierBonne(ex: Qcm, x: Analyse, ctx: string): void {
	expect(ex.answer, `${ctx} : arrondi de chacun à son rang de tête`).toBe(String(x.bonne));
	const ecartBonne = Math.abs(x.exact - x.bonne);
	for (const c of ex.choices) {
		if (c === ex.answer) continue;
		expect(
			Math.abs(x.exact - Number(c)),
			`${ctx} : « ${c} » doit être strictement plus loin de ${x.exact} que ${x.bonne}`,
		).toBeGreaterThan(ecartBonne);
	}
}

function verifierDistracteurs(ex: Qcm, x: Analyse, ctx: string): void {
	expect(
		new Set(ex.choices),
		`${ctx} : bonne, autre opération, mauvais rang, mauvais sens`,
	).toEqual(new Set([x.bonne, x.autreOperation, x.mauvaisRang, x.mauvaisSens].map(String)));
	// Jamais le petit arrondi au millier (4278 + 615 → 5000, plus proche que la bonne).
	// Impliqué par l'égalité ci-dessus ; gardé pour que l'échec nomme ce piège.
	const petitAuMillier = applique(x.aGrand, x.op, arrondiAuMillier(x.petit));
	expect(ex.choices, `${ctx} : petit arrondi au millier proposé`).not.toContain(
		String(petitAuMillier),
	);
}

function verifierExactAbsent(ex: Qcm, x: Analyse, ctx: string): void {
	expect(ex.choices.map(Number), `${ctx} : résultat exact ${x.exact} proposé`).not.toContain(
		x.exact,
	);
}

/** Explication rectifiée (commentaire du 29/12) : « On arrondit 7819 au millier : 8000. On arrondit
    392 à la centaine : 400. Puis 8000 − 400 = 7600. » On vérifie les morceaux calculés,
    pas la phrase au caractère près. */
function verifierExplication(expl: string | undefined, x: Analyse, ctx: string): void {
	expect(expl, `${ctx} : explication présente`).toBeTruthy();
	const texte = expl ?? '';
	expect(texte, ctx).not.toMatch(/premier chiffre/i);
	expect(texte, ctx).not.toMatch(/rang de t[eê]te/i);
	const phrases = texte.split(/(?<=\.)\s+/);
	// Chaque nombre s'arrondit à SON rang : le grand au millier, le petit à la centaine.
	const surLeGrand = phrases.filter((p) => nombreSeul(x.grand).test(p));
	expect(surLeGrand.length, `${ctx} : phrase sur ${x.grand}`).toBeGreaterThan(0);
	for (const p of surLeGrand) {
		expect(p, ctx).toMatch(/millier/);
		expect(p, ctx).not.toMatch(/centaine/);
		expect(p, ctx).toMatch(nombreSeul(x.aGrand));
	}
	const surLePetit = phrases.filter((p) => nombreSeul(x.petit).test(p));
	expect(surLePetit.length, `${ctx} : phrase sur ${x.petit}`).toBeGreaterThan(0);
	for (const p of surLePetit) {
		expect(p, ctx).toMatch(/centaine/);
		expect(p, ctx).not.toMatch(/millier/);
		expect(p, ctx).toMatch(nombreSeul(x.aPetit));
	}
	// Le calcul sur les arrondis, et son résultat : la bonne réponse.
	const signe = x.op === '+' ? '\\+' : '[\\-\\u2212]';
	const calcul = (g: number, d: number): RegExp =>
		new RegExp(`(?<!\\d)${g}\\s*${signe}\\s*${d}\\s*=\\s*${x.bonne}(?!\\d)`);
	const ok =
		calcul(x.aGrand, x.aPetit).test(texte) ||
		(x.op === '+' && calcul(x.aPetit, x.aGrand).test(texte));
	expect(
		ok,
		`${ctx} : calcul ${x.aGrand} ${x.op} ${x.aPetit} = ${x.bonne} absent de « ${texte} »`,
	).toBe(true);
}

function verifierTout(ex: Qcm, ctx: string): Analyse {
	const x = verifierCritere4(ex, ctx);
	verifierFormePropositions(ex, ctx);
	verifierBonne(ex, x, ctx);
	verifierDistracteurs(ex, x, ctx);
	verifierExactAbsent(ex, x, ctx);
	verifierExplication(ex.explication, x, ctx);
	return x;
}

/* ---------- Échantillons (calculés une fois, à la demande) ---------- */

const N_R = 3000;
const N_CATALOGUE = 400;

interface Tirage {
	ctx: string;
	ex: Qcm;
	item?: ItemEstimation;
}

let cacheR: Tirage[] | null = null;
/** Tirages par l'API pure, `r` injecté (une seule suite pour l'item et le mélange). */
function echantillonR(): Tirage[] {
	if (!cacheR) {
		const r = prng(824);
		cacheR = Array.from({ length: N_R }, (_, i) => {
			const item = tirerItemEstimation(r);
			return { ctx: `r#${i}`, item, ex: exerciceEstimation(item, r) };
		});
	}
	return cacheR;
}

let cacheCatalogue: Tirage[] | null = null;
/** Tirages par la leçon du catalogue, sous graine : ce que l'écran et la fiche reçoivent. */
function echantillonCatalogue(): Tirage[] {
	if (!cacheCatalogue) {
		const l = lecon(ID);
		cacheCatalogue = Array.from({ length: N_CATALOGUE }, (_, g) => ({
			ctx: `graine ${g}`,
			ex: qcm(withSeed(g, () => l.exerciseType.generate({ level: 'cm1' }))),
		}));
	}
	return cacheCatalogue;
}

const tousLesTirages = (): Tirage[] => [...echantillonR(), ...echantillonCatalogue()];

/* =====================================================================
   Critère 1 — la leçon au catalogue CM1 de sa catégorie
   ===================================================================== */

describe('#824 critère 1 : la leçon au catalogue CM1, en calcul mental', () => {
	it('critère 1 : leçon de maths CM1, catégorie calcul mental, absente du CE2', () => {
		const l = lecon(ID);
		expect(l.subject).toBe('math');
		expect(l.category).toBe('math-calcul-mental');
		expect(l.levels).toEqual(['cm1']);
		expect(getLessonsByCategory('math-calcul-mental', 'cm1').map((x) => x.id)).toContain(ID);
		expect(getLessonsByCategory('math-calcul-mental', 'ce2').map((x) => x.id)).not.toContain(ID);
		expect(ESTIMER_SOMME_DIFFERENCE_LESSONS.map((x) => x.id)).toEqual([ID]);
	});

	it('critère 1 (place, 29/12) : juste après « soustraire 9, 19, 29 », avant l’ordre de grandeur d’un produit', () => {
		const ordre = ORDRE_LECONS.math.cm1 ?? [];
		expect(ordre.filter((id) => id === ID)).toHaveLength(1);
		const i = ordre.indexOf(ID);
		expect(ordre[i - 1]).toBe('math-soustraire-9-19-29');
		expect(i).toBeLessThan(ordre.indexOf(OG));
	});

	it('lecture du 29/12 : la consigne demande d’estimer sans calculer exactement, en QCM', () => {
		const l = lecon(ID);
		const consigne = consignePourNiveau(l.exerciseType, 'cm1') ?? '';
		expect(consigne).toMatch(/^Estime/);
		expect(consigne).toMatch(/sans le calculer exactement/);
		expect(withSeed(1, () => l.exerciseType.generate({ level: 'cm1' })).type).toBe('qcm');
	});
});

/* =====================================================================
   Fonctions pures, sur les exemples du cadrage (attendus calculés à la main)
   ===================================================================== */

const SOMME: ItemEstimation = { grand: 6182, petit: 315, op: '+', petitDabord: false };
const SOMME_PETIT_DABORD: ItemEstimation = { ...SOMME, petitDabord: true };
const DIFFERENCE: ItemEstimation = { grand: 7819, petit: 392, op: '-', petitDabord: false };
// Somme où les deux nombres s'arrondissent au-dessus : 3000 + 400.
const SOMME_PAR_EXCES: ItemEstimation = { grand: 2870, petit: 365, op: '+', petitDabord: false };

describe('#824 fonctions pures : exemples du cadrage', () => {
	it('resultatExact et propositionsEstimation (bonne, autre opération, mauvais rang, mauvais sens)', () => {
		expect(resultatExact(SOMME)).toBe(6497);
		expect(resultatExact(SOMME_PETIT_DABORD)).toBe(6497);
		expect(resultatExact(DIFFERENCE)).toBe(7427);
		expect(resultatExact(SOMME_PAR_EXCES)).toBe(3235);
		// 6000 + 300 ; 6000 − 300 ; 6000 + 3000 ; 6182 arrondi au-dessus, 7000 + 300.
		expect(propositionsEstimation(SOMME)).toEqual({
			bonne: 6300,
			autreOperation: 5700,
			mauvaisRang: 9000,
			mauvaisSens: 7300,
		});
		expect(propositionsEstimation(SOMME_PETIT_DABORD)).toEqual({
			bonne: 6300,
			autreOperation: 5700,
			mauvaisRang: 9000,
			mauvaisSens: 7300,
		});
		// 8000 − 400 ; 8000 + 400 ; 8000 − 4000 ; 7819 arrondi au-dessous (son premier
		// chiffre), 7000 − 400. 7819 s'arrondit AU-DESSUS : 8000.
		expect(propositionsEstimation(DIFFERENCE)).toEqual({
			bonne: 7600,
			autreOperation: 8400,
			mauvaisRang: 4000,
			mauvaisSens: 6600,
		});
		// 3000 + 400 ; 3000 − 400 ; 3000 + 4000 ; 2870 arrondi au-dessous, 2000 + 400.
		expect(propositionsEstimation(SOMME_PAR_EXCES)).toEqual({
			bonne: 3400,
			autreOperation: 2600,
			mauvaisRang: 7000,
			mauvaisSens: 2400,
		});
	});

	/* Frontières admises des bornes verrouillées (G2) : reste du grand 200 et 800, reste du
	   petit 40 et 60, centaines du petit C = 3 (déjà dans SOMME). Chacun tient tous les
	   critères à quatre propositions (vérifié à la main dans le commentaire). */
	const FRONTIERES_ADMISES: { nom: string; item: ItemEstimation }[] = [
		{
			// 6300 ; exact 6515 (215) ; 5700 (815) ; 9000 ; 7300 (785).
			nom: 'reste du grand 200 (6200 + 315)',
			item: { grand: 6200, petit: 315, op: '+', petitDabord: false },
		},
		{
			// 6300 ; exact 6115 (185) ; 5700 (415) ; 9000 ; 5300 (815).
			nom: 'reste du grand 800 (5800 + 315)',
			item: { grand: 5800, petit: 315, op: '+', petitDabord: false },
		},
		{
			// 7600 ; exact 7408 (192) ; 8400 (992) ; 4000 ; 6600 (808).
			nom: 'reste du grand 800, différence (7800 − 392)',
			item: { grand: 7800, petit: 392, op: '-', petitDabord: false },
		},
		{
			// 6300 ; exact 6522 (222) ; 5700 (822) ; 9000 ; 7300 (778).
			nom: 'reste du petit 40 (6182 + 340)',
			item: { grand: 6182, petit: 340, op: '+', petitDabord: false },
		},
		{
			// 4400 ; exact 4542 (142) ; 3600 (942) ; 8000 ; 5400 (858).
			nom: 'reste du petit 60 (4182 + 360)',
			item: { grand: 4182, petit: 360, op: '+', petitDabord: false },
		},
	];

	it('estAdmissible accepte les exemples du cadrage, la somme dans les deux ordres', () => {
		for (const item of [SOMME, SOMME_PETIT_DABORD, DIFFERENCE, SOMME_PAR_EXCES])
			expect(estAdmissible(item), JSON.stringify(item)).toBe(true);
	});

	it.each(FRONTIERES_ADMISES)('G2 : estAdmissible accepte la frontière — $nom', ({ item }) => {
		expect(estAdmissible(item)).toBe(true);
	});

	/* Chaque cas viole UNE exigence, et une seule (vérifié à la main dans le commentaire). */
	const CAS_REFUSES: { nom: string; item: ItemEstimation }[] = [
		{
			// 5030 + 270 = 5300 = 5000 + 300 ; le reste tient (4700, 8000).
			nom: 'critère 7 : somme dont le résultat exact est la bonne réponse',
			item: { grand: 5030, petit: 270, op: '+', petitDabord: false },
		},
		{
			// 4970 − 270 = 4700 = 5000 − 300 ; le reste tient (5300, 2000).
			nom: 'critère 7 : différence dont le résultat exact est la bonne réponse',
			item: { grand: 4970, petit: 270, op: '-', petitDabord: false },
		},
		{
			// 4000 + 6000 = 10000 : 5 chiffres (exemple du 29/12 ; bonne 4600, exact 4893).
			nom: 'critère 5 : mauvais rang à 5 chiffres (4278 + 615)',
			item: { grand: 4278, petit: 615, op: '+', petitDabord: false },
		},
		{
			// 2000 − 9000 < 0 ; bonne 1100, autre 2900, exact 1220.
			nom: 'critère 5 : mauvais rang négatif (2100 − 880)',
			item: { grand: 2100, petit: 880, op: '-', petitDabord: false },
		},
		{
			// 1000 − 300 = 700 : 3 chiffres ; bonne 1300, mauvais rang 4000, exact 1470.
			nom: 'critère 5 : autre opération à 3 chiffres (1150 + 320)',
			item: { grand: 1150, petit: 320, op: '+', petitDabord: false },
		},
		{
			// Bonne 6000 − 300 = 5700, exact 6140 : l'autre opération (6300) est à 160, la bonne à 440.
			nom: 'critère 5 : l’arrondi n’est pas le plus proche du résultat exact (6480 − 340)',
			item: { grand: 6480, petit: 340, op: '-', petitDabord: false },
		},
		{
			// Exact 6000, pile entre 6300 (bonne) et 5700 (autre opération) : pas STRICTEMENT la plus proche.
			nom: 'critère 5 : égalité de distance entre la bonne et l’autre opération (5700 + 300)',
			item: { grand: 5700, petit: 300, op: '+', petitDabord: false },
		},
		{
			nom: 'lecture du 29/12 : différence écrite petit nombre d’abord',
			item: { ...DIFFERENCE, petitDabord: true },
		},
		/* G1 : le mauvais sens tombe sur l'autre opération quand le petit s'arrondit à
		   5 centaines (2 × 500 = 1000). Tout le reste tient : seule la règle « quatre
		   propositions distinctes » écarte ces items. */
		{
			// 7000 − 500 = 6500 ; autre 7500 ; mauvais sens 8000 − 500 = 7500 ; exact 6580.
			nom: 'G1 : mauvais sens égal à l’autre opération, différence (7100 − 520)',
			item: { grand: 7100, petit: 520, op: '-', petitDabord: false },
		},
		{
			// 3000 + 500 = 3500 ; autre 2500 ; mauvais sens 2000 + 500 = 2500 ; exact 3370.
			nom: 'G1 : mauvais sens égal à l’autre opération, somme (2850 + 520)',
			item: { grand: 2850, petit: 520, op: '+', petitDabord: false },
		},
		/* G2 : bornes verrouillées. Chaque cas sort d'UNE borne et tient tous les critères
		   à quatre propositions : seule la borne l'écarte. */
		{
			// C = 2 : 6200 ; exact 6215 (15) ; 5800 (415) ; 8000 ; 7200 (1015).
			nom: 'G2 : petit arrondi à 2 centaines (6010 + 205)',
			item: { grand: 6010, petit: 205, op: '+', petitDabord: false },
		},
		{
			// 6300 ; exact 6516 (216) ; 5700 (816) ; 9000 ; 7300 (784).
			nom: 'G2 : reste du grand 201 (6201 + 315)',
			item: { grand: 6201, petit: 315, op: '+', petitDabord: false },
		},
		{
			// 6600 ; exact 6809 (209) ; 7400 (591) ; 3000 ; 7600 (791).
			nom: 'G2 : reste du grand 201, différence (7201 − 392)',
			item: { grand: 7201, petit: 392, op: '-', petitDabord: false },
		},
		{
			// 6300 ; exact 6114 (186) ; 5700 (414) ; 9000 ; 5300 (814).
			nom: 'G2 : reste du grand 799 (5799 + 315)',
			item: { grand: 5799, petit: 315, op: '+', petitDabord: false },
		},
		{
			// 6300 ; exact 6523 (223) ; 5700 (823) ; 9000 ; 7300 (777).
			nom: 'G2 : reste du petit 41 (6182 + 341)',
			item: { grand: 6182, petit: 341, op: '+', petitDabord: false },
		},
		{
			// 4400 ; exact 4541 (141) ; 3600 (941) ; 8000 ; 5400 (859).
			nom: 'G2 : reste du petit 59 (4182 + 359)',
			item: { grand: 4182, petit: 359, op: '+', petitDabord: false },
		},
		{
			// 6300 ; exact 6315 (15) ; 5700 (615) ; 9000 ; 7300 (985).
			nom: 'G2 : reste du grand 0 (6000 + 315)',
			item: { grand: 6000, petit: 315, op: '+', petitDabord: false },
		},
		{
			// 6300 ; exact 6482 (182) ; 5700 (782) ; 9000 ; 7300 (818).
			nom: 'G2 : reste du petit 0 (6182 + 300)',
			item: { grand: 6182, petit: 300, op: '+', petitDabord: false },
		},
	];
	it.each(CAS_REFUSES)('estAdmissible refuse — $nom', ({ item }) => {
		expect(estAdmissible(item)).toBe(false);
	});

	it('enonceEstimation : les deux nombres sans espace, dans l’ordre voulu, « c’est environ »', () => {
		expect(lireEnonce(enonceEstimation(SOMME))).toEqual({ a: 6182, op: '+', b: 315 });
		expect(lireEnonce(enonceEstimation(SOMME_PETIT_DABORD))).toEqual({ a: 315, op: '+', b: 6182 });
		expect(lireEnonce(enonceEstimation(DIFFERENCE))).toEqual({ a: 7819, op: '-', b: 392 });
		for (const item of [SOMME, SOMME_PETIT_DABORD, DIFFERENCE]) {
			const q = enonceEstimation(item);
			expect(q).toMatch(/c['\u2019]est environ/);
			// Commentaire du 29/12 : pas de séparateur de milliers sous 10 000 (« 6182 »).
			expect(q).not.toMatch(/\d[\s\u00a0\u202f]\d/);
		}
	});

	it('explicationEstimation (commentaire du 29/12) : chaque nombre arrondi à son rang, puis le calcul', () => {
		for (const item of [SOMME, SOMME_PETIT_DABORD, DIFFERENCE, SOMME_PAR_EXCES]) {
			const x = analyser(enonceEstimation(item));
			verifierExplication(explicationEstimation(item), x, JSON.stringify(item));
		}
		// L'exemple rectifié : 7819 s'arrondit AU-DESSUS, à 8000 (son premier chiffre est 7).
		expect(explicationEstimation(DIFFERENCE)).toMatch(/8000\s*[-\u2212]\s*400\s*=\s*7600/);
	});

	it('exerciceEstimation : QCM des quatre propositions, réponse « 6300 », tout critère tenu', () => {
		const ex = exerciceEstimation(SOMME, prng(1));
		expect(ex.type).toBe('qcm');
		expect(ex.answer).toBe('6300');
		expect(new Set(ex.choices)).toEqual(new Set(['6300', '5700', '9000', '7300']));
		verifierTout(ex, '6182 + 315');
		const exD = exerciceEstimation(DIFFERENCE, prng(2));
		expect(exD.answer).toBe('7600');
		expect(new Set(exD.choices)).toEqual(new Set(['7600', '8400', '4000', '6600']));
		verifierTout(exD, '7819 − 392');
		const exE = exerciceEstimation(SOMME_PAR_EXCES, prng(3));
		expect(exE.answer).toBe('3400');
		expect(new Set(exE.choices)).toEqual(new Set(['3400', '2600', '7000', '2400']));
		verifierTout(exE, '2870 + 365');
	});
});

/* =====================================================================
   Critères 4 à 7 — sur un large échantillon
   ===================================================================== */

describe(`#824 critères 4 à 7 : ${N_R} tirages à r injecté + ${N_CATALOGUE} tirages de la leçon sous graine`, () => {
	it('critère 4 : un nombre à 4 chiffres et un à 3, + ou −, le grand d’abord pour une différence', () => {
		for (const { ctx, ex } of tousLesTirages()) verifierCritere4(ex, ctx);
		// L'item renvoyé dit la même chose que l'énoncé affiché.
		for (const { ctx, ex, item } of echantillonR()) {
			const x = lireEnonce(ex.question);
			const t = item!;
			expect(x.op, ctx).toBe(t.op);
			if (t.op === '-') expect(t.petitDabord, ctx).toBe(false);
			expect([x.a, x.b], ctx).toEqual(t.petitDabord ? [t.petit, t.grand] : [t.grand, t.petit]);
		}
	});

	it('critères 5 et 7 : quatre propositions distinctes, toutes à 4 chiffres (ni négative, ni 5 chiffres)', () => {
		for (const { ctx, ex } of tousLesTirages()) verifierFormePropositions(ex, ctx);
	});

	it('critère 5 : la réponse est l’arrondi de chacun à son rang de tête ET strictement la plus proche du résultat exact', () => {
		for (const { ctx, ex } of tousLesTirages()) verifierBonne(ex, analyser(ex.question), ctx);
	});

	it('critère 6 et G1 : les trois autres sont l’autre opération, le mauvais rang et le mauvais sens, jamais le petit arrondi au millier', () => {
		for (const { ctx, ex } of tousLesTirages())
			verifierDistracteurs(ex, analyser(ex.question), ctx);
	});

	it('critère 7 : le résultat exact n’est jamais proposé', () => {
		for (const { ctx, ex } of tousLesTirages()) verifierExactAbsent(ex, analyser(ex.question), ctx);
	});

	it('lecture du 29/12 : l’explication de chaque item arrondit au millier et à la centaine, sans « premier chiffre »', () => {
		for (const { ctx, ex } of tousLesTirages())
			verifierExplication(ex.explication, analyser(ex.question), ctx);
	});

	it('couverture : deux opérations, deux ordres pour la somme, arrondis au-dessus et au-dessous, réponse à toute place', () => {
		const ech = echantillonR();
		const lus = ech.map(({ ex }) => analyser(ex.question));
		const sommes = lus.filter((x) => x.op === '+');
		const differences = lus.filter((x) => x.op === '-');
		expect(sommes.length).toBeGreaterThanOrEqual(0.2 * N_R);
		expect(differences.length).toBeGreaterThanOrEqual(0.2 * N_R);
		// Somme : les deux ordres (lecture du 29/12).
		const petitDabord = sommes.filter((x) => x.a === x.petit).length;
		expect(petitDabord).toBeGreaterThanOrEqual(0.2 * sommes.length);
		expect(sommes.length - petitDabord).toBeGreaterThanOrEqual(0.2 * sommes.length);
		// Un arrondi qui ne serait jamais « au-dessus » se confondrait avec garder le premier
		// chiffre : l'explication rectifiée (7819 → 8000) n'aurait plus d'objet.
		const part = (pred: (x: Analyse) => boolean): number => lus.filter(pred).length / N_R;
		expect(part((x) => x.aGrand > x.grand)).toBeGreaterThanOrEqual(0.1);
		expect(part((x) => x.aGrand < x.grand)).toBeGreaterThanOrEqual(0.1);
		expect(part((x) => x.aPetit > x.petit)).toBeGreaterThanOrEqual(0.1);
		expect(part((x) => x.aPetit < x.petit)).toBeGreaterThanOrEqual(0.1);
		// Variété : pas un repli figé sur un même item.
		expect(new Set(ech.map(({ ex }) => ex.question)).size).toBeGreaterThanOrEqual(0.5 * N_R);
		// La bonne réponse n'a pas de place réservée parmi les quatre (G1).
		for (let place = 0; place < 4; place++) {
			const n = ech.filter(({ ex }) => ex.choices.indexOf(ex.answer) === place).length;
			expect(n, `réponse en position ${place}`).toBeGreaterThanOrEqual(0.15 * N_R);
		}
		// La leçon du catalogue tire, elle aussi, des sommes ET des différences, variées.
		const cat = echantillonCatalogue();
		const opsCat = new Set(cat.map(({ ex }) => lireEnonce(ex.question).op));
		expect(opsCat).toEqual(new Set(['+', '-']));
		expect(new Set(cat.map(({ ex }) => ex.question)).size).toBeGreaterThanOrEqual(
			0.5 * N_CATALOGUE,
		);
	});

	/* G1 (lecture révisée du 29/12) : l'item ne se réussit pas sans arrondir. L'heuristique
	   visée : écarter les milliers ronds, puis prendre le plus grand des choix restants pour
	   une somme, le plus petit pour une différence. Elle doit échouer sur une part notable
	   des items, pour chaque opération ; et la bonne réponse ne doit pas occuper un rang fixe
	   parmi les choix rangés. */
	it('G1 : aucune règle de position ne désigne la bonne (millier rond écarté, puis le plus grand ou le plus petit)', () => {
		const lus = tousLesTirages().map(({ ex }) => ({ ex, op: lireEnonce(ex.question).op }));
		for (const op of ['+', '-'] as const) {
			const duSigne = lus.filter((t) => t.op === op);
			expect(duSigne.length, `précondition : des items « ${op} »`).toBeGreaterThan(500);
			const echecs = duSigne.filter(({ ex }) => {
				const nonRonds = ex.choices.map(Number).filter((n) => n % 1000 !== 0);
				const choisi = op === '+' ? Math.max(...nonRonds) : Math.min(...nonRonds);
				return String(choisi) !== ex.answer;
			}).length;
			expect(
				echecs / duSigne.length,
				`l’heuristique réussit trop souvent sur « ${op} » (${echecs} échecs sur ${duSigne.length})`,
			).toBeGreaterThanOrEqual(0.25);
			const rangs = new Set(
				duSigne.map(({ ex }) =>
					ex.choices
						.map(Number)
						.sort((p, q) => p - q)
						.indexOf(Number(ex.answer)),
				),
			);
			expect(
				rangs.size,
				`rang de la bonne parmi les choix rangés, « ${op} »`,
			).toBeGreaterThanOrEqual(2);
		}
	});
});

/* =====================================================================
   Correction, déterminisme, robustesse
   ===================================================================== */

describe('#824 correction et déterminisme', () => {
	it('critère 3 (logique) : l’item de fiche porte la bonne estimation ; checkItemAnswer l’accepte et refuse les trois autres', () => {
		const l = lecon(ID);
		for (let g = 0; g < 300; g++) {
			const item = withSeed(g, () => genLessonItem(l, 'cm1'));
			const ctx = `graine ${g} : ${item.text}`;
			const x = analyser(item.text);
			expect(String(item.answer), ctx).toBe(String(x.bonne));
			expect(item.choices, ctx).toHaveLength(4);
			expect(item.choices, ctx).toContain(String(item.answer));
			expect(checkItemAnswer(item, String(item.answer)), ctx).toBe(true);
			const autres = item.choices!.filter((c) => c !== String(item.answer));
			expect(autres, ctx).toHaveLength(3);
			for (const c of autres) expect(checkItemAnswer(item, c), `${ctx} : « ${c} »`).toBe(false);
		}
	});

	it('déterminisme : même graine, mêmes items et même ordre des choix ; autre graine, autre suite', () => {
		const suite = (graine: number) => {
			const r = prng(graine);
			return Array.from({ length: 80 }, () => {
				const item = tirerItemEstimation(r);
				return { item, ex: exerciceEstimation(item, r) };
			});
		};
		expect(suite(7)).toEqual(suite(7));
		expect(suite(7)).not.toEqual(suite(8));
		// Chemin du catalogue (fiche et corrigé régénèrent sous la même graine).
		const l = lecon(ID);
		const tirer = (g: number) =>
			withSeed(g, () => [
				l.exerciseType.generate({ level: 'cm1' }),
				genLessonItem(l, 'cm1'),
				genLessonItem(l, 'cm1'),
			]);
		for (let g = 0; g < 20; g++) expect(tirer(g)).toEqual(tirer(g));
	});

	it('robustesse : un r dégénéré (toujours 0, toujours ≈ 1, toujours ½) termine sur un item valide', () => {
		for (const [nom, r] of [
			['0', () => 0],
			['0,999999', () => 0.999999],
			['0,5', () => 0.5],
		] as const) {
			const item = tirerItemEstimation(r);
			expect(estAdmissible(item), `r ≡ ${nom}`).toBe(true);
			verifierTout(exerciceEstimation(item, r), `r ≡ ${nom}`);
		}
	});
});

/* =====================================================================
   G3 — Étayage (relecture du 29/12, convention #753)
   ---------------------------------------------------------------------
   La règle dit ce qu'on cherche (un nombre PROCHE DU RÉSULTAT, pas « un résultat
   proche », qui se lit comme un autre résultat exact) ; la 1re étape annonce le calcul
   d'exemple en entier, pour que « le grand nombre » et « le petit nombre » désignent
   quelque chose. L'exemple, 4870 + 230, est vérifié par le calcul : 4870 au millier
   donne 5000, 230 à la centaine donne 200, et 5000 + 200 = 5200.
   ===================================================================== */

describe('#824 G3 : étayage', () => {
	const contenu = () => {
		const c = etayagePour(lecon(ID), 'cm1');
		expect(c, 'précondition : la leçon a un étayage au CM1').toBeDefined();
		return { regle: c!.regle ?? '', etapes: c!.etapes ?? [] };
	};

	it('G3 : la règle parle d’un nombre « proche du résultat » ; la 1re étape annonce « 4870 + 230 » ; la dernière conclut sur l’estimation', () => {
		const { regle, etapes } = contenu();
		expect(regle).toMatch(/proche du résultat/);
		expect(regle).not.toMatch(/un résultat proche/);
		expect(etapes.length, 'précondition : des étapes').toBeGreaterThan(0);
		expect(etapes[0]).toMatch(/4870\s\+\s230(?!\d)/);
		expect(etapes[etapes.length - 1]).toMatch(/environ\s5200(?!\d)/);
	});

	it('G3 : l’exemple est juste (4870 au millier, 230 à la centaine, puis le calcul des arrondis)', () => {
		const { etapes } = contenu();
		const aGrand = arrondiAuRangDeTete(4870);
		const aPetit = arrondiAuRangDeTete(230);
		const sansCalcul = (e: string): string => e.replace(/4870\s\+\s230/g, '');
		expect(
			etapes.some(
				(e) =>
					/millier/.test(e) && nombreSeul(4870).test(sansCalcul(e)) && nombreSeul(aGrand).test(e),
			),
			`une étape arrondit 4870 au millier : ${aGrand}`,
		).toBe(true);
		expect(
			etapes.some(
				(e) =>
					/centaine/.test(e) && nombreSeul(230).test(sansCalcul(e)) && nombreSeul(aPetit).test(e),
			),
			`une étape arrondit 230 à la centaine : ${aPetit}`,
		).toBe(true);
		const calcul = new RegExp(
			`(?<!\\d)${aGrand}\\s\\+\\s${aPetit}\\s=\\s${aGrand + aPetit}(?!\\d)`,
		);
		expect(etapes.join(' ')).toMatch(calcul);
	});

	it('G3 : typographie, une espace insécable avant chaque deux-points', () => {
		const { regle, etapes } = contenu();
		for (const t of [regle, ...etapes]) expect(t, t).not.toMatch(/[^\u00a0\u202f]:/);
	});

	it('#490 : l’exemple de l’étayage n’est jamais posé, ni en somme ni en différence', () => {
		for (const item of [
			{ grand: 4870, petit: 230, op: '+', petitDabord: false },
			{ grand: 4870, petit: 230, op: '+', petitDabord: true },
			{ grand: 4870, petit: 230, op: '-', petitDabord: false },
		] satisfies ItemEstimation[])
			expect(estAdmissible(item), JSON.stringify(item)).toBe(false);
	});
});

/* =====================================================================
   G4 — Consigne imprimée (relecture du 29/12)
   ---------------------------------------------------------------------
   Sur papier, un QCM reçoit d'office « Coche la bonne réponse. » ; pour cette leçon, la
   feuille doit garder l'estimation (« Estime sans calculer exactement, puis coche la
   bonne réponse. »), sinon l'enfant pose l'opération exacte. Testé sur le RENDU (texte
   de la consigne dans le balisage imprimé), pas sur le champ qui le permet. La leçon
   jumelle, elle, garde « Coche la bonne réponse. » (critère 8).
   ===================================================================== */

const CONSIGNE_QCM_GENERIQUE = 'Coche la bonne réponse.';

/** Une consigne d'estimation imprimée : elle dit d'estimer sans le calcul exact, ET de
    cocher (la feuille se remplit en cochant). */
function verifierConsigneEstimation(consigne: string, ctx: string): void {
	expect(consigne, ctx).toMatch(/^Estime/);
	expect(consigne, ctx).toMatch(/sans (le )?calculer exactement/);
	expect(consigne, ctx).toMatch(/coche/i);
}

function lireImpression(lessonIds: string[], kind: PrintScope['kind'], graine: number) {
	const dom = withSeed(graine, () =>
		buildPrintableDOM({ title: 'G4', lessonIds, kind, nbQ: 3, level: 'cm1' }),
	);
	const hote = document.createElement('div');
	hote.innerHTML = dom.balisage;
	return {
		consignesFiche: [...hote.querySelectorAll('.consigne-line')].map(
			(c) => c.textContent?.trim() ?? '',
		),
		casesQcm: hote.querySelectorAll('.qcm-print-box').length,
		blocs: [...hote.querySelectorAll('.bloc')].map((b) => ({
			theme: b.querySelector('.btheme')?.textContent?.trim() ?? '',
			consignes: [...b.querySelectorAll('.bloc-consigne')].map((c) => c.textContent?.trim() ?? ''),
		})),
	};
}

describe('#824 G4 : consigne d’estimation gardée sur papier', () => {
	it('G4 : la fiche imprimée de la leçon dit d’estimer sans calculer exactement, puis de cocher', () => {
		for (const g of [1, 2, 3]) {
			const lu = lireImpression([ID], 'fiches', g);
			expect(lu.casesQcm, 'précondition : QCM imprimé en cases à cocher').toBeGreaterThan(0);
			expect(lu.consignesFiche, `graine ${g}`).toHaveLength(1);
			verifierConsigneEstimation(lu.consignesFiche[0], `fiche, graine ${g}`);
		}
	});

	it('G4 : au bilan imprimé, le bloc de la leçon porte la consigne d’estimation, celui de l’ordre de grandeur « Coche la bonne réponse. »', () => {
		const themeDe = (id: string): string => lireImpression([id], 'bilan', 1).blocs[0]?.theme ?? '';
		const themeEstimer = themeDe(ID);
		const themeOG = themeDe(OG);
		expect(themeEstimer, 'précondition : thèmes distincts').not.toBe(themeOG);
		for (const g of [1, 2, 3]) {
			const { blocs } = lireImpression([ID, OG], 'bilan', g);
			const estimer = blocs.find((b) => b.theme === themeEstimer);
			const og = blocs.find((b) => b.theme === themeOG);
			expect(estimer, `bloc de ${ID} absent`).toBeDefined();
			expect(og, `bloc de ${OG} absent`).toBeDefined();
			expect(estimer!.consignes, `graine ${g}`).toHaveLength(1);
			verifierConsigneEstimation(estimer!.consignes[0], `bilan, graine ${g}`);
			expect(og!.consignes, `graine ${g}`).toEqual([CONSIGNE_QCM_GENERIQUE]);
		}
	});

	it('G4 et critère 8 : la fiche imprimée de l’ordre de grandeur garde « Coche la bonne réponse. »', () => {
		for (const g of [1, 2, 3])
			expect(lireImpression([OG], 'fiches', g).consignesFiche, `graine ${g}`).toEqual([
				CONSIGNE_QCM_GENERIQUE,
			]);
	});
});

/* =====================================================================
   Critère 8 — `math-ordre-grandeur-produit` ne change pas
   ---------------------------------------------------------------------
   Empreinte en quatre parts, sur le modèle de `cm1-757-empreintes.test.ts`, pour qu'un
   échec dise ce qui a bougé : FICHE (libellés, consigne, modes, étayage, prérequis),
   TIRAGES (exercice entier et item de fiche, graine par graine), BANQUE, IMPRESSION
   (fiche et bilan avec corrigé). Relevées le 29/12/2026 sur 4f5e266 avant toute ligne
   de #824, stables d'un lancement à l'autre ; une mutation jouée par `vi.mock` (libellé
   changé, choix inversés) a fait rougir fiche, tirages et impression.
   Lecture stricte : une réécriture qui tirerait les mêmes items dans un autre ordre
   d'aléa rougit aussi. Régénérer seulement après un changement VOULU et acté sur une
   issue : lancer ce fichier et recopier la valeur reçue.
   ===================================================================== */

const GRAINES = 150;
const GRAINES_IMPRESSION = 12;

/** Clés triées récursivement : l'ordre des champs ne compte pas, leur contenu si. */
function stable(v: unknown): unknown {
	if (Array.isArray(v)) return v.map(stable);
	if (v !== null && typeof v === 'object')
		return Object.fromEntries(
			Object.entries(v)
				.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
				.map(([k, x]) => [k, stable(x)]),
		);
	return v;
}

const sha = (parts: unknown[]): string => {
	const h = createHash('sha256');
	for (const p of parts) h.update(JSON.stringify(stable(p)) ?? 'undefined');
	return h.digest('hex');
};

function empreinteFiche(l: LessonDef): string {
	const t = l.exerciseType;
	return sha([
		{
			id: l.id,
			subject: l.subject,
			category: l.category,
			levels: l.levels,
			rubrique: l.rubrique ?? null,
			excludeFromSprint: l.excludeFromSprint ?? null,
			repere: l.repere ?? null,
			label: l.label,
			labelNiveau: l.labelNiveau ?? null,
			labelImpression: l.labelImpression ?? null,
			labelImpressionNiveau: l.labelImpressionNiveau ?? null,
			motsCles: l.motsCles ?? null,
			etayage: l.etayage ?? null,
			modes: t.modes ?? null,
			kind: t.exerciseKind ?? null,
			consignes: l.levels.map((n) => consignePourNiveau(t, n) ?? null),
			prerequis: PREREQUIS[l.id] ?? null,
		},
	]);
}

function empreinteTirages(l: LessonDef, premiere = 1): string {
	const parts: unknown[] = [];
	for (const niveau of l.levels)
		for (const mode of l.exerciseType.modes?.map((m) => m.id) ?? [undefined])
			for (let g = premiere; g < premiere + GRAINES; g++) {
				parts.push(withSeed(g, () => l.exerciseType.generate({ level: niveau, mode })));
				parts.push(withSeed(g, () => genLessonItem(l, niveau, mode)));
			}
	return sha(parts);
}

function empreinteImpression(l: LessonDef, premiere = 1): string {
	const parts: string[] = [];
	for (const niveau of l.levels)
		for (const kind of ['fiches', 'bilan'] as PrintScope['kind'][])
			for (let g = premiere; g < premiere + GRAINES_IMPRESSION; g++) {
				const scope: PrintScope = {
					title: 'Empreinte',
					lessonIds: [l.id],
					kind,
					nbQ: 3,
					corrige: true,
					level: niveau,
				};
				parts.push(withSeed(g, () => buildPrintableDOM(scope)).balisage);
			}
	return sha(parts);
}

/* Relevées le 29/12/2026 sur 4f5e266 (origin/main), avant toute ligne de #824. */
const EMPREINTE_OG = {
	fiche: '7c058ac00af96758872e7330d4f419100ae702329663391289ee3a4357319f4e',
	tirages: '9265c927ecab583772cf47bb8002cac0e692c49a0f34108a4360ccc09c5f6965',
	banque: 'a8b0a831ad1130794c022101335a9c60f1b2bc3b7aca86a224f54009c3e60c0a',
	impression: '4f058e177e26b31a300d5815ccbc9d2c8c5e5171456976a6d2cd9e5bac13a12a',
};

describe('#824 critère 8 : math-ordre-grandeur-produit ne change pas', () => {
	it('critère 8 : fiche (libellés, consigne, modes, étayage, prérequis) inchangée', () => {
		const recue = empreinteFiche(lecon(OG));
		expect(recue, `empreinte fiche reçue : ${recue}`).toBe(EMPREINTE_OG.fiche);
	});

	it(`critère 8 : items tirés inchangés (${GRAINES} graines, exercice et item de fiche)`, () => {
		const recue = empreinteTirages(lecon(OG));
		expect(recue, `empreinte tirages reçue : ${recue}`).toBe(EMPREINTE_OG.tirages);
	});

	it('critère 8 : banque inchangée', () => {
		const recue = sha([construireBanqueOrdreGrandeur()]);
		expect(recue, `empreinte banque reçue : ${recue}`).toBe(EMPREINTE_OG.banque);
	});

	it(`critère 8 : fiche et bilan imprimés, corrigé compris, inchangés (${GRAINES_IMPRESSION} graines)`, () => {
		const recue = empreinteImpression(lecon(OG));
		expect(recue, `empreinte impression reçue : ${recue}`).toBe(EMPREINTE_OG.impression);
	});

	/* Témoins de falsifiabilité, sans toucher au code : l'empreinte est stable, et bouge dès
	   qu'une de ses entrées bouge — sinon les quatre tests ci-dessus seraient verts à vide. */
	it('témoin : l’empreinte est stable, et bouge avec les graines, un libellé, la consigne, l’ordre des choix, la banque', () => {
		const l = lecon(OG);
		expect(empreinteTirages(l)).toBe(empreinteTirages(l));
		expect(empreinteTirages(l, 2)).not.toBe(empreinteTirages(l, 1));
		expect(empreinteImpression(l, 2)).not.toBe(empreinteImpression(l, 1));
		expect(empreinteFiche({ ...l, label: `${l.label} ` })).not.toBe(empreinteFiche(l));
		const t = l.exerciseType;
		expect(
			empreinteFiche({ ...l, exerciseType: { ...t, consigne: `${String(t.consigne)} ` } }),
		).not.toBe(empreinteFiche(l));
		const choixInverses: LessonDef = {
			...l,
			exerciseType: {
				...t,
				generate: (o?: GenerateOpts): Exercise => {
					const ex = t.generate(o);
					return ex.type === 'qcm' ? { ...ex, choices: [...ex.choices].reverse() } : ex;
				},
			},
		};
		expect(empreinteTirages(choixInverses)).not.toBe(empreinteTirages(l));
		const banque = construireBanqueOrdreGrandeur();
		const alteree: ItemOrdreGrandeur[] = [{ ...banque[0], b: banque[0].b + 1 }, ...banque.slice(1)];
		expect(sha([alteree])).not.toBe(sha([banque]));
	});
});
