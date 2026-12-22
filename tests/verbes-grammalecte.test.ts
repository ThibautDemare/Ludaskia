/* ============================================================
   #797 — Les conjugaisons du formulaire de dictée viennent de Grammalecte 7.7, plus de
   LEFFF. Ce fichier tient la RECHERCHE runtime (`verbs-lookup.ts`), la CORRECTION des
   formes acceptées en plus (`genExerciseOrtho` → `checkAnswer`) et des GATES sur les
   données livrées (`src/data/francais/verbs/`).

   Attendus dérivés des critères gelés de l'issue et de la conjugaison française, jamais
   du générateur :
   - critère 1 : l'infinitif tapé décide de la graphie (« connaître » → « il connaît »,
     « connaitre » → « il connait ») ;
   - critère 2 : plus de LEFFF, ni en dépendance, ni dans un fichier de données ;
   - critère 4 : ATTRIBUTION.md nomme Grammalecte 7.7, Olivier R., la MPL 2.0 et la source ;
   - critère 5 : deux formes justes → la traditionnelle est affichée (paie, assied,
     étiquette, plaît), l'autre est comptée juste en mot caché comme en dictée ;
   - critère 6 (négatif) : « il sortit » n'est jamais juste pour « sortir », ni « je puis »
     pour « pouvoir » ;
   - critère 9 : falloir, pleuvoir, neiger sont des verbes ; une personne sans forme = '' ;
   - critère 10 : « oeuvrer » → « il oeuvre » (sans œ), « œuvrer » → « il œuvre » ;
   - critère 14 (négatif) : les données ne contiennent que le présent, sans forme inversée.
   Les gates de données ont chacune un cas fabriqué qui prouve qu'elles savent échouer.
   ============================================================ */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	cleLexique,
	estVerbe,
	lookupConjugaison,
	lookupConjugatedForms,
	normVerbKey,
	type Conjugaison,
} from '../src/data/francais/verbs-lookup';
import { genExerciseOrtho } from '../src/core/orthographe/exercise';
import { materialiserVerbes } from '../src/core/orthographe/verbes';
import { emptyOrthoState } from '../src/core/orthographe/store';
import { checkAnswer } from '../src/core/exercise';
import { etatHorsRotation } from '../src/core/revision';
import type { ModeOrtho, MotOrtho, VerbeConfig } from '../src/core/orthographe/types';

/* ---------- Outils ---------- */

const AUCUNE_VARIANTE = [[], [], [], [], [], []];

/** Conjugaison au présent, qui DOIT exister, avec la forme du contrat vérifiée au passage :
 *  six formes, six listes de variantes. */
async function conjugaison(infinitif: string): Promise<Conjugaison> {
	const c = await lookupConjugaison(infinitif, 'present');
	if (!c) throw new Error(`« ${infinitif} » introuvable dans le lexique`);
	expect(c.formes).toHaveLength(6);
	expect(c.variantes).toHaveLength(6);
	return c;
}

/** Une cible verbe en banque, construite à la main (indépendante du générateur). */
function cible(mot: string, variantes?: string[]): MotOrtho {
	return {
		id: 'v:test#present#2',
		mot,
		variantes,
		contexte: { avant: 'il', apres: '' },
		entourage: [],
		atelierFait: false,
		validation: { motCache: false, tuiles: false, dictee: false },
		revision: etatHorsRotation(),
		origine: 'verbe',
	};
}

const accepte = (mot: MotOrtho, mode: ModeOrtho, saisie: string): boolean =>
	checkAnswer(genExerciseOrtho(mot, mode), saisie);

const verbe = (infinitif: string, pronoms: number[]): VerbeConfig => ({
	kind: 'verbe',
	infinitif,
	pronoms,
	temps: ['present'],
});

/** La cible matérialisée depuis le VRAI lexique pour un verbe et un pronom. */
async function cibleReelle(infinitif: string, person: number): Promise<MotOrtho> {
	const cibles = await materialiserVerbes(emptyOrthoState(), [verbe(infinitif, [person])], 0);
	expect(cibles, `aucune cible pour « ${infinitif} »`).toHaveLength(1);
	return cibles[0];
}

/* ---------- Données livrées, lues telles quelles ---------- */

const DOSSIER = 'src/data/francais/verbs';

interface EntreeLivree {
	present: string[];
	variantes?: { present: string[][] };
}
type ShardLivre = Record<string, EntreeLivree>;
interface EntreeManifeste {
	first: string;
	file: string;
}

const lireJson = (fichier: string): unknown =>
	JSON.parse(readFileSync(join(DOSSIER, fichier), 'utf8'));

const MANIFESTE = lireJson('manifest.json') as EntreeManifeste[];
const SHARDS = new Map<string, ShardLivre>(
	readdirSync(DOSSIER)
		.filter((f) => /^verbs-.*\.json$/.test(f))
		.sort()
		.map((f) => [f, lireJson(f) as ShardLivre]),
);

const variantesDe = (e: EntreeLivree): string[][] => e.variantes?.present ?? AUCUNE_VARIANTE;

/** Entrée livrée d'un verbe, cherchée dans TOUS les shards (sans passer par le runtime). */
function entreeLivree(cle: string): EntreeLivree {
	for (const shard of SHARDS.values()) {
		const e = shard[cle];
		if (e) return e;
	}
	throw new Error(`clé « ${cle} » absente des données livrées`);
}
const toutesLesFormes = (e: EntreeLivree): string[] => [...e.present, ...variantesDe(e).flat()];

/** Pronom postposé (forme inversée) : « mangé-je », « chante-t-il ». */
const INVERSION = /-(?:t-)?(?:je|tu|il|elle|on|nous|vous|ils|elles)$/;

/** Écarts d'une entrée aux invariants du format livré. Vide = conforme. */
function ecartsEntrees(shards: Map<string, ShardLivre>): string[] {
	const ecarts: string[] = [];
	for (const [fichier, shard] of shards) {
		for (const [cle, e] of Object.entries(shard)) {
			const ici = `${fichier}/${cle}`;
			if (/[œæŒÆ]/.test(cle)) ecarts.push(`${ici} : ligature dans la clé`);
			if (cle !== cle.toLocaleLowerCase('fr')) ecarts.push(`${ici} : majuscule dans la clé`);
			if (e.present.length !== 6) ecarts.push(`${ici} : ${e.present.length} formes`);
			if (e.present.every((f) => f === '')) ecarts.push(`${ici} : aucune forme`);
			const vs = variantesDe(e);
			if (vs.length !== 6) ecarts.push(`${ici} : ${vs.length} listes de variantes`);
			vs.forEach((liste, p) => {
				const principale = e.present[p];
				if (liste.length > 0 && principale === '')
					ecarts.push(`${ici} : variante sans forme principale (personne ${p})`);
				if (liste.includes(principale))
					ecarts.push(`${ici} : variante = principale (${principale})`);
				if (new Set(liste).size !== liste.length) ecarts.push(`${ici} : variante en double`);
				if (liste.includes('')) ecarts.push(`${ici} : variante vide`);
			});
			for (const f of toutesLesFormes(e)) {
				if (INVERSION.test(f)) ecarts.push(`${ici} : forme inversée ${f}`);
			}
			// « chanté-je » / « chantè-je » sans le pronom : jamais un présent de « je ».
			for (const f of [e.present[0], ...vs[0]]) {
				if (/[éè]$/.test(f)) ecarts.push(`${ici} : 1re personne inversée ${f}`);
			}
		}
	}
	return ecarts;
}

/** Écarts entre le manifeste et les shards : la recherche dichotomique du runtime ne trouve
 *  une clé QUE si elle est dans le shard que désigne le manifeste (comparaison brute). */
function ecartsDichotomie(manifeste: EntreeManifeste[], shards: Map<string, ShardLivre>): string[] {
	const ecarts: string[] = [];
	const listes = new Set(manifeste.map((m) => m.file));
	for (const f of shards.keys()) if (!listes.has(f)) ecarts.push(`${f} absent du manifeste`);
	manifeste.forEach((m, i) => {
		const shard = shards.get(m.file);
		if (!shard) {
			ecarts.push(`${m.file} : fichier manquant`);
			return;
		}
		const suivante = manifeste[i + 1]?.first;
		if (suivante !== undefined && !(m.first < suivante))
			ecarts.push(`${m.file} : manifeste non trié`);
		const cles = Object.keys(shard);
		if (!cles.includes(m.first)) ecarts.push(`${m.file} : « ${m.first} » n'y est pas`);
		for (const k of cles) {
			if (k < m.first || (suivante !== undefined && k >= suivante))
				ecarts.push(`${m.file} : « ${k} » hors de [${m.first}, ${suivante ?? '∞'}[`);
		}
	});
	return ecarts;
}

/* ============================================================ */

describe('critère 1 — l’infinitif tapé décide de la graphie', () => {
	it('« connaître » donne le présent traditionnel : il connaît', async () => {
		expect(await lookupConjugatedForms('connaître', 'present')).toEqual([
			'connais',
			'connais',
			'connaît',
			'connaissons',
			'connaissez',
			'connaissent',
		]);
	});

	it('« connaitre » (orthographe rectifiée) donne « il connait », jamais « connaît »', async () => {
		expect(await lookupConjugatedForms('connaitre', 'present')).toEqual([
			'connais',
			'connais',
			'connait',
			'connaissons',
			'connaissez',
			'connaissent',
		]);
	});

	it('lookupConjugatedForms renvoie exactement les formes de lookupConjugaison', async () => {
		for (const inf of ['connaître', 'étiqueter', 'falloir']) {
			const c = await conjugaison(inf);
			expect(await lookupConjugatedForms(inf, 'present')).toEqual(c.formes);
		}
	});

	it('verbe inconnu ou saisie vide : null, et estVerbe faux', async () => {
		expect(await lookupConjugaison('zzzxqyw', 'present')).toBeNull();
		expect(await lookupConjugaison('', 'present')).toBeNull();
		expect(await estVerbe('zzzxqyw')).toBe(false);
	});
});

describe('critère 10 — ligatures : la graphie du parent est gardée', () => {
	it('cleLexique : œ → oe et æ → ae, après la normalisation de normVerbKey', () => {
		expect(cleLexique('œuvrer')).toBe('oeuvrer');
		expect(cleLexique('  Œuvrer ')).toBe('oeuvrer'); // majuscule ligaturée
		expect(cleLexique('manœuvrer')).toBe('manoeuvrer'); // ligature au milieu du mot
		expect(cleLexique('tæster')).toBe('taester');
		expect(cleLexique("s'œuvrer")).toBe('oeuvrer'); // pronominal retiré, comme normVerbKey
	});

	it('cleLexique ne retire aucun accent : « connaître » et « connaitre » restent deux clés', () => {
		expect(cleLexique('connaître')).toBe('connaître');
		expect(cleLexique('connaitre')).toBe('connaitre');
		expect(cleLexique('Étiqueter')).toBe('étiqueter');
	});

	it('normVerbKey reste inchangé et garde « œ » : les ids des cibles déjà en banque ne bougent pas', () => {
		// Changer normVerbKey changerait les ids `v:…` et orphelinerait la progression enregistrée.
		expect(normVerbKey('Œuvrer')).toBe('œuvrer');
		expect(normVerbKey('oeuvrer')).toBe('oeuvrer');
	});

	it('« oeuvrer » donne « il oeuvre », sans aucune forme en œ', async () => {
		const formes = await lookupConjugatedForms('oeuvrer', 'present');
		expect(formes).toEqual(['oeuvre', 'oeuvres', 'oeuvre', 'oeuvrons', 'oeuvrez', 'oeuvrent']);
		expect((await conjugaison('oeuvrer')).variantes.flat().join('')).not.toMatch(/[œŒ]/);
	});

	it('« œuvrer » (et « Œuvrer ») donne « il œuvre »', async () => {
		const attendu = ['œuvre', 'œuvres', 'œuvre', 'œuvrons', 'œuvrez', 'œuvrent'];
		expect(await lookupConjugatedForms('œuvrer', 'present')).toEqual(attendu);
		expect(await lookupConjugatedForms('Œuvrer', 'present')).toEqual(attendu);
	});

	it('ligature au milieu du mot : « manoeuvrer » → « manoeuvre », « manœuvrer » → « manœuvre »', async () => {
		expect((await lookupConjugatedForms('manoeuvrer', 'present'))?.[2]).toBe('manoeuvre');
		expect((await lookupConjugatedForms('manœuvrer', 'present'))?.[2]).toBe('manœuvre');
	});
});

describe('critère 9 — verbes incomplets : une personne sans forme vaut ""', () => {
	it('« falloir » est un verbe, et n’a que « il faut »', async () => {
		expect(await estVerbe('falloir')).toBe(true);
		const c = await conjugaison('falloir');
		expect(c.formes).toEqual(['', '', 'faut', '', '', '']);
		expect(c.variantes).toEqual(AUCUNE_VARIANTE);
	});

	it('« pleuvoir » : « il pleut » et « ils pleuvent » (ce que le dictionnaire permet est permis)', async () => {
		expect(await estVerbe('pleuvoir')).toBe(true);
		expect((await conjugaison('pleuvoir')).formes).toEqual(['', '', 'pleut', '', '', 'pleuvent']);
	});

	it('« neiger » : « il neige », pas de « je »', async () => {
		expect(await estVerbe('neiger')).toBe(true);
		const { formes } = await conjugaison('neiger');
		expect(formes[2]).toBe('neige');
		expect(formes[0]).toBe('');
	});
});

describe('critère 5 — deux formes justes : la traditionnelle affichée, l’autre acceptée', () => {
	it('-eler/-eter : « étiqueter » → étiquette, « étiquète » en variante', async () => {
		const c = await conjugaison('étiqueter');
		expect(c.formes).toEqual([
			'étiquette',
			'étiquettes',
			'étiquette',
			'étiquetons',
			'étiquetez',
			'étiquettent',
		]);
		expect(c.variantes[0]).toContain('étiquète');
		expect(c.variantes[1]).toContain('étiquètes');
		expect(c.variantes[2]).toContain('étiquète');
		expect(c.variantes[5]).toContain('étiquètent');
		expect(c.variantes[3]).toEqual([]); // nous étiquetons : une seule graphie
		expect(c.variantes[4]).toEqual([]);
	});

	it('-ayer : « payer » → paie, « paye » en variante', async () => {
		const c = await conjugaison('payer');
		expect(c.formes).toEqual(['paie', 'paies', 'paie', 'payons', 'payez', 'paient']);
		expect(c.variantes[0]).toContain('paye');
		expect(c.variantes[1]).toContain('payes');
		expect(c.variantes[2]).toContain('paye');
		expect(c.variantes[5]).toContain('payent');
		expect(c.variantes[3]).toEqual([]);
	});

	it('-ayer : « balayer » → balaie, « balaye » en variante', async () => {
		const c = await conjugaison('balayer');
		expect(c.formes[2]).toBe('balaie');
		expect(c.variantes[2]).toContain('balaye');
	});

	it('asseoir : assied affiché, la conjugaison en « assoi- » acceptée', async () => {
		const c = await conjugaison('asseoir');
		expect(c.formes).toEqual(['assieds', 'assieds', 'assied', 'asseyons', 'asseyez', 'asseyent']);
		expect(c.variantes[0]).toContain('assois');
		expect(c.variantes[2]).toContain('assoit');
		expect(c.variantes[3]).toContain('assoyons');
		expect(c.variantes[5]).toContain('assoient');
	});

	it('plaire : plaît affiché, « plait » accepté, rien d’autre ne bouge', async () => {
		const c = await conjugaison('plaire');
		expect(c.formes).toEqual(['plais', 'plais', 'plaît', 'plaisons', 'plaisez', 'plaisent']);
		expect(c.variantes[2]).toContain('plait');
		expect(c.variantes[0]).toEqual([]);
	});
});

describe('critère 6 (négatif) — seule une variante orthographique est acceptée', () => {
	it('« sortir » : aucune variante, donc jamais « sortit » (homographe juridique)', async () => {
		const c = await conjugaison('sortir');
		expect(c.formes).toEqual(['sors', 'sors', 'sort', 'sortons', 'sortez', 'sortent']);
		expect(c.variantes).toEqual(AUCUNE_VARIANTE);
	});

	it('« pouvoir » : « je peux », jamais « je puis » (forme littéraire), « peuvent » (3pl!) gardé', async () => {
		const c = await conjugaison('pouvoir');
		expect(c.formes).toEqual(['peux', 'peux', 'peut', 'pouvons', 'pouvez', 'peuvent']);
		expect(c.variantes).toEqual(AUCUNE_VARIANTE);
	});
});

describe('correction — formes acceptées en plus d’une cible (variantes → answers)', () => {
	const etiquette = cible('étiquette', ['étiquète']);

	it.each<ModeOrtho>(['dictee', 'motCache'])(
		'%s : la forme affichée et sa variante sont justes',
		(mode) => {
			expect(accepte(etiquette, mode, 'étiquette')).toBe(true);
			expect(accepte(etiquette, mode, 'étiquète')).toBe(true);
			// Saisie décomposée (NFD, certains claviers) et espaces : même normalisation que `mot`.
			expect(accepte(etiquette, mode, ' e\u0301tique\u0300te ')).toBe(true);
		},
	);

	it.each<ModeOrtho>(['dictee', 'motCache'])('%s : une graphie voisine reste fausse', (mode) => {
		expect(accepte(etiquette, mode, 'étiquete')).toBe(false);
		expect(accepte(etiquette, mode, 'etiquète')).toBe(false); // accent exigé
		expect(accepte(etiquette, mode, 'étiquettes')).toBe(false);
	});

	it('la réponse de référence reste la forme affichée, la variante est à part', () => {
		const ex = genExerciseOrtho(etiquette, 'dictee');
		expect(ex).toMatchObject({ type: 'dictee', answer: 'étiquette', answers: ['étiquète'] });
	});

	it('tuiles : lettres de la forme traditionnelle seulement', () => {
		const ex = genExerciseOrtho(etiquette, 'tuiles');
		if (ex.type !== 'tuiles') throw new Error(`type ${ex.type}`);
		expect(ex.answer).toBe('étiquette');
		expect([...ex.lettres].sort()).toEqual([...'étiquette'].sort());
	});
});

describe('chaîne complète sur le vrai lexique : cible matérialisée → correction', () => {
	it('critère 5 : « il étiquète » est compté juste, « étiquette » est la forme affichée', async () => {
		const c = await cibleReelle('étiqueter', 2);
		expect(c.mot).toBe('étiquette');
		for (const mode of ['dictee', 'motCache'] as const) {
			expect(accepte(c, mode, 'étiquète')).toBe(true);
			expect(accepte(c, mode, 'étiquette')).toBe(true);
		}
	});

	it('critère 6 : « il sortit » est faux pour « sortir »', async () => {
		const c = await cibleReelle('sortir', 2);
		expect(c.mot).toBe('sort');
		for (const mode of ['dictee', 'motCache'] as const) {
			expect(accepte(c, mode, 'sortit')).toBe(false);
		}
	});

	it('critère 6 : « je puis » est faux pour « pouvoir »', async () => {
		const c = await cibleReelle('pouvoir', 0);
		expect(c.mot).toBe('peux');
		for (const mode of ['dictee', 'motCache'] as const) {
			expect(accepte(c, mode, 'puis')).toBe(false);
		}
	});
});

describe('critère 2 — Grammalecte seule source', () => {
	it('package.json ne dépend plus de french-verbs-lefff ni de french-verbs', () => {
		const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
			dependencies?: Record<string, string>;
			devDependencies?: Record<string, string>;
		};
		const deps = { ...pkg.dependencies, ...pkg.devDependencies };
		expect(Object.keys(deps)).not.toContain('french-verbs-lefff');
		expect(Object.keys(deps)).not.toContain('french-verbs');
	});

	it('aucun fichier de données de src/data ne mentionne LEFFF', () => {
		const fichiers: string[] = [];
		const parcourir = (dir: string): void => {
			for (const e of readdirSync(dir)) {
				const p = join(dir, e);
				if (statSync(p).isDirectory()) parcourir(p);
				else if (!/\.ts$/.test(e)) fichiers.push(p);
			}
		};
		parcourir('src/data');
		expect(fichiers.length).toBeGreaterThan(0);
		const fautifs = fichiers.filter((f) => /lefff/i.test(readFileSync(f, 'utf8')));
		expect(fautifs).toEqual([]);
	});
});

describe('critère 4 — ATTRIBUTION.md', () => {
	const attribution = readFileSync(join(DOSSIER, 'ATTRIBUTION.md'), 'utf8');

	it('nomme Grammalecte 7.7, Olivier R., la MPL 2.0 et l’adresse de la source', () => {
		expect(attribution).toContain('Grammalecte');
		expect(attribution).toMatch(/\b7\.7\b/);
		expect(attribution).toContain('Olivier R.');
		expect(attribution).toMatch(/MPL[\s-]*2\.0/);
		expect(attribution).toMatch(/https:\/\/[^\s)>]*grammalecte\.net/);
	});
});

describe('critère 14 et invariants — données livrées', () => {
	it('chaque entrée respecte le format : 6 formes, variantes ≠ principale, ni ligature ni forme inversée', () => {
		expect(SHARDS.size).toBeGreaterThan(1);
		expect(ecartsEntrees(SHARDS)).toEqual([]);
	});

	it('chaque clé est déjà sous sa forme cleLexique (sinon le runtime ne la trouve jamais)', () => {
		const fautives: string[] = [];
		for (const shard of SHARDS.values()) {
			for (const cle of Object.keys(shard)) if (cleLexique(cle) !== cle) fautives.push(cle);
		}
		expect(fautives).toEqual([]);
	});

	it('chaque clé est dans le shard que le manifeste désigne (dichotomie brute)', () => {
		expect(ecartsDichotomie(MANIFESTE, SHARDS)).toEqual([]);
	});

	it('présent seulement : « finir » → finissent, jamais finirent ni finisse', () => {
		const e = entreeLivree('finir');
		expect(e.present).toEqual(['finis', 'finis', 'finit', 'finissons', 'finissez', 'finissent']);
		expect(toutesLesFormes(e)).not.toContain('finirent');
		expect(toutesLesFormes(e)).not.toContain('finisse');
	});

	it('présent seulement : « sortir » sans sortit, « venir » sans vint, « chanter » sans chanté-je', () => {
		expect(toutesLesFormes(entreeLivree('sortir'))).not.toContain('sortit');
		expect(toutesLesFormes(entreeLivree('venir'))).not.toContain('vint');
		const chanter = toutesLesFormes(entreeLivree('chanter'));
		expect(chanter).not.toContain('chanté');
		expect(chanter).not.toContain('chantè');
		expect(entreeLivree('chanter').present[0]).toBe('chante');
	});

	/* Preuves que les gates savent échouer : chaque cas fabriqué porte UN défaut. */
	const entree = (present: string[], variantes?: string[][]): EntreeLivree =>
		variantes ? { present, variantes: { present: variantes } } : { present };
	const MANGER = ['mange', 'manges', 'mange', 'mangeons', 'mangez', 'mangent'];

	it.each<[string, ShardLivre]>([
		['forme inversée avec pronom', { manger: entree(['mangé-je', ...MANGER.slice(1)]) }],
		[
			'forme inversée sans pronom (1isg)',
			{ chanter: entree(['chantè', 'chantes', 'chante', 'chantons', 'chantez', 'chantent']) },
		],
		['variante égale à la principale', { manger: entree(MANGER, [['mange'], [], [], [], [], []]) }],
		[
			'variante sans forme principale',
			{ falloir: entree(['', '', 'faut', '', '', ''], [['faux'], [], [], [], [], []]) },
		],
		[
			'variante en double',
			{
				payer: entree(
					['paie', 'paies', 'paie', 'payons', 'payez', 'paient'],
					[['paye', 'paye'], [], [], [], [], []],
				),
			},
		],
		[
			'clé ligaturée',
			{ œuvrer: entree(['œuvre', 'œuvres', 'œuvre', 'œuvrons', 'œuvrez', 'œuvrent']) },
		],
		['entrée sans aucune forme', { vide: entree(['', '', '', '', '', '']) }],
		['cinq formes', { manger: entree(MANGER.slice(1)) }],
	])('la gate de format échoue sur : %s', (_cas, shard) => {
		expect(ecartsEntrees(new Map([['verbs-00.json', shard]]))).not.toEqual([]);
	});

	it('la gate de dichotomie échoue sur une clé rangée par ordre alphabétique « humain »', () => {
		// « décélérer » < « distraire » pour localeCompare, mais pas en comparaison brute
		// (é = U+00E9 > i) : le runtime la chercherait dans le 2e shard.
		const manifeste = [
			{ first: 'abaisser', file: 'verbs-00.json' },
			{ first: 'distraire', file: 'verbs-01.json' },
		];
		const shards = new Map<string, ShardLivre>([
			['verbs-00.json', { abaisser: entree(MANGER), décélérer: entree(MANGER) }],
			['verbs-01.json', { distraire: entree(MANGER) }],
		]);
		expect(ecartsDichotomie(manifeste, shards)).not.toEqual([]);
		shards.set('verbs-00.json', { abaisser: entree(MANGER) });
		shards.set('verbs-01.json', { distraire: entree(MANGER), décélérer: entree(MANGER) });
		expect(ecartsDichotomie(manifeste, shards)).toEqual([]); // témoin : rangée, elle passe
	});
});
