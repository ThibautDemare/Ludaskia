/* ============================================================
   Mécanisme commun des données en shards (verbes #261/#797, lexique #662).
   ------------------------------------------------------------
   Un jeu de données pré-généré est découpé en shards JSON triés, plus un manifeste
   ordonné `[{ first, file }]` (tools/lexique/shards.mjs). Au runtime, on trouve LE shard
   d'une clé par dichotomie sur le manifeste, puis on le charge paresseusement (`import()`,
   chunk Vite séparé).

   ⚠ Les clés se comparent en chaînes NFC brutes (`<`), jamais `localeCompare` : c'est la
   comparaison du tri au build.
   ============================================================ */

/** Une entrée du manifeste : la première clé d'un shard et son fichier. */
export interface EntreeManifeste {
	first: string;
	file: string;
}

/** Le shard susceptible de contenir `cle` : le dernier dont la clé-frontière `first` est
    `<=` cle. `null` si `cle` précède tout le jeu (ou manifeste vide). */
export function fichierPour(manifeste: readonly EntreeManifeste[], cle: string): string | null {
	if (manifeste.length === 0 || cle < manifeste[0].first) return null;
	let lo = 0;
	let hi = manifeste.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (manifeste[mid].first <= cle) lo = mid;
		else hi = mid - 1;
	}
	return manifeste[lo].file;
}

/** Chargeur paresseux des shards d'un dossier, avec cache. `loaders` est le résultat d'un
    `import.meta.glob`, indexé par `${dossier}/${file}` (dossier sans « / » final, par
    exemple `./lexique`). Renvoie `null` si aucun shard de ce nom n'existe. Un chargement
    qui échoue REJETTE et n'est pas mis en cache : l'appel suivant retente. */
export function chargeurDeShards<T>(
	loaders: Record<string, () => Promise<{ default: T }>>,
	dossier: string,
): (file: string) => Promise<T | null> {
	const cache = new Map<string, T>();
	return async (file) => {
		const deja = cache.get(file);
		if (deja !== undefined) return deja;
		const loader = loaders[`${dossier}/${file}`];
		if (!loader) return null;
		const shard = (await loader()).default;
		if (shard === undefined) return null;
		cache.set(file, shard);
		return shard;
	};
}
