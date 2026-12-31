/* ============================================================
   #759 — les leçons voisines ne changent pas.

   Critère 22 (tranche A) : `fr-gram-type-phrase`, `fr-gram-forme` et `fr-gram-ponctuation`
   ne changent pas. Les quatre leçons de phrase du CM1 (interrogative, exclamative, et leurs
   transformations) arrivent dans la même rubrique « Les phrases », à côté de ces trois-là,
   et la forme exclamative touche la notion que `fr-gram-ponctuation` porte par son « ! ».
   La tentation est de réutiliser leurs banques ou leurs libellés : ce fichier le verrait.
   La tranche B y ajoutera le critère 21 (leçons de conjugaison existantes).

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
