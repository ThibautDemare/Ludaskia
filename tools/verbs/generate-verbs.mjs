#!/usr/bin/env node
/*
 * Pré-génération de la bibliothèque de formes conjuguées (#261, source Grammalecte depuis #797).
 *
 * Usage : node tools/verbs/generate-verbs.mjs [tailleShard]   (npm run verbs:gen)
 *   - tailleShard : nombre de verbes par shard (défaut 300).
 *
 * Lit le lexique Grammalecte ÉPINGLÉ (`tools/lexique/grammalecte.mjs` : version + empreinte
 * SHA-256, archive mise en cache dans `tools/lexique/.cache/`, non versionné) au BUILD
 * UNIQUEMENT, et produit dans `src/data/francais/verbs/` :
 *   - des shards JSON (~300 verbes chacun) :
 *     `{ "<clé>": { "present": [je,tu,il,nous,vous,ils], "variantes"?: { "present": [6 × [...]] } } }`
 *     où une personne sans forme (verbe incomplet : « il faut ») vaut `''`, et `variantes`
 *     liste les AUTRES formes justes acceptées à la correction (jamais la forme principale) ;
 *   - un `manifest.json` ordonné `[{ first, file }]` (recherche dichotomique au runtime) ;
 *   - `ATTRIBUTION.md` (notice MPL 2.0 des données dérivées).
 *
 * Règles de choix (critères de #797) :
 *   - Homographes : un même lemme peut cacher deux verbes de groupes différents (« sortir »,
 *     v3 « il sort » / v2 juridique « il sortit »). Seul le GROUPE dominant (indice de
 *     fréquence le plus haut) est gardé ; les formes des autres groupes sont ignorées.
 *   - Forme principale (affichée, lue, donnée en tuiles) : la TRADITIONNELLE avant la
 *     rectifiée (étiquette, plaît) ; dans les familles -ayer et asseoir, « ai » (paie) et
 *     « ie/ey » (assied) ; puis la plus fréquente ; puis l'ordre alphabétique (déterminisme).
 *   - Variantes acceptées : seulement les paires traditionnelle / rectifiée et les familles
 *     -ayer et asseoir. « je puis » (pouvoir) n'est pas une variante orthographique : écarté.
 *   - Formes inversées (`1isg`, « chanté-je ») exclues ; `3pl!` (irrégulier) = 3pl.
 *   - Formes des sous-dictionnaires A/X (variantes rares, néologismes) : jamais variantes,
 *     principales seulement à défaut d'autre chose.
 *
 * ⚠ JUMELAGE : `stripPronominal` / `normVerbKey` / `cleLexique` ci-dessous DOIVENT rester
 * byte-identiques à leurs jumelles de `src/data/francais/verbs-lookup.ts`, et le tri DOIT
 * utiliser la même comparaison de chaînes NFC brute (jamais `localeCompare`, non
 * reproductible Node↔navigateur). `tests/verbs-lookup.test.ts` vérifie le tri du manifeste.
 */
/* global process, console */ // script Node en ligne de commande
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { GRAMMALECTE, chargerLexique, lireLignes } from '../lexique/grammalecte.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, '..', '..', 'src', 'data', 'francais', 'verbs');
const CACHE_DIR = join(HERE, '..', 'lexique', '.cache');

/* ---------- Normalisation JUMELÉE (cf. verbs-lookup.ts) ---------- */

/* Retire le préfixe pronominal d'une saisie : « se laver » → « laver »,
   « s'enfuir » → « enfuir ». Les infinitifs du lexique n'ont ni espace ni apostrophe,
   donc un vrai verbe (« semer », « séduire ») n'est jamais amputé. */
function stripPronominal(inf) {
	const s = inf.trimStart();
	if (/^se\s+/.test(s)) return s.replace(/^se\s+/, '');
	if (/^s['’]/.test(s)) return s.replace(/^s['’]/, '');
	return s;
}

/* Clé d'un verbe : NFC + minuscules (locale fr) + sans pronominal. Sert aussi aux ids de cibles. */
function normVerbKey(inf) {
	return stripPronominal(inf.normalize('NFC').toLocaleLowerCase('fr')).trim();
}

/* Clé de RECHERCHE dans les shards : `normVerbKey` sans ligatures (œ → oe, æ → ae), pour
   que « oeuvrer » tapé sans ligature retrouve « œuvrer ». Les accents, eux, comptent. */
export function cleLexique(inf) {
	return normVerbKey(inf).replace(/œ/g, 'oe').replace(/æ/g, 'ae');
}

/* Comparaison déterministe par code-points NFC (identique au runtime). */
function compareKeys(a, b) {
	return a < b ? -1 : a > b ? 1 : 0;
}

/* ---------- Lecture des lignes « présent de l'indicatif » ---------- */

const PERSONNES = ['1sg', '2sg', '3sg', '1pl', '2pl', '3pl'];

/* Sous-dictionnaire de la FORME : la partie après « / » s'il y en a une, sinon le tout.
   R = rectifiée seule, M/C = traditionnelle seule, * = commune, A/X = rare. */
function codeForme(sousDico) {
	const i = sousDico.indexOf('/');
	return i >= 0 ? sousDico.slice(i + 1) : sousDico;
}
const estRectifiee = (c) => codeForme(c.sousDico) === 'R';
const estRare = (c) => ['A', 'X'].includes(codeForme(c.sousDico));

const familleAyer = (lemme) => /ayer$/.test(lemme);
const familleAsseoir = (lemme) => /^r?ass(e)?oir$/.test(lemme);

/* Préférence de famille : 0 = forme à garder en principale, 1 = l'autre. */
function rangFamille(lemme, forme) {
	if (familleAyer(lemme)) return /ay/.test(forme) ? 1 : 0; // paie avant paye
	if (familleAsseoir(lemme)) return /o[iy]/.test(forme) ? 1 : 0; // assied avant assoit
	return 0;
}

/* Ordre des candidats d'une personne : le premier devient la forme principale. */
function comparerCandidats(lemme) {
	return (a, b) =>
		Number(estRare(a)) - Number(estRare(b)) ||
		Number(estRectifiee(a)) - Number(estRectifiee(b)) ||
		rangFamille(lemme, a.forme) - rangFamille(lemme, b.forme) ||
		b.indice - a.indice ||
		compareKeys(a.forme, b.forme);
}

/* Une autre forme est-elle une VARIANTE ORTHOGRAPHIQUE de la principale ? */
function estVariante(lemme, principale, autre) {
	if (estRare(autre)) return false;
	if (estRectifiee(autre) !== estRectifiee(principale)) return true; // traditionnelle / rectifiée
	return familleAyer(lemme) || familleAsseoir(lemme);
}

/* Lemme → groupe (« 1 », « 2 », « 3 », « 0 ») → { indiceMax, personnes: 6 × Map forme → candidat }. */
function collecter(texte) {
	const lemmes = new Map();
	for (const l of lireLignes(texte)) {
		const jetons = l.etiquettes.split(' ').filter(Boolean);
		const classe = jetons[0] ?? '';
		if (!/^v[0-3]/.test(classe) || !jetons.includes('ipre')) continue;
		const personnes = jetons
			.slice(1)
			.map((j) => j.replace(/!$/, ''))
			.filter((j) => PERSONNES.includes(j)); // « 1isg » (inversion) n'y est pas : exclu
		if (personnes.length === 0) continue;
		const groupe = classe[1];
		const parGroupe = lemmes.get(l.lemme) ?? lemmes.set(l.lemme, new Map()).get(l.lemme);
		const g =
			parGroupe.get(groupe) ??
			parGroupe
				.set(groupe, { indiceMax: 0, personnes: PERSONNES.map(() => new Map()) })
				.get(groupe);
		g.indiceMax = Math.max(g.indiceMax, l.indice);
		for (const p of personnes) {
			const cands = g.personnes[PERSONNES.indexOf(p)];
			const deja = cands.get(l.flexion);
			// Une même forme peut figurer sur plusieurs lignes : on garde le sous-dictionnaire le
			// plus « courant » (non rectifié, non rare) et l'indice le plus haut.
			const cand = { forme: l.flexion, sousDico: l.sousDico, indice: l.indice };
			if (!deja || comparerCandidats(l.lemme)(cand, deja) < 0) cands.set(l.flexion, cand);
		}
	}
	return lemmes;
}

/* Entrée d'un lemme : formes principales (groupe dominant) + variantes acceptées. */
function entreeDuLemme(lemme, parGroupe) {
	// Groupe dominant : la forme la plus fréquente, puis le paradigme le plus complet, puis la
	// fréquence cumulée. Le numéro de groupe ne départage qu'en tout dernier (déterminisme).
	const remplies = (g) => g.personnes.filter((m) => m.size > 0).length;
	const cumul = (g) =>
		g.personnes.reduce((n, m) => n + [...m.values()].reduce((s, c) => s + c.indice, 0), 0);
	const [, dominant] = [...parGroupe.entries()].sort(
		([ga, a], [gb, b]) =>
			b.indiceMax - a.indiceMax ||
			remplies(b) - remplies(a) ||
			cumul(b) - cumul(a) ||
			compareKeys(ga, gb),
	)[0];
	const present = [];
	const variantes = [];
	for (const cands of dominant.personnes) {
		const tries = [...cands.values()].sort(comparerCandidats(lemme));
		const principale = tries[0];
		present.push(principale ? principale.forme : '');
		variantes.push(
			principale
				? tries
						.slice(1)
						.filter((c) => estVariante(lemme, principale, c))
						.map((c) => c.forme)
				: [],
		);
	}
	const entree = { present };
	if (variantes.some((v) => v.length > 0)) entree.variantes = { present: variantes };
	return entree;
}

/* Deux lemmes qui ne diffèrent que par une ligature (« œuvrer » / « oeuvrer ») partagent une
   clé. On garde celui AVEC ligature : ses formes se replient en « oe » au runtime pour un
   parent qui tape sans ligature, l'inverse est impossible. À égalité, l'ordre des lemmes. */
function prefererLemme(cle, nouveau, ancien) {
	const ligNouveau = nouveau !== cle;
	const ligAncien = ancien !== cle;
	if (ligNouveau !== ligAncien) return ligNouveau;
	return compareKeys(nouveau, ancien) < 0;
}

/* ---------- Construction de la bibliothèque (PURE, déterministe) ---------- */

/** Construit shards + manifeste depuis le texte du lexique. Pure : même entrée (dans
    n'importe quel ordre de lignes) → même sortie, octet pour octet une fois sérialisée. */
export function construireBibliotheque(texteLexique, tailleShard = 300) {
	const parCle = new Map();
	for (const [lemme, parGroupe] of collecter(texteLexique)) {
		const cle = cleLexique(lemme);
		if (!cle) continue;
		const entree = entreeDuLemme(lemme, parGroupe);
		if (entree.present.every((f) => f === '')) continue;
		const deja = parCle.get(cle);
		if (deja && !prefererLemme(cle, lemme, deja.lemme)) continue;
		parCle.set(cle, { lemme, entree });
	}
	const cles = [...parCle.keys()].sort(compareKeys);
	const nbShards = Math.ceil(cles.length / tailleShard);
	const largeur = String(Math.max(nbShards - 1, 0)).length;
	const shards = [];
	const manifest = [];
	for (let i = 0; i < nbShards; i++) {
		const tranche = cles.slice(i * tailleShard, (i + 1) * tailleShard);
		const file = `verbs-${String(i).padStart(largeur, '0')}.json`;
		const contenu = {};
		for (const cle of tranche) contenu[cle] = parCle.get(cle).entree;
		shards.push({ file, contenu });
		manifest.push({ first: tranche[0], file });
	}
	return { shards, manifest };
}

/** Notice d'attribution des données dérivées (MPL 2.0, Exhibit A). */
export function attribution() {
	return `<!-- Fichier généré par tools/verbs/generate-verbs.mjs — ne pas éditer à la main. -->

# Formes conjuguées — attribution

Les fichiers \`verbs-*.json\` de ce dossier sont un **sous-ensemble dérivé** (formes du
présent de l'indicatif) du **lexique des formes fléchies du français Grammalecte
${GRAMMALECTE.version}**, de ${GRAMMALECTE.auteur} (${GRAMMALECTE.projet}).

- Source : <${GRAMMALECTE.url}>
  (SHA-256 \`${GRAMMALECTE.sha256}\`)
- Licence des données (et donc de ces fichiers) : **Mozilla Public License 2.0** (${GRAMMALECTE.licence}),
  <${GRAMMALECTE.urlLicence}>

> This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
> If a copy of the MPL was not distributed with this file, You can obtain one at
> https://mozilla.org/MPL/2.0/.

Seuls ces fichiers sont sous MPL 2.0 ; le reste de l'application n'est pas concerné
(« Larger Work », MPL 2.0 § 3.3). Le lexique complet n'est pas livré au client : seules
ces formes pré-générées sont embarquées, et chargées paresseusement.
`;
}

/* ---------- Écriture (CLI) ---------- */

async function main() {
	const tailleShard = Number(process.argv[2]) || 300;
	const texte = await chargerLexique(CACHE_DIR);
	const { shards, manifest } = construireBibliotheque(texte, tailleShard);
	rmSync(OUT_DIR, { recursive: true, force: true });
	mkdirSync(OUT_DIR, { recursive: true });
	for (const { file, contenu } of shards)
		writeFileSync(join(OUT_DIR, file), JSON.stringify(contenu) + '\n');
	writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, '\t') + '\n');
	writeFileSync(join(OUT_DIR, 'ATTRIBUTION.md'), attribution());
	const nbVerbes = shards.reduce((n, s) => n + Object.keys(s.contenu).length, 0);
	const nbVariantes = shards.reduce(
		(n, s) => n + Object.values(s.contenu).filter((e) => e.variantes).length,
		0,
	);
	const nbIncomplets = shards.reduce(
		(n, s) => n + Object.values(s.contenu).filter((e) => e.present.includes('')).length,
		0,
	);
	console.log(
		`verbs:gen → ${nbVerbes} verbes (${nbVariantes} à variantes, ${nbIncomplets} incomplets), ` +
			`${shards.length} shards (taille ${tailleShard}). Source : Grammalecte ${GRAMMALECTE.version}. ` +
			`Sortie : src/data/francais/verbs/`,
	);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main();
}
