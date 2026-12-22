/* ============================================================
   #662 — mécanisme commun des données en shards (`src/data/francais/shards.ts`),
   partagé par les verbes (#797) et le lexique.
   ------------------------------------------------------------
   Test écrit AVANT l'implémentation. Attendus dérivés du contrat écrit dans l'en-tête du
   module, pas d'un code :
   - `fichierPour` : le dernier shard dont la clé-frontière `first` est `<=` la clé ;
     `null` si la clé précède tout le jeu ou si le manifeste est vide. Comparaison de
     chaînes NFC BRUTE (`<`), jamais `localeCompare` : c'est celle du tri au build, et
     une autre fait chercher le mot dans le mauvais shard sans aucune erreur ;
   - `chargeurDeShards` : paresseux, succès mis en cache, échec qui REJETTE sans être mis
     en cache (#662, critère 7 : un mot ne doit jamais être déclaré absent parce que son
     fichier n'a pas pu se charger, et l'appel suivant doit retenter).

   Convention de clé retenue ici : le dossier est donné SANS « / » final et la clé d'un
   loader vaut `${dossier}/${file}`, comme les clés que rend
   `import.meta.glob('./lexique/lexique-*.json')` (et comme `./verbs/${file}` dans
   verbs-lookup.ts).
   ============================================================ */
import { describe, expect, it, vi } from 'vitest';
import { chargeurDeShards, fichierPour, type EntreeManifeste } from '../src/data/francais/shards';

/* ---------- fichierPour ---------- */

const MANIFESTE: EntreeManifeste[] = [
	{ first: 'b', file: 's0.json' },
	{ first: 'm', file: 's1.json' },
	{ first: 't', file: 's2.json' },
];

describe('fichierPour — le shard qui peut contenir une clé', () => {
	it('null seulement pour une clé qui précède le premier `first`', () => {
		expect(fichierPour(MANIFESTE, 'a')).toBeNull();
		expect(fichierPour(MANIFESTE, '')).toBeNull();
		expect(fichierPour(MANIFESTE, 'azzz')).toBeNull();
		// La borne elle-même n'est PAS avant : elle ouvre le premier shard.
		expect(fichierPour(MANIFESTE, 'b')).toBe('s0.json');
	});

	it('une clé égale à un `first` donne ce shard', () => {
		expect(fichierPour(MANIFESTE, 'b')).toBe('s0.json');
		expect(fichierPour(MANIFESTE, 'm')).toBe('s1.json');
		expect(fichierPour(MANIFESTE, 't')).toBe('s2.json');
	});

	it('une clé entre deux `first` donne le shard précédent', () => {
		expect(fichierPour(MANIFESTE, 'ba')).toBe('s0.json');
		expect(fichierPour(MANIFESTE, 'lzzz')).toBe('s0.json');
		expect(fichierPour(MANIFESTE, 'ma')).toBe('s1.json');
		expect(fichierPour(MANIFESTE, 'szzz')).toBe('s1.json');
	});

	it('une clé après le dernier `first` donne le dernier shard', () => {
		expect(fichierPour(MANIFESTE, 'ta')).toBe('s2.json');
		expect(fichierPour(MANIFESTE, 'zzzz')).toBe('s2.json');
	});

	it('manifeste vide → null, quelle que soit la clé', () => {
		for (const cle of ['', 'a', 'm', 'zzzz']) expect(fichierPour([], cle)).toBeNull();
		// Témoin : la même clé trouve un shard dès que le manifeste en a un.
		expect(fichierPour([{ first: 'a', file: 'seul.json' }], 'm')).toBe('seul.json');
	});

	it('manifeste à un seul shard : avant → null, sinon ce shard', () => {
		const un: EntreeManifeste[] = [{ first: 'k', file: 'seul.json' }];
		expect(fichierPour(un, 'j')).toBeNull();
		expect(fichierPour(un, 'k')).toBe('seul.json');
		expect(fichierPour(un, 'zz')).toBe('seul.json');
	});

	it('dichotomie juste sur toutes les tailles (pas de décalage d’un shard aux bornes)', () => {
		// Clés-frontières k000, k002, k004… : chaque clé k(2i) et k(2i+1) tombe dans le
		// shard i. Tailles paires, impaires, puissance de deux : là où une dichotomie se
		// décale d'un cran.
		const pad = (n: number) => String(n).padStart(3, '0');
		for (const n of [1, 2, 3, 4, 5, 7, 8, 64, 65]) {
			const m: EntreeManifeste[] = Array.from({ length: n }, (_, i) => ({
				first: `k${pad(2 * i)}`,
				file: `f${i}`,
			}));
			expect(fichierPour(m, 'j')).toBeNull();
			for (let i = 0; i < n; i++) {
				expect(fichierPour(m, `k${pad(2 * i)}`)).toBe(`f${i}`);
				expect(fichierPour(m, `k${pad(2 * i + 1)}`)).toBe(`f${i}`);
				expect(fichierPour(m, `k${pad(2 * i)}zzz`)).toBe(`f${i}`);
			}
			expect(fichierPour(m, 'l')).toBe(`f${n - 1}`);
		}
	});

	it('comparaison NFC brute : « É » et « é » se rangent après « z », « Z » avant « a »', () => {
		const m: EntreeManifeste[] = [
			{ first: 'a', file: 'avant-z.json' },
			{ first: 'z', file: 'depuis-z.json' },
		];
		// Témoin : l'ordre attendu est bien celui des points de code, et localeCompare
		// donnerait l'inverse (sinon ce test ne départagerait rien).
		expect('É' > 'z').toBe(true);
		expect('É'.localeCompare('z', 'fr')).toBeLessThan(0);
		expect('Zèbre' < 'a').toBe(true);
		expect('Zèbre'.localeCompare('a', 'fr')).toBeGreaterThan(0);

		expect(fichierPour(m, 'École')).toBe('depuis-z.json');
		expect(fichierPour(m, 'été')).toBe('depuis-z.json');
		expect(fichierPour(m, 'Zèbre')).toBeNull();
		expect(fichierPour(m, 'mur')).toBe('avant-z.json');
	});
});

/* ---------- chargeurDeShards ---------- */

const DOSSIER = './lexique';

/** Un loader qui rend `valeur` sous `default`, comme un `import()` de JSON. */
const loaderDe = <T>(valeur: T) => vi.fn(() => Promise.resolve({ default: valeur }));

describe('chargeurDeShards — paresseux, mis en cache, sans cacher un échec', () => {
	it('distingue un shard connu (son contenu) d’un shard inconnu (null, sans rien charger)', async () => {
		const contenu = { tables: [], formes: { chat: [] } };
		const connu = loaderDe(contenu);
		const charger = chargeurDeShards({ [`${DOSSIER}/lexique-0.json`]: connu }, DOSSIER);

		expect(await charger('lexique-0.json')).toEqual(contenu); // `default`, pas le module
		expect(await charger('lexique-9.json')).toBeNull();
		expect(await charger('')).toBeNull();
		expect(connu).toHaveBeenCalledTimes(1); // l'inconnu n'a déclenché aucun chargement
	});

	it('rien n’est chargé à la création ; un succès est chargé une seule fois, puis servi du cache', async () => {
		const contenu = { tables: [[['beau'], ['belle'], ['beaux'], ['belles']]], formes: {} };
		const a = loaderDe(contenu);
		const b = loaderDe({ tables: [], formes: {} });
		const charger = chargeurDeShards(
			{ [`${DOSSIER}/lexique-0.json`]: a, [`${DOSSIER}/lexique-1.json`]: b },
			DOSSIER,
		);
		expect(a).not.toHaveBeenCalled();
		expect(b).not.toHaveBeenCalled();

		const premier = await charger('lexique-0.json');
		const second = await charger('lexique-0.json');
		expect(premier).toEqual(contenu);
		expect(second).toBe(premier); // même objet : servi du cache
		expect(a).toHaveBeenCalledTimes(1);
		expect(b).not.toHaveBeenCalled(); // on ne charge que le shard demandé
	});

	it('un échec rejette, n’est pas mis en cache, et l’appel suivant retente', async () => {
		const contenu = { tables: [], formes: { mangeait: [] } };
		const refus = new TypeError(
			'Failed to fetch dynamically imported module: /assets/lexique-0.js',
		);
		const loader = vi
			.fn<() => Promise<{ default: typeof contenu }>>()
			.mockRejectedValueOnce(refus)
			.mockResolvedValue({ default: contenu });
		const charger = chargeurDeShards({ [`${DOSSIER}/lexique-0.json`]: loader }, DOSSIER);

		// Rejette : jamais `null`, qui voudrait dire « aucun shard de ce nom ».
		await expect(charger('lexique-0.json')).rejects.toBe(refus);
		expect(await charger('lexique-0.json')).toEqual(contenu);
		expect(loader).toHaveBeenCalledTimes(2);
		// Le succès, lui, est mis en cache.
		expect(await charger('lexique-0.json')).toEqual(contenu);
		expect(loader).toHaveBeenCalledTimes(2);
	});
});
