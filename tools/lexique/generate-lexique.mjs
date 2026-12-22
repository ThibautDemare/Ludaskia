#!/usr/bin/env node
/*
 * Pré-génération du lexique des formes du français (#662, source Grammalecte 7.7).
 *
 * Usage : node tools/lexique/generate-lexique.mjs [tailleShard]   (npm run lexique:gen)
 *   - tailleShard : nombre de formes par shard (défaut 4000).
 *
 * Lit le lexique Grammalecte ÉPINGLÉ (`./grammalecte.mjs`, même archive que les verbes) au
 * BUILD UNIQUEMENT, et produit dans `src/data/francais/lexique/` :
 *   - des shards JSON `lexique-NNN.json` :
 *     `{ "tables": [[ms, fs, mp, fp], …], "formes": { "<forme>": [indices de tables] } }` ;
 *   - un `manifest.json` ordonné `[{ first, file }]` (recherche dichotomique au runtime) ;
 *   - `ATTRIBUTION.md` (notice MPL 2.0 des données dérivées).
 *
 * Règles (critères de #662) :
 *   - Toutes les formes, tous sous-dictionnaires (traditionnelle, rectifiée, rares), sauf
 *     les noms propres : lignes `npr`, `prn` (prénoms) et `patr` (patronymes). Le filtre
 *     est par LIGNE : une forme qui a aussi une ligne `nom` (« Galilée ») reste, par elle.
 *   - Tableau nom/adjectif : les lignes `nom` / `adj` d'un même lemme et d'une même catégorie
 *     (« nom », « adj », « nom adj »), sans regarder genre ni nombre. `epi` remplit les deux
 *     genres, `inv` les deux nombres. Dans une case, la forme la plus fréquente d'abord, puis
 *     l'ordre des clés (déterminisme).
 *   - Deux tableaux de mêmes formes n'en font qu'un : une forme n'est ambiguë que si ses
 *     tableaux DIFFÈRENT (« fin » : la fin / fin, fine). Grammalecte range « le livre » et « la
 *     livre » dans une seule entrée épicène : ce cas n'est pas détectable (commentaire du
 *     22/12/2026 sur #662).
 *
 * ⚠ JUMELAGE : `normaliserForme` DOIT rester byte-identique à sa jumelle de
 * `src/data/francais/lexique-lookup.ts`, et le tri DOIT utiliser la comparaison de chaînes
 * NFC brute (jamais `localeCompare`, non reproductible Node↔navigateur).
 */
/* global process, console */ // script Node en ligne de commande
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GRAMMALECTE, chargerLexique, lireLignes } from './grammalecte.mjs';
import { comparerCles, decouper, ecrireJeu } from './shards.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, '..', '..', 'src', 'data', 'francais', 'lexique');
const CACHE_DIR = join(HERE, '.cache');

/** Forme telle qu'on la range : NFC, apostrophes typographiques ramenées à l'apostrophe
    droite, espaces de bord retirées. Jumelle de `lexique-lookup.ts`. */
export function normaliserForme(mot) {
	return mot.normalize('NFC').replace(/[’‘ʼ]/g, "'").trim();
}

/* Cases d'un tableau, dans l'ordre du format : masculin singulier, féminin singulier,
   masculin pluriel, féminin pluriel. */
const CASES = ['ms', 'fs', 'mp', 'fp'];
/* Étiquettes de tête d'une ligne de nom propre (critère 1) : nom propre, prénom, patronyme. */
const NOMS_PROPRES = new Set(['npr', 'prn', 'patr']);

/* Cases que remplit une ligne nom/adjectif, d'après son genre et son nombre. */
function casesDe(tags) {
	const genre = tags.find((t) => t === 'mas' || t === 'fem' || t === 'epi');
	const nombre = tags.find((t) => t === 'sg' || t === 'pl' || t === 'inv');
	if (!genre || !nombre) return [];
	const genres = genre === 'epi' ? ['m', 'f'] : [genre[0]];
	const nombres = nombre === 'inv' ? ['s', 'p'] : [nombre[0]];
	return genres.flatMap((g) => nombres.map((n) => g + n));
}

/* Lit le lexique : la fréquence de chaque forme gardée, et les tableaux nom/adjectif bruts
   (lemme + catégorie → case → forme → fréquence). */
function collecter(texte) {
	const frequences = new Map();
	const entrees = new Map();
	for (const l of lireLignes(texte)) {
		const tags = l.etiquettes.split(' ');
		if (NOMS_PROPRES.has(tags[0])) continue;
		const forme = normaliserForme(l.flexion);
		if (!forme) continue;
		frequences.set(forme, Math.max(frequences.get(forme) ?? 0, l.indice));
		const categorie = tags.filter((t) => t === 'nom' || t === 'adj').join(' ');
		if (tags[0] !== 'nom' && tags[0] !== 'adj') continue;
		const cases = casesDe(tags);
		if (!cases.length) continue;
		const cle = `${normaliserForme(l.lemme)}|${categorie}`;
		if (!entrees.has(cle)) entrees.set(cle, new Map(CASES.map((c) => [c, new Map()])));
		const entree = entrees.get(cle);
		for (const c of cases) {
			const formes = entree.get(c);
			formes.set(forme, Math.max(formes.get(forme) ?? 0, l.indice));
		}
	}
	return { frequences, entrees };
}

/* Une case triée : la plus fréquente d'abord, puis l'ordre des clés. */
function caseTriee(formes) {
	return [...formes].sort((a, b) => b[1] - a[1] || comparerCles(a[0], b[0])).map(([f]) => f);
}

/** Tableaux finis, dédupliqués par leur sérialisation : pour chaque forme, la Map
    signature → tableau des entrées nom/adjectif auxquelles elle appartient. */
function tablesParForme(entrees) {
	const parForme = new Map();
	for (const entree of entrees.values()) {
		const table = CASES.map((c) => caseTriee(entree.get(c)));
		const signature = JSON.stringify(table);
		for (const forme of new Set(table.flat())) {
			if (!parForme.has(forme)) parForme.set(forme, new Map());
			parForme.get(forme).set(signature, table);
		}
	}
	return parForme;
}

/** Construit shards + manifeste depuis le texte du lexique. Pure : même entrée (dans
    n'importe quel ordre de lignes) → même sortie, octet pour octet une fois sérialisée. */
export function construireLexique(texteLexique, tailleShard = 4000) {
	const { frequences, entrees } = collecter(texteLexique);
	const tablesDe = tablesParForme(entrees);
	const cles = [...frequences.keys()].sort(comparerCles);
	return decouper(cles, tailleShard, 'lexique', (tranche) => {
		const tables = [];
		const indiceDe = new Map();
		const formes = {};
		for (const forme of tranche) {
			const siennes = [...(tablesDe.get(forme) ?? new Map())].sort((a, b) =>
				comparerCles(a[0], b[0]),
			);
			formes[forme] = siennes.map(([signature, table]) => {
				if (!indiceDe.has(signature)) {
					indiceDe.set(signature, tables.length);
					tables.push(table);
				}
				return indiceDe.get(signature);
			});
		}
		return { tables, formes };
	});
}

/** Notice d'attribution des données dérivées (MPL 2.0, Exhibit A). */
export function attribution() {
	return `<!-- Fichier généré par tools/lexique/generate-lexique.mjs — ne pas éditer à la main. -->

# Lexique des formes du français — attribution

Les fichiers \`lexique-*.json\` de ce dossier sont **dérivés** du **lexique des formes
fléchies du français Grammalecte ${GRAMMALECTE.version}**, de ${GRAMMALECTE.auteur}
(${GRAMMALECTE.projet}) : toutes ses formes, noms propres exceptés, et les tableaux
masculin/féminin × singulier/pluriel des noms et des adjectifs.

- Source : <${GRAMMALECTE.url}>
  (SHA-256 \`${GRAMMALECTE.sha256}\`)
- Licence des données (et donc de ces fichiers) : **Mozilla Public License 2.0** (${GRAMMALECTE.licence}),
  <${GRAMMALECTE.urlLicence}>

> This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
> If a copy of the MPL was not distributed with this file, You can obtain one at
> https://mozilla.org/MPL/2.0/.

Seuls ces fichiers sont sous MPL 2.0 ; le reste de l'application n'est pas concerné
(« Larger Work », MPL 2.0 § 3.3). Le lexique brut n'est pas livré au client : seules ces
données pré-générées sont embarquées, et chargées paresseusement.
`;
}

/* ---------- Écriture (CLI) ---------- */

async function main() {
	const tailleShard = Number(process.argv[2]) || 4000;
	const texte = await chargerLexique(CACHE_DIR);
	const jeu = construireLexique(texte, tailleShard);
	ecrireJeu(OUT_DIR, jeu, attribution());
	const nbFormes = jeu.shards.reduce((n, s) => n + Object.keys(s.contenu.formes).length, 0);
	// Un tableau partagé par des formes de shards différents y est recopié : compter les
	// tableaux distincts, pas leurs copies.
	const nbTables = new Set(
		jeu.shards.flatMap((s) => s.contenu.tables.map((t) => JSON.stringify(t))),
	).size;
	const nbAmbigues = jeu.shards.reduce(
		(n, s) => n + Object.values(s.contenu.formes).filter((i) => i.length > 1).length,
		0,
	);
	console.log(
		`lexique:gen → ${nbFormes} formes (${nbAmbigues} ambiguës), ${nbTables} tableaux ` +
			`nom/adjectif distincts, ${jeu.shards.length} shards (taille ${tailleShard}). ` +
			`Source : Grammalecte ${GRAMMALECTE.version}. Sortie : src/data/francais/lexique/`,
	);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main();
}
