/* ============================================================
   Dictée de texte (#719) — CIBLES quand le lexique ne se charge pas
   (`src/core/orthographe/dictee-cibles.ts`).
   ------------------------------------------------------------
   Correctif de relecture, test écrit AVANT le correctif. Le lexique des verbes est
   chargé paresseusement : hors ligne, le chunk est refusé et `lookupConjugaison`
   REJETTE. Exigence : la dictée de texte reste utilisable. Les cibles se calculent
   quand même, un verbe retombe sur son infinitif (même repli qu'un verbe absent du
   lexique), et les mots de la liste n'en sont pas touchés.

   Fichier séparé de `dictee-cibles.test.ts` : le `vi.mock` du module de lookup
   vaut pour tout le fichier, alors que l'autre charge le vrai lexique.
   Indices de pronoms : 0 je, 1 tu, 2 il, 3 nous, 4 vous, 5 ils.
   ============================================================ */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setOnDataWrite } from '../src/core/storage';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { emptyOrthoState, createListe } from '../src/core/orthographe/store';
import { ciblesDeListe, ciblesDeLecon } from '../src/core/orthographe/dictee-cibles';
import type { CibleTexte } from '../src/core/orthographe/dictee-texte';
import type { MotInput, VerbeConfig } from '../src/core/orthographe/types';

const { lookup } = vi.hoisted(() => ({
	lookup: vi.fn<typeof import('../src/data/francais/verbs-lookup').lookupConjugatedForms>(),
}));

/* `dictee-cibles` lit `lookupConjugaison` depuis #797 (formes ET variantes) : elle est
   branchée sur le même mock, sans variante, pour que chaque test pilote les deux entrées. */
vi.mock('../src/data/francais/verbs-lookup', async (importOriginal) => ({
	...(await importOriginal<typeof import('../src/data/francais/verbs-lookup')>()),
	lookupConjugatedForms: lookup,
	lookupConjugaison: async (inf: string, temps: 'present') => {
		const formes = await lookup(inf, temps);
		return formes && { formes, variantes: formes.map(() => []) };
	},
}));

/** Ce que renvoie un import dynamique refusé hors ligne. */
const CHUNK_REFUSE = new TypeError(
	'Failed to fetch dynamically imported module: /assets/verbes-m.js',
);

beforeEach(() => {
	lookup.mockReset();
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Données ---------- */

const MANGER_JE_NOUS: VerbeConfig = {
	kind: 'verbe',
	infinitif: 'manger',
	pronoms: [0, 3],
	temps: ['present'],
};
const FINIR_TOUS: VerbeConfig = {
	kind: 'verbe',
	infinitif: 'finir',
	pronoms: [0, 1, 2, 3, 4, 5],
	temps: ['present'],
};
/* Verbe ABSENT du vrai lexique : s'il prend des formes conjuguées, elles ne peuvent
   venir que du mock (contrôle de branchement). */
const ZORGLUBER_JE_NOUS: VerbeConfig = {
	kind: 'verbe',
	infinitif: 'zorgluber',
	pronoms: [0, 3],
	temps: ['present'],
};
const MOTS: MotInput[] = [
	{ mot: 'vert', commeDans: 'un pull vert', homophone: true },
	{
		mot: 'petit',
		formes: { mascSing: 'petit', femSing: 'petite', mascPlur: 'petits', femPlur: 'petites' },
	},
	{ mot: 'toujours' },
];

/* ---------- Outils ---------- */

/** Attend la promesse en exigeant qu'elle RÉSOLVE : un rejet fait échouer l'assertion,
    pas le test par une exception. */
async function resolue<T>(p: Promise<T>): Promise<T> {
	await expect(p, 'doit résoudre malgré le lexique injoignable').resolves.toBeDefined();
	return p;
}

function cibleDe(cibles: readonly CibleTexte[], libelle: string): CibleTexte {
	const c = cibles.find((x) => x.libelle === libelle);
	if (!c) throw new Error('cible absente : ' + libelle);
	return c;
}

const trie = (formes: readonly string[]) => [...formes].sort();

/* ============================================================ */

describe('contrôle : le mock du lookup est bien branché', () => {
	it('des formes RÉSOLUES par le mock sont prises (verbe inconnu du vrai lexique)', async () => {
		lookup.mockImplementation(async (inf, temps) =>
			inf === 'zorgluber' && temps === 'present'
				? ['zorglube', 'zorglubes', 'zorglube', 'zorglubons', 'zorglubez', 'zorglubent']
				: null,
		);
		const [cible] = await ciblesDeListe([], [ZORGLUBER_JE_NOUS]);
		expect(lookup).toHaveBeenCalledWith('zorgluber', 'present');
		expect(cible.libelle).toBe('zorgluber');
		expect(trie(cible.formes)).toEqual(['zorglube', 'zorglubons']);
	});
});

describe('lexique injoignable (lookup qui rejette) : les cibles se calculent quand même', () => {
	it('ciblesDeListe résout ; le verbe retombe sur son infinitif', async () => {
		lookup.mockRejectedValue(CHUNK_REFUSE);
		const cibles = await resolue(ciblesDeListe(MOTS, [MANGER_JE_NOUS]));
		expect(cibleDe(cibles, 'manger')).toEqual({ libelle: 'manger', formes: ['manger'] });
	});

	it('ciblesDeListe : les mots de la liste sont intacts (identiques à une liste sans verbe)', async () => {
		const motsSeuls = await ciblesDeListe(MOTS);
		lookup.mockRejectedValue(CHUNK_REFUSE);
		const cibles = await resolue(ciblesDeListe(MOTS, [MANGER_JE_NOUS]));
		expect(cibles.map((c) => c.libelle).sort()).toEqual(['manger', 'petit', 'toujours', 'vert']);
		expect(cibles.filter((c) => c.libelle !== 'manger')).toEqual(motsSeuls);
	});

	it('deux verbes : le premier échec n’arrête pas la boucle, chacun retombe sur son infinitif', async () => {
		lookup.mockRejectedValue(CHUNK_REFUSE);
		const cibles = await resolue(ciblesDeListe([], [MANGER_JE_NOUS, FINIR_TOUS]));
		expect(cibles).toHaveLength(2);
		expect(cibleDe(cibles, 'manger')).toEqual({ libelle: 'manger', formes: ['manger'] });
		expect(cibleDe(cibles, 'finir')).toEqual({ libelle: 'finir', formes: ['finir'] });
	});

	it('ciblesDeLecon (liste du profil avec verbe) résout ; verbe à l’infinitif, mots intacts', async () => {
		const s = emptyOrthoState();
		const l = createListe(s, 'Dictée du 15', MOTS, undefined, [MANGER_JE_NOUS]);
		lookup.mockRejectedValue(CHUNK_REFUSE);

		const cibles = await resolue(ciblesDeLecon(s, l.id));

		expect(cibles.map((c) => c.libelle).sort()).toEqual(['manger', 'petit', 'toujours', 'vert']);
		expect(cibleDe(cibles, 'manger')).toEqual({ libelle: 'manger', formes: ['manger'] });
		expect(trie(cibleDe(cibles, 'petit').formes)).toEqual(['petit', 'petite', 'petites', 'petits']);
		expect(cibleDe(cibles, 'toujours').formes).toEqual(['toujours']);
	});

	it('un échec n’est pas définitif : lexique revenu, l’appel suivant prend les formes', async () => {
		lookup.mockRejectedValue(CHUNK_REFUSE);
		await ciblesDeListe([], [MANGER_JE_NOUS]).catch(() => undefined);

		lookup.mockReset();
		lookup.mockResolvedValue(['mange', 'manges', 'mange', 'mangeons', 'mangez', 'mangent']);
		const [cible] = await ciblesDeListe([], [MANGER_JE_NOUS]);
		expect(trie(cible.formes)).toEqual(['mange', 'mangeons']);
	});
});
