/* ============================================================
   #662 — lexique : ce qui est chargé, et quand un chargement échoue
   (`src/data/francais/lexique-lookup.ts`, sur les vraies données).
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation.
   - Critère 7 (négatif) : hors ligne, un shard refusé rend « inconnu », JAMAIS « absent » :
     sinon #798 dirait au parent qu'un mot juste n'existe pas. Et l'échec n'est pas mis en
     cache : l'appel suivant, réseau revenu, donne la vraie réponse.
   - Critère 6 (négatif), sa moitié logique : rien n'est chargé à l'import du module, et une
     recherche charge UN seul fichier. (Le formulaire de liste qui ne charge rien relève de
     l'e2e.)

   Montage : `chargeurDeShards` (mécanisme partagé, `src/data/francais/shards.ts`) reçoit
   les loaders `import.meta.glob` du lexique ; on les enveloppe ici pour COMPTER les
   chargements et en faire ÉCHOUER à la demande, puis on délègue au vrai chargeur. La panne
   est donc injectée au niveau de l'`import()` réseau, comme hors ligne.
   Fichier séparé de `lexique-lookup.test.ts` : le `vi.mock` vaut pour tout le fichier.
   ============================================================ */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Loader<T> = () => Promise<{ default: T }>;

const etat = vi.hoisted(() => {
	const e = {
		/** Nombre de chargements de shard du lexique qui vont encore échouer. */
		echecs: 0,
		/** Fichiers de shard du lexique effectivement demandés au réseau, dans l'ordre. */
		appels: [] as string[],
		espionner<T>(loaders: Record<string, () => Promise<{ default: T }>>) {
			return Object.fromEntries(
				Object.entries(loaders).map(([cle, charger]) => {
					if (!/lexique-\d+\.json$/.test(cle)) return [cle, charger];
					const espion = (): Promise<{ default: T }> => {
						e.appels.push(cle);
						if (e.echecs > 0) {
							e.echecs--;
							return Promise.reject(
								new TypeError(`Failed to fetch dynamically imported module: ${cle}`),
							);
						}
						return charger();
					};
					return [cle, espion];
				}),
			);
		},
	};
	return e;
});

vi.mock('../src/data/francais/shards', async (importOriginal) => {
	const vrai = await importOriginal<typeof import('../src/data/francais/shards')>();
	return {
		...vrai,
		chargeurDeShards: <T>(loaders: Record<string, Loader<T>>, dossier: string) =>
			vrai.chargeurDeShards(etat.espionner(loaders), dossier),
	};
});

/** Un module neuf à chaque test : aucun cache ne survit d'un test à l'autre. */
const importer = () => import('../src/data/francais/lexique-lookup');

beforeEach(() => {
	vi.resetModules();
	etat.echecs = 0;
	etat.appels = [];
});

describe('critère 7 — un shard refusé rend « inconnu », jamais « absent »', () => {
	it('mot présent : inconnu pendant la panne, connu à l’appel suivant', async () => {
		const { appartenance } = await importer();
		etat.echecs = 1;
		expect(await appartenance('mangeait')).toBe('inconnu');
		// Le chargement a bien été tenté : sinon ce test ne prouverait rien de la panne.
		expect(etat.appels).toHaveLength(1);

		expect(await appartenance('mangeait')).toBe('connu');
		expect(etat.appels).toHaveLength(2); // retenté, pas servi d'un échec en cache
	});

	it('mot réellement absent : inconnu pendant la panne (on ne peut rien en savoir), absent ensuite', async () => {
		const { appartenance } = await importer();
		etat.echecs = 1;
		expect(await appartenance('coeur')).toBe('inconnu');
		expect(etat.appels).toHaveLength(1);
		expect(await appartenance('coeur')).toBe('absent');
	});

	it('formesNomAdj : inconnu pendant la panne, les formes à l’appel suivant', async () => {
		const { formesNomAdj } = await importer();
		etat.echecs = 1;
		expect(await formesNomAdj('belles')).toEqual({ statut: 'inconnu' });
		expect(etat.appels).toHaveLength(1);

		const r = await formesNomAdj('belles');
		expect(r.statut).toBe('trouve');
		if (r.statut === 'trouve') expect(r.formes.fp[0]).toBe('belles');
	});

	it('formesNomAdj d’un mot sans tableau : inconnu pendant la panne, pas « aucune »', async () => {
		const { formesNomAdj } = await importer();
		etat.echecs = 1;
		expect(await formesNomAdj('mangeait')).toEqual({ statut: 'inconnu' });
		expect(await formesNomAdj('mangeait')).toEqual({ statut: 'aucune' });
	});
});

describe('critère 6 — rien avant la première recherche, un seul fichier par recherche', () => {
	it('l’import du module ne charge aucun shard ; la première recherche en charge un', async () => {
		const { appartenance } = await importer();
		expect(etat.appels).toEqual([]);
		expect(await appartenance('mangeait')).toBe('connu');
		expect(etat.appels).toHaveLength(1);
	});

	it('chaque recherche ajoute au plus un chargement, et un shard déjà chargé n’est pas redemandé', async () => {
		const { appartenance, formesNomAdj } = await importer();
		for (const mot of ['belles', 'mangeait', 'fin', 'presqu\u2019île', 'coeur']) {
			const avant = etat.appels.length;
			await appartenance(mot);
			expect(etat.appels.length - avant, mot).toBeLessThanOrEqual(1);
			const apres = etat.appels.length;
			await formesNomAdj(mot); // même mot, même shard : déjà chargé
			expect(etat.appels.length, mot).toBe(apres);
		}
		expect(etat.appels.length).toBeGreaterThan(0); // le montage voit bien les chargements
		expect(new Set(etat.appels).size).toBe(etat.appels.length); // aucun fichier chargé deux fois
	});
});
