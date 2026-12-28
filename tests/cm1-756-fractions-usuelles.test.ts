/* ============================================================
   #756 — Fractions usuelles ↔ écriture à virgule (CM1), leçon `num-dec-fractions-usuelles`.

   Écrit AVANT l'implémentation (skill /cadrer) : rouge à l'arrivée, la leçon n'est pas au
   catalogue.

   Critères tenus ici : 1 (commun, pour cette leçon), 15, 16, 18 ; arbitrages du 28/12/2026
   n° 4 (QCM seul, deux sens, 4 choix, distracteurs figés, valeurs distinctes) et 7 (ordre).
   Le crit. 4 (saisie) est sans objet : la leçon n'a pas de saisie (arbitrage 4).

   D'où viennent les attendus :
   - la valeur d'une fraction ou d'une écriture à virgule se calcule en rationnel exact
     (1/4 = 25/100 ; 0,25 = 25/100) ; l'écriture à virgule attendue se reconstruit depuis
     les centièmes, sans zéro final ;
   - la table des distracteurs est celle de l'arbitrage 4, recopiée ici depuis l'issue
     comme SPÉCIFICATION (pas depuis le code, qui n'existe pas encore) ;
   - le nom parlé d'une fraction est écrit à la main, en français (« un vingt-cinquième »).
   Le module de la leçon n'est pas importé : la forme de `CONFUSIONS_FRACTION` n'est pas
   fixée par le contrat depuis l'arbitrage 4 (un tableau par fraction ET par sens).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { genItems } from '../src/core/build';
import { getLessonById, getLessonsByCategory, type LessonDef } from '../src/core/catalog';
import { checkItemAnswer } from '../src/core/items';
import type { Exercise } from '../src/core/exercise';
import { withSeed } from '../src/core/utils';
import { ORDRE_LECONS } from '../src/data/ordre-pedagogique';

const ID = 'num-dec-fractions-usuelles';
const graines = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 7919 + 1);

function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`Leçon ${ID} absente du catalogue`);
	return l;
}

/* ---------- Spécification (issue #756, crit. 15 et arbitrage 4) ---------- */

const FRACTIONS = ['1/2', '1/4', '3/4', '1/10'] as const;

/** Sens fraction → virgule : mauvaises réponses figées (arbitrage 4). */
const VERS_VIRGULE: Record<string, readonly string[]> = {
	'1/2': ['0,2', '1,2', '0,05'],
	'1/4': ['0,4', '1,4', '0,75'],
	'3/4': ['0,34', '3,4', '0,25'],
	'1/10': ['0,01', '1,1', '0,11'],
};
/** Sens virgule → fraction : mauvaises réponses figées (arbitrage 4). */
const VERS_FRACTION: Record<string, readonly string[]> = {
	'0,5': ['5/100', '1/4', '1/10'],
	'0,25': ['25/10', '1/25', '1/2'],
	'0,75': ['75/10', '7/10', '1/4'],
	'0,1': ['1/100', '1/2', '1/4'],
};
/** Noms parlés, écrits à la main (TTS : jamais « un slash quatre », jamais « un 25ième »). */
const NOMS: Record<string, string> = {
	'1/2': 'un demi',
	'1/4': 'un quart',
	'3/4': 'trois quarts',
	'1/10': 'un dixième',
	'1/100': 'un centième',
	'5/100': 'cinq centièmes',
	'7/10': 'sept dixièmes',
	'25/10': 'vingt-cinq dixièmes',
	'75/10': 'soixante-quinze dixièmes',
	'1/25': 'un vingt-cinquième',
};

/* ---------- Valeurs exactes ---------- */

type Rationnel = [number, number];

function valeur(s: string): Rationnel {
	const f = /^(\d+)\/(\d+)$/.exec(s);
	if (f) return [Number(f[1]), Number(f[2])];
	const d = /^(\d+)(?:,(\d+))?$/.exec(s);
	if (d) {
		const dec = d[2] ?? '';
		return [Number(d[1] + dec), 10 ** dec.length];
	}
	throw new Error(`Ni fraction ni écriture à virgule : « ${s} »`);
}
const egales = (a: Rationnel, b: Rationnel): boolean => a[0] * b[1] === b[0] * a[1];
const pgcd = (a: number, b: number): number => (b === 0 ? a : pgcd(b, a % b));
const reduite = ([n, d]: Rationnel): string => `${n / pgcd(n, d)}/${d / pgcd(n, d)}`;

/** Écriture à virgule d'une fraction de centièmes entiers : 1/4 → « 0,25 », 1/2 → « 0,5 ». */
function ecritureVirgule(frac: string): string {
	const [n, d] = valeur(frac);
	const c = (n * 100) / d;
	if (!Number.isInteger(c)) throw new Error(`${frac} n'a pas d'écriture à deux décimales`);
	const dec = String(c % 100)
		.padStart(2, '0')
		.replace(/0+$/, '');
	return dec ? `${Math.floor(c / 100)},${dec}` : String(Math.floor(c / 100));
}

/* ---------- Lecture d'un exercice ---------- */

type Qcm = Extract<Exercise, { type: 'qcm' }>;
interface Fait {
	sens: 'versVirgule' | 'versFraction';
	cible: string; // ce que la question donne : « 1/4 » ou « 0,25 »
}

function enQcm(ex: Exercise): Qcm {
	if (ex.type !== 'qcm') throw new Error(`${ID} : format ${ex.type}, QCM attendu (arbitrage 4)`);
	return ex;
}

function lireFait(ex: Qcm): Fait {
	if (ex.answer.includes('/')) {
		const m = /(\d+,\d+)/.exec(ex.question);
		if (!m) throw new Error(`Écriture à virgule introuvable : ${ex.question}`);
		return { sens: 'versFraction', cible: m[1] };
	}
	const m = /(\d+\/\d+)/.exec(ex.question);
	if (!m) throw new Error(`Fraction introuvable : ${ex.question}`);
	return { sens: 'versVirgule', cible: m[1] };
}
const cle = (f: Fait): string => `${f.sens} ${f.cible}`;

/** Tous les textes que l'enfant voit ou entend. */
const textesDe = (ex: Qcm): string[] => [
	ex.question,
	ex.answer,
	...ex.choices,
	ex.explication ?? '',
	ex.parle ?? '',
	...(ex.choicesView ?? []).map((v) => v.label),
];

/* ---------- Tirages ---------- */

function serie(n: number, graine: number): Qcm[] {
	const type = lecon().exerciseType;
	const s = withSeed(graine, () => type.generateSession?.(n, { level: 'cm1', mode: 'qcm' }));
	if (!s) throw new Error(`${ID} : pas de série (generateSession absent ou null)`);
	return s.map(enQcm);
}

function banque(): Qcm[] {
	const type = lecon().exerciseType;
	const out: Qcm[] = [];
	for (const g of graines(200)) out.push(...serie(8, g));
	withSeed(31, () => {
		for (let i = 0; i < 400; i++) out.push(enQcm(type.generate({ level: 'cm1', mode: 'qcm' })));
		for (let i = 0; i < 400; i++) out.push(enQcm(type.generate({ level: 'cm1' })));
	});
	return out;
}
let memoBanque: Qcm[] | undefined;
const banqueMemo = (): Qcm[] => (memoBanque ??= banque());

const tropDeDecimales = (t: string): string[] =>
	(t.match(/\d+[,.]\d+/g) ?? []).filter((n) => (n.split(/[,.]/)[1] ?? '').length > 2);
const pointDecimal = (t: string): boolean => /\d\.\d/.test(t);

/** Crit. 18 : fractions et noms exclus, y compris sous une écriture équivalente (2/6). */
const EXCLUES = new Set(['1/3', '2/3', '1/8', '1/5']);
function fractionsExclues(t: string): string[] {
	const vues = [...t.matchAll(/(\d+)\/(\d+)/g)]
		.filter((m) => Number(m[2]) > 0 && EXCLUES.has(reduite([Number(m[1]), Number(m[2])])))
		.map((m) => m[0]);
	const noms = t.match(/(?<![-\p{L}])(tiers|huitièmes?|cinquièmes?)(?!\p{L})/giu) ?? [];
	return [...vues, ...noms];
}

/* ============================================================ */

describe('#756 fractions usuelles, crit. 1 et arbitrage 7 : catalogue CM1', () => {
	it('crit. 1 : la leçon est au catalogue CM1 de Numération, rubrique « Nombres décimaux », CM1 seulement', () => {
		const l = lecon();
		expect(l.label).toBe("Un demi, un quart : l'écriture à virgule");
		expect(l.subject).toBe('math');
		expect(l.category).toBe('math-numeration');
		expect(l.rubrique).toBe('Nombres décimaux');
		expect(l.levels).toEqual(['cm1']);
		expect(getLessonsByCategory('math-numeration', 'cm1').map((x) => x.id)).toContain(ID);
		expect(getLessonsByCategory('math-numeration', 'ce2').map((x) => x.id)).not.toContain(ID);
	});

	it('arbitrage 7 : dans l’ordre CM1, juste après « num-frac-encadrer »', () => {
		const ordre = ORDRE_LECONS.math?.cm1 ?? [];
		const avant = ordre.indexOf('num-frac-encadrer');
		expect(avant).toBeGreaterThanOrEqual(0);
		expect(ordre.indexOf(ID)).toBe(avant + 1);
	});
});

describe('#756 fractions usuelles, crit. 15 : 1/2, 1/4, 3/4, 1/10 dans les deux sens', () => {
	it('crit. 15 (arbitrage 4) : QCM seul, avec ou sans mode', () => {
		const type = lecon().exerciseType;
		for (const g of graines(30)) {
			expect(withSeed(g, () => type.generate({ level: 'cm1' })).type).toBe('qcm');
			expect(withSeed(g, () => type.generate({ level: 'cm1', mode: 'qcm' })).type).toBe('qcm');
		}
	});

	it('crit. 15 : la banque pose exactement les 8 faits (4 fractions × 2 sens), et rien d’autre', () => {
		const attendus = [
			...FRACTIONS.map((f) => `versVirgule ${f}`),
			...FRACTIONS.map((f) => `versFraction ${ecritureVirgule(f)}`),
		].sort();
		const vus = new Set(banqueMemo().map((ex) => cle(lireFait(ex))));
		expect([...vus].sort()).toEqual(attendus);
	});

	it('crit. 15 : la bonne réponse est l’écriture à virgule de la fraction, ou la fraction usuelle de l’écriture à virgule', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			const f = lireFait(ex);
			const ok =
				f.sens === 'versVirgule'
					? ex.answer === ecritureVirgule(f.cible)
					: FRACTIONS.some((fr) => fr === ex.answer) && egales(valeur(ex.answer), valeur(f.cible));
			if (!ok) fautes.push(`« ${ex.question} » → ${ex.answer}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 15 : la fiche accepte la bonne réponse et refuse chaque mauvaise', () => {
		const fautes: string[] = [];
		for (const g of graines(50))
			for (const it of withSeed(g, () => genItems(lecon(), 8, 'cm1'))) {
				if (!checkItemAnswer(it, String(it.answer))) fautes.push(`${it.text} refuse ${it.answer}`);
				for (const c of it.choices ?? [])
					if (c !== it.answer && checkItemAnswer(it, c)) fautes.push(`${it.text} accepte ${c}`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 15 : une série de 8 pose les 8 faits, une fois chacun, sur 200 graines', () => {
		const fautes: string[] = [];
		for (const g of graines(200)) {
			const faits = serie(8, g).map((ex) => cle(lireFait(ex)));
			if (faits.length !== 8 || new Set(faits).size !== 8)
				fautes.push(`graine ${g} : ${faits.join(' | ')}`);
			const fiche = withSeed(g, () => genItems(lecon(), 8, 'cm1'));
			if (fiche.length !== 8) fautes.push(`graine ${g} : fiche de ${fiche.length} items`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 15 : une série plus courte (bilan de 3…) a des faits distincts, équilibrés entre les deux sens', () => {
		const fautes: string[] = [];
		for (let n = 1; n <= 7; n++)
			for (const g of graines(50)) {
				const faits = serie(n, g).map(lireFait);
				const versVirgule = faits.filter((f) => f.sens === 'versVirgule').length;
				if (faits.length !== n) fautes.push(`n ${n}, graine ${g} : ${faits.length} items`);
				if (new Set(faits.map(cle)).size !== faits.length)
					fautes.push(`n ${n}, graine ${g} : doublon`);
				if (Math.abs(2 * versVirgule - faits.length) > 1)
					fautes.push(`n ${n}, graine ${g} : ${versVirgule} vers la virgule sur ${faits.length}`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 15 : l’ordre de la série n’est pas figé', () => {
		const premiers = new Set(graines(60).map((g) => cle(lireFait(serie(8, g)[0]))));
		expect(premiers.size).toBeGreaterThanOrEqual(4);
	});
});

describe('#756 fractions usuelles, crit. 15 et arbitrage 4 : les choix proposés', () => {
	it('arbitrage 4 : exactement 4 choix, la bonne réponse et les 3 mauvaises de la table', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			const f = lireFait(ex);
			const table = f.sens === 'versVirgule' ? VERS_VIRGULE : VERS_FRACTION;
			const attendus = [ex.answer, ...(table[f.cible] ?? [])].sort();
			if (JSON.stringify([...ex.choices].sort()) !== JSON.stringify(attendus))
				fautes.push(`« ${ex.question} » : [${ex.choices}] au lieu de [${attendus}]`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('arbitrage 4 : jamais deux choix de même valeur', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			const v = ex.choices.map(valeur);
			if (v.some((a, i) => v.some((b, j) => j > i && egales(a, b))))
				fautes.push(`« ${ex.question} » : [${ex.choices}]`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 15 : les confusions de l’issue sont proposées (1/4 → 0,4 ; 1/2 → 0,2 ; 3/4 → 0,34)', () => {
		const confusions: [string, string][] = [
			['1/4', '0,4'],
			['1/2', '0,2'],
			['3/4', '0,34'],
		];
		for (const [frac, faux] of confusions) {
			const exs = banqueMemo().filter((ex) => {
				const f = lireFait(ex);
				return f.sens === 'versVirgule' && f.cible === frac;
			});
			expect(exs.length, frac).toBeGreaterThan(0);
			for (const ex of exs) expect([frac, ex.choices.includes(faux)]).toEqual([frac, true]);
		}
	});

	it('arbitrage 4 : la place de la bonne réponse varie', () => {
		const places = new Set(banqueMemo().map((ex) => ex.choices.indexOf(ex.answer)));
		expect([...places].sort()).toEqual([0, 1, 2, 3]);
	});

	it('sens virgule → fraction : chaque choix a sa vue de fraction, lue par son nom en français (« un vingt-cinquième »)', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			if (lireFait(ex).sens !== 'versFraction') continue;
			const vues = ex.choicesView ?? [];
			if (vues.length !== ex.choices.length) {
				fautes.push(`« ${ex.question} » : ${vues.length} vues pour ${ex.choices.length} choix`);
				continue;
			}
			ex.choices.forEach((c, i) => {
				if (vues[i].label !== NOMS[c])
					fautes.push(`${c} lu « ${vues[i].label} », attendu « ${NOMS[c]} »`);
			});
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('sens fraction → virgule : le texte lu nomme la fraction (« un quart »), sans barre oblique', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			const f = lireFait(ex);
			if (f.sens !== 'versVirgule') continue;
			if (!ex.parle?.includes(NOMS[f.cible]) || ex.parle.includes('/'))
				fautes.push(`« ${ex.question} » lu « ${ex.parle} »`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 fractions usuelles, crit. 16 : jamais plus de deux chiffres après la virgule', () => {
	it('témoin : le détecteur repère « 0,125 », pas « 0,05 »', () => {
		expect(tropDeDecimales('1/8 = 0,125')).toEqual(['0,125']);
		expect(tropDeDecimales('0,05')).toEqual([]);
	});

	it('crit. 16 : questions, réponses, choix, textes lus de toute la banque', () => {
		const fautes = banqueMemo()
			.flatMap(textesDe)
			.filter((t) => tropDeDecimales(t).length > 0 || pointDecimal(t));
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 fractions usuelles, crit. 18 : ni 1/3, ni 2/3, ni 1/8, ni 1/5', () => {
	it('témoin : le détecteur repère 1/5, 2/6, « un tiers », « deux cinquièmes », pas 1/25 ni « un vingt-cinquième »', () => {
		expect(fractionsExclues('Quelle écriture à virgule est égale à 1/5 ?')).toEqual(['1/5']);
		expect(fractionsExclues('2/6')).toEqual(['2/6']);
		expect(fractionsExclues('un tiers')).toEqual(['tiers']);
		expect(fractionsExclues('deux cinquièmes')).toEqual(['cinquièmes']);
		expect(fractionsExclues('1/25 ; un vingt-cinquième ; 3/4')).toEqual([]);
	});

	it('crit. 18 : aucun texte de la banque (énoncé, choix, vue lue, texte lu) ne les contient', () => {
		const fautes = banqueMemo()
			.flatMap(textesDe)
			.flatMap((t) => fractionsExclues(t).map((x) => `${x} dans « ${t} »`));
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 fractions usuelles : déterminisme du tirage (corrigé imprimable)', () => {
	it('même graine, même série ; graines différentes, séries différentes', () => {
		const q = (g: number): string =>
			serie(8, g)
				.map((ex) => `${ex.question}[${ex.choices}]`)
				.join('|');
		for (const g of graines(5)) expect(q(g)).toBe(q(g));
		expect(new Set(graines(5).map(q)).size).toBeGreaterThan(1);
	});
});
