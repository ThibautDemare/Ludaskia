/* ============================================================
   #797 — Matérialisation des cibles verbe après le passage à Grammalecte : ce que vit
   l'enfant d'une liste DÉJÀ en cours, et les verbes incomplets.

   Attendus dérivés des critères gelés de l'issue (règle « Figer » choisie par le
   mainteneur), pas de `materialiserVerbes` :
   - critère 8 : un pronom sans forme ne crée aucune cible (« falloir » n'a pas de « je ») ;
   - critère 11 : une forme déjà enregistrée ne change plus (« il balaye » reste « balaye »),
     et l'autre forme juste (« balaie ») y est acceptée ;
   - critère 12 : un verbe configuré absent de Grammalecte reste dans la liste avec ses formes
     enregistrées (« abéliser », présent dans LEFFF, absent de Grammalecte).
   Les cibles « déjà en banque » sont fabriquées avec `expanseVerbe` et les formes de
   l'ANCIEN lexique : c'est ainsi qu'un lancement antérieur les a laissées.
   ============================================================ */
import { describe, expect, it } from 'vitest';
import { cibleVerbeId, expanseVerbe, materialiserVerbes } from '../src/core/orthographe/verbes';
import { emptyOrthoState } from '../src/core/orthographe/store';
import { genExerciseOrtho } from '../src/core/orthographe/exercise';
import { checkAnswer } from '../src/core/exercise';
import {
	estVerbe,
	lookupConjugaison,
	type FormesConjuguees,
	type VerbTense,
} from '../src/data/francais/verbs-lookup';
import type { ModeOrtho, MotOrtho, OrthoState, VerbeConfig } from '../src/core/orthographe/types';

const TOUS = [0, 1, 2, 3, 4, 5];
const MODES_SAISIE: ModeOrtho[] = ['dictee', 'motCache'];

const verbe = (infinitif: string, pronoms: number[], complement?: string): VerbeConfig => ({
	kind: 'verbe',
	infinitif,
	pronoms,
	temps: ['present'],
	complement,
});
const map = (f: FormesConjuguees) => new Map<VerbTense, FormesConjuguees>([['present', f]]);
const accepte = (mot: MotOrtho, mode: ModeOrtho, saisie: string): boolean =>
	checkAnswer(genExerciseOrtho(mot, mode), saisie);

/** Cibles laissées en banque par un lancement antérieur, avec les formes de l'époque. */
function dejaEnBanque(st: OrthoState, cfg: VerbeConfig, formes: FormesConjuguees): MotOrtho[] {
	const cibles = expanseVerbe(cfg, map(formes), 0);
	for (const c of cibles) st.banque[c.id] = c;
	return cibles;
}

/** Formes de « balayer » telles que LEFFF les donnait (« balaye »). */
const BALAYER_LEFFF: FormesConjuguees = [
	'balaye',
	'balayes',
	'balaye',
	'balayons',
	'balayez',
	'balayent',
];

/* ============================================================ */

describe('expanseVerbe (pur) — variantes et personnes sans forme', () => {
	const ETIQUETER: FormesConjuguees = [
		'étiquette',
		'étiquettes',
		'étiquette',
		'étiquetons',
		'étiquetez',
		'étiquettent',
	];
	const VARIANTES = new Map<VerbTense, string[][]>([
		['present', [['étiquète'], ['étiquètes'], ['étiquète'], [], [], ['étiquètent']]],
	]);

	it('pose sur chaque cible les variantes de SA personne, aucune quand elle n’en a pas', () => {
		const [je, il, nous] = expanseVerbe(
			verbe('étiqueter', [0, 2, 3]),
			map(ETIQUETER),
			0,
			VARIANTES,
		);
		expect(je.mot).toBe('étiquette');
		expect(je.variantes).toEqual(['étiquète']);
		expect(il.variantes).toEqual(['étiquète']);
		expect(nous.mot).toBe('étiquetons');
		expect(nous.variantes ?? []).toEqual([]);
	});

	it('critère 8 : une personne sans forme ("") ne crée aucune cible', () => {
		const cibles = expanseVerbe(verbe('falloir', TOUS), map(['', '', 'faut', '', '', '']), 0);
		expect(cibles.map((c) => c.id)).toEqual([cibleVerbeId('falloir', 'present', 2)]);
		expect(cibles[0].mot).toBe('faut');
	});
});

describe('critère 8 — un pronom sans forme ne crée aucune cible (vrai lexique)', () => {
	it('« falloir » avec tous les pronoms : seule « il faut » est créée', async () => {
		const st = emptyOrthoState();
		const cibles = await materialiserVerbes(st, [verbe('falloir', TOUS)], 0);
		expect(cibles.map((c) => c.mot)).toEqual(['faut']);
		expect(Object.keys(st.banque)).toEqual([cibleVerbeId('falloir', 'present', 2)]);
		expect(st.banque[cibleVerbeId('falloir', 'present', 0)]).toBeUndefined();
	});

	it('« pleuvoir » avec tous les pronoms : « il pleut » et « ils pleuvent »', async () => {
		const st = emptyOrthoState();
		const cibles = await materialiserVerbes(st, [verbe('pleuvoir', TOUS)], 0);
		expect(cibles.map((c) => [c.id, c.mot])).toEqual([
			[cibleVerbeId('pleuvoir', 'present', 2), 'pleut'],
			[cibleVerbeId('pleuvoir', 'present', 5), 'pleuvent'],
		]);
	});
});

describe('critère 11 — une forme déjà enregistrée ne change plus', () => {
	it('« il balaye » enregistré reste « balaye », et « balaie » y est compté juste', async () => {
		const st = emptyOrthoState();
		dejaEnBanque(st, verbe('balayer', [2]), BALAYER_LEFFF);
		const [il] = await materialiserVerbes(st, [verbe('balayer', [2])], 1000);
		expect(il.mot).toBe('balaye');
		expect(il.variantes ?? []).not.toContain(il.mot);
		for (const mode of MODES_SAISIE) {
			expect(accepte(il, mode, 'balaye'), mode).toBe(true);
			expect(accepte(il, mode, 'balaie'), mode).toBe(true);
			expect(accepte(il, mode, 'balai'), mode).toBe(false);
		}
	});

	it('la cible figée reste le même objet : progression gardée, complément rafraîchi', async () => {
		const st = emptyOrthoState();
		const [avant] = dejaEnBanque(st, verbe('balayer', [2], 'la cour'), BALAYER_LEFFF);
		avant.validation.dictee = true;
		const [apres] = await materialiserVerbes(st, [verbe('balayer', [2], 'le salon')], 1000);
		expect(apres).toBe(avant);
		expect(apres.mot).toBe('balaye');
		expect(apres.validation.dictee).toBe(true);
		expect(apres.contexte?.apres).toBe(' le salon');
	});

	it('seules les cibles existantes sont figées : un pronom ajouté suit Grammalecte', async () => {
		const st = emptyOrthoState();
		dejaEnBanque(st, verbe('balayer', [2]), BALAYER_LEFFF);
		const [je, il] = await materialiserVerbes(st, [verbe('balayer', [0, 2])], 1000);
		expect(je.id).toBe(cibleVerbeId('balayer', 'present', 0));
		expect(je.mot).toBe('balaie'); // nouvelle cible : forme traditionnelle affichée
		expect(je.variantes).toContain('balaye');
		expect(il.mot).toBe('balaye'); // cible existante : figée
	});
});

describe('critère 12 — un verbe absent du lexique garde ses formes enregistrées', () => {
	it('« abéliser » (LEFFF, pas Grammalecte) reste dans la liste avec ses formes', async () => {
		expect(await estVerbe('abéliser')).toBe(false); // prémisse du critère
		const st = emptyOrthoState();
		const avant = dejaEnBanque(st, verbe('abéliser', [0, 2]), [
			'abélise',
			'abélises',
			'abélise',
			'abélisons',
			'abélisez',
			'abélisent',
		]);
		const cibles = await materialiserVerbes(st, [verbe('abéliser', [0, 2])], 1000);
		expect(cibles).toHaveLength(2);
		expect(cibles[0]).toBe(avant[0]);
		expect(cibles[1]).toBe(avant[1]);
		expect(cibles.map((c) => c.mot)).toEqual(['abélise', 'abélise']);
	});

	it('verbe inconnu (quel que soit le lexique) : ses cibles enregistrées restent, dans l’ordre de la liste', async () => {
		const st = emptyOrthoState();
		const [ancienne] = dejaEnBanque(st, verbe('zzzxqyw', [0]), [
			'zzzxqye',
			'zzzxqyes',
			'zzzxqye',
			'zzzxqyons',
			'zzzxqyez',
			'zzzxqyent',
		]);
		const cibles = await materialiserVerbes(
			st,
			[verbe('zzzxqyw', [0]), verbe('manger', [2])],
			1000,
		);
		expect(cibles.map((c) => c.id)).toEqual([
			cibleVerbeId('zzzxqyw', 'present', 0),
			cibleVerbeId('manger', 'present', 2),
		]);
		expect(cibles[0]).toBe(ancienne);
		expect(cibles[0].mot).toBe('zzzxqye');
	});

	it('verbe inconnu : un pronom jamais enregistré n’est pas inventé', async () => {
		const st = emptyOrthoState();
		dejaEnBanque(st, verbe('zzzxqyw', [0]), [
			'zzzxqye',
			'zzzxqyes',
			'zzzxqye',
			'zzzxqyons',
			'zzzxqyez',
			'zzzxqyent',
		]);
		const cibles = await materialiserVerbes(st, [verbe('zzzxqyw', [0, 2])], 1000);
		expect(cibles.map((c) => c.id)).toEqual([cibleVerbeId('zzzxqyw', 'present', 0)]);
		expect(st.banque[cibleVerbeId('zzzxqyw', 'present', 2)]).toBeUndefined();
	});

	it('verbe inconnu : les variantes enregistrées restent acceptées (« balaie » cible, « balaye » variante)', async () => {
		// Calque fictif de « balayer » : le lexique ne le connaît pas, mais un lancement
		// antérieur a laissé « il zzbalaie » avec la variante « zzbalaye ».
		expect(await estVerbe('zzbalayer')).toBe(false); // prémisse du critère
		const st = emptyOrthoState();
		const cfg = verbe('zzbalayer', [2]);
		const formes: FormesConjuguees = [
			'zzbalaie',
			'zzbalaies',
			'zzbalaie',
			'zzbalayons',
			'zzbalayez',
			'zzbalaient',
		];
		const variantes = new Map<VerbTense, string[][]>([
			['present', [['zzbalaye'], ['zzbalayes'], ['zzbalaye'], [], [], ['zzbalayent']]],
		]);
		const [avant] = expanseVerbe(cfg, map(formes), 0, variantes);
		st.banque[avant.id] = avant;
		expect(avant.variantes).toEqual(['zzbalaye']); // prémisse : la variante est bien posée

		const [il] = await materialiserVerbes(st, [verbe('zzbalayer', [2])], 1000);
		expect(il).toBe(avant);
		expect(il.mot).toBe('zzbalaie');
		expect(il.variantes).toEqual(['zzbalaye']);
		for (const mode of MODES_SAISIE) {
			expect(accepte(il, mode, 'zzbalaie'), mode).toBe(true);
			expect(accepte(il, mode, 'zzbalaye'), mode).toBe(true);
		}
	});

	it('verbe connu sans variante : une variante périmée est retirée de la cible figée', async () => {
		// Prémisse : le lexique connaît « manger » et ne donne qu'une forme à « il ».
		const conj = await lookupConjugaison('manger', 'present');
		expect(conj?.formes[2]).toBe('mange');
		expect(conj?.variantes[2] ?? []).toEqual([]);
		// Un lancement antérieur a laissé « il mange » avec une variante que le lexique
		// ne donne plus.
		const st = emptyOrthoState();
		const [avant] = dejaEnBanque(st, verbe('manger', [2]), [
			'mange',
			'manges',
			'mange',
			'mangeons',
			'mangez',
			'mangent',
		]);
		avant.variantes = ['mangee'];

		const [il] = await materialiserVerbes(st, [verbe('manger', [2])], 1000);
		expect(il).toBe(avant);
		expect(il.mot).toBe('mange');
		expect(il.variantes ?? []).toEqual([]);
		for (const mode of MODES_SAISIE) {
			expect(accepte(il, mode, 'mange'), mode).toBe(true);
			expect(accepte(il, mode, 'mangee'), mode).toBe(false);
		}
	});
});
