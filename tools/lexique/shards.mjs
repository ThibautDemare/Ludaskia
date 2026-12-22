/*
 * Mécanisme commun des données en shards, côté build (verbes #261/#797, lexique #662).
 *
 * Un jeu de données est découpé en shards JSON de clés triées, plus un `manifest.json`
 * ordonné `[{ first, file }]` que le runtime parcourt par dichotomie
 * (`src/data/francais/shards.ts`).
 *
 * ⚠ Le tri utilise la comparaison de chaînes NFC brute (`<`), jamais `localeCompare` (non
 * reproductible Node↔navigateur) : c'est celle de la dichotomie au runtime.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Comparaison déterministe par code-points (identique au runtime). */
export function comparerCles(a, b) {
	return a < b ? -1 : a > b ? 1 : 0;
}

/** Découpe des clés TRIÉES en shards de `tailleShard` clés au plus. `contenuDe(tranche)`
    fabrique le contenu d'un shard ; les fichiers s'appellent `<prefixe>-NN.json`, le numéro
    ayant la largeur du plus grand. Pure. */
export function decouper(cles, tailleShard, prefixe, contenuDe) {
	const nbShards = Math.ceil(cles.length / tailleShard);
	const largeur = String(Math.max(nbShards - 1, 0)).length;
	const shards = [];
	const manifest = [];
	for (let i = 0; i < nbShards; i++) {
		const tranche = cles.slice(i * tailleShard, (i + 1) * tailleShard);
		const file = `${prefixe}-${String(i).padStart(largeur, '0')}.json`;
		shards.push({ file, contenu: contenuDe(tranche) });
		manifest.push({ first: tranche[0], file });
	}
	return { shards, manifest };
}

/** Écrit un jeu complet dans `dossier`, vidé d'abord : un shard d'une génération précédente
    ne survit pas à un découpage plus court. */
export function ecrireJeu(dossier, { shards, manifest }, attribution) {
	rmSync(dossier, { recursive: true, force: true });
	mkdirSync(dossier, { recursive: true });
	for (const { file, contenu } of shards)
		writeFileSync(join(dossier, file), JSON.stringify(contenu) + '\n');
	writeFileSync(join(dossier, 'manifest.json'), JSON.stringify(manifest, null, '\t') + '\n');
	writeFileSync(join(dossier, 'ATTRIBUTION.md'), attribution);
}
