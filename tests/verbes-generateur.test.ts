/* ============================================================
   #797 — Générateur des conjugaisons depuis le lexique Grammalecte 7.7 :
   `tools/lexique/grammalecte.mjs` (source épinglée, lecture du lexique) et
   `construireBibliotheque` de `tools/verbs/generate-verbs.mjs` (shards + manifeste).

   Tout tourne sur un LEXIQUE-FIXTURE écrit ici, au format Grammalecte (en-tête libre, ligne
   de titres, 20 colonnes séparées par des tabulations). Attendus dérivés des critères gelés
   et de la conjugaison française, pas du générateur :
   - critère 3 : l'empreinte SHA-256 refuse un fichier modifié ; deux générations sont
     identiques, quel que soit l'ordre des lignes ;
   - critère 5 : deux formes justes → la traditionnelle est principale (étiquette, paie,
     assied, plaît), MÊME moins fréquente que la rectifiée ; l'autre est en variante ;
   - critère 6 (négatif) : « sortit » (homographe v2 juridique, ou passé simple) et « puis »
     (forme littéraire) ne sont jamais des variantes ;
   - critère 9 : une personne sans forme vaut '' (« il faut ») ; `3pl!` est une 3pl ;
   - critère 10 : aucune clé ne contient « œ » ;
   - critère 14 (négatif) : présent de l'indicatif seul, sans forme inversée (`1isg`), sans
     subjonctif, impératif, passé simple ni participe.
   ============================================================ */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* ---------- Chargement prudent des modules de tools/ ---------- */

const DONNEES = 'src/data/francais/verbs';
const CHEMIN_GENERATEUR = 'tools/verbs/generate-verbs.mjs';

/** Noms et dates de modification des données livrées : témoin d'un import sans effet. */
const instantane = (): Record<string, number> =>
	Object.fromEntries(readdirSync(DONNEES).map((f) => [f, statSync(join(DONNEES, f)).mtimeMs]));
/* Pris AVANT tout import du générateur (le code de premier niveau du fichier s'exécute à la
   collecte, les imports dynamiques seulement dans les tests). */
const DONNEES_AVANT_IMPORT = instantane();

/** L'ancien générateur LEFFF s'exécutait À L'IMPORT et réécrivait `src/data/francais/verbs/`.
 *  On ne l'importe donc que s'il expose sa fonction pure ET se garde de `process.argv[1]` :
 *  sinon le test échoue sans rien exécuter. */
async function chargerGenerateur() {
	const source = readFileSync(CHEMIN_GENERATEUR, 'utf8');
	const exporte =
		/export\s+(?:function\s+|const\s+|let\s+)construireBibliotheque\b/.test(source) ||
		/export\s*\{[^}]*\bconstruireBibliotheque\b/.test(source);
	if (!exporte || !source.includes('process.argv[1]'))
		throw new Error(
			`${CHEMIN_GENERATEUR} n'exporte pas construireBibliotheque ou n'a pas de garde process.argv[1] : import refusé (il réécrirait les données).`,
		);
	return import('../tools/verbs/generate-verbs.mjs');
}
const chargerLexique = () => import('../tools/lexique/grammalecte.mjs');

interface EntreeGeneree {
	present: string[];
	variantes?: { present: string[][] };
}
interface Bibliotheque {
	shards: { file: string; contenu: Record<string, EntreeGeneree> }[];
	manifest: { first: string; file: string }[];
}

const estObjet = (x: unknown): x is Record<string, unknown> =>
	typeof x === 'object' && x !== null && !Array.isArray(x);
const estChaines = (x: unknown): x is string[] =>
	Array.isArray(x) && x.every((s) => typeof s === 'string');

function estEntree(x: unknown): x is EntreeGeneree {
	if (!estObjet(x) || !estChaines(x.present)) return false;
	if (x.variantes === undefined) return true;
	return (
		estObjet(x.variantes) &&
		Array.isArray(x.variantes.present) &&
		x.variantes.present.every(estChaines)
	);
}

/** Le générateur est en JS : sa sortie est vérifiée contre le contrat à l'exécution, plutôt
 *  que forcée par une assertion de type. */
function estBibliotheque(x: unknown): x is Bibliotheque {
	if (!estObjet(x) || !Array.isArray(x.shards) || !Array.isArray(x.manifest)) return false;
	const shardsOk = x.shards.every(
		(s: unknown) =>
			estObjet(s) &&
			typeof s.file === 'string' &&
			estObjet(s.contenu) &&
			Object.values(s.contenu).every(estEntree),
	);
	const manifesteOk = x.manifest.every(
		(m: unknown) => estObjet(m) && typeof m.first === 'string' && typeof m.file === 'string',
	);
	return shardsOk && manifesteOk;
}

async function construire(texte: string, tailleShard?: number): Promise<Bibliotheque> {
	const { construireBibliotheque } = await chargerGenerateur();
	const bib: unknown = construireBibliotheque(texte, tailleShard);
	if (!estBibliotheque(bib)) throw new Error('construireBibliotheque : sortie hors contrat');
	return bib;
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

const V_PAYER = 'v1_itnq__a';
const V_ETIQ = 'v1__t___zz';
const V_ASSEOIR = 'v3__t_q__a';
const V_SORTIR = 'v3_it_q_ea';
const V_SORTIR_JURIDIQUE = 'v2__t___zz';

const LIGNES: Ligne[] = [
	// payer (-ayer) : « paie » principale ; l'impératif « paie » (2sg) ne doit PAS devenir un
	// présent de « tu », bien qu'il soit plus fréquent que « paies ».
	['paie', 'payer', `${V_PAYER} ipre spre 1sg 3sg`, '*', 7],
	['paye', 'payer', `${V_PAYER} ipre spre 1sg 3sg`, '*', 5],
	['paies', 'payer', `${V_PAYER} ipre spre 2sg`, '*', 6],
	['payes', 'payer', `${V_PAYER} ipre spre 2sg`, '*', 4],
	['payons', 'payer', `${V_PAYER} ipre 1pl`, '*', 6],
	['payez', 'payer', `${V_PAYER} ipre 2pl`, '*', 6],
	['paient', 'payer', `${V_PAYER} ipre spre 3pl`, '*', 6],
	['payent', 'payer', `${V_PAYER} ipre spre 3pl`, '*', 4],
	['paie', 'payer', `${V_PAYER} impe 2sg`, '*', 7],
	['payai', 'payer', `${V_PAYER} ipsi 1sg`, '*', 5],
	['payé', 'payer', `${V_PAYER} ppas mas sg`, '*', 7],
	// balayer (-ayer) : fréquences ÉGALES, le choix ne doit dépendre ni du hasard ni de l'ordre.
	['balaye', 'balayer', `${V_PAYER} ipre spre 1sg 3sg`, '*', 6],
	['balaie', 'balayer', `${V_PAYER} ipre spre 1sg 3sg`, '*', 6],
	['balayes', 'balayer', `${V_PAYER} ipre spre 2sg`, '*', 6],
	['balaies', 'balayer', `${V_PAYER} ipre spre 2sg`, '*', 6],
	['balayons', 'balayer', `${V_PAYER} ipre 1pl`, '*', 6],
	['balayez', 'balayer', `${V_PAYER} ipre 2pl`, '*', 6],
	['balayent', 'balayer', `${V_PAYER} ipre spre 3pl`, '*', 6],
	['balaient', 'balayer', `${V_PAYER} ipre spre 3pl`, '*', 6],
	// essayer (-ayer) : « essaye » PLUS fréquente, « essaie » reste principale.
	['essaye', 'essayer', `${V_PAYER} ipre spre 1sg 3sg`, '*', 7],
	['essaie', 'essayer', `${V_PAYER} ipre spre 1sg 3sg`, '*', 5],
	['essayes', 'essayer', `${V_PAYER} ipre spre 2sg`, '*', 7],
	['essaies', 'essayer', `${V_PAYER} ipre spre 2sg`, '*', 5],
	['essayons', 'essayer', `${V_PAYER} ipre 1pl`, '*', 6],
	['essayez', 'essayer', `${V_PAYER} ipre 2pl`, '*', 6],
	['essayent', 'essayer', `${V_PAYER} ipre spre 3pl`, '*', 7],
	['essaient', 'essayer', `${V_PAYER} ipre spre 3pl`, '*', 5],
	// étiqueter (-eter) : la rectifiée est PLUS fréquente, la traditionnelle reste principale.
	// « étiquète » apparaît deux fois : jamais de variante en double.
	['étiquette', 'étiqueter', `${V_ETIQ} ipre spre 1sg 3sg`, '*/M', 4],
	['étiquète', 'étiqueter', `${V_ETIQ} ipre spre 1sg 3sg`, '*/R', 5],
	['étiquète', 'étiqueter', `${V_ETIQ} ipre spre 1sg 3sg`, '*/R', 5],
	['étiquettes', 'étiqueter', `${V_ETIQ} ipre spre 2sg`, '*/M', 4],
	['étiquètes', 'étiqueter', `${V_ETIQ} ipre spre 2sg`, '*/R', 5],
	['étiquetons', 'étiqueter', `${V_ETIQ} ipre 1pl`, '*', 4],
	['étiquetez', 'étiqueter', `${V_ETIQ} ipre 2pl`, '*', 4],
	['étiquettent', 'étiqueter', `${V_ETIQ} ipre spre 3pl`, '*/M', 4],
	['étiquètent', 'étiqueter', `${V_ETIQ} ipre spre 3pl`, '*/R', 5],
	// plaire : plaît (M) / plait (R), même fréquence.
	['plais', 'plaire', 'v3_itnq__a ipre 1sg 2sg', '*', 6],
	['plaît', 'plaire', 'v3_itnq__a ipre 3sg', '*/M', 6],
	['plait', 'plaire', 'v3_itnq__a ipre 3sg', '*/R', 6],
	['plaisons', 'plaire', 'v3_itnq__a ipre 1pl', '*', 6],
	['plaisez', 'plaire', 'v3_itnq__a ipre 2pl', '*', 6],
	['plaisent', 'plaire', 'v3_itnq__a ipre spre 3pl', '*', 6],
	['plut', 'plaire', 'v3_itnq__a ipsi 3sg', '*', 5],
	// asseoir : deux conjugaisons traditionnelles ; « assied » principale MÊME si la
	// conjugaison en « assoi- » est plus fréquente.
	['assieds', 'asseoir', `${V_ASSEOIR} ipre 1sg 2sg`, '*', 5],
	['assois', 'asseoir', `${V_ASSEOIR} ipre 1sg 2sg`, '*', 6],
	['assied', 'asseoir', `${V_ASSEOIR} ipre 3sg`, '*', 5],
	['assoit', 'asseoir', `${V_ASSEOIR} ipre 3sg`, '*', 6],
	['asseyons', 'asseoir', `${V_ASSEOIR} ipre 1pl`, '*', 5],
	['assoyons', 'asseoir', `${V_ASSEOIR} ipre 1pl`, '*', 6],
	['asseyez', 'asseoir', `${V_ASSEOIR} ipre 2pl`, '*', 5],
	['assoyez', 'asseoir', `${V_ASSEOIR} ipre 2pl`, '*', 6],
	['asseyent', 'asseoir', `${V_ASSEOIR} ipre spre 3pl`, '*', 5],
	['assoient', 'asseoir', `${V_ASSEOIR} ipre spre 3pl`, '*', 6],
	// pouvoir : « puis » (littéraire) n'est pas une variante orthographique ; « peuvent » en 3pl!.
	['peux', 'pouvoir', 'v3_it_xx_a ipre 1sg 2sg', '*', 8],
	['puis', 'pouvoir', 'v3_it_xx_a ipre 1sg', '*', 5],
	['peut', 'pouvoir', 'v3_it_xx_a ipre 3sg', '*', 8],
	['pouvons', 'pouvoir', 'v3_it_xx_a ipre 1pl', '*', 8],
	['pouvez', 'pouvoir', 'v3_it_xx_a ipre 2pl', '*', 8],
	['peuvent', 'pouvoir', 'v3_it_xx_a ipre 3pl!', '*', 8],
	['pus', 'pouvoir', 'v3_it_xx_a ipsi 1sg 2sg', '*', 5],
	// sortir : v3 dominant (indice max 8 contre 7) ; son passé simple « sortit », plus fréquent
	// que « sort », et le v2 juridique (« il sortit » au présent, « nous sortissons » plus
	// fréquent que « sortons ») sont à écarter : ni la fréquence ni la règle des variantes ne
	// suffisent, il faut le filtre du temps et celui de la classe.
	['sors', 'sortir', `${V_SORTIR} ipre 1sg 2sg`, '*', 7],
	['sort', 'sortir', `${V_SORTIR} ipre 3sg`, '*', 8],
	['sortons', 'sortir', `${V_SORTIR} ipre 1pl`, '*', 5],
	['sortez', 'sortir', `${V_SORTIR} ipre 2pl`, '*', 7],
	['sortent', 'sortir', `${V_SORTIR} ipre spre 3pl`, '*', 7],
	['sortit', 'sortir', `${V_SORTIR} ipsi 3sg`, '*', 9],
	['sortirent', 'sortir', `${V_SORTIR} ipsi 3pl`, '*', 6],
	['sortis', 'sortir', `${V_SORTIR_JURIDIQUE} ipre ipsi 1sg 2sg`, '*', 3],
	['sortit', 'sortir', `${V_SORTIR_JURIDIQUE} ipre ipsi 3sg`, '*', 3],
	['sortissons', 'sortir', `${V_SORTIR_JURIDIQUE} ipre 1pl`, '*', 7],
	['sortissez', 'sortir', `${V_SORTIR_JURIDIQUE} ipre 2pl`, '*', 3],
	['sortissent', 'sortir', `${V_SORTIR_JURIDIQUE} ipre spre 3pl`, '*', 3],
	// falloir : impersonnel, « il » seulement ; passé simple et subjonctif, plus fréquents
	// ici, écartés par le temps et non par la fréquence.
	['faut', 'falloir', 'v3__tnem_a ipre 3sg', '*', 8],
	['fallut', 'falloir', 'v3__tnem_a ipsi 3sg', '*', 9],
	['faille', 'falloir', 'v3__tnem_a spre 3sg', '*', 9],
	// chanter : formes inversées (1isg, « chanté-je » / « chantè-je ») et participe écartés.
	['chante', 'chanter', 'v1_it____a ipre spre 1sg 3sg', '*', 7],
	['chantes', 'chanter', 'v1_it____a ipre spre 2sg', '*', 7],
	['chantons', 'chanter', 'v1_it____a ipre 1pl', '*', 7],
	['chantez', 'chanter', 'v1_it____a ipre 2pl', '*', 7],
	['chantent', 'chanter', 'v1_it____a ipre spre 3pl', '*', 7],
	['chanté', 'chanter', 'v1_it____a ipre 1isg', '*/M', 2],
	['chantè', 'chanter', 'v1_it____a ipre 1isg', '*/R', 2],
	['chanté', 'chanter', 'v1_it____a ppas mas sg', '*', 7],
	// finir : passé simple (finirent) et subjonctif seul (finisse), plus fréquents ici, écartés.
	['finis', 'finir', 'v2_it____a ipre ipsi 1sg 2sg', '*', 7],
	['finit', 'finir', 'v2_it____a ipre ipsi 3sg', '*', 7],
	['finissons', 'finir', 'v2_it____a ipre 1pl', '*', 7],
	['finissez', 'finir', 'v2_it____a ipre 2pl', '*', 7],
	['finissent', 'finir', 'v2_it____a ipre spre 3pl', '*', 7],
	['finirent', 'finir', 'v2_it____a ipsi 3pl', '*', 8],
	['finisse', 'finir', 'v2_it____a spre 1sg 3sg', '*', 8],
	// connaître (M, sans barre) / connaitre (R, sans barre) : deux lemmes, deux clés.
	['connais', 'connaître', 'v3__t___zz ipre 1sg 2sg', 'M', 7],
	['connaît', 'connaître', 'v3__t___zz ipre 3sg', 'M', 7],
	['connaissons', 'connaître', 'v3__t___zz ipre 1pl', 'M', 7],
	['connaissez', 'connaître', 'v3__t___zz ipre 2pl', 'M', 7],
	['connaissent', 'connaître', 'v3__t___zz ipre spre 3pl', 'M', 7],
	['connais', 'connaitre', 'v3__t___zz ipre 1sg 2sg', 'R', 5],
	['connait', 'connaitre', 'v3__t___zz ipre 3sg', 'R', 5],
	['connaissons', 'connaitre', 'v3__t___zz ipre 1pl', 'R', 5],
	['connaissez', 'connaitre', 'v3__t___zz ipre 2pl', 'R', 5],
	['connaissent', 'connaitre', 'v3__t___zz ipre spre 3pl', 'R', 5],
	// œuvrer : lemme ligaturé.
	['œuvre', 'œuvrer', 'v1_i_____a ipre spre 1sg 3sg', '*', 6],
	['œuvres', 'œuvrer', 'v1_i_____a ipre spre 2sg', '*', 6],
	['œuvrons', 'œuvrer', 'v1_i_____a ipre 1pl', '*', 6],
	['œuvrez', 'œuvrer', 'v1_i_____a ipre 2pl', '*', 6],
	['œuvrent', 'œuvrer', 'v1_i_____a ipre spre 3pl', '*', 6],
	// Pas des verbes : jamais de clé.
	['chat', 'chat', 'nom mas sg', '*', 7],
	['payeur', 'payeur', 'nom adj mas sg', '*', 4],
];

const DONNEES_TSV = LIGNES.map(versTsv);
const lexique = (lignes: readonly string[]): string => [...EN_TETE, ...lignes].join('\n') + '\n';
const TEXTE = lexique(DONNEES_TSV);

/** Clés attendues : les verbes de la fixture, « œuvrer » sous sa clé de recherche. */
const CLES = [
	'asseoir',
	'balayer',
	'chanter',
	'connaitre',
	'connaître',
	'essayer',
	'falloir',
	'finir',
	'oeuvrer',
	'payer',
	'plaire',
	'pouvoir',
	'sortir',
	'étiqueter',
];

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

const AUCUNE_VARIANTE = [[], [], [], [], [], []];
const variantesDe = (e: EntreeGeneree): string[][] => e.variantes?.present ?? AUCUNE_VARIANTE;

function entree(bib: Bibliotheque, cle: string): EntreeGeneree {
	for (const { contenu } of bib.shards) {
		const e = contenu[cle];
		if (e) return e;
	}
	throw new Error(`clé « ${cle} » absente de la bibliothèque générée`);
}
const toutesLesCles = (bib: Bibliotheque): string[] =>
	bib.shards.flatMap(({ contenu }) => Object.keys(contenu));

/* ============================================================ */

describe('critère 3 — source épinglée (tools/lexique/grammalecte.mjs)', () => {
	it('GRAMMALECTE : version 7.7, empreinte SHA-256 hexadécimale, adresse https', async () => {
		const { GRAMMALECTE } = await chargerLexique();
		expect(GRAMMALECTE.version).toBe('7.7');
		expect(GRAMMALECTE.sha256).toMatch(/^[0-9a-f]{64}$/);
		expect(GRAMMALECTE.url).toMatch(/^https:\/\//);
		expect(GRAMMALECTE.fichier).toBeTruthy();
	});

	it('verifierEmpreinte accepte les octets dont l’empreinte correspond', async () => {
		const { verifierEmpreinte } = await chargerLexique();
		const octets = new TextEncoder().encode(TEXTE);
		const sha = createHash('sha256').update(octets).digest('hex');
		expect(() => verifierEmpreinte(octets, sha)).not.toThrow();
	});

	it('verifierEmpreinte refuse un fichier modifié d’un seul octet', async () => {
		const { verifierEmpreinte } = await chargerLexique();
		const octets = new TextEncoder().encode(TEXTE);
		const sha = createHash('sha256').update(octets).digest('hex');
		const modifie = octets.slice();
		modifie[modifie.length - 2] ^= 1;
		expect(() => verifierEmpreinte(modifie, sha)).toThrow(Error);
	});

	it('verifierEmpreinte refuse une empreinte attendue vide (jamais « rien à vérifier »)', async () => {
		const { verifierEmpreinte } = await chargerLexique();
		expect(() => verifierEmpreinte(new TextEncoder().encode(TEXTE), '')).toThrow(Error);
	});
});

describe('lireLignes — lecture du lexique', () => {
	it('ignore l’en-tête et la ligne de titres, rend chaque ligne de données', async () => {
		const { lireLignes } = await chargerLexique();
		const lignes = [...lireLignes(TEXTE)];
		expect(lignes).toHaveLength(LIGNES.length);
		expect(lignes.map((l) => l.flexion)).toEqual(LIGNES.map((l) => l[0]));
		expect(lignes.map((l) => l.lemme)).toEqual(LIGNES.map((l) => l[1]));
	});

	it('lit les étiquettes, le sous-dictionnaire et l’indice de fréquence de la bonne colonne', async () => {
		const { lireLignes } = await chargerLexique();
		const [paie] = lireLignes(TEXTE);
		expect(String(paie.etiquettes)).toContain('ipre');
		expect(String(paie.etiquettes)).toContain('3sg');
		expect(Number(paie.indice)).toBe(7);
		const etiquete = [...lireLignes(TEXTE)].find((l) => l.flexion === 'étiquète');
		expect(String(etiquete?.sousDico)).toContain('R');
	});
});

describe('construireBibliotheque — conjugaisons extraites', () => {
	it('le script ne s’exécute pas à l’import : les données livrées sont intactes', async () => {
		await chargerGenerateur();
		expect(instantane()).toEqual(DONNEES_AVANT_IMPORT);
	});

	it('une clé par verbe, aucune pour un nom ; « œuvrer » rangé sous « oeuvrer »', async () => {
		const bib = await construire(TEXTE, 3);
		expect([...toutesLesCles(bib)].sort()).toEqual([...CLES].sort());
		expect(toutesLesCles(bib).join(' ')).not.toMatch(/[œæ]/);
		expect(entree(bib, 'oeuvrer').present[2]).toMatch(/^(?:œ|oe)uvre$/);
	});

	it('critère 5 : -eler/-eter, la traditionnelle principale même moins fréquente', async () => {
		const e = entree(await construire(TEXTE), 'étiqueter');
		expect(e.present).toEqual([
			'étiquette',
			'étiquettes',
			'étiquette',
			'étiquetons',
			'étiquetez',
			'étiquettent',
		]);
		expect(variantesDe(e)).toEqual([
			['étiquète'],
			['étiquètes'],
			['étiquète'],
			[],
			[],
			['étiquètent'],
		]);
	});

	it('critère 5 : -ayer, « paie » principale, « paye » en variante, l’impératif écarté', async () => {
		const e = entree(await construire(TEXTE), 'payer');
		expect(e.present).toEqual(['paie', 'paies', 'paie', 'payons', 'payez', 'paient']);
		expect(variantesDe(e)).toEqual([['paye'], ['payes'], ['paye'], [], [], ['payent']]);
	});

	it('critère 5 : -ayer, « essaie » principale même moins fréquente que « essaye »', async () => {
		const e = entree(await construire(TEXTE), 'essayer');
		expect(e.present).toEqual(['essaie', 'essaies', 'essaie', 'essayons', 'essayez', 'essaient']);
		expect(variantesDe(e)).toEqual([['essaye'], ['essayes'], ['essaye'], [], [], ['essayent']]);
	});

	it('critère 5 : -ayer à fréquences égales, « balaie » principale', async () => {
		const e = entree(await construire(TEXTE), 'balayer');
		expect(e.present).toEqual(['balaie', 'balaies', 'balaie', 'balayons', 'balayez', 'balaient']);
		expect(variantesDe(e)).toEqual([['balaye'], ['balayes'], ['balaye'], [], [], ['balayent']]);
	});

	it('critère 5 : asseoir, « assied » principale même moins fréquente, « assoi- » en variante', async () => {
		const e = entree(await construire(TEXTE), 'asseoir');
		expect(e.present).toEqual(['assieds', 'assieds', 'assied', 'asseyons', 'asseyez', 'asseyent']);
		expect(variantesDe(e)).toEqual([
			['assois'],
			['assois'],
			['assoit'],
			['assoyons'],
			['assoyez'],
			['assoient'],
		]);
	});

	it('critère 5 : plaire, « plaît » principale, « plait » en variante', async () => {
		const e = entree(await construire(TEXTE), 'plaire');
		expect(e.present).toEqual(['plais', 'plais', 'plaît', 'plaisons', 'plaisez', 'plaisent']);
		expect(variantesDe(e)).toEqual([[], [], ['plait'], [], [], []]);
	});

	it('critère 6 : « pouvoir », « puis » n’est pas une variante ; « peuvent » (3pl!) est une 3pl', async () => {
		const e = entree(await construire(TEXTE), 'pouvoir');
		expect(e.present).toEqual(['peux', 'peux', 'peut', 'pouvons', 'pouvez', 'peuvent']);
		expect(variantesDe(e)).toEqual(AUCUNE_VARIANTE);
	});

	it('critère 6 : « sortir », homographe v2 et passé simple écartés, jamais « sortit »', async () => {
		const e = entree(await construire(TEXTE), 'sortir');
		expect(e.present).toEqual(['sors', 'sors', 'sort', 'sortons', 'sortez', 'sortent']);
		expect(variantesDe(e)).toEqual(AUCUNE_VARIANTE);
	});

	it('critère 9 : « falloir », une personne sans forme vaut ""', async () => {
		const e = entree(await construire(TEXTE), 'falloir');
		expect(e.present).toEqual(['', '', 'faut', '', '', '']);
		expect(variantesDe(e)).toEqual(AUCUNE_VARIANTE);
	});

	it('critère 14 : « chanter », formes inversées (1isg) et participe écartés', async () => {
		const e = entree(await construire(TEXTE), 'chanter');
		expect(e.present).toEqual(['chante', 'chantes', 'chante', 'chantons', 'chantez', 'chantent']);
		expect(variantesDe(e)).toEqual(AUCUNE_VARIANTE);
	});

	it('critère 14 : « finir », ni passé simple ni subjonctif', async () => {
		const e = entree(await construire(TEXTE), 'finir');
		expect(e.present).toEqual(['finis', 'finis', 'finit', 'finissons', 'finissez', 'finissent']);
		expect(variantesDe(e)).toEqual(AUCUNE_VARIANTE);
	});

	it('critère 1 : « connaître » et « connaitre », deux clés, chacune sa graphie', async () => {
		const bib = await construire(TEXTE);
		expect(entree(bib, 'connaître').present).toEqual([
			'connais',
			'connais',
			'connaît',
			'connaissons',
			'connaissez',
			'connaissent',
		]);
		// Lemme rectifié seul : sa forme R est principale, faute de traditionnelle.
		expect(entree(bib, 'connaitre').present).toEqual([
			'connais',
			'connais',
			'connait',
			'connaissons',
			'connaissez',
			'connaissent',
		]);
	});

	it('une variante n’est jamais vide, ni en double, ni égale à la principale, ni sans principale', async () => {
		const bib = await construire(TEXTE);
		for (const cle of CLES) {
			const e = entree(bib, cle);
			expect(e.present, cle).toHaveLength(6);
			variantesDe(e).forEach((liste, p) => {
				expect(liste, `${cle} ${p}`).not.toContain(e.present[p]);
				expect(liste, `${cle} ${p}`).not.toContain('');
				expect(new Set(liste).size, `${cle} ${p}`).toBe(liste.length);
				if (e.present[p] === '') expect(liste, `${cle} ${p}`).toEqual([]);
			});
		}
	});
});

describe('construireBibliotheque — shards et manifeste', () => {
	it('manifeste trié en comparaison brute, « étiqueter » (é > z) dans le dernier shard', async () => {
		const { manifest, shards } = await construire(TEXTE, 3);
		expect(manifest.length).toBeGreaterThan(1);
		for (let i = 1; i < manifest.length; i++) {
			expect(
				manifest[i - 1].first < manifest[i].first,
				`${manifest[i - 1].first} / ${manifest[i].first}`,
			).toBe(true);
		}
		const dernier = shards.find((s) => s.file === manifest[manifest.length - 1].file);
		expect(Object.keys(dernier?.contenu ?? {})).toContain('étiqueter');
	});

	it('chaque clé est dans le shard que le manifeste désigne, chaque shard ≤ taille demandée', async () => {
		const { manifest, shards } = await construire(TEXTE, 3);
		expect(new Set(manifest.map((m) => m.file))).toEqual(new Set(shards.map((s) => s.file)));
		expect(new Set(shards.map((s) => s.file)).size).toBe(shards.length);
		for (const s of shards) {
			expect(s.file).toMatch(/^verbs-\d+\.json$/);
			expect(Object.keys(s.contenu).length).toBeGreaterThan(0);
			expect(Object.keys(s.contenu).length).toBeLessThanOrEqual(3);
		}
		manifest.forEach((m, i) => {
			const cles = Object.keys(shards.find((s) => s.file === m.file)?.contenu ?? {});
			const suivante = manifest[i + 1]?.first;
			expect(cles).toContain(m.first);
			for (const k of cles) {
				expect(k >= m.first, `${k} ≥ ${m.first}`).toBe(true);
				if (suivante !== undefined) expect(k < suivante, `${k} < ${suivante}`).toBe(true);
			}
		});
	});
});

describe('critère 3 — génération déterministe', () => {
	it('deux générations du même lexique sont identiques', async () => {
		const a = JSON.stringify(await construire(TEXTE, 3));
		const b = JSON.stringify(await construire(TEXTE, 3));
		expect(b).toBe(a);
	});

	it.each([7, 42, 2026])('lignes mélangées (graine %i) : sortie identique', async (graine) => {
		const reference = JSON.stringify(await construire(TEXTE, 3));
		const melange = lexique(melanger(DONNEES_TSV, graine));
		expect(melange).not.toBe(TEXTE); // témoin : l'ordre a bien changé
		expect(JSON.stringify(await construire(melange, 3))).toBe(reference);
	});

	it('lignes à l’envers : sortie identique', async () => {
		const reference = JSON.stringify(await construire(TEXTE, 3));
		expect(JSON.stringify(await construire(lexique([...DONNEES_TSV].reverse()), 3))).toBe(
			reference,
		);
	});
});
