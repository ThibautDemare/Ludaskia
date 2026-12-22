/* ============================================================
   Lexique des formes du français (#662, source Grammalecte 7.7).
   ------------------------------------------------------------
   Toutes les formes du lexique Grammalecte (noms propres exceptés), pré-générées au build
   en shards JSON (tools/lexique/generate-lexique.mjs) dans `./lexique/`. Deux questions :
     - `appartenance(mot)` : cette forme existe-t-elle ? (#798, gate des banques) ;
     - `formesNomAdj(mot)` : les formes masculin/féminin × singulier/pluriel du nom ou de
       l'adjectif auquel elle appartient (#794).
   Une recherche charge UN shard (dichotomie sur le manifeste, `import()` paresseux, mis
   en cache) ; rien n'est chargé avant la première recherche.

   Format d'un shard : `{ "tables": Table[], "formes": { "<forme>": number[] } }`.
     - Chaque forme connue du shard est une clé de `formes`. Sa valeur liste les indices,
       dans `tables`, des tableaux nom/adjectif DISTINCTS auxquels elle appartient ; `[]`
       pour une forme sans tableau (verbe, adverbe, mot grammatical…).
     - `Table` = `[ms, fs, mp, fp]`, chaque case un tableau de formes, la plus fréquente
       d'abord (`[]` pour une case vide : « fin », nom féminin, n'a pas de masculin).

   Les verbes conjugués des listes ont leurs propres fichiers (`verbs-lookup.ts`, #797) :
   chaque jeu évolue seul, et un mot à la fois verbe et nom (« être », « devoir ») ne
   complique aucune entrée. Le mécanisme de chargement, lui, est commun (`./shards.ts`).

   ⚠ JUMELAGE : `normaliserForme` DOIT rester byte-identique à sa jumelle de
   tools/lexique/generate-lexique.mjs, et la comparaison de clés DOIT être la même (chaînes
   NFC brutes, jamais `localeCompare`). Sinon la dichotomie échoue silencieusement.
   ============================================================ */

import manifestRaw from './lexique/manifest.json';
import { chargeurDeShards, fichierPour, type EntreeManifeste } from './shards';

/** Réponse à « cette forme existe-t-elle ? ». `inconnu` : le lexique n'a pas pu être
    consulté (hors ligne, erreur de chargement) ; ce n'est JAMAIS une absence (#662,
    critère 7), et un appelant ne doit rien en conclure sur le mot. */
export type Appartenance = 'connu' | 'absent' | 'inconnu';

/** Formes d'un nom ou d'un adjectif, case par case, la plus fréquente d'abord
    (« beau » avant « bel »). Une case vide vaut `[]`. */
export interface FormesNomAdj {
	ms: string[];
	fs: string[];
	mp: string[];
	fp: string[];
}

/** Réponse à « quelles sont les formes de ce nom ou adjectif ? ».
    - `trouve` : la forme appartient à un seul tableau (« belles » → beau, belle…) ;
    - `ambigu` : elle appartient à plusieurs tableaux aux formes différentes (« fin », la
      fin / fin, fine ; « porte ») ;
    - `aucune` : la forme est absente du lexique, ou n'est ni un nom ni un adjectif ;
    - `inconnu` : le lexique n'a pas pu être consulté. */
export type ResultatFormes =
	| { statut: 'trouve'; formes: FormesNomAdj }
	| { statut: 'ambigu' }
	| { statut: 'aucune' }
	| { statut: 'inconnu' };

type Table = [string[], string[], string[], string[]];
interface ShardLexique {
	tables: Table[];
	formes: Record<string, number[]>;
}

const MANIFEST = manifestRaw as EntreeManifeste[];
const charger = chargeurDeShards(
	import.meta.glob<{ default: ShardLexique }>('./lexique/lexique-*.json'),
	'./lexique',
);

/** Forme telle qu'on la cherche : NFC, apostrophes typographiques (’ ‘ ʼ) ramenées à
    l'apostrophe droite, espaces de bord retirées. Ni la casse ni les ligatures ne sont
    touchées : la comparaison est exacte (#662, critère 2 ; « coeur » ≠ « cœur »). */
export function normaliserForme(mot: string): string {
	return mot.normalize('NFC').replace(/[’‘ʼ]/g, "'").trim();
}

/* Les indices de tableaux d'une forme : `undefined` si elle est absente, `null` si le
   lexique n'a pas pu être consulté. `hasOwnProperty` : une saisie « constructor » ne doit
   pas trouver la propriété héritée de l'objet. */
async function indicesDe(
	forme: string,
): Promise<{ shard: ShardLexique; indices: number[] | undefined } | null> {
	const file = fichierPour(MANIFEST, forme);
	if (!file) return { shard: { tables: [], formes: {} }, indices: undefined };
	let shard: ShardLexique | null;
	try {
		shard = await charger(file);
	} catch {
		return null;
	}
	if (!shard) return null; // fichier du manifeste introuvable : rien à conclure
	const connue = Object.prototype.hasOwnProperty.call(shard.formes, forme);
	return { shard, indices: connue ? shard.formes[forme] : undefined };
}

/** Cette forme existe-t-elle dans le lexique ? Comparaison exacte après
    `normaliserForme`. Une saisie vide est `absent`. */
export async function appartenance(mot: string): Promise<Appartenance> {
	const forme = normaliserForme(mot);
	if (!forme) return 'absent';
	const r = await indicesDe(forme);
	if (!r) return 'inconnu';
	return r.indices ? 'connu' : 'absent';
}

/** Formes du nom ou de l'adjectif auquel appartient cette forme. Copies : l'appelant peut
    les modifier sans toucher au shard en cache. */
export async function formesNomAdj(mot: string): Promise<ResultatFormes> {
	const forme = normaliserForme(mot);
	if (!forme) return { statut: 'aucune' };
	const r = await indicesDe(forme);
	if (!r) return { statut: 'inconnu' };
	if (!r.indices?.length) return { statut: 'aucune' };
	if (r.indices.length > 1) return { statut: 'ambigu' };
	const [ms, fs, mp, fp] = r.shard.tables[r.indices[0]];
	return { statut: 'trouve', formes: { ms: [...ms], fs: [...fs], mp: [...mp], fp: [...fp] } };
}
