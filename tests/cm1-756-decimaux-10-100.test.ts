/* ============================================================
   #756 — × 10, × 100, ÷ 10, ÷ 100 avec des décimaux (CM1), leçon `math-decimaux-10-100`.

   Écrit AVANT l'implémentation (skill /cadrer) : rouge à l'arrivée, le module de la leçon
   n'existe pas encore.

   Critères tenus ici : 1 et 4 (communs, pour cette leçon), 10 à 14, 16, 17, 20 ; arbitrages
   du 28/12/2026 n° 5 (correction : tableau avant/après, phrase, interdits), 6 et 8
   (`clavierDecimal`, noms fixés pour les tests), 7 (ordre CM1).

   D'où viennent les attendus : de l'OPÉRATION LUE DANS L'ÉNONCÉ (« 2,5 × 10 = @ »).
   L'opérande est converti en centièmes à partir de ses chiffres (2,5 → 250), le résultat
   se calcule en arithmétique entière (× : 250 × 10 ; ÷ : 4500 / 100), et son écriture
   canonique se reconstruit chiffre par chiffre (pas de zéro final). Le tableau de
   numération attendu se lit sur ces écritures : chiffre écrit → sa case ; pas de chiffre
   → case vide (`null`) ; le 0 des unités de 0,45 est écrit, donc vaut 0.

   Hors de ce fichier : crit. 2 (journal) et 3 (impression), tenus par les gates et les
   specs e2e ; le RENDU du tableau (attend l'avis du designer) relève de l'e2e.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { buildLessonFiche, genItems } from '../src/core/build';
import {
	genLessonItem,
	getLessonById,
	getLessonsByCategory,
	type LessonDef,
} from '../src/core/catalog';
import { consignePourNiveau, type Exercise } from '../src/core/exercise';
import { checkItemAnswer, clavierDecimal, type Item } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import { ORDRE_LECONS } from '../src/data/ordre-pedagogique';
import { estDansLeDomaine } from '../src/data/maths/decimaux-10-100';
import {
	explicationChangementRang,
	tableauChangementRang,
	type OperationRang,
	type Rang,
} from '../src/core/changement-rang';

const ID = 'math-decimaux-10-100';
const graines = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 7919 + 1);

function lecon(id = ID): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`Leçon ${id} absente du catalogue`);
	return l;
}

/* ---------- Lecture d'une opération dans l'énoncé ---------- */

interface OpLue {
	question: string;
	ecritOperande: string; // tel qu'affiché, espaces de milliers retirés
	centiemes: number; // opérande en centièmes (2,5 → 250 ; 45 → 4500)
	decimales: number; // chiffres après la virgule de l'opérande, tels qu'écrits
	op: 'x' | ':';
	par: number;
}

const SANS_ESPACE_MILLIERS = /(\d)[\u00a0\u202f](?=\d)/g;

function lireOperation(question: string): OpLue {
	const q = question.replace(SANS_ESPACE_MILLIERS, '$1');
	const m = /(\d+)(?:,(\d+))? ([×÷:]) (\d+) = @/.exec(q);
	if (!m) throw new Error(`Opération illisible : ${question}`);
	const dec = m[2] ?? '';
	return {
		question,
		ecritOperande: m[2] === undefined ? m[1] : `${m[1]},${m[2]}`,
		centiemes: Number(m[1]) * 100 + Number(dec.padEnd(2, '0').slice(0, 2)),
		decimales: dec.length,
		op: m[3] === '×' ? 'x' : ':',
		par: Number(m[4]),
	};
}

/** Résultat en centièmes ; non entier = plus de deux chiffres après la virgule. */
const resultat = (o: OpLue): number => (o.op === 'x' ? o.centiemes * o.par : o.centiemes / o.par);

/** Écriture canonique d'un nombre de centièmes : 2500 → « 25 », 32 → « 0,32 », 340 → « 3,4 ». */
function ecriture(centiemes: number): string {
	const ent = Math.floor(centiemes / 100);
	const dec = String(centiemes % 100)
		.padStart(2, '0')
		.replace(/0+$/, '');
	return dec ? `${ent},${dec}` : String(ent);
}

/** Passe par un zéro des unités : la partie entière de l'opérande ou du résultat vaut 0. */
const passeParZero = (o: OpLue): boolean =>
	Math.floor(o.centiemes / 100) === 0 || Math.floor(resultat(o) / 100) === 0;

function versOperationRang(o: OpLue): OperationRang {
	const decimales = o.decimales === 0 ? 0 : o.decimales === 1 ? 1 : o.decimales === 2 ? 2 : null;
	const par = o.par === 10 ? 10 : o.par === 100 ? 100 : null;
	if (decimales === null || par === null) throw new Error(`Hors domaine : ${o.question}`);
	return { centiemes: o.centiemes, decimales, op: o.op, par };
}

const op = (
	centiemes: number,
	decimales: 0 | 1 | 2,
	o: 'x' | ':',
	par: 10 | 100,
): OperationRang => ({
	centiemes,
	decimales,
	op: o,
	par,
});

/* ---------- Tableau de numération attendu ---------- */

const RANGS: readonly Rang[] = [
	'milliers',
	'centaines',
	'dizaines',
	'unites',
	'dixiemes',
	'centiemes',
];
const POIDS: Record<Rang, number> = {
	milliers: 100000,
	centaines: 10000,
	dizaines: 1000,
	unites: 100,
	dixiemes: 10,
	centiemes: 1,
};
const NOM_RANG: Record<Rang, string> = {
	milliers: 'millier',
	centaines: 'centaine',
	dizaines: 'dizaine',
	unites: 'unité',
	dixiemes: 'dixième',
	centiemes: 'centième',
};

/** Chiffre écrit à ce rang dans l'écriture canonique, ou `null` si la case est vide. */
function chiffreAuRang(centiemes: number, rang: Rang): number | null {
	const [ent, dec = ''] = ecriture(centiemes).split(',');
	const depuisUnites: Partial<Record<Rang, number>> = {
		unites: 0,
		dizaines: 1,
		centaines: 2,
		milliers: 3,
	};
	const p = depuisUnites[rang];
	if (p !== undefined) {
		const i = ent.length - 1 - p;
		return i >= 0 ? Number(ent[i]) : null;
	}
	const k = rang === 'dixiemes' ? 0 : 1;
	return k < dec.length ? Number(dec[k]) : null;
}

/** Écarts entre le tableau rendu et le tableau attendu pour une opération (vide si conforme). */
function ecartsTableau(o: OperationRang, apresCentiemes: number): string[] {
	const lignes = tableauChangementRang(o);
	const ecarts: string[] = [];
	// Au-delà des milliers, un chiffre n'aurait pas de case : le tableau ne peut pas le montrer.
	if (o.centiemes >= POIDS.milliers * 10 || apresCentiemes >= POIDS.milliers * 10)
		ecarts.push('un chiffre au-delà des milliers');
	const indices = lignes.map((l) => RANGS.indexOf(l.rang));
	if (indices.some((i) => i < 0)) ecarts.push(`rang inconnu : ${JSON.stringify(lignes)}`);
	// Du plus fort au plus faible, sans trou ni doublon.
	for (let i = 1; i < indices.length; i++)
		if (indices[i] !== indices[i - 1] + 1)
			ecarts.push(`ordre ou trou : ${lignes.map((l) => l.rang)}`);
	for (const r of RANGS) {
		const av = chiffreAuRang(o.centiemes, r);
		const ap = chiffreAuRang(apresCentiemes, r);
		const ligne = lignes.find((l) => l.rang === r);
		if (!ligne) {
			if (av !== null || ap !== null)
				ecarts.push(`rang ${r} absent alors qu'un chiffre y est écrit`);
			continue;
		}
		if (ligne.avant !== av) ecarts.push(`${r} avant : ${ligne.avant}, attendu ${av}`);
		if (ligne.apres !== ap) ecarts.push(`${r} après : ${ligne.apres}, attendu ${ap}`);
	}
	return ecarts;
}

/* ---------- Tirages ---------- */

function questionDe(ex: Exercise): string {
	if (ex.type === 'text') return ex.question;
	throw new Error(`${ID} : format inattendu ${ex.type} (saisie seule)`);
}

function serie(n: number, graine: number): Exercise[] {
	const type = lecon().exerciseType;
	const s = withSeed(graine, () => type.generateSession?.(n, { level: 'cm1' }));
	if (!s) throw new Error(`${ID} : pas de série (generateSession absent ou null)`);
	return s;
}

const items = (n: number, graine: number): Item[] =>
	withSeed(graine, () => genItems(lecon(), n, 'cm1'));

const unAUn = (n: number, graine: number): Exercise[] =>
	withSeed(graine, () =>
		Array.from({ length: n }, () => lecon().exerciseType.generate({ level: 'cm1' })),
	);

function banque(): Exercise[] {
	const out: Exercise[] = [];
	for (const g of graines(200)) out.push(...serie(8, g));
	out.push(...unAUn(1500, 1234));
	return out;
}
let memoBanque: Exercise[] | undefined;
const banqueMemo = (): Exercise[] => (memoBanque ??= banque());
const operations = (): OpLue[] => banqueMemo().map((ex) => lireOperation(questionDe(ex)));

/* ---------- Détecteurs (témoins plus bas) ---------- */

const tropDeDecimales = (t: string): string[] =>
	(t.match(/\d+[,.]\d+/g) ?? []).filter((n) => (n.split(/[,.]/)[1] ?? '').length > 2);
const pointDecimal = (t: string): boolean => /\d\.\d/.test(t);
const PAR_MILLE = /[×÷:]\s*1[\u00a0\u202f ]?000(?!\d)/;

/** Formulations interdites (arbitrage 5) : elles décrivent un geste d'écriture, pas la valeur. */
const INTERDITS: readonly RegExp[] = [
	/\bajout\w*\s+(un|des|deux|trois|les?)?\s*z[ée]ros?/i,
	/\benl[eè]v\w*\s+(un|des|deux|trois|les?)?\s*z[ée]ros?/i,
	/\bd[ée]pla[cç]\w*\s+(la|les)\s+virgules?/i,
	/\bd[ée]cal\w*\s+(la|les)\s+virgules?/i,
	/z[ée]ros?\s+inutiles?/i,
];
const interditsDans = (t: string): string[] =>
	INTERDITS.filter((re) => re.test(t)).map((re) => `${re} dans « ${t} »`);

/* ============================================================ */

describe('#756 × ÷ 10 100, crit. 1 et arbitrage 7 : catalogue CM1', () => {
	it('crit. 1 : la leçon est au catalogue CM1 du Calcul mental, CM1 seulement', () => {
		const l = lecon();
		// Libellé revu par le pédagogue (28/12/2026) : ÷ 100 ne porte que sur des entiers,
		// « diviser un décimal par 100 » promettait ce que la leçon ne pose pas.
		expect(l.label).toBe('Par 10, par 100 avec les nombres à virgule');
		expect(l.subject).toBe('math');
		expect(l.category).toBe('math-calcul-mental');
		expect(l.levels).toEqual(['cm1']);
		expect(getLessonsByCategory('math-calcul-mental', 'cm1').map((x) => x.id)).toContain(ID);
		expect(getLessonsByCategory('math-calcul-mental', 'ce2').map((x) => x.id)).not.toContain(ID);
	});

	it('arbitrage 7 : dans l’ordre CM1, juste après « num-dec-fractions-usuelles » et juste avant « mes-longueurs »', () => {
		const ordre = ORDRE_LECONS.math?.cm1 ?? [];
		const i = ordre.indexOf(ID);
		expect(i).toBeGreaterThan(0);
		expect(ordre[i - 1]).toBe('num-dec-fractions-usuelles');
		expect(ordre[i + 1]).toBe('mes-longueurs');
	});

	it('crit. 10 : saisie seule (aucun QCM, ni avec ni sans mode)', () => {
		for (const ex of [...serie(8, 1), ...unAUn(50, 2)]) expect(ex.type).toBe('text');
	});
});

describe('#756 × ÷ 10 100, crit. 10, 11, 17 : le domaine des opérations', () => {
	it('crit. 10, 11, 17 : × 10 ou × 100 ; ÷ 10 d’un entier ou d’un décimal à une décimale ; ÷ 100 d’un entier ; quotient jamais entier (crit. 20, contrat)', () => {
		const fautes: string[] = [];
		for (const o of operations()) {
			const r = resultat(o);
			if (o.par !== 10 && o.par !== 100) fautes.push(`par ${o.par} : ${o.question}`);
			if (o.decimales > 2) fautes.push(`opérande à ${o.decimales} décimales : ${o.question}`);
			if (!Number.isInteger(r)) fautes.push(`résultat à plus de deux décimales : ${o.question}`);
			if (o.op === ':') {
				const maxDecimales = o.par === 100 ? 0 : 1;
				if (o.decimales > maxDecimales) fautes.push(`÷ ${o.par} sur ${o.ecritOperande}`);
				if (r % 100 === 0) fautes.push(`quotient entier : ${o.question}`);
			}
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 10 et 11 : la banque couvre 2,5 × 10, 0,34 × 10, 2,5 × 100, 0,34 × 100, 45 ÷ 10, 3,2 ÷ 10, 45 ÷ 100', () => {
		const familles = new Set(operations().map((o) => `${o.op}${o.par} d${o.decimales}`));
		expect([...familles].sort()).toEqual(
			['x10 d1', 'x10 d2', 'x100 d1', 'x100 d2', ':10 d0', ':10 d1', ':100 d0'].sort(),
		);
	});

	it('crit. 10 + hors périmètre (× des entiers : #753) : le × porte toujours sur un décimal non entier', () => {
		const entiers = operations().filter((o) => o.op === 'x' && o.decimales === 0);
		expect(entiers.map((o) => o.question).slice(0, 5)).toEqual([]);
		expect(estDansLeDomaine(op(4500, 0, 'x', 10))).toBe(false); // 45 × 10
	});

	it('crit. 10, 11, 16 : estDansLeDomaine sur des cas calculés à la main', () => {
		expect(estDansLeDomaine(op(250, 1, 'x', 10))).toBe(true); // 2,5 × 10
		expect(estDansLeDomaine(op(34, 2, 'x', 100))).toBe(true); // 0,34 × 100
		expect(estDansLeDomaine(op(4500, 0, ':', 10))).toBe(true); // 45 ÷ 10
		expect(estDansLeDomaine(op(320, 1, ':', 10))).toBe(true); // 3,2 ÷ 10
		expect(estDansLeDomaine(op(4500, 0, ':', 100))).toBe(true); // 45 ÷ 100
		expect(estDansLeDomaine(op(700, 0, ':', 100))).toBe(true); // 7 ÷ 100
		expect(estDansLeDomaine(op(325, 2, ':', 10))).toBe(false); // 3,25 ÷ 10 = 0,325
		expect(estDansLeDomaine(op(320, 1, ':', 100))).toBe(false); // 3,2 ÷ 100 = 0,032
		expect(estDansLeDomaine(op(45000, 0, ':', 10))).toBe(false); // 450 ÷ 10 : quotient entier
		expect(estDansLeDomaine(op(450000, 0, ':', 100))).toBe(false); // 4 500 ÷ 100 : quotient entier
	});

	it('crit. 17 : aucun × ni ÷ par 1 000, dans aucun énoncé', () => {
		expect(PAR_MILLE.test('2,5 × 1 000 = @')).toBe(true); // témoin
		expect(PAR_MILLE.test('2,5 × 1000 = @')).toBe(true); // témoin
		expect(PAR_MILLE.test('2,5 × 100 = @')).toBe(false); // témoin
		const fautes = banqueMemo()
			.map(questionDe)
			.filter((q) => PAR_MILLE.test(q));
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 × ÷ 10 100, crit. 12 : au moins deux items sur trois portent sur 10', () => {
	const sur10 = (os: OpLue[]): number => os.filter((o) => o.par === 10).length;

	it.each([8, 3])(
		'crit. 12 : série de %i (fiche, bilan), sur 200 graines, items distincts',
		(n) => {
			const fautes: string[] = [];
			for (const g of graines(200)) {
				const its = items(n, g);
				if (its.length !== n) fautes.push(`graine ${g} : ${its.length} items sur ${n}`);
				const os = its.map((it) => lireOperation(it.text));
				const k = sur10(os);
				if (3 * k < 2 * n) fautes.push(`graine ${g} : ${k} sur 10 pour ${n}`);
				if (n === 8 && k === n) fautes.push(`graine ${g} : aucun item sur 100`);
			}
			expect(fautes.slice(0, 5)).toEqual([]);
		},
	);

	it('crit. 12 : pour toute longueur de 1 à 40 (séance partagée), la part sur 10 reste d’au moins deux tiers', () => {
		const fautes: string[] = [];
		for (let n = 1; n <= 40; n++)
			for (const g of graines(15)) {
				const os = serie(n, g).map((ex) => lireOperation(questionDe(ex)));
				if (os.length !== n) fautes.push(`n ${n}, graine ${g} : ${os.length} items`);
				if (3 * sur10(os) < 2 * n) fautes.push(`n ${n}, graine ${g} : ${sur10(os)} sur 10`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 10 et 12 : une série de 8 multiplie ET divise par 10, et multiplie au moins un décimal à une décimale', () => {
		const fautes: string[] = [];
		for (const g of graines(200)) {
			const os = serie(8, g).map((ex) => lireOperation(questionDe(ex)));
			if (!os.some((o) => o.op === 'x' && o.par === 10)) fautes.push(`graine ${g} : aucun × 10`);
			if (!os.some((o) => o.op === ':' && o.par === 10)) fautes.push(`graine ${g} : aucun ÷ 10`);
			if (!os.some((o) => o.op === 'x' && o.decimales === 1))
				fautes.push(`graine ${g} : aucun × sur un décimal à une décimale`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 12 : tirés un à un (sprint), par 100 reste minoritaire (entre 15 % et un tiers)', () => {
		const os = unAUn(2000, 77).map((ex) => lireOperation(questionDe(ex)));
		const part100 = os.filter((o) => o.par === 100).length / os.length;
		expect(part100).toBeGreaterThanOrEqual(0.15);
		expect(part100).toBeLessThanOrEqual(1 / 3);
	});
});

describe('#756 × ÷ 10 100, crit. 13 : une partie des items passe par un zéro des unités', () => {
	it.each([8, 3])(
		'crit. 13 : série de %i, au moins un item y passe et au moins un n’y passe pas',
		(n) => {
			const fautes: string[] = [];
			for (const g of graines(200)) {
				const os = items(n, g).map((it) => lireOperation(it.text));
				if (!os.some(passeParZero)) fautes.push(`graine ${g} : aucun zéro des unités`);
				if (os.every(passeParZero)) fautes.push(`graine ${g} : tous par un zéro des unités`);
			}
			expect(fautes.slice(0, 5)).toEqual([]);
		},
	);

	it('crit. 13 (contrat) : série de 8, au moins deux items par 10 passent par un zéro des unités', () => {
		const fautes: string[] = [];
		for (const g of graines(200)) {
			const os = serie(8, g).map((ex) => lireOperation(questionDe(ex)));
			const k = os.filter((o) => o.par === 10 && passeParZero(o)).length;
			if (k < 2) fautes.push(`graine ${g} : ${k}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 13 : la banque a les trois cas de l’issue (0,34 × 10 ; 3,2 ÷ 10 = 0,32 ; 7 ÷ 100 = 0,07)', () => {
		const os = operations();
		const entier = (c: number): number => Math.floor(c / 100);
		expect(os.some((o) => o.op === 'x' && entier(o.centiemes) === 0)).toBe(true);
		expect(
			os.some(
				(o) => o.op === ':' && o.par === 10 && o.decimales === 1 && entier(resultat(o)) === 0,
			),
		).toBe(true);
		expect(os.some((o) => o.op === ':' && o.par === 100 && resultat(o) < 10)).toBe(true); // 0,0x
	});
});

describe('#756 × ÷ 10 100, crit. 4 : saisie avec virgule et graphies admises', () => {
	it('crit. 4 : la réponse stockée est l’écriture canonique du résultat recalculé (sans zéro final ni point)', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			if (ex.type !== 'text') continue;
			const o = lireOperation(ex.question);
			const r = resultat(o);
			if (!Number.isInteger(r)) continue; // tenu par crit. 16
			const stockee = ex.answer.replace(SANS_ESPACE_MILLIERS, '$1');
			if (stockee !== ecriture(r))
				fautes.push(`« ${ex.question} » : ${ex.answer}, attendu ${ecriture(r)}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 4 : virgule, point, zéro final (« 25,0 », « 0,320 ») et « ,32 » acceptés, comme la saisie décimale existante', () => {
		const fautes: string[] = [];
		for (const g of graines(100))
			for (const it of items(8, g)) {
				const r = resultat(lireOperation(it.text));
				const canon = ecriture(r);
				const variantes = [
					canon,
					canon.replace(',', '.'),
					canon.includes(',') ? `${canon}0` : `${canon},0`,
				];
				if (r < 100) variantes.push(canon.replace(/^0,/, ','));
				for (const v of variantes)
					if (!checkItemAnswer(it, v)) fautes.push(`« ${it.text} » refuse ${v}`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 × ÷ 10 100, crit. 14 : refus de « l’ajout de zéros », correction par les rangs', () => {
	it('crit. 14 : pour un ×, l’opérande suivi de zéros (2,50 ; 2,500) est refusé', () => {
		const fautes: string[] = [];
		let vus = 0;
		for (const g of graines(150))
			for (const it of items(8, g)) {
				const o = lireOperation(it.text);
				if (o.op !== 'x') continue;
				vus++;
				const sep = o.decimales === 0 ? ',' : '';
				for (const faux of [`${o.ecritOperande}${sep}0`, `${o.ecritOperande}${sep}00`])
					if (checkItemAnswer(it, faux)) fautes.push(`« ${it.text} » accepte ${faux}`);
			}
		expect(fautes.slice(0, 5)).toEqual([]);
		expect(vus).toBeGreaterThan(100);
	});

	it('crit. 14 (arbitrage 5) : le refus vient de la valeur, 4,50 pour 45 ÷ 10 est juste', () => {
		let vus = 0;
		for (const g of graines(150))
			for (const it of items(8, g)) {
				const o = lireOperation(it.text);
				if (o.op !== ':' || o.par !== 10 || o.decimales !== 0) continue;
				vus++;
				expect([it.text, checkItemAnswer(it, `${ecriture(resultat(o))}0`)]).toEqual([
					it.text,
					true,
				]);
			}
		expect(vus).toBeGreaterThan(0);
	});

	it('crit. 14 : l’exercice porte l’opération de son énoncé (`changementRang`), donnée et non texte', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			if (ex.type !== 'text') continue;
			const attendu = versOperationRang(lireOperation(ex.question));
			if (JSON.stringify(ex.changementRang) !== JSON.stringify(attendu))
				fautes.push(`« ${ex.question} » : ${JSON.stringify(ex.changementRang)}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 14 (arbitrage 8) : tableau avant/après sur des cas calculés à la main', () => {
		// 2,5 × 10 = 25 : le 2 passe des unités aux dizaines, le 5 des dixièmes aux unités.
		const t1 = tableauChangementRang(op(250, 1, 'x', 10));
		expect(t1.find((l) => l.rang === 'dizaines')).toEqual({
			rang: 'dizaines',
			avant: null,
			apres: 2,
		});
		expect(t1.find((l) => l.rang === 'unites')).toEqual({ rang: 'unites', avant: 2, apres: 5 });
		expect(t1.find((l) => l.rang === 'dixiemes')).toEqual({
			rang: 'dixiemes',
			avant: 5,
			apres: null,
		});
		// 45 ÷ 100 = 0,45 : le 0 des unités est écrit, il vaut 0, pas une case vide.
		const t2 = tableauChangementRang(op(4500, 0, ':', 100));
		expect(t2.find((l) => l.rang === 'unites')).toEqual({ rang: 'unites', avant: 5, apres: 0 });
		expect(t2.find((l) => l.rang === 'centiemes')).toEqual({
			rang: 'centiemes',
			avant: null,
			apres: 5,
		});
		// 7 ÷ 100 = 0,07 : deux zéros nécessaires.
		const t3 = tableauChangementRang(op(700, 0, ':', 100));
		expect(t3.find((l) => l.rang === 'dixiemes')).toEqual({
			rang: 'dixiemes',
			avant: null,
			apres: 0,
		});
		expect(ecartsTableau(op(34, 2, 'x', 10), 340)).toEqual([]); // 0,34 × 10 = 3,4
	});

	it('crit. 14 (arbitrage 8) : sur toute la banque, le tableau se lit comme l’opérande avant et le résultat après', () => {
		const fautes: string[] = [];
		for (const o of operations()) {
			const r = resultat(o);
			if (!Number.isInteger(r) || o.decimales > 2) continue; // tenu par crit. 16
			const e = ecartsTableau(versOperationRang(o), r);
			if (e.length) fautes.push(`${o.question} : ${e.join(' ; ')}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 14 (arbitrage 5) : la phrase donne le résultat, le facteur, et le rang d’avant et d’après de chaque chiffre', () => {
		const fautes: string[] = [];
		const decale = (r: Rang, o: OpLue): Rang | undefined => {
			const pas = o.par === 10 ? 1 : 2;
			return RANGS[RANGS.indexOf(r) + (o.op === 'x' ? -pas : pas)];
		};
		const nomme = (t: string, chiffre: number, r: Rang): boolean =>
			new RegExp(`(?<![\\d,])${chiffre} ${NOM_RANG[r]}s?(?![a-zé])`).test(t);
		for (const o of operations()) {
			const r = resultat(o);
			if (!Number.isInteger(r) || o.decimales > 2) continue;
			const t = explicationChangementRang(versOperationRang(o));
			const ou = `${o.question} → « ${t} »`;
			if (
				!new RegExp(`(?<![\\d,])${ecriture(r)}(?![\\d,])`).test(
					t.replace(SANS_ESPACE_MILLIERS, '$1'),
				)
			)
				fautes.push(`résultat absent : ${ou}`);
			if (!t.includes(`${o.par} fois ${o.op === 'x' ? 'plus' : 'moins'}`))
				fautes.push(`facteur absent : ${ou}`);
			for (const rang of RANGS) {
				const c = chiffreAuRang(o.centiemes, rang);
				if (!c) continue; // case vide ou zéro
				const cible = decale(rang, o);
				if (!cible) {
					fautes.push(`${c} ${NOM_RANG[rang]} sort des rangs : ${ou}`);
					continue;
				}
				if (!nomme(t, c, rang) || !nomme(t, c, cible))
					fautes.push(`${c} ${NOM_RANG[rang]} non suivi : ${ou}`);
			}
			// `\b` ne sert à rien après « é » (hors `u`, ce n'est pas un caractère de mot).
			// L'exigence : l'unité vide est DITE. « 0 unité » n'est qu'une façon de le dire ; la
			// phrase du pédagogue (28/12/2026) dit « Il n'y a pas d'unité » / « ni unité ».
			if (
				Math.floor(r / 100) === 0 &&
				!/(?<![\d,])0 unités?(?![a-zé])|zéro unités?|pas d['’]unité|\bni unité/.test(t)
			)
				fautes.push(`le 0 des unités n'est pas dit : ${ou}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});

	it('crit. 14 (arbitrage 5) : réponse de même valeur que l’opérande (2,50 ; 2,500 ; 2.50) → phrase « même nombre »', () => {
		const t = (rep?: string): string => explicationChangementRang(op(250, 1, 'x', 10), rep);
		for (const rep of ['2,50', '2,500', '2.50']) {
			expect(t(rep)).toContain('même nombre');
			expect(t(rep)).toContain('2,5');
		}
		expect(t('2,50')).toContain('2,50');
		expect(explicationChangementRang(op(250, 1, 'x', 100), '2,500')).toContain('même nombre');
		// Une autre erreur, ou pas de réponse : la phrase n'a pas lieu d'être.
		expect(t()).not.toContain('même nombre');
		expect(t('250')).not.toContain('même nombre');
		expect(t('2,6')).not.toContain('même nombre');
	});
});

describe('#756 × ÷ 10 100, arbitrage 5 : formulations interdites', () => {
	it('témoin : les détecteurs repèrent les gestes d’écriture, pas les phrases types du pédagogue', () => {
		for (const t of [
			'On ajoute un zéro.',
			'Ajoute deux zéros à la fin.',
			'enlever un zéro',
			'On déplace la virgule vers la droite.',
			'Décale la virgule.',
			'Ce zéro inutile ne change rien.',
		])
			expect(interditsDans(t).length, t).toBeGreaterThan(0);
		for (const t of [
			'2,5 × 10 = 25. Chaque chiffre vaut 10 fois plus : les 2 unités deviennent 2 dizaines, les 5 dixièmes deviennent 5 unités.',
			"45 ÷ 100 = 0,45. Chaque chiffre vaut 100 fois moins : les 4 dizaines deviennent 4 dixièmes, les 5 unités deviennent 5 centièmes. Il n'y a pas d'unité : on écrit 0 pour garder la place.",
			"2,50, c'est le même nombre que 2,5. Écrire un zéro ici ne multiplie pas.",
		])
			expect(interditsDans(t)).toEqual([]);
	});

	it('arbitrage 5 : aucune explication générée (sans réponse, opérande + zéro, autre erreur), ni la consigne, ne les emploie', () => {
		const fautes: string[] = [];
		const consigne = consignePourNiveau(lecon().exerciseType, 'cm1') ?? '';
		fautes.push(...interditsDans(consigne));
		for (const o of operations()) {
			const r = resultat(o);
			if (!Number.isInteger(r) || o.decimales > 2) continue;
			const or = versOperationRang(o);
			const sep = o.decimales === 0 ? ',' : '';
			for (const rep of [
				undefined,
				`${o.ecritOperande}${sep}0`,
				`${o.ecritOperande}${sep}00`,
				String(r + 1),
			])
				fautes.push(...interditsDans(explicationChangementRang(or, rep)));
			fautes.push(...interditsDans(o.question));
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 × ÷ 10 100, crit. 16 : jamais plus de deux chiffres après la virgule', () => {
	it('témoin : le détecteur repère « 0,325 » et le point décimal', () => {
		expect(tropDeDecimales('3,25 ÷ 10 = 0,325')).toEqual(['0,325']);
		expect(tropDeDecimales('3,2 ÷ 10 = 0,32')).toEqual([]);
		expect(pointDecimal('3.2 ÷ 10')).toBe(true);
	});

	it('crit. 16 : énoncés, réponses et explications de toute la banque', () => {
		const fautes: string[] = [];
		for (const ex of banqueMemo()) {
			if (ex.type !== 'text') continue;
			const o = lireOperation(ex.question);
			const textes = [ex.question, ex.answer, ...(ex.answers ?? [])];
			if (Number.isInteger(resultat(o)) && o.decimales <= 2)
				textes.push(explicationChangementRang(versOperationRang(o)));
			for (const t of textes) if (tropDeDecimales(t).length || pointDecimal(t)) fautes.push(t);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
	});
});

describe('#756 clavier décimal (arbitrages 6 et 8) : clavierDecimal(item)', () => {
	it('arbitrage 8 : vrai si la réponse attendue a une virgule ou si l’item porte saisieDecimale, faux sinon', () => {
		expect(clavierDecimal({ text: '456 cm = @ m', answer: '4,56', kind: 'num' })).toBe(true);
		expect(
			clavierDecimal({ text: '2,5 × 10 = @', answer: '25', kind: 'num', saisieDecimale: true }),
		).toBe(true);
		expect(clavierDecimal({ text: '3 × 10 = @', answer: 30, kind: 'num' })).toBe(false);
		expect(clavierDecimal({ text: '3 × 10 = @', answer: '30', kind: 'num' })).toBe(false);
	});

	it('arbitrages 6 et 8 : tout item de la leçon ouvre le clavier décimal, y compris à résultat entier (2,5 × 10 = 25)', () => {
		const fautes: string[] = [];
		let entiers = 0;
		const tous: Item[] = [];
		for (const g of graines(50)) tous.push(...items(8, g), ...items(3, g));
		for (const g of graines(100)) tous.push(withSeed(g, () => genLessonItem(lecon(), 'cm1')));
		for (const it of tous) {
			if (!String(it.answer).includes(',')) entiers++;
			if (!clavierDecimal(it)) fautes.push(`${it.text} → ${it.answer}`);
		}
		expect(fautes.slice(0, 5)).toEqual([]);
		expect(entiers).toBeGreaterThan(0); // sinon le test ne dit rien du cas qui compte
	});

	it('arbitrage 6 : une conversion CM1 existante à résultat décimal ouvre aussi le clavier décimal', () => {
		const conv = lecon('mes-longueurs');
		const decimaux: Item[] = [];
		for (const g of graines(200)) {
			const it = withSeed(g, () => genLessonItem(conv, 'cm1'));
			if (String(it.answer).includes(',')) decimaux.push(it);
		}
		expect(decimaux.length).toBeGreaterThan(0);
		for (const it of decimaux) expect([it.text, clavierDecimal(it)]).toEqual([it.text, true]);
	});

	it('arbitrage 8 : un item entier sans saisie décimale garde son clavier (conversion CE2, ÷ 10 / ÷ 100 sur les entiers)', () => {
		for (const g of graines(50)) {
			const ce2 = withSeed(g, () => genLessonItem(lecon('mes-longueurs'), 'ce2'));
			expect([ce2.text, clavierDecimal(ce2)]).toEqual([ce2.text, false]);
			const ent = withSeed(g, () => genLessonItem(lecon('math-diviser-10-100'), 'cm1'));
			expect([ent.text, clavierDecimal(ent)]).toEqual([ent.text, false]);
		}
	});
});

describe('#756 crit. 20 : math-diviser-10-100 garde ses items entiers à quotient entier', () => {
	/** Écart d'un item à la règle « entier ÷ 10 ou ÷ 100, quotient entier exact » (vide si conforme). */
	function ecartDivisionEntiere(it: Item): string | null {
		const m = /^(\d+) ÷ (10|100) = @$/.exec(it.text);
		if (!m) return `énoncé hors forme : ${it.text}`;
		const dividende = Number(m[1]);
		const diviseur = Number(m[2]);
		if (dividende % diviseur !== 0) return `quotient non entier : ${it.text}`;
		if (String(it.answer) !== String(dividende / diviseur)) return `${it.text} → ${it.answer}`;
		return null;
	}

	it('témoin : la règle refuse un décimal, un quotient décimal et une réponse fausse', () => {
		expect(ecartDivisionEntiere({ text: '450 ÷ 10 = @', answer: 45 })).toBeNull();
		expect(ecartDivisionEntiere({ text: '45 ÷ 100 = @', answer: '0,45' })).not.toBeNull();
		expect(ecartDivisionEntiere({ text: '3,2 ÷ 10 = @', answer: '0,32' })).not.toBeNull();
		expect(ecartDivisionEntiere({ text: '450 ÷ 10 = @', answer: 4.5 })).not.toBeNull();
	});

	it('crit. 20 : la leçon reste « Diviser par 10, par 100 », Calcul mental, CM1', () => {
		const l = lecon('math-diviser-10-100');
		expect(l.label).toBe('Diviser par 10, par 100');
		expect(l.category).toBe('math-calcul-mental');
		expect(l.levels).toEqual(['cm1']);
	});

	it('crit. 20 : au CM1, chaque item est un entier ÷ 10 ou ÷ 100 à quotient entier (300 graines)', () => {
		const l = lecon('math-diviser-10-100');
		const fautes: string[] = [];
		const diviseurs = new Set<string>();
		for (const g of graines(300)) {
			const it = withSeed(g, () => genLessonItem(l, 'cm1'));
			const e = ecartDivisionEntiere(it);
			if (e) fautes.push(e);
			diviseurs.add(it.text.includes('÷ 100 ') ? '100' : '10');
		}
		expect(fautes.slice(0, 5)).toEqual([]);
		expect([...diviseurs].sort()).toEqual(['10', '100']);
	});

	it('crit. 20 : la fiche CM1 reste figée à 6 items ÷ 10 et 6 items ÷ 100, réponses entières', () => {
		for (const g of graines(30)) {
			const html = withSeed(g, () => buildLessonFiche('math-diviser-10-100', 'cm1')).balisage;
			const reponses = [...html.matchAll(/data-answer="([^"]+)"/g)].map((m) => m[1]);
			expect(reponses).toHaveLength(12);
			for (const r of reponses) expect(r).toMatch(/^\d+$/);
			expect((html.match(/÷ 100 =/g) ?? []).length).toBe(6);
			expect((html.match(/÷ 10 =/g) ?? []).length).toBe(6);
		}
	});
});
