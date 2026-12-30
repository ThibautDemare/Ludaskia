/* ============================================================
   Programme de calcul (#826, tranche A) : « J'applique un programme de calcul ».

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources : critère 5
   de l'issue (gelé), commentaire daté du 29/12/2026 (2 étapes dans environ 80 % des
   tirages, pas de division, une étape par phrase), arbitrages du 30/12 (D10 : valeurs
   dans [1, 200], sortie ≠ départ). Du contrat technique : noms, signatures, domaine
   (§ 3.2), comptes de série (§ 3.3), texte linéaire et correction (§ 3.4).

   L'énoncé AFFICHÉ est relu par un lecteur propre au test ; les valeurs étape par étape et
   le texte de correction attendu sont recalculés ici.

   Hors de ce fichier : la liste numérotée à l'écran et sur papier (indice `programme`,
   signature non arrêtée), le journal et la fiche imprimée (e2e).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	correctionProgramme,
	enonceProgramme,
	estExempleEtayageProgramme,
	estProgrammeAdmissible,
	exerciceProgramme,
	phraseEtape,
	sortieProgramme,
	tirerProgramme,
	tirerSerieProgrammes,
	valeursProgramme,
} from '../src/data/maths/programme-calcul';
import type { ProgrammeCalcul } from '../src/data/maths/programme-calcul';
import { genLessonItem, getLessonById } from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { genItems } from '../src/core/build';
import { etayagePour } from '../src/core/etayage';
import type { Exercise } from '../src/core/exercise';
import { checkItemAnswer, texteItemParle } from '../src/core/items';
import { randFloat, withSeed } from '../src/core/utils';

const L3 = 'math-programme-calcul';

type ExText = Extract<Exercise, { type: 'text' }>;
type OpEtape = '+' | '-' | '×';
interface Etape {
	op: OpEtape;
	nombre: number;
}
/** Un programme tel que le test le RELIT sur l'énoncé. */
interface Lu {
	depart: number;
	etapes: Etape[];
	texte: string;
}

/* ---------- Lecteur d'énoncé, propre au test ---------- */

const VERBE: Record<OpEtape, string> = { '+': 'Ajoute', '-': 'Soustrais', '×': 'Multiplie par' };
const RE_ENONCE =
	/^Nombre de départ\s*:\s*(\d+)\.\s+((?:(?:Ajoute|Soustrais|Multiplie par) \d+\.\s+)+)([^.?]+\?)\s*@$/;
const RE_ETAPE = /^(Ajoute|Soustrais|Multiplie par) (\d+)\.$/;

/** Relit « Nombre de départ : 5. Ajoute 2. Multiplie par 4. <question> ? @ ». Lève sur
 *  tout autre énoncé, en particulier une division (« Divise », critère 5 lu le 29/12). */
function lire(question: string): Lu {
	const m = RE_ENONCE.exec(question);
	if (!m) throw new Error(`énoncé illisible : « ${question} »`);
	const etapes = m[2]
		.trim()
		.split(/(?<=\.)\s+/)
		.map((phrase): Etape => {
			const e = RE_ETAPE.exec(phrase);
			if (!e) throw new Error(`étape illisible « ${phrase} » : « ${question} »`);
			const op: OpEtape = e[1] === 'Ajoute' ? '+' : e[1] === 'Soustrais' ? '-' : '×';
			return { op, nombre: Number(e[2]) };
		});
	return { depart: Number(m[1]), etapes, texte: question };
}

const prog = (depart: number, ...etapes: [OpEtape, number][]): ProgrammeCalcul => ({
	depart,
	etapes: etapes.map(([op, nombre]) => ({ op, nombre })),
});
const versLu = (p: ProgrammeCalcul): Lu => ({
	depart: p.depart,
	etapes: p.etapes,
	texte: JSON.stringify(p),
});

/* ---------- Calculs refaits par le test ---------- */

function applique(x: number, e: Etape): number {
	if (e.op === '+') return x + e.nombre;
	if (e.op === '-') return x - e.nombre;
	return x * e.nombre;
}
function valeurs(p: Lu): number[] {
	const v: number[] = [];
	let x = p.depart;
	for (const e of p.etapes) {
		x = applique(x, e);
		v.push(x);
	}
	return v;
}
const sortie = (p: Lu): number => valeurs(p)[valeurs(p).length - 1];
const dans = (v: number, min: number, max: number): boolean =>
	Number.isInteger(v) && v >= min && v <= max;

/** Écarts au domaine (critère 5, commentaire du 29/12, D10) ; vide si tout tient. */
function ecartsDomaine(p: Lu): string[] {
	const ec: string[] = [];
	const nom = p.texte;
	if (!dans(p.depart, 2, 20)) ec.push(`départ ${p.depart} hors de 2 à 20 : ${nom}`);
	if (p.etapes.length < 2 || p.etapes.length > 3)
		ec.push(`${p.etapes.length} étapes (critère 5 : 2 ou 3) : ${nom}`);
	const fois = p.etapes.filter((e) => e.op === '×');
	if (fois.length !== 1) ec.push(`${fois.length} multiplication(s), une attendue : ${nom}`);
	for (const e of fois) if (![2, 3, 4, 5, 10].includes(e.nombre)) ec.push(`× ${e.nombre} : ${nom}`);
	for (const e of p.etapes)
		if (e.op !== '×' && !dans(e.nombre, 2, 50))
			ec.push(`${e.op} ${e.nombre} hors de 2 à 50 : ${nom}`);
	for (const v of valeurs(p))
		if (!dans(v, 1, 200)) ec.push(`valeur ${v} hors de 1 à 200 (D10) : ${nom}`);
	if (p.etapes.length > 0 && sortie(p) === p.depart)
		ec.push(`sortie égale au départ (D10) : ${nom}`);
	return ec;
}

const cle = (p: Lu): string => `${p.depart}|${p.etapes.map((e) => `${e.op}${e.nombre}`).join(',')}`;
/** L'exemple de l'étayage (contrat § 3.5) : départ 6, ajoute 4, multiplie par 3. */
const ETAYAGE = '6|+4,×3';

/** Correction attendue (contrat § 3.4, avis mot pour mot) : une étape par phrase. */
function correctionAttendue(p: Lu): string {
	const v = valeurs(p);
	return [
		`Tu pars de ${p.depart}.`,
		...p.etapes.map((e, i) => `${VERBE[e.op]} ${e.nombre} : tu obtiens ${v[i]}.`),
	].join(' ');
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

function lecon(): LessonDef {
	const l = getLessonById(L3);
	if (!l) throw new Error(`leçon ${L3} absente du catalogue`);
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
		const seuls = Array.from({ length: 3000 }, () => enText(exerciceProgramme(tirerProgramme(r))));
		const series = Array.from({ length: 150 }, (_, g) =>
			tirerSerieProgrammes(8, prng(g + 1)).map((p) => enText(exerciceProgramme(p))),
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
			Array.from({ length: 3000 }, () => enText(l.exerciseType.generate({ level: 'cm1' }))),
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
	let p: Lu;
	try {
		p = lire(ex.question);
	} catch (err) {
		return [err instanceof Error ? err.message : String(err)];
	}
	const ec = ecartsDomaine(p);
	if (ex.answer !== String(sortie(p)))
		ec.push(`réponse stockée « ${ex.answer} », ${sortie(p)} attendu : ${ex.question}`);
	if (cle(p) === ETAYAGE) ec.push(`exemple de l'étayage tiré : ${ex.question}`);
	return ec;
}

/* ============================================================
   L'énoncé et le calcul (critère 5, contrat § 3.4)
   ============================================================ */

describe('énoncé : le nombre de départ, puis une étape par phrase', () => {
	it('exemple du contrat : départ 5, ajoute 2, multiplie par 4', () => {
		const p = prog(5, ['+', 2], ['×', 4]);
		const ex = enText(exerciceProgramme(p));
		expect(sansInsecable(ex.question)).toBe(
			'Nombre de départ : 5. Ajoute 2. Multiplie par 4. Quel nombre obtiens-tu à la fin ? @',
		);
		expect(sansInsecable(enonceProgramme(p))).toBe(sansInsecable(ex.question));
		expect(ex.answer).toBe('28');
		expect(valeursProgramme(p)).toEqual([7, 28]);
		expect(sortieProgramme(p)).toBe(28);
	});

	it.each([
		['+', 5, 'Ajoute 5.'],
		['-', 3, 'Soustrais 3.'],
		['×', 4, 'Multiplie par 4.'],
	] as const)('phraseEtape %s %s : « %s »', (op, nombre, phrase) => {
		expect(phraseEtape({ op, nombre })).toBe(phrase);
	});

	it('valeursProgramme et sortieProgramme : les valeurs refaites à la main, étape par étape', () => {
		const cas: [ProgrammeCalcul, number[]][] = [
			[prog(5, ['+', 2], ['×', 4]), [7, 28]],
			[prog(6, ['×', 3], ['+', 4]), [18, 22]],
			[prog(4, ['+', 3], ['×', 2], ['-', 5]), [7, 14, 9]],
			[prog(20, ['×', 10], ['-', 50]), [200, 150]],
		];
		for (const [p, v] of cas) {
			expect(valeursProgramme(p)).toEqual(v);
			expect(sortieProgramme(p)).toBe(v[v.length - 1]);
		}
	});

	it('le « : » de « Nombre de départ : » suit une espace insécable', () => {
		const fautifs = echantillonCatalogue()
			.map((ex) => ex.question)
			.filter((q) => /(^|[^\u00a0]):/.test(q));
		expect(premiers(fautifs)).toEqual([]);
	});
});

/* ============================================================
   Domaine (critère 5, commentaire du 29/12, D10)
   ============================================================ */

describe('domaine : estProgrammeAdmissible', () => {
	it('sur 20 000 programmes quelconques, n’admet que ce que les critères permettent, et admet quelque chose', () => {
		const r = prng(18);
		const tirer = (min: number, max: number): number => min + Math.floor(r() * (max - min + 1));
		const ops: OpEtape[] = ['+', '-', '×'];
		const ecarts: string[] = [];
		let admis = 0;
		for (let i = 0; i < 20000; i++) {
			const n = tirer(1, 4);
			const p = prog(
				tirer(0, 25),
				...Array.from({ length: n }, (): [OpEtape, number] => [ops[tirer(0, 2)], tirer(0, 60)]),
			);
			if (!estProgrammeAdmissible(p)) continue;
			admis++;
			ecarts.push(...ecartsDomaine(versLu(p)));
		}
		expect(premiers(ecarts), `${ecarts.length} programme(s) admis à tort`).toEqual([]);
		expect(admis).toBeGreaterThan(0);
	});

	it.each([
		['5, +2, ×4', prog(5, ['+', 2], ['×', 4])],
		['6, ×3, +4', prog(6, ['×', 3], ['+', 4])],
		['3, -2, ×5 : valeur 1 admise', prog(3, ['-', 2], ['×', 5])],
		['20, ×10, -50 : 200 atteint', prog(20, ['×', 10], ['-', 50])],
		['4, +3, ×2, -5 : trois étapes', prog(4, ['+', 3], ['×', 2], ['-', 5])],
	])('admis : %s', (_nom, p) => {
		expect(ecartsDomaine(versLu(p)), 'cas mal choisi par le test').toEqual([]);
		expect(estProgrammeAdmissible(p)).toBe(true);
	});

	it.each([
		['une seule étape', prog(5, ['+', 2])],
		['quatre étapes', prog(2, ['+', 2], ['×', 2], ['+', 2], ['+', 2])],
		['aucune multiplication', prog(5, ['+', 2], ['+', 3])],
		['deux multiplications', prog(5, ['×', 2], ['×', 3])],
		['× 6', prog(5, ['×', 6], ['+', 2])],
		['départ 1', prog(1, ['+', 2], ['×', 3])],
		['départ 21', prog(21, ['+', 2], ['×', 3])],
		['ajoute 1', prog(5, ['+', 1], ['×', 3])],
		['ajoute 51', prog(5, ['+', 51], ['×', 2])],
		['valeur 0', prog(3, ['-', 3], ['×', 2])],
		['valeur négative', prog(2, ['-', 5], ['×', 2])],
		['au-delà de 200', prog(20, ['×', 10], ['+', 10])],
		['sortie égale au départ', prog(5, ['×', 2], ['-', 5])],
	])('refusé : %s', (_nom, p) => {
		expect(estProgrammeAdmissible(p)).toBe(false);
	});
});

/* ============================================================
   Items tirés
   ============================================================ */

describe('items tirés : critère 5 sur un large échantillon', () => {
	it.each(ECHANTILLONS)(
		'%s : énoncé lisible, 2 ou 3 étapes, une seule ×, pas de division, valeurs dans [1, 200], sortie ≠ départ, réponse stockée juste',
		(_nom, echantillon) => {
			const ecarts = echantillon().flatMap(ecartsExercice);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it('tirage isolé : 3 étapes environ une fois sur cinq (commentaire du 29/12 : 2 étapes dans environ 80 %)', () => {
		const lus = echantillonCatalogue().map((ex) => lire(ex.question));
		const trois = lus.filter((p) => p.etapes.length === 3).length / lus.length;
		expect(trois).toBeGreaterThanOrEqual(0.15);
		expect(trois).toBeLessThanOrEqual(0.25);
	});

	it('tirage isolé : à 2 étapes, la × en premier environ une fois sur deux ; à 3 étapes, aux trois places', () => {
		const lus = echantillonCatalogue().map((ex) => lire(ex.question));
		const deux = lus.filter((p) => p.etapes.length === 2);
		const enPremier = deux.filter((p) => p.etapes[0].op === '×').length / deux.length;
		expect(enPremier).toBeGreaterThan(0.4);
		expect(enPremier).toBeLessThan(0.6);
		const places = new Set(
			lus.filter((p) => p.etapes.length === 3).map((p) => p.etapes.findIndex((e) => e.op === '×')),
		);
		expect([...places].sort()).toEqual([0, 1, 2]);
	});

	it('les deux signes + et - apparaissent', () => {
		const ops = new Set(
			echantillonCatalogue().flatMap((ex) => lire(ex.question).etapes.map((e) => e.op)),
		);
		expect([...ops].sort()).toEqual(['+', '-', '×']);
	});

	it.each(R_CONSTANTS)(
		'r constant %s : tirerProgramme termine et rend un programme admissible',
		(_nom, r) => {
			for (let i = 0; i < 20; i++)
				expect(ecartsExercice(enText(exerciceProgramme(tirerProgramme(r))))).toEqual([]);
		},
	);
});

/* ============================================================
   Série (contrat § 3.3)
   ============================================================ */

describe('série : round(n/5) programmes à 3 étapes, × avant / × après équilibrés, aucun doublon', () => {
	it('comptes exacts pour 0 à 20 items, quelle que soit la graine', () => {
		const ecarts: string[] = [];
		for (let n = 0; n <= 20; n++)
			for (let g = 1; g <= 10; g++) {
				const serie = tirerSerieProgrammes(n, prng(g)).map((p) =>
					lire(enText(exerciceProgramme(p)).question),
				);
				const quoi = `n = ${n}, graine ${g}`;
				if (serie.length !== n) ecarts.push(`${quoi} : ${serie.length} items`);
				const trois = serie.filter((p) => p.etapes.length === 3).length;
				if (trois !== Math.round(n / 5)) ecarts.push(`${quoi} : ${trois} à 3 étapes`);
				const deux = serie.filter((p) => p.etapes.length === 2);
				const avant = deux.filter((p) => p.etapes[0].op === '×').length;
				if (Math.abs(avant - (deux.length - avant)) > 1)
					ecarts.push(`${quoi} : × avant ${avant}, × après ${deux.length - avant}`);
			}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('fiche de 8 : deux programmes à 3 étapes ; fiche de 3 : un', () => {
		for (let g = 1; g <= 20; g++) {
			expect(tirerSerieProgrammes(8, prng(g)).filter((p) => p.etapes.length === 3)).toHaveLength(2);
			expect(tirerSerieProgrammes(3, prng(g)).filter((p) => p.etapes.length === 3)).toHaveLength(1);
		}
	});

	const doublons = (serie: Lu[]): string[] => {
		const vus = new Set<string>();
		const ec: string[] = [];
		for (const p of serie) {
			if (vus.has(cle(p))) ec.push(p.texte);
			vus.add(cle(p));
		}
		return ec;
	};

	it('jamais deux programmes identiques dans une série (8 et 20 items, 300 graines)', () => {
		const ecarts: string[] = [];
		for (const n of [8, 20])
			for (let g = 1; g <= 300; g++)
				ecarts.push(
					...doublons(
						tirerSerieProgrammes(n, prng(g)).map((p) =>
							lire(enText(exerciceProgramme(p)).question),
						),
					).map((x) => `n = ${n}, graine ${g} : ${x}`),
				);
		expect(premiers(ecarts)).toEqual([]);
	});

	it.each(R_CONSTANTS)(
		'r constant %s : séries de 3 et de 8 complètes, valides, sans doublon',
		(_nom, r) => {
			for (const n of [3, 8]) {
				const exs = tirerSerieProgrammes(n, r).map((p) => enText(exerciceProgramme(p)));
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
   Correction (contrat § 3.4) et saisie
   ============================================================ */

describe('correction : « Tu pars de d. », puis une phrase par étape, jamais en chaîne', () => {
	it('exemple du contrat : départ 5, ajoute 2, multiplie par 4', () => {
		const c = correctionProgramme(prog(5, ['+', 2], ['×', 4]));
		expect(sansInsecable(c.generale)).toBe(
			'Tu pars de 5. Ajoute 2 : tu obtiens 7. Multiplie par 4 : tu obtiens 28.',
		);
	});

	it('trois étapes, soustraction comprise', () => {
		const c = correctionProgramme(prog(4, ['+', 3], ['×', 2], ['-', 5]));
		expect(sansInsecable(c.generale)).toBe(
			'Tu pars de 4. Ajoute 3 : tu obtiens 7. Multiplie par 2 : tu obtiens 14. Soustrais 5 : tu obtiens 9.',
		);
	});

	it.each(ECHANTILLONS)(
		'%s : la correction de chaque item est celle que le test rédige',
		(_nom, echantillon) => {
			const ecarts: string[] = [];
			for (const ex of echantillon()) {
				const attendu = correctionAttendue(lire(ex.question));
				const obtenu = sansInsecable(ex.correction?.generale);
				if (obtenu !== attendu) ecarts.push(`« ${obtenu} » au lieu de « ${attendu} »`);
			}
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it('chaque « : » de la correction suit une espace insécable', () => {
		const fautifs = echantillonCatalogue()
			.map((ex) => ex.correction?.generale ?? '')
			.filter((t) => /(^|[^\u00a0]):/.test(t));
		expect(premiers(fautifs)).toEqual([]);
	});

	it('item de fiche : la sortie recalculée est acceptée, une voisine et le champ vide refusés', () => {
		const ecarts: string[] = [];
		for (let g = 1; g <= 150; g++) {
			const item = withSeed(g, () => genLessonItem(lecon(), 'cm1'));
			const s = sortie(lire(item.text));
			if (!checkItemAnswer(item, String(s))) ecarts.push(`bonne réponse refusée : ${item.text}`);
			if (checkItemAnswer(item, String(s + 1))) ecarts.push(`${s + 1} accepté : ${item.text}`);
			if (checkItemAnswer(item, '')) ecarts.push(`champ vide accepté : ${item.text}`);
			if (!item.correction?.generale)
				ecarts.push(`l'item n'a pas reçu la correction : ${item.text}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('lecture vocale : le départ puis chaque nombre des étapes, dans l’ordre, et rien d’autre (la sortie n’est pas dite)', () => {
		const ecarts: string[] = [];
		for (let g = 1; g <= 100; g++) {
			const item = withSeed(g, () => genLessonItem(lecon(), 'cm1'));
			const p = lire(item.text);
			const dit = texteItemParle(item);
			const attendus = [p.depart, ...p.etapes.map((e) => e.nombre)].map(String);
			if (JSON.stringify(dit.match(/\d+/g) ?? []) !== JSON.stringify(attendus))
				ecarts.push(`« ${dit} » : nombres ${attendus.join(', ')} attendus`);
			if (dit.includes('@')) ecarts.push(`« @ » dit : « ${dit} »`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Étayage (contrat § 3.5, #490)
   ============================================================ */

describe('étayage : départ 6, ajoute 4, multiplie par 3, jamais tiré', () => {
	it('au CM1, une règle et trois étapes au plus, qui déroulent 6 + 4 = 10 puis 10 × 3 = 30', () => {
		const contenu = etayagePour(lecon(), 'cm1');
		expect(contenu, 'aucun étayage au CM1').toBeDefined();
		expect(contenu?.regle).toBeTruthy();
		const etapes = contenu?.etapes ?? [];
		expect(etapes.length).toBeGreaterThan(0);
		expect(etapes.length).toBeLessThanOrEqual(3);
		const texte = etapes.join(' ');
		const i1 = texte.indexOf('6 + 4 = 10');
		const i2 = texte.indexOf('10 × 3 = 30');
		expect(i1, '6 + 4 = 10 manque').toBeGreaterThanOrEqual(0);
		expect(i2, '10 × 3 = 30 manque ou précède 6 + 4 = 10').toBeGreaterThan(i1);
	});

	it('estExempleEtayageProgramme reconnaît l’exemple, pas ses voisins', () => {
		expect(estExempleEtayageProgramme(prog(6, ['+', 4], ['×', 3]))).toBe(true);
		for (const p of [
			prog(6, ['×', 3], ['+', 4]),
			prog(6, ['+', 4], ['×', 2]),
			prog(7, ['+', 4], ['×', 3]),
		])
			expect(estExempleEtayageProgramme(p), JSON.stringify(p)).toBe(false);
	});

	it('jamais tiré : 20 000 tirages isolés, les séries, et le catalogue', () => {
		const tires: string[] = [];
		const r = prng(490);
		for (let i = 0; i < 20000; i++) {
			const p = lire(enText(exerciceProgramme(tirerProgramme(r))).question);
			if (cle(p) === ETAYAGE) tires.push(p.texte);
		}
		for (let g = 1; g <= 300; g++)
			for (const q of tirerSerieProgrammes(20, prng(g))) {
				const p = lire(enText(exerciceProgramme(q)).question);
				if (cle(p) === ETAYAGE) tires.push(p.texte);
			}
		for (const ex of echantillonCatalogue())
			if (cle(lire(ex.question)) === ETAYAGE) tires.push(ex.question);
		expect(tires.slice(0, 5)).toEqual([]);
	});
});

/* ============================================================
   Déterminisme
   ============================================================ */

describe('déterminisme du tirage', () => {
	it('même r injecté, même programme et même série', () => {
		for (const g of [1, 7, 826, 2026]) {
			expect(tirerProgramme(prng(g))).toEqual(tirerProgramme(prng(g)));
			expect(tirerSerieProgrammes(8, prng(g))).toEqual(tirerSerieProgrammes(8, prng(g)));
		}
	});

	it('le tirage injecté ne consomme pas l’aléa global', () => {
		const temoin = withSeed(5, () => randFloat());
		const apres = withSeed(5, () => {
			tirerProgramme(prng(9));
			tirerSerieProgrammes(8, prng(9));
			return randFloat();
		});
		expect(apres).toBe(temoin);
	});

	it('la construction de l’exercice est pure (aucun aléa caché)', () => {
		const r = prng(3);
		for (let i = 0; i < 30; i++) {
			const p = tirerProgramme(r);
			const [a, ...autres] = [1, 4, 7, 8].map((g) =>
				JSON.stringify(withSeed(g, () => exerciceProgramme(p))),
			);
			for (const x of autres) expect(x).toBe(a);
		}
	});

	it('même graine globale, même item du catalogue', () => {
		const tirer = (): string => withSeed(42, () => JSON.stringify(genLessonItem(lecon(), 'cm1')));
		expect(tirer()).toBe(tirer());
	});
});
