/* ============================================================
   #759 — les leçons voisines ne changent pas.

   Critère 22 (tranche A) : `fr-gram-type-phrase`, `fr-gram-forme` et `fr-gram-ponctuation`
   ne changent pas. Les quatre leçons de phrase du CM1 (interrogative, exclamative, et leurs
   transformations) arrivent dans la même rubrique « Les phrases », à côté de ces trois-là,
   et la forme exclamative touche la notion que `fr-gram-ponctuation` porte par son « ! ».
   La tentation est de réutiliser leurs banques ou leurs libellés : ce fichier le verrait.
   Critère 21 (tranche B) : les leçons de conjugaison existantes ne changent pas — voir
   la seconde moitié du fichier.

   Une empreinte par leçon, en quatre parts pour qu'un échec dise ce qui a bougé :
   - FICHE : libellés (écran, papier, par niveau), mots-clés, niveaux, catégorie, rubrique,
     exclusion du sprint, repère, modes, consigne de fiche par niveau, étayage ;
   - TIRAGES : pour chaque niveau où la leçon existe et chaque mode, l'exercice ENTIER
     (tous ses champs, clés triées : un drapeau ajouté compte) et l'item de fiche/bilan
     (`genLessonItem`), graine par graine, 300 graines ;
   - BANQUE : la ou les banques de la leçon, en entier, étiquettes comprises ;
   - IMPRESSION : pour chaque niveau, la fiche et le bilan imprimés AVEC leur corrigé
     (`buildPrintableDOM`), balisage entier, graine par graine.

   Valeurs relevées le 31/12/2026 sur 347f8e2, avant toute ligne de code de #759. Lecture
   stricte assumée : une réécriture qui tirerait les mêmes items dans un autre ordre d'aléa
   rougit aussi. Pour régénérer après un changement VOULU et acté sur l'issue : lancer ce
   fichier et recopier la valeur reçue (elle figure dans le message d'échec).

   Ce fichier tourne dès maintenant : il n'importe rien de #759.
   ============================================================ */
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { genLessonItem, getLessonById, type LessonDef } from '../src/core/catalog';
import { consignePourNiveau, type ExerciseMode } from '../src/core/exercise';
import { buildPrintableDOM, type PrintScope } from '../src/core/lessons';
import { withSeed } from '../src/core/utils';
import {
	CONJ_LESSONS,
	CONJ_MODE_OPTIONS,
	PRONOUNS,
	TENSES,
	VERBS,
	VERB_GROUPE,
	displayPronoun,
	type VerbDef,
} from '../src/data/francais/conjugaison';
import { CONJ_META_LESSONS } from '../src/data/francais/conjugaison-meta';
import {
	FORME_LABELS,
	PHRASES_FORME,
	PHRASES_PONCT,
	PHRASES_TYPE,
	TYPE_LABELS,
} from '../src/data/francais/phrases';

const GRAINES = 300;

/** Valeur aux clés triées, récursivement : l'ordre de déclaration des champs ne doit pas
    faire bouger l'empreinte, leur contenu si. */
function stable(v: unknown): unknown {
	if (Array.isArray(v)) return v.map(stable);
	if (v !== null && typeof v === 'object')
		return Object.fromEntries(
			Object.entries(v)
				.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
				.map(([k, x]) => [k, stable(x)]),
		);
	return v;
}

const sha = (parts: unknown[]): string => {
	const h = createHash('sha256');
	for (const p of parts) h.update(JSON.stringify(stable(p)) ?? 'undefined');
	return h.digest('hex');
};

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	expect(l, `leçon ${id} absente du catalogue`).toBeDefined();
	return l!;
}

const modesDe = (l: LessonDef): (ExerciseMode | undefined)[] =>
	l.exerciseType.modes?.map((m) => m.id) ?? [undefined];

function empreinteFiche(l: LessonDef): string {
	const t = l.exerciseType;
	return sha([
		{
			id: l.id,
			subject: l.subject,
			category: l.category,
			levels: l.levels,
			rubrique: l.rubrique ?? null,
			excludeFromSprint: l.excludeFromSprint ?? null,
			repere: l.repere ?? null,
			label: l.label,
			labelNiveau: l.labelNiveau ?? null,
			labelImpression: l.labelImpression ?? null,
			labelImpressionNiveau: l.labelImpressionNiveau ?? null,
			motsCles: l.motsCles ?? null,
			etayage: l.etayage ?? null,
			modes: t.modes ?? null,
			kind: t.exerciseKind ?? null,
			consignes: l.levels.map((n) => consignePourNiveau(t, n) ?? null),
		},
	]);
}

function empreinteTirages(l: LessonDef, premiere = 1): string {
	const parts: unknown[] = [];
	for (const niveau of l.levels)
		for (const mode of modesDe(l))
			for (let g = premiere; g < premiere + GRAINES; g++) {
				parts.push(withSeed(g, () => l.exerciseType.generate({ level: niveau, mode })));
				parts.push(withSeed(g, () => genLessonItem(l, niveau, mode)));
			}
	return sha(parts);
}

const GRAINES_IMPRESSION = 12;
const SORTES: PrintScope['kind'][] = ['fiches', 'bilan'];

/** Fiche et bilan imprimés, corrigé compris, balisage entier. */
function empreinteImpression(l: LessonDef, premiere = 1): string {
	const parts: string[] = [];
	for (const niveau of l.levels)
		for (const kind of SORTES)
			for (let g = premiere; g < premiere + GRAINES_IMPRESSION; g++) {
				const scope: PrintScope = {
					title: 'Empreinte',
					lessonIds: [l.id],
					kind,
					nbQ: 3,
					corrige: true,
					level: niveau,
				};
				parts.push(withSeed(g, () => buildPrintableDOM(scope)).balisage);
			}
	return sha(parts);
}

const BANQUES: Record<string, unknown[]> = {
	'fr-gram-ponctuation': [PHRASES_PONCT],
	'fr-gram-type-phrase': [PHRASES_TYPE, TYPE_LABELS],
	'fr-gram-forme': [PHRASES_FORME, FORME_LABELS],
};

/* Niveaux relevés sur 347f8e2 : l'empreinte de fiche les fige déjà, on les écrit aussi en
   clair pour qu'un niveau ajouté (une leçon CE2 ouverte au CM1) se lise dans l'échec. */
const NIVEAUX: Record<string, string[]> = {
	'fr-gram-ponctuation': ['ce2'],
	'fr-gram-type-phrase': ['ce2', 'cm1'],
	'fr-gram-forme': ['cm1'],
};

interface Empreinte {
	fiche: string;
	tirages: string;
	banque: string;
	impression: string;
}

/* Relevées le 31/12/2026 (347f8e2), avant toute ligne de #759. */
const EMPREINTES: Record<string, Empreinte> = {
	'fr-gram-ponctuation': {
		fiche: '31e139a1015e0c94b9d63b97bdba031a93dbd0e72a76180b14261b54e29501e7',
		tirages: '8c9b5bb80cb1c1b41ca82157b3d496ccdbdf38e73eb4a3a676a84d22b8cffb93',
		banque: 'ea736ad94840914a7e1251ac5336f0635e77e421a60214c1ff401e69f3837c67',
		impression: 'd783f55bd9044f3f59fc97dab260db7ffad24226a094cd2946b47f5ef2872c62',
	},
	'fr-gram-type-phrase': {
		fiche: 'f16bb75e0fe798e88a2bef844e968abe112aa66b19a2cfb8a686023a7d51b6d5',
		tirages: 'd78eb27567432206fc946ed298abd9792f37ea99960cf3b79f0bf546ac7798a0',
		banque: '0ce875e9fc35ee41cab548b8639c7204f5d1707ce0d53f3811a8e1521059c7c0',
		impression: 'b2b038cb8b5071b9f538c2aff4b1c153674013fb0d068c6136c5b87e02040e1b',
	},
	'fr-gram-forme': {
		fiche: '3897bf7849faafd063a654c31f95936da7fb4c7252db6ccfa54c990fafe6cddf',
		tirages: '5078a40eae1cdd1ab193b9520da63850297c26e25db875885fb9a6df7a56a039',
		banque: 'd32594ac6f65815aeafa41d6459dd1a4704cc967b309e6760f8c6ee48530c4d5',
		impression: 'e6ee49fc85c6fd4bcba7886e8541df46315d0f68df94f7a36806fcab4598428f',
	},
};

describe('#759 critère 22 : trois leçons de phrase voisines qui ne changent pas', () => {
	it('inventaire : les trois leçons du critère ont leur empreinte, leur banque et leurs niveaux', () => {
		const attendu = ['fr-gram-forme', 'fr-gram-ponctuation', 'fr-gram-type-phrase'];
		expect(Object.keys(EMPREINTES).sort()).toEqual(attendu);
		expect(Object.keys(BANQUES).sort()).toEqual(attendu);
		expect(Object.keys(NIVEAUX).sort()).toEqual(attendu);
	});

	for (const [id, attendue] of Object.entries(EMPREINTES)) {
		it(`critère 22 : ${id} — niveaux inchangés (${NIVEAUX[id].join(', ')})`, () => {
			expect(lecon(id).levels).toEqual(NIVEAUX[id]);
		});
		it(`critère 22 : ${id} — fiche (libellés, consignes, modes, étayage, mots-clés) inchangée`, () => {
			const recue = empreinteFiche(lecon(id));
			expect(recue, `empreinte fiche reçue : ${recue}`).toBe(attendue.fiche);
		});
		it(`critère 22 : ${id} — items tirés inchangés (${GRAINES} graines × niveau × mode)`, () => {
			const recue = empreinteTirages(lecon(id));
			expect(recue, `empreinte tirages reçue : ${recue}`).toBe(attendue.tirages);
		});
		it(`critère 22 : ${id} — banque inchangée`, () => {
			const recue = sha(BANQUES[id]);
			expect(recue, `empreinte banque reçue : ${recue}`).toBe(attendue.banque);
		});
		it(`critère 22 : ${id} — fiche et bilan imprimés, corrigé compris, inchangés (${GRAINES_IMPRESSION} graines × niveau)`, () => {
			const recue = empreinteImpression(lecon(id));
			expect(recue, `empreinte impression reçue : ${recue}`).toBe(attendue.impression);
		});
	}

	/* Témoins de falsifiabilité, sans toucher au code : l'empreinte est déterministe, et
	   elle bouge dès que l'une de ses entrées bouge — sinon les tests ci-dessus seraient
	   verts à vide. */
	it('témoin : l’empreinte est stable d’un calcul à l’autre', () => {
		const l = lecon('fr-gram-type-phrase');
		expect(empreinteTirages(l)).toBe(empreinteTirages(l));
		expect(empreinteFiche(l)).toBe(empreinteFiche(l));
		expect(empreinteImpression(l)).toBe(empreinteImpression(l));
	});

	it('témoin : décaler les graines d’un cran change l’empreinte des tirages et de l’impression de chaque leçon', () => {
		for (const id of Object.keys(EMPREINTES)) {
			const l = lecon(id);
			expect(empreinteTirages(l, 2), id).not.toBe(empreinteTirages(l, 1));
			expect(empreinteImpression(l, 2), id).not.toBe(empreinteImpression(l, 1));
		}
	});

	it('témoin : un libellé, un mot-clé, une étape d’étayage ou une consigne retouchés changent l’empreinte de fiche', () => {
		const l = lecon('fr-gram-forme');
		const ref = empreinteFiche(l);
		expect(empreinteFiche({ ...l, label: `${l.label} ` })).not.toBe(ref);
		expect(empreinteFiche({ ...l, motsCles: [...(l.motsCles ?? []), 'exclamative'] })).not.toBe(
			ref,
		);
		expect(empreinteFiche({ ...l, etayage: [] })).not.toBe(ref);
		expect(
			empreinteFiche({ ...l, exerciseType: { ...l.exerciseType, consigne: 'Autre consigne.' } }),
		).not.toBe(ref);
		// Un niveau ajouté (la ponctuation ouverte au CM1) aussi.
		const p = lecon('fr-gram-ponctuation');
		expect(empreinteFiche({ ...p, levels: ['ce2', 'cm1'] })).not.toBe(empreinteFiche(p));
	});

	it('témoin : un drapeau ajouté à l’exercice du type de phrase change l’empreinte (l’ordre des clés, non)', () => {
		const ex = withSeed(1, () =>
			lecon('fr-gram-type-phrase').exerciseType.generate({ level: 'cm1' }),
		);
		expect(sha([{ ...ex, choicesEmpilees: true }])).not.toBe(sha([ex]));
		const inverse = Object.fromEntries(Object.entries(ex).reverse());
		expect(sha([inverse])).toBe(sha([ex]));
	});

	it('témoin : une phrase ou une étiquette retouchée change l’empreinte de banque', () => {
		const p = PHRASES_PONCT[0];
		expect(sha([[{ ...p, phrase: `${p.phrase} ` }, ...PHRASES_PONCT.slice(1)]])).not.toBe(
			sha([PHRASES_PONCT]),
		);
		expect(sha([PHRASES_TYPE, { ...TYPE_LABELS, interrogatif: 'Pose une question' }])).not.toBe(
			sha([PHRASES_TYPE, TYPE_LABELS]),
		);
		// Une phrase exclamative glissée dans la banque de forme.
		const ajout = [...PHRASES_FORME, { ...PHRASES_FORME[0], phrase: 'Comme il fait beau !' }];
		expect(sha([ajout, FORME_LABELS])).not.toBe(sha([PHRASES_FORME, FORME_LABELS]));
	});
});

/* ============================================================
   Critère 21 (tranche B) — les leçons de conjugaison existantes ne changent pas : aucun
   nouveau verbe n'entre dans leurs tirages.

   Le risque est précis (contrat, §3) : `VERBS` alimente À LA FOIS les 52 leçons verbe ×
   temps (`CONJ_LESSONS`, un `flatMap`) et les trois QCM méta (`VERBS_META = VERBS`). Un
   verbe des nouvelles leçons (marques, radicaux) rangé dans `VERBS` créerait quatre leçons
   et entrerait dans les trois tirages méta sans qu'aucun test existant ne bouge. D'où :
   - l'INVENTAIRE en clair : les 13 verbes de `VERBS` (ids et infinitifs), `VERB_GROUPE`,
     les 52 ids de `CONJ_LESSONS` ;
   - la BANQUE : `VERBS`, `VERB_GROUPE`, `CONJ_LESSONS` (descripteurs, étayage compris),
     `CONJ_META_LESSONS`, pronoms, temps et modes ;
   - par leçon (52 + 3 méta), une empreinte de FICHE et de TIRAGES (mêmes fonctions que le
     critère 22 : tous niveaux, tous modes, 300 graines). Valeurs tronquées à 16
     caractères hexadécimaux (64 bits) pour tenir la table sur une ligne par leçon ;
   - l'IMPRESSION sur un échantillon (les 3 méta, aimer et finir aux 4 temps) : 55 leçons
     imprimées pèsent lourd (cf. l'en-tête de `impression-gate.test.ts`) ;
   - la TRADUCTION DIRECTE du critère : les infinitifs vus dans les tirages des trois méta
     sont parmi les 13 d'aujourd'hui. C'est elle qui dit « nouveau verbe » en clair quand
     l'empreinte, elle, dit seulement « quelque chose a bougé ».

   Valeurs relevées le 31/12/2026 sur a7d09da (tranche A livrée), avant toute ligne de la
   tranche B. Entre 347f8e2 et a7d09da, `conjugaison.ts`, `conjugaison-meta.ts` et
   `etayage-conjugaison.ts` sont inchangés, et `catalog.ts` n'a gagné que le bloc des
   phrases CM1 : ces valeurs sont donc aussi celles d'avant #759.
   ============================================================ */

/* Les 13 verbes d'aujourd'hui, dans l'ordre de `VERBS`. */
const VERBES_CONJ = [
	'etre',
	'avoir',
	'aimer',
	'finir',
	'aller',
	'faire',
	'venir',
	'voir',
	'dire',
	'pouvoir',
	'vouloir',
	'prendre',
	'naitre',
];
const INFINITIFS_CONJ = [
	'être',
	'avoir',
	'aimer',
	'finir',
	'aller',
	'faire',
	'venir',
	'voir',
	'dire',
	'pouvoir',
	'vouloir',
	'prendre',
	'naître',
];
const TEMPS_CONJ: (keyof VerbDef['forms'])[] = ['present', 'futur', 'imparfait', 'passe_compose'];
const META_CONJ = ['fr-conj-simple-compose', 'fr-conj-groupe', 'fr-conj-infinitif'];
/* Les 52 leçons verbe × temps, dans l'ordre de `CONJ_LESSONS` (verbe, puis temps). */
const LECONS_VERBE_TEMPS = VERBES_CONJ.flatMap((v) => TEMPS_CONJ.map((t) => `fr-conj-${v}-${t}`));
const LECONS_CONJ = [...LECONS_VERBE_TEMPS, ...META_CONJ];

const court = (h: string): string => h.slice(0, 16);

/* [fiche, tirages] par leçon, tronqués. Relevés le 31/12/2026 (a7d09da). */
const EMPREINTES_CONJ: Record<string, [fiche: string, tirages: string]> = {
	'fr-conj-etre-present': ['e9086d56774f676e', '7c4a025976b3aea1'],
	'fr-conj-etre-futur': ['ed0a16039eb53f7b', 'bd303006916419f0'],
	'fr-conj-etre-imparfait': ['42d05d49dc5bb77e', '6465d37795c98b24'],
	'fr-conj-etre-passe_compose': ['fd63737b2990c088', '4bedf651b02defdf'],
	'fr-conj-avoir-present': ['ffa5eb45c25f973d', 'a4d9962695268f0b'],
	'fr-conj-avoir-futur': ['26c845e7c2e1867f', '67744242fe853a91'],
	'fr-conj-avoir-imparfait': ['c5cca2136beb42bb', '6decc5312574b870'],
	'fr-conj-avoir-passe_compose': ['9f32e903c05afb36', '17d12234889f8c1f'],
	'fr-conj-aimer-present': ['4481f43cec5929f8', 'c28700110ad54f74'],
	'fr-conj-aimer-futur': ['0cbe1025e32df17e', 'fb56bf90e509aeca'],
	'fr-conj-aimer-imparfait': ['3ee5cd3fb472b629', '25eb3be8ed78634d'],
	'fr-conj-aimer-passe_compose': ['2b6105bd219fc78f', 'bd4ed64b56c0aacf'],
	'fr-conj-finir-present': ['77eb4fe2fcebc4cd', 'c42b852cd29a0fff'],
	'fr-conj-finir-futur': ['a6a2b6c70e3e0c8e', '5f589d8941ad5710'],
	'fr-conj-finir-imparfait': ['62e6711116bb33ae', '872ebaffd20978d4'],
	'fr-conj-finir-passe_compose': ['d2b0a12a7a4c3297', 'dc456b8735b9b84a'],
	'fr-conj-aller-present': ['f97159cfb03a2777', '92afdfd544894f14'],
	'fr-conj-aller-futur': ['7bafe9da94967593', '1d9954ef3e2fcdea'],
	'fr-conj-aller-imparfait': ['088e602893495ad1', '6ea2136ba043ac84'],
	'fr-conj-aller-passe_compose': ['2fff5039bfb2a42a', 'bb883daaa9b8a459'],
	'fr-conj-faire-present': ['dfdb709feed1ee19', 'cf0fdbeeb0ad791b'],
	'fr-conj-faire-futur': ['52fe3c184f1749a4', 'aed147e64d9b2158'],
	'fr-conj-faire-imparfait': ['d5eb57222138673c', '627aa44808237ca8'],
	'fr-conj-faire-passe_compose': ['2b8e8ebb8d1546f2', '2e1744ef4a5abb84'],
	'fr-conj-venir-present': ['d9b8e597df95e7bb', '3db291a28a449fb5'],
	'fr-conj-venir-futur': ['31550f12f4692ab9', '01edd6cd3f8aef65'],
	'fr-conj-venir-imparfait': ['3c9ae9c953031120', '4f0390dcbb2e5a75'],
	'fr-conj-venir-passe_compose': ['4f68345cde4ff278', 'fd560462f517bd2f'],
	'fr-conj-voir-present': ['ab2ee81c6f143c39', 'b0c5484428531a5b'],
	'fr-conj-voir-futur': ['6f27d22ea2d7641e', '4576ea81ca71320d'],
	'fr-conj-voir-imparfait': ['52693efaf3f2a6ff', 'efe7e8ece98d688f'],
	'fr-conj-voir-passe_compose': ['929517e1e3ceadaa', 'c6d52a4d68ac5223'],
	'fr-conj-dire-present': ['77124451f6201452', '1bc23a4a9e5f1836'],
	'fr-conj-dire-futur': ['7e992297159c3956', 'e6d8dfc199336d25'],
	'fr-conj-dire-imparfait': ['6c6ee6e08191fba6', '3f15e6cc44b593cc'],
	'fr-conj-dire-passe_compose': ['7160680f863f7596', '4b8898a7e1b3b44e'],
	'fr-conj-pouvoir-present': ['59daf021f85814f3', '9a41a9557ba8b12d'],
	'fr-conj-pouvoir-futur': ['567ac19abeda0b08', '7994e9b81b3a1e34'],
	'fr-conj-pouvoir-imparfait': ['09cd18d5ac62d1eb', '49fcba97c29d13b4'],
	'fr-conj-pouvoir-passe_compose': ['a7ee82ead0a65280', 'c088d5e8b0404f13'],
	'fr-conj-vouloir-present': ['2bc648fa810cb1b5', '30de03b31376759c'],
	'fr-conj-vouloir-futur': ['17e30075b83a8a72', 'd04669222fb76b9d'],
	'fr-conj-vouloir-imparfait': ['b3b9bb257e5bcf4e', 'b1c8ca86fa55c39f'],
	'fr-conj-vouloir-passe_compose': ['f6f95133346d45ee', '654ee9fb109d6480'],
	'fr-conj-prendre-present': ['aba5853a59187286', 'c29d2d3e0ebdd353'],
	'fr-conj-prendre-futur': ['3b8021749199fbca', 'f0f6b13955e63ca0'],
	'fr-conj-prendre-imparfait': ['d4f4fcc811df71d7', 'd3f5e689882e6669'],
	'fr-conj-prendre-passe_compose': ['56fb4f78f0748478', 'b53984821bb0cfa3'],
	'fr-conj-naitre-present': ['4bd901d059c9ded0', 'ce9b18f0d646159b'],
	'fr-conj-naitre-futur': ['8bed04620db65287', '3061135469e370b4'],
	'fr-conj-naitre-imparfait': ['7bf4922cad69208b', 'b5f37356256596b2'],
	'fr-conj-naitre-passe_compose': ['7c3e0d9b73ccb5f0', '555912de5981d605'],
	'fr-conj-simple-compose': ['694dafe8e6ad0c38', 'c44b00e545fd85f3'],
	'fr-conj-groupe': ['289fc321ca765714', 'f99e50c839b0651b'],
	'fr-conj-infinitif': ['037b380dc9c4cbe5', 'd3493562c56f03b4'],
};

/* Impression (fiche et bilan, corrigé compris, 12 graines × niveau),
   sur l'échantillon. Relevées le 31/12/2026 (a7d09da). */
const IMPRESSION_CONJ: Record<string, string> = {
	'fr-conj-simple-compose': '037f9f72792adc0e',
	'fr-conj-groupe': 'c65f19143071b177',
	'fr-conj-infinitif': '42ccc2a077eb8638',
	'fr-conj-aimer-present': 'b15dfb31f1446c9c',
	'fr-conj-aimer-futur': 'bd6c5928633119e7',
	'fr-conj-aimer-imparfait': 'c890b9e00c1095df',
	'fr-conj-aimer-passe_compose': 'a9e32b1b858362f5',
	'fr-conj-finir-present': 'ec8fd9763f09f985',
	'fr-conj-finir-futur': '80b6e3852515901c',
	'fr-conj-finir-imparfait': '15dbce91f70bd34c',
	'fr-conj-finir-passe_compose': '1478f5df0bddd3c7',
};

/* Banque, en entier. Relevée le 31/12/2026 (a7d09da). */
const BANQUE_CONJ = {
	verbes: 'e60ac4cd2c4dbd732a8a51ee578dbc2468ff52de9e2f918709a36f6eb74b1027',
	groupes: 'bf6b6b704b72ff927c1edd05c512943e8af2cff6fca920795aea856c18ea6e7a',
	lecons: '9a45ebf1b8f105928423f586f2a2620da53135996cb8577a44a2118767aaa47f',
	meta: '4315205617c51d3c28d5932e85e9c1ab99698c30f5d6b4ba356f5498f67d9c5c',
	outils: 'e5d95ec8bed7533419e234c73fd574c6e4cce7c6f7d3a5fcbf7ad7e204dba99b',
};

const banqueConj = (): Record<keyof typeof BANQUE_CONJ, string> => ({
	verbes: sha([VERBS]),
	groupes: sha([VERB_GROUPE]),
	lecons: sha([CONJ_LESSONS]),
	meta: sha([CONJ_META_LESSONS]),
	outils: sha([PRONOUNS, TENSES, CONJ_MODE_OPTIONS]),
});

/** Infinitifs vus dans les tirages des trois méta (graines 1 à GRAINES, tous niveaux),
    qui ne sont pas parmi les 13 d'aujourd'hui. Lu sur ce que l'enfant voit : la réponse
    et les choix de « Quel est l'infinitif ? », le verbe cité de « 1er, 2e ou 3e groupe ? »,
    la forme montrée de « Temps simple ou composé ? » (comparée aux formes des 13 verbes,
    prises dans `VERBS` mais filtrées sur la liste en clair). */
function horsCorpusMeta(): string[] {
	const formesConnues = new Set(
		VERBS.filter((v: VerbDef) => VERBES_CONJ.includes(v.id)).flatMap((v) =>
			TEMPS_CONJ.flatMap((t) => v.forms[t].map((f, p) => `${displayPronoun(p, f)}${f}`)),
		),
	);
	const vus: string[] = [];
	for (const id of META_CONJ) {
		const l = lecon(id);
		for (const niveau of l.levels)
			for (let g = 1; g <= GRAINES; g++) {
				const ex = withSeed(g, () => l.exerciseType.generate({ level: niveau }));
				if (ex.type !== 'qcm') {
					vus.push(`${id} : exercice ${ex.type}, QCM attendu`);
					continue;
				}
				if (id === 'fr-conj-infinitif') {
					for (const inf of [ex.answer, ...ex.choices])
						if (!INFINITIFS_CONJ.includes(inf)) vus.push(`${id} : ${inf}`);
				} else if (id === 'fr-conj-groupe') {
					const inf = /«\s*([^»]+?)\s*»/.exec(ex.question)?.[1] ?? ex.question;
					if (!INFINITIFS_CONJ.includes(inf)) vus.push(`${id} : ${inf}`);
				} else if (!formesConnues.has(ex.question)) vus.push(`${id} : ${ex.question}`);
			}
	}
	return [...new Set(vus)];
}

describe('#759 critère 21 : les leçons de conjugaison existantes ne changent pas', () => {
	it('critère 21 : VERBS compte les mêmes 13 verbes (ids et infinitifs), dans le même ordre', () => {
		expect(VERBS.map((v) => v.id)).toEqual(VERBES_CONJ);
		expect(VERBS.map((v) => v.infinitif)).toEqual(INFINITIFS_CONJ);
	});

	it('critère 21 : VERB_GROUPE est inchangé', () => {
		expect(VERB_GROUPE).toEqual({
			aimer: '1er groupe',
			finir: '2e groupe',
			aller: '3e groupe',
			faire: '3e groupe',
			venir: '3e groupe',
			voir: '3e groupe',
			dire: '3e groupe',
			pouvoir: '3e groupe',
			vouloir: '3e groupe',
			prendre: '3e groupe',
			naitre: '3e groupe',
		});
	});

	it('critère 21 : CONJ_LESSONS compte les mêmes 52 leçons verbe × temps', () => {
		expect(CONJ_LESSONS.map((d) => d.id)).toEqual(LECONS_VERBE_TEMPS);
	});

	it('critère 21 : les 55 leçons (52 + 3 méta) sont au catalogue, en conjugaison, avec leurs niveaux', () => {
		for (const id of LECONS_CONJ) {
			const l = lecon(id);
			expect(l.category, id).toBe('fr-conjugaison');
			expect(l.levels, id).toEqual(['ce2', 'cm1']);
		}
	});

	it('critère 21 : inventaire — chaque leçon a son empreinte, l’échantillon d’impression aussi', () => {
		expect(Object.keys(EMPREINTES_CONJ)).toEqual(LECONS_CONJ);
		expect(Object.keys(IMPRESSION_CONJ).sort()).toEqual(
			[
				...META_CONJ,
				...TEMPS_CONJ.flatMap((t) => [`fr-conj-aimer-${t}`, `fr-conj-finir-${t}`]),
			].sort(),
		);
	});

	for (const part of Object.keys(BANQUE_CONJ) as (keyof typeof BANQUE_CONJ)[])
		it(`critère 21 : banque inchangée — ${part}`, () => {
			const recue = banqueConj()[part];
			expect(recue, `empreinte banque ${part} reçue : ${recue}`).toBe(BANQUE_CONJ[part]);
		});

	for (const id of LECONS_CONJ) {
		it(`critère 21 : ${id} — fiche et items tirés inchangés (${GRAINES} graines × niveau × mode)`, () => {
			const l = lecon(id);
			const recue: [string, string] = [court(empreinteFiche(l)), court(empreinteTirages(l))];
			expect(recue, `empreinte reçue : ['${recue[0]}', '${recue[1]}']`).toEqual(
				EMPREINTES_CONJ[id] ?? ['', ''],
			);
		});
	}

	for (const id of Object.keys(IMPRESSION_CONJ))
		it(`critère 21 : ${id} — fiche et bilan imprimés, corrigé compris, inchangés`, () => {
			const recue = court(empreinteImpression(lecon(id)));
			expect(recue, `empreinte impression reçue : ${recue}`).toBe(IMPRESSION_CONJ[id]);
		});

	it('critère 21 : traduction directe — les trois méta ne tirent que les 13 verbes d’aujourd’hui', () => {
		const hors = horsCorpusMeta();
		expect(hors.slice(0, 12), `${hors.length} tirage(s) hors des 13 verbes`).toEqual([]);
	});

	/* Témoins de falsifiabilité. Le premier JOUE la mutation que le critère redoute — un
	   verbe ajouté à `VERBS` — en mémoire, le temps du test, puis la défait : les gardes
	   ci-dessus doivent la voir, et l'empreinte doit revenir à l'identique ensuite. */
	it('témoin : un verbe glissé dans VERBS entre dans les tirages méta — l’inventaire, l’empreinte et la traduction directe le voient', () => {
		const l = lecon('fr-conj-infinitif');
		const avant = empreinteTirages(l);
		const chanter: VerbDef = {
			id: 'chanter',
			infinitif: 'chanter',
			forms: {
				present: ['chante', 'chantes', 'chante', 'chantons', 'chantez', 'chantent'],
				futur: ['chanterai', 'chanteras', 'chantera', 'chanterons', 'chanterez', 'chanteront'],
				imparfait: ['chantais', 'chantais', 'chantait', 'chantions', 'chantiez', 'chantaient'],
				passe_compose: [
					'ai chanté',
					'as chanté',
					'a chanté',
					'avons chanté',
					'avez chanté',
					'ont chanté',
				],
			},
		};
		VERBS.push(chanter);
		try {
			expect(VERBS.map((v) => v.id)).not.toEqual(VERBES_CONJ);
			expect(sha([VERBS])).not.toBe(BANQUE_CONJ.verbes);
			expect(empreinteTirages(l)).not.toBe(avant);
			const hors = horsCorpusMeta();
			expect(hors).toContain('fr-conj-infinitif : chanter');
			expect(hors.some((h) => h.startsWith('fr-conj-simple-compose : '))).toBe(true);
		} finally {
			VERBS.pop();
		}
		expect(VERBS.map((v) => v.id)).toEqual(VERBES_CONJ);
		expect(empreinteTirages(l)).toBe(avant);
	});

	it('témoin : la troncature à 16 caractères garde la sensibilité — un cran de graine change chaque leçon', () => {
		for (const id of ['fr-conj-aimer-present', 'fr-conj-groupe', 'fr-conj-naitre-passe_compose']) {
			const l = lecon(id);
			expect(court(empreinteTirages(l, 2)), id).not.toBe(court(empreinteTirages(l, 1)));
		}
	});

	it('témoin : une forme ou un mot-clé retouchés dans un descripteur changent la banque des leçons', () => {
		const [d, ...reste] = CONJ_LESSONS;
		expect(sha([[{ ...d, motsCles: [...(d.motsCles ?? []), 'chanter'] }, ...reste]])).not.toBe(
			sha([CONJ_LESSONS]),
		);
		const [v, ...autres] = VERBS;
		const retouche = { ...v, forms: { ...v.forms, present: [...v.forms.present] } };
		retouche.forms.present[0] = 'suis ';
		expect(sha([[retouche, ...autres]])).not.toBe(sha([VERBS]));
	});
});
