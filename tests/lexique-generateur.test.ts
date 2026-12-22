/* ============================================================
   #662 — Générateur du lexique des formes (`tools/lexique/generate-lexique.mjs`) :
   `construireLexique`, `normaliserForme`, `attribution`.
   ------------------------------------------------------------
   Tests écrits AVANT l'implémentation, sur un LEXIQUE-FIXTURE au format Grammalecte
   (en-tête libre, ligne de titres, 20 colonnes ; colonnes lues décrites par `lireLignes`
   de `tools/lexique/grammalecte.mjs`). Les lignes reprennent des étiquettes RELEVÉES dans
   Grammalecte 7.7 (`nom adj mas sg`, `nom epi pl`, `adj epi`, `mas inv`, `npr epi inv`,
   `prn mas inv`, `patr epi inv`, `mg loc.cj`, sous-dictionnaires `*`, `M`, `R`) ; les
   fréquences sont choisies pour
   départager. Attendus dérivés des critères gelés et du format écrit dans l'en-tête de
   `src/data/francais/lexique-lookup.ts` :
     `{ tables: [[ms, fs, mp, fp], …], formes: { "<forme>": [indices de tables] } }`.
   - critère 1 : toute forme, noms propres exceptés ; verbe, adverbe, mot grammatical → `[]` ;
   - critère 2 : formes rangées normalisées (NFC, apostrophe droite), ligature gardée ;
   - critère 3 : quatre cases, la forme la plus fréquente d'abord, case vide `[]` ;
   - critère 4 (révisé le 22/12) : une forme est dans PLUSIEURS tableaux seulement s'ils
     diffèrent ; un nom et un adjectif de mêmes formes ne font qu'un tableau ;
   - critère 10 : deux générations (lignes mélangées) identiques octet pour octet, clés
     triées en NFC brut, `first` = première clé de chaque shard, attribution MPL complète.
   ============================================================ */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normaliserForme as normaliserFormeClient } from '../src/data/francais/lexique-lookup';

/* ---------- Chargement prudent du générateur ---------- */

const CHEMIN_GENERATEUR = 'tools/lexique/generate-lexique.mjs';

/** Un générateur qui écrit ses fichiers à l'import réécrirait `src/data/francais/lexique/`
 *  pendant les tests. Dès que son source écrit sur disque ou télécharge la source, on exige
 *  la garde `process.argv[1]` avant de l'importer. */
async function chargerGenerateur() {
	const source = readFileSync(CHEMIN_GENERATEUR, 'utf8');
	const aDesEffets = /writeFileSync|mkdirSync|chargerLexique\s*\(/.test(source);
	if (aDesEffets && !source.includes('process.argv[1]'))
		throw new Error(
			`${CHEMIN_GENERATEUR} écrit sur disque sans garde process.argv[1] : import refusé (il réécrirait les données).`,
		);
	return import('../tools/lexique/generate-lexique.mjs');
}

type Table = [string[], string[], string[], string[]];
interface Shard {
	tables: Table[];
	formes: Record<string, number[]>;
}
interface Lexique {
	shards: { file: string; contenu: Shard }[];
	manifest: { first: string; file: string }[];
}

const estObjet = (x: unknown): x is Record<string, unknown> =>
	typeof x === 'object' && x !== null && !Array.isArray(x);
const estChaines = (x: unknown): x is string[] =>
	Array.isArray(x) && x.every((s) => typeof s === 'string');
const estTable = (x: unknown): x is Table =>
	Array.isArray(x) && x.length === 4 && x.every(estChaines);
const estIndices = (x: unknown): x is number[] =>
	Array.isArray(x) && x.every((n) => Number.isInteger(n));

function estShard(x: unknown): x is Shard {
	return (
		estObjet(x) &&
		Array.isArray(x.tables) &&
		x.tables.every(estTable) &&
		estObjet(x.formes) &&
		Object.values(x.formes).every(estIndices)
	);
}

/** Le générateur est en JS : sa sortie est vérifiée contre le contrat à l'exécution. */
function estLexique(x: unknown): x is Lexique {
	if (!estObjet(x) || !Array.isArray(x.shards) || !Array.isArray(x.manifest)) return false;
	return (
		x.shards.every(
			(s: unknown) => estObjet(s) && typeof s.file === 'string' && estShard(s.contenu),
		) &&
		x.manifest.every(
			(m: unknown) => estObjet(m) && typeof m.first === 'string' && typeof m.file === 'string',
		)
	);
}

async function construire(texte: string, tailleShard?: number): Promise<Lexique> {
	const { construireLexique } = await chargerGenerateur();
	const lex: unknown = construireLexique(texte, tailleShard);
	if (!estLexique(lex)) throw new Error('construireLexique : sortie hors contrat');
	return lex;
}

/* ---------- Lexique-fixture ---------- */

const TITRES = [
	'id',
	'fid',
	'Flexion',
	'Lemme',
	'Étiquettes',
	'Métagraphe',
	'Metaphone2',
	'Notes',
	'Sémantique',
	'Étymologie',
	'Sous-dictionnaire',
	'Google',
	'Wikipédia',
	'Wikisource',
	'Littérature',
	'Total',
	'Doublons',
	'Multiples',
	'Fréquence',
	'Indice',
].join('\t');

const EN_TETE = [
	'# Grammalecte - Lexique des formes fléchies du français',
	'# Licence : MPL 2.0',
	'#',
	'Version 7.7',
	'',
	TITRES,
];

/** [flexion, lemme, étiquettes, sous-dictionnaire, indice de fréquence 0-9] */
type Ligne = [string, string, string, string, number];

let prochainId = 1;
/** Une ligne de 20 colonnes ; les colonnes non lues par le générateur sont remplies au hasard. */
function versTsv([flexion, lemme, etiquettes, sousDico, indice]: Ligne): string {
	const id = prochainId++;
	return [id, id, flexion, lemme, etiquettes, 'x', 'x', '', '', '', sousDico]
		.concat([0, 0, 0, 0, 0, 0, 0, 0, indice])
		.join('\t');
}

const LIGNES: Ligne[] = [
	// beau : deux formes en ms, « beau » (8) avant « bel » (7). Lignes volontairement dans
	// le désordre : l'ordre d'entrée ne doit rien décider.
	['bel', 'beau', 'nom adj mas sg', '*', 7],
	['belles', 'beau', 'nom adj fem pl', '*', 7],
	['beau', 'beau', 'nom adj mas sg', '*', 8],
	['belle', 'beau', 'nom adj fem sg', '*', 8],
	['beaux', 'beau', 'nom adj mas pl', '*', 7],
	// vieux : PLUS fréquent que « vieil », mais placé après lui ET après lui dans l'ordre
	// alphabétique : seule la fréquence le met devant. `inv` : singulier ET pluriel.
	['vieil', 'vieux', 'nom adj mas sg', '*', 5],
	['vieux', 'vieux', 'nom adj mas inv', '*', 8],
	['vieille', 'vieux', 'nom adj fem sg', '*', 7],
	['vieilles', 'vieux', 'nom adj fem pl', '*', 7],
	// nouveau : fréquences ÉGALES en ms ; le départage ne doit dépendre ni du hasard ni de
	// l'ordre des lignes (critère 10).
	['nouvel', 'nouveau', 'nom adj mas sg', '*', 7],
	['nouveau', 'nouveau', 'nom adj mas sg', '*', 7],
	['nouvelle', 'nouveau', 'nom adj fem sg', '*', 8],
	['nouveaux', 'nouveau', 'nom adj mas pl', '*', 7],
	['nouvelles', 'nouveau', 'nom adj fem pl', '*', 7],
	// chat : masculin et féminin d'un même nom.
	['chat', 'chat', 'nom mas sg', '*', 6],
	['chats', 'chat', 'nom mas pl', '*', 6],
	['chatte', 'chat', 'nom fem sg', '*', 5],
	['chattes', 'chat', 'nom fem pl', '*', 5],
	// fin : deux entrées aux formes différentes (nom féminin ; nom/adjectif), plus un adverbe.
	['fin', 'fin', 'nom fem sg', '*', 8],
	['fins', 'fin', 'nom fem pl', '*', 7],
	['fin', 'fin', 'nom adj mas sg', '*', 7],
	['fine', 'fin', 'nom adj fem sg', '*', 7],
	['fins', 'fin', 'nom adj mas pl', '*', 7],
	['fines', 'fin', 'nom adj fem pl', '*', 7],
	['fin', 'fin', 'adv', '*', 8],
	// livre : épicène (le et la livre fusionnés par Grammalecte), aussi forme de « livrer ».
	['livre', 'livre', 'nom epi sg', '*', 8],
	['livres', 'livre', 'nom epi pl', '*', 8],
	['livre', 'livrer', 'v1_it_q__a ipre spre 1sg 3sg', '*', 6],
	// mure (orthographe rectifiée, sous-dictionnaire R) : un adjectif et un nom de MÊMES
	// formes → un seul tableau ; « mure » est aussi une forme de « murer ».
	['mure', 'mure', 'adj fem sg', 'R', 4],
	['mure', 'mure', 'nom fem sg', 'R', 4],
	['mures', 'mure', 'adj fem pl', 'R', 4],
	['mures', 'mure', 'nom fem pl', 'R', 4],
	['mure', 'murer', 'v1__t_q_zz ipre spre 1sg 3sg', '*', 4],
	// souris : `fem inv` et `mas inv` d'un même nom ; aucune forme répétée dans une case.
	['souris', 'souris', 'nom fem inv', '*', 6],
	['souris', 'souris', 'nom mas inv', '*', 6],
	['souris', 'sourire', 'v3_i_nq__a ipre ipsi 1sg 2sg', '*', 5],
	// verbe, mot grammatical, adverbe et nom à apostrophe typographique.
	['mangeait', 'manger', 'v1_it_x__a iimp 3sg', '*', 6],
	['parce', 'parce', 'mg loc.cj', '*', 8],
	['aujourd\u2019hui', 'aujourd\u2019hui', 'adv', '*', 0],
	['l\u2019', 'le', 'mg det epi sg', '*', 0],
	['presqu\u2019île', 'presqu\u2019île', 'nom fem sg', 'M', 0],
	['presqu\u2019îles', 'presqu\u2019île', 'nom fem pl', 'M', 0],
	// orthographes traditionnelle (M) et rectifiée (*) : toutes deux gardées.
	['oignon', 'oignon', 'nom mas sg', 'M', 6],
	['oignons', 'oignon', 'nom mas pl', 'M', 6],
	['ognon', 'ognon', 'nom mas sg', '*', 4],
	['ognons', 'ognon', 'nom mas pl', '*', 5],
	// ligature gardée telle quelle.
	['cœur', 'cœur', 'nom mas sg', '*', 8],
	['cœurs', 'cœur', 'nom mas pl', '*', 7],
	// ordre NFC brut : « élève » se range APRÈS « zèbre » (é = U+00E9 > z).
	['zèbre', 'zèbre', 'nom mas sg', '*', 5],
	['zèbres', 'zèbre', 'nom mas pl', '*', 4],
	['élève', 'élève', 'nom epi sg', '*', 8],
	['élèves', 'élève', 'nom epi pl', '*', 8],
	// source en NFD : rangée en NFC.
	['e\u0301te\u0301', 'e\u0301te\u0301', 'nom mas sg', '*', 8],
	// noms propres : exclus (critère 1).
	['Paris', 'Paris', 'npr epi inv', '*', 8],
	['Lyon', 'Lyon', 'npr mas sg', '*', 7],
	// prénoms (`prn`) et patronymes (`patr`) : noms propres aussi, exclus (critère 1).
	['Tim', 'Tim', 'prn mas inv', '*', 6],
	['Léa', 'Léa', 'prn fem inv', '*', 5],
	['Dupont', 'Dupont', 'patr epi inv', '*', 6],
	// homographe en minuscule : « Pierre » prénom, « pierre » nom commun.
	['Pierre', 'Pierre', 'prn mas inv', '*', 8],
	['pierre', 'pierre', 'nom fem sg', '*', 7],
	['pierres', 'pierre', 'nom fem pl', '*', 7],
	// même forme exacte, ligne de nom propre ET ligne `nom` (relevées dans Grammalecte 7.7) :
	// « Galilée » prénom et région, « Hollande » patronyme et région.
	['Galilée', 'Galilée', 'prn mas inv', '*', 6],
	['Galilée', 'Galilée', 'nom fem inv', '*', 6],
	['Hollande', 'Hollande', 'patr epi inv', '*', 7],
	['Hollande', 'Hollande', 'nom fem inv', '*', 7],
];

const DONNEES_TSV = LIGNES.map(versTsv);
const lexique = (lignes: readonly string[]): string => [...EN_TETE, ...lignes].join('\n') + '\n';
const TEXTE = lexique(DONNEES_TSV);

/** Mélange déterministe (Fisher-Yates sur un générateur congruentiel à graine fixe). */
function melanger<T>(xs: readonly T[], graine: number): T[] {
	const out = [...xs];
	let s = graine;
	for (let i = out.length - 1; i > 0; i--) {
		s = (s * 1103515245 + 12345) % 2147483648;
		const j = s % (i + 1);
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/* ---------- Lecture de la sortie (sans présumer de l'ordre des tables) ---------- */

const toutesLesCles = (lex: Lexique): string[] =>
	lex.shards.flatMap(({ contenu }) => Object.keys(contenu.formes));

/** Le shard qui porte la clé `forme`, ou undefined. */
const shardDe = (lex: Lexique, forme: string): Shard | undefined =>
	lex.shards.find(({ contenu }) => Object.prototype.hasOwnProperty.call(contenu.formes, forme))
		?.contenu;

/** Les tableaux d'une forme, triés pour une comparaison indépendante de l'ordre des indices. */
function tablesDe(lex: Lexique, forme: string): Table[] {
	const shard = shardDe(lex, forme);
	if (!shard) throw new Error(`forme « ${forme} » absente du lexique généré`);
	return shard.formes[forme]
		.map((i) => shard.tables[i])
		.sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
}

const memeTable = (a: Table, b: Table): boolean => JSON.stringify(a) === JSON.stringify(b);

/* ---------- Tests ---------- */

describe('construireLexique — critère 1 : toutes les formes, noms propres exceptés', () => {
	it('verbe, mot grammatical, adverbe : présents, sans tableau (`[]`)', async () => {
		const lex = await construire(TEXTE);
		for (const forme of ['mangeait', 'parce', "aujourd'hui", "l'"])
			expect(shardDe(lex, forme)?.formes[forme], forme).toEqual([]);
	});

	it('orthographes traditionnelle et rectifiée, tous sous-dictionnaires : « oignon », « ognon », « mure »', async () => {
		const lex = await construire(TEXTE);
		expect(tablesDe(lex, 'oignon')).toEqual([[['oignon'], [], ['oignons'], []]]);
		expect(tablesDe(lex, 'ognon')).toEqual([[['ognon'], [], ['ognons'], []]]);
		expect(tablesDe(lex, 'mures')).toHaveLength(1);
	});

	it('une ligne `npr` n’apparaît ni comme clé ni dans un tableau', async () => {
		const lex = await construire(TEXTE);
		const cles = toutesLesCles(lex);
		expect(cles).not.toContain('Paris');
		expect(cles).not.toContain('Lyon');
		const dansLesTables = lex.shards.flatMap(({ contenu }) => contenu.tables.flat(2));
		expect(dansLesTables).not.toContain('Paris');
		expect(dansLesTables).not.toContain('Lyon');
		// Témoin : les autres lignes de la fixture sont bien là (le filtre n'est pas global).
		expect(cles).toContain('chat');
	});

	// Grammalecte range les noms propres sous TROIS étiquettes de tête : `npr`, `prn`, `patr`.
	it('critère 1 : une ligne `prn` (prénom) ou `patr` (patronyme) n’apparaît ni comme clé ni dans un tableau', async () => {
		const lex = await construire(TEXTE);
		const cles = toutesLesCles(lex);
		const dansLesTables = lex.shards.flatMap(({ contenu }) => contenu.tables.flat(2));
		for (const propre of ['Tim', 'Léa', 'Dupont', 'Pierre']) {
			expect.soft(cles, propre).not.toContain(propre);
			expect.soft(dansLesTables, propre).not.toContain(propre);
		}
	});

	it('critère 1 : un nom commun homographe d’un prénom ou d’un patronyme reste connu par sa ligne `nom`', async () => {
		const lex = await construire(TEXTE);
		// Casse différente : « pierre » reste, seul « Pierre » part.
		expect(tablesDe(lex, 'pierre')).toEqual([[[], ['pierre'], [], ['pierres']]]);
		// Même forme exacte : seule la ligne `nom fem inv` compte. Une case masculine
		// trahirait la ligne de nom propre (`prn mas inv`, `patr epi inv`).
		expect(tablesDe(lex, 'Galilée')).toEqual([[[], ['Galilée'], [], ['Galilée']]]);
		expect(tablesDe(lex, 'Hollande')).toEqual([[[], ['Hollande'], [], ['Hollande']]]);
	});
});

describe('construireLexique — critère 2 : formes rangées normalisées', () => {
	it('apostrophe typographique rangée en apostrophe droite, dans les clés ET les tableaux', async () => {
		const lex = await construire(TEXTE);
		const cles = toutesLesCles(lex);
		expect(cles).toContain("aujourd'hui");
		expect(cles).toContain("presqu'île");
		expect(cles.some((c) => /[\u2019\u2018\u02BC]/.test(c))).toBe(false);
		expect(tablesDe(lex, "presqu'île")).toEqual([[[], ["presqu'île"], [], ["presqu'îles"]]]);
	});

	it('NFD de la source rangé en NFC ; « cœur » gardé avec sa ligature', async () => {
		const lex = await construire(TEXTE);
		const cles = toutesLesCles(lex);
		expect(cles).toContain('\u00e9t\u00e9');
		expect(cles).not.toContain('e\u0301te\u0301');
		expect(cles).toContain('cœur');
		expect(cles).not.toContain('coeur');
		expect(cles.every((c) => c === c.normalize('NFC'))).toBe(true);
	});
});

describe('construireLexique — critère 3 : les quatre cases, la plus fréquente d’abord', () => {
	it('beau : ms = [beau, bel], quel que soit l’ordre des lignes', async () => {
		const lex = await construire(TEXTE);
		expect(tablesDe(lex, 'belles')).toEqual([[['beau', 'bel'], ['belle'], ['beaux'], ['belles']]]);
	});

	it('vieux : la fréquence l’emporte sur l’ordre alphabétique et l’ordre d’entrée ; `inv` remplit sg et pl', async () => {
		const lex = await construire(TEXTE);
		expect(tablesDe(lex, 'vieil')).toEqual([
			[['vieux', 'vieil'], ['vieille'], ['vieux'], ['vieilles']],
		]);
	});

	it('chat : un seul tableau pour le masculin et le féminin d’un même nom', async () => {
		const lex = await construire(TEXTE);
		const attendu: Table = [['chat'], ['chatte'], ['chats'], ['chattes']];
		for (const forme of ['chat', 'chatte', 'chats', 'chattes'])
			expect(tablesDe(lex, forme), forme).toEqual([attendu]);
	});

	it('épicène : « livre » dans les deux genres, malgré sa ligne verbale', async () => {
		const lex = await construire(TEXTE);
		expect(tablesDe(lex, 'livre')).toEqual([[['livre'], ['livre'], ['livres'], ['livres']]]);
	});

	it('`fem inv` + `mas inv` : chaque case une seule fois « souris », sans doublon', async () => {
		const lex = await construire(TEXTE);
		expect(tablesDe(lex, 'souris')).toEqual([[['souris'], ['souris'], ['souris'], ['souris']]]);
	});
});

describe('construireLexique — critère 4 : plusieurs tableaux seulement s’ils diffèrent', () => {
	it('« fin » et « fins » appartiennent aux deux tableaux, « fine » et « fines » à un seul', async () => {
		const lex = await construire(TEXTE);
		const nomFem: Table = [[], ['fin'], [], ['fins']];
		const nomAdj: Table = [['fin'], ['fine'], ['fins'], ['fines']];
		const lesDeux = [nomFem, nomAdj].sort((a, b) =>
			JSON.stringify(a) < JSON.stringify(b) ? -1 : 1,
		);
		expect(tablesDe(lex, 'fin')).toEqual(lesDeux);
		expect(tablesDe(lex, 'fins')).toEqual(lesDeux);
		expect(tablesDe(lex, 'fine')).toEqual([nomAdj]);
		expect(tablesDe(lex, 'fines')).toEqual([nomAdj]);
	});

	it('un adjectif et un nom de mêmes formes ne font qu’un tableau (« mure »)', async () => {
		const lex = await construire(TEXTE);
		expect(tablesDe(lex, 'mure')).toEqual([[[], ['mure'], [], ['mures']]]);
		expect(tablesDe(lex, 'mures')).toEqual([[[], ['mure'], [], ['mures']]]);
	});

	it('cohérence : indices valides, tableaux distincts, chaque forme dans ses tableaux, aller-retour', async () => {
		// Petite taille de shard : les tableaux d'un même mot se répartissent sur plusieurs
		// shards, ce qui éprouve l'autonomie de chacun.
		const lex = await construire(TEXTE, 4);
		let nbTables = 0;
		for (const { file, contenu } of lex.shards) {
			const vues = new Set(contenu.tables.map((t) => JSON.stringify(t)));
			expect(vues.size, `${file} : tableau en double`).toBe(contenu.tables.length);
			nbTables += contenu.tables.length;
			for (const [forme, indices] of Object.entries(contenu.formes)) {
				expect(new Set(indices).size, `${forme} : indice répété`).toBe(indices.length);
				for (const i of indices) {
					const t = contenu.tables[i];
					expect(t, `${file} : ${forme} → indice ${i} hors de ses tables`).toBeDefined();
					// La forme appartient au tableau qu'elle désigne…
					expect(t.flat(), `${forme} hors de son tableau`).toContain(forme);
					// …aucune case n'a de doublon…
					for (const caseFormes of t) expect(new Set(caseFormes).size).toBe(caseFormes.length);
					// …et chaque forme du tableau, cherchée à son tour, retrouve ce même tableau.
					for (const autre of t.flat())
						expect(
							tablesDe(lex, autre).some((u) => memeTable(u, t)),
							`${forme} → ${autre} ne revient pas au même tableau`,
						).toBe(true);
				}
			}
		}
		expect(nbTables).toBeGreaterThan(0); // garde : un lexique sans tableau rendrait tout vrai
	});
});

describe('construireLexique — critère 10 : sortie reproductible et ordonnée', () => {
	it('le même texte, lignes mélangées, donne une sortie identique octet pour octet', async () => {
		const reference = JSON.stringify(await construire(TEXTE, 5));
		for (const graine of [1, 7, 42, 2026, 31337]) {
			const melange = lexique(melanger(DONNEES_TSV, graine));
			expect(melange).not.toBe(TEXTE); // le mélange a bien changé l'ordre
			expect(JSON.stringify(await construire(melange, 5)), `graine ${graine}`).toBe(reference);
		}
	});

	it('clés strictement croissantes en NFC brut sur tous les shards (pas localeCompare)', async () => {
		const lex = await construire(TEXTE, 4);
		const cles = toutesLesCles(lex);
		for (let i = 1; i < cles.length; i++)
			expect(cles[i - 1] < cles[i], `${cles[i - 1]} puis ${cles[i]}`).toBe(true);
		// Témoin : la fixture départage bien les deux ordres.
		expect(cles.indexOf('élève')).toBeGreaterThan(cles.indexOf('zèbre'));
		expect('élève'.localeCompare('zèbre', 'fr')).toBeLessThan(0);
	});

	it('manifeste : un `first` par shard, égal à sa première clé, fichiers dans l’ordre', async () => {
		const lex = await construire(TEXTE, 4);
		expect(lex.shards.length).toBeGreaterThan(9); // assez de shards pour un numéro à 2 chiffres
		expect(lex.manifest.map((m) => m.file)).toEqual(lex.shards.map((s) => s.file));
		lex.shards.forEach(({ contenu }, i) =>
			expect(lex.manifest[i].first).toBe(Object.keys(contenu.formes)[0]),
		);
	});

	it('fichiers `lexique-NNN.json` : même largeur, numéros consécutifs dans l’ordre', async () => {
		const lex = await construire(TEXTE, 4);
		const noms = lex.shards.map((s) => s.file);
		const numeros = noms.map((f) => /^lexique-(\d+)\.json$/.exec(f)?.[1]);
		expect(numeros.every((n) => n !== undefined)).toBe(true);
		expect(new Set(numeros.map((n) => n?.length)).size).toBe(1);
		const valeurs = numeros.map(Number);
		valeurs.slice(1).forEach((v, i) => expect(v).toBe(valeurs[i] + 1));
		// À même largeur, l'ordre des noms est celui des numéros.
		expect([...noms].sort()).toEqual(noms);
	});

	it('taille des shards : jamais vide, jamais plus de `tailleShard` formes, et le contenu n’en dépend pas', async () => {
		const petit = await construire(TEXTE, 4);
		const grand = await construire(TEXTE, 4000);
		for (const { file, contenu } of petit.shards) {
			const n = Object.keys(contenu.formes).length;
			expect(n, file).toBeGreaterThan(0);
			expect(n, file).toBeLessThanOrEqual(4);
		}
		expect(grand.shards).toHaveLength(1);
		const cles = toutesLesCles(grand);
		expect(toutesLesCles(petit)).toEqual(cles);
		for (const forme of cles) expect(tablesDe(petit, forme), forme).toEqual(tablesDe(grand, forme));
	});
});

describe('normaliserForme — jumelle du générateur, identique à celle du client', () => {
	const BATTERIE = [
		'e\u0301te\u0301',
		'aujourd\u2019hui',
		'aujourd\u2018hui',
		'aujourd\u02BChui',
		"aujourd'hui",
		'  vertes  ',
		'\u00a0mangeait\u202f',
		'\tgrand-me\u0300re\n',
		'Paris',
		'cœur',
		'coeur',
		'presqu\u2019\u00eele',
		'',
		'   ',
	];

	it('même contrat que le client : NFC, apostrophe droite, bords nettoyés, casse et ligature intactes', async () => {
		const { normaliserForme } = await chargerGenerateur();
		expect(normaliserForme('e\u0301te\u0301')).toBe('\u00e9t\u00e9');
		expect(normaliserForme('aujourd\u2019hui')).toBe("aujourd'hui");
		expect(normaliserForme('aujourd\u2018hui')).toBe("aujourd'hui");
		expect(normaliserForme('aujourd\u02BChui')).toBe("aujourd'hui");
		expect(normaliserForme('  vertes  ')).toBe('vertes');
		expect(normaliserForme('Paris')).toBe('Paris');
		expect(normaliserForme('cœur')).toBe('cœur');
	});

	it('jumelage : générateur et client rendent la même chose sur toute la batterie', async () => {
		const { normaliserForme } = await chargerGenerateur();
		// Garde : la batterie exerce bien la normalisation (sinon deux identités passeraient).
		expect(BATTERIE.some((m) => normaliserFormeClient(m) !== m)).toBe(true);
		for (const mot of BATTERIE)
			expect(normaliserForme(mot), JSON.stringify(mot)).toBe(normaliserFormeClient(mot));
	});
});

describe('attribution — notice MPL 2.0 complète (critère 10)', () => {
	it('nomme Grammalecte 7.7, son auteur, la licence, l’archive et son empreinte, avec l’Exhibit A', async () => {
		const { attribution } = await chargerGenerateur();
		const { GRAMMALECTE } = await import('../tools/lexique/grammalecte.mjs');
		const texte: unknown = attribution();
		expect(typeof texte).toBe('string');
		const t = String(texte);
		expect(t).toContain('Grammalecte');
		expect(t).toContain(GRAMMALECTE.version);
		expect(t).toContain(GRAMMALECTE.auteur);
		expect(t).toContain(GRAMMALECTE.licence);
		expect(t).toContain(GRAMMALECTE.url);
		expect(t).toContain(GRAMMALECTE.sha256);
		expect(t).toContain(GRAMMALECTE.urlLicence);
		// Exhibit A, quelle que soit la coupure des lignes ou la mise en citation.
		const aplati = t.replace(/\n>?\s*/g, ' ').replace(/\s+/g, ' ');
		expect(aplati).toContain('subject to the terms of the Mozilla Public License, v. 2.0');
	});
});

describe('garde-fou de ce fichier', () => {
	it('la fixture est lisible par lireLignes (sinon chaque test serait vide de sens)', async () => {
		const { lireLignes } = await import('../tools/lexique/grammalecte.mjs');
		expect([...lireLignes(TEXTE)]).toHaveLength(LIGNES.length);
		expect(existsSync(CHEMIN_GENERATEUR)).toBe(true);
	});
});
