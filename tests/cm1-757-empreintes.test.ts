/* ============================================================
   #757 critère 23 — `fr-gram-pronom-sujet`, `fr-gram-clic-pron` et
   `fr-gram-groupe-nominal` ne changent pas.

   Le chantier touche leur voisinage immédiat : la constante du geste (« touche son premier
   mot, puis son dernier mot ») remonte de la banque du groupe nominal au moteur
   « clique sur le mot » ; une présentation papier « souligner » arrive sur le même format,
   en drapeau opt-in qui doit rester ABSENT du groupe nominal ; la leçon 3 côtoie le pronom
   sujet et « Clique sur le pronom ». D'où une empreinte de chaque leçon, en trois parts
   pour qu'un échec dise ce qui a bougé :
   - FICHE : libellés (écran, papier, par niveau), mots-clés, niveaux, catégorie, rubrique,
     exclusion du sprint, modes, consigne de fiche par niveau, étayage ;
   - TIRAGES : pour chaque niveau et chaque mode, l'exercice ENTIER (tous ses champs, clés
     triées : un drapeau ajouté compte) et l'item de fiche/bilan (`genLessonItem`), graine
     par graine ;
   - BANQUE : la ou les banques de la leçon, en entier ;
   - IMPRESSION (ajoutée après l'arbitrage A1 du 28/12/2026, option S) : pour chaque
     niveau, la fiche et le bilan imprimés AVEC leur corrigé (`buildPrintableDOM`), balisage
     entier, graine par graine. C'est ce que l'option S touche (`renderItem`, consigne de
     fiche et de bloc) : un « clique sur le mot » comme le groupe nominal ou « Clique sur le
     pronom » doit s'imprimer exactement comme avant, repli « Recopie » compris.

   Valeurs relevées le 28/12/2026 sur le worktree de #757 avant toute ligne de code
   (ab7a8de ; l'empreinte d'impression sur a8a094f, dont `src/` est identique). Lecture stricte assumée : une réécriture qui tirerait les mêmes items dans un
   autre ordre d'aléa rougit aussi. Pour régénérer après un changement VOULU et acté sur
   l'issue : lancer ce fichier et recopier la valeur reçue.

   Ce fichier tourne dès maintenant : il n'importe rien de #757.
   ============================================================ */
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { genLessonItem, getLessonById, type LessonDef } from '../src/core/catalog';
import { consignePourNiveau, type ExerciseMode } from '../src/core/exercise';
import { buildPrintableDOM, type PrintScope } from '../src/core/lessons';
import { withSeed } from '../src/core/utils';
import {
	PHRASES_GN,
	PHRASES_PRON,
	PHRASES_PRON_CE2,
} from '../src/data/francais/grammaire-clic-mot';
import { SUJETS } from '../src/data/francais/grammaire-sujet';

const GRAINES = 150;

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
	'fr-gram-pronom-sujet': [SUJETS],
	'fr-gram-clic-pron': [PHRASES_PRON, PHRASES_PRON_CE2],
	'fr-gram-groupe-nominal': [PHRASES_GN],
};

interface Empreinte {
	fiche: string;
	tirages: string;
	banque: string;
	impression: string;
}

/* Relevées le 28/12/2026 (ab7a8de), avant toute ligne de #757. */
const EMPREINTES: Record<string, Empreinte> = {
	'fr-gram-pronom-sujet': {
		fiche: 'c820224e1bf2e61a9eafa67a929734ce42f77572b460e14ed6ac3d8742eca221',
		tirages: '9fe1cbcb6ff5221e93ed4eaa5247d5066497101c7ba44c2d7fecbccc97981acd',
		banque: '828347c7661d501820f2fe082a7d8f959618bb01c96074339ca2193677ddb29f',
		impression: 'b8ac753eed493b6acb7a1749a362e36269a6cb583f9ad306a0f92276ef93c9cb',
	},
	'fr-gram-clic-pron': {
		fiche: 'b91ce35f2a65c8e73636da5e0c08fd7f2b08fd856647eaf1c7ea23b10c6e52cd',
		tirages: '23fd4de29694b771f8d013b1b27a61917cdfe72dd4009de26c39057f39b31f99',
		banque: '3715937ceb34fe9c41b2f21783cda23c7672b637246ec781c5a0387a8ded6ff8',
		impression: 'ebde3e1c0dd745411104e5ce5a205d3ec5439440da6c3deda082a7718bd9c2fd',
	},
	'fr-gram-groupe-nominal': {
		fiche: '14b5133ccf6bb8f8cf1036a67521b4fae6cc108195cc71b036f00e2b9fbd0d76',
		tirages: 'f26444540d2d8eeae88322639207c87f0a2649e62f6c96ad6db479dc45429f57',
		banque: 'd8dccc3b599306c786d577adf3ee87069c5ef65d55a12a291ef8f954fe7fe600',
		impression: 'f61d4a7044b45dc9cd9a370f537e6ee5777ce07b2db916f381daff4611cb541d',
	},
};

describe('#757 critère 23 : trois leçons voisines qui ne changent pas', () => {
	it('inventaire : les trois leçons du critère ont leur empreinte, et leur banque', () => {
		expect(Object.keys(EMPREINTES).sort()).toEqual(Object.keys(BANQUES).sort());
		expect(Object.keys(EMPREINTES).sort()).toEqual(
			['fr-gram-clic-pron', 'fr-gram-groupe-nominal', 'fr-gram-pronom-sujet'].sort(),
		);
	});

	for (const [id, attendue] of Object.entries(EMPREINTES)) {
		it(`critère 23 : ${id} — fiche (libellés, consignes, modes, étayage) inchangée`, () => {
			const recue = empreinteFiche(lecon(id));
			expect(recue, `empreinte fiche reçue : ${recue}`).toBe(attendue.fiche);
		});
		it(`critère 23 : ${id} — items tirés inchangés (${GRAINES} graines × niveau × mode)`, () => {
			const recue = empreinteTirages(lecon(id));
			expect(recue, `empreinte tirages reçue : ${recue}`).toBe(attendue.tirages);
		});
		it(`critère 23 : ${id} — banque inchangée`, () => {
			const recue = sha(BANQUES[id]);
			expect(recue, `empreinte banque reçue : ${recue}`).toBe(attendue.banque);
		});
		it(`critère 23 : ${id} — fiche et bilan imprimés, corrigé compris, inchangés (${GRAINES_IMPRESSION} graines × niveau)`, () => {
			const recue = empreinteImpression(lecon(id));
			expect(recue, `empreinte impression reçue : ${recue}`).toBe(attendue.impression);
		});
	}

	/* Témoins de falsifiabilité, sans toucher au code : l'empreinte est déterministe, et
	   elle bouge dès que l'une de ses entrées bouge — sinon les tests ci-dessus seraient
	   verts à vide. */
	it('témoin : l’empreinte est stable d’un calcul à l’autre', () => {
		const l = lecon('fr-gram-groupe-nominal');
		expect(empreinteTirages(l)).toBe(empreinteTirages(l));
		expect(empreinteFiche(l)).toBe(empreinteFiche(l));
	});

	it('témoin : décaler les graines d’un cran change l’empreinte des tirages de chaque leçon', () => {
		for (const id of Object.keys(EMPREINTES)) {
			const l = lecon(id);
			expect(empreinteTirages(l, 2), id).not.toBe(empreinteTirages(l, 1));
		}
	});

	it('témoin : l’empreinte d’impression est stable, et bouge avec les graines et avec un soulignement ajouté', () => {
		const l = lecon('fr-gram-groupe-nominal');
		expect(empreinteImpression(l)).toBe(empreinteImpression(l));
		expect(empreinteImpression(l, 2)).not.toBe(empreinteImpression(l, 1));
		// Le corrigé souligné par l'option S, s'il fuyait vers le groupe nominal.
		const doc = withSeed(1, () =>
			buildPrintableDOM({
				title: 'Empreinte',
				lessonIds: [l.id],
				kind: 'fiches',
				corrige: true,
				level: l.levels[0],
			}),
		).balisage;
		expect(doc).toContain('Recopie');
		expect(sha([doc.replace('Recopie', 'Souligne')])).not.toBe(sha([doc]));
	});

	it('témoin : un drapeau ajouté à l’exercice du groupe nominal (« papier ») change l’empreinte', () => {
		const ex = withSeed(1, () =>
			lecon('fr-gram-groupe-nominal').exerciseType.generate({ level: 'cm1' }),
		);
		expect(sha([{ ...ex, papier: 'souligner' }])).not.toBe(sha([ex]));
		// L'ordre des clés, lui, ne compte pas.
		const inverse = Object.fromEntries(Object.entries(ex).reverse());
		expect(sha([inverse])).toBe(sha([ex]));
	});

	it('témoin : un caractère changé dans la consigne du groupe nominal change l’empreinte de banque', () => {
		const p = PHRASES_GN[0];
		const altere = [{ ...p, consigne: `${p.consigne ?? ''} ` }, ...PHRASES_GN.slice(1)];
		expect(sha([altere])).not.toBe(sha([PHRASES_GN]));
	});
});
