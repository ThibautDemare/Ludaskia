/* ============================================================
   #757 — compléments du verbe (CM1) : critères d'EXERCICE.

   Écrit AVANT l'implémentation (skill /cadrer) : rouge à l'arrivée, les modules de #757
   n'existant pas encore. L'empreinte des trois leçons protégées (critère 23) vit à part,
   dans `cm1-757-empreintes.test.ts`, pour tourner dès aujourd'hui.

   D'où viennent les attendus :
   - catalogue et ordre : critère 1 et arbitrage A5 (après « Clique sur le sujet », avant
     l'adjectif épithète ou attribut) ; sprint : arbitrage A6 ;
   - bornes : critères 4 et 6, jugés par la correction EXISTANTE du format (#716 :
     `motsChoisisJustes`, `ecartBornes`), aucune règle recopiée ici ;
   - phrase transformée : critère 8, arbitrage A4, et les phrases ÉCRITES À LA MAIN
     ci-dessous ; sur la banque entière, l'oracle de `gardes-complements.ts`, épinglé par
     ses propres témoins sur les exemples du contrat et du matériau ;
   - pronom objet : critères 12 à 15, les onze phrases modèles de `MODELES_L3` (huit du
     matériau du pédagogue, mot pour mot), et l'oracle sur la banque entière.

   Ce qui se lit dans une explication est cherché comme une CITATION de phrase entière
   (`indexCitation`), pas comme une formule : la tournure de la correction reste libre,
   seules les phrases qu'elle montre sont exigées.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	estEligibleSprintHorsNiveau,
	getLessonById,
	getLessonsByCategory,
	isClicMotLesson,
	type LessonDef,
} from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import { etayagePour } from '../src/core/etayage';
import { motsChoisisJustes } from '../src/core/regles-justesse';
import { ecartBornes, intervalleDe } from '../src/core/segment-bornes';
import { withSeed } from '../src/core/utils';
import {
	estPonctuation,
	tokeniser,
	type PhraseClicMot,
} from '../src/data/francais/grammaire-clic-mot';
import {
	choixPronom,
	ciblesPossibles,
	entree,
	exercicePronom,
	phraseClic,
	phraseDeplacee,
	phrasePronom,
	phraseSupprimee,
	VERBES_COMPLEMENTS,
	type EntreeComplement,
	type Fonction,
	type Groupe,
	type Lecon,
} from '../src/data/francais/complements-moteur';
import {
	itemsBanque,
	PHRASES_COD_COI,
	PHRASES_OBJET_CC,
	PHRASES_PRONOM_OBJET,
	preuvesBanque,
} from '../src/data/francais/complements-banques';
import {
	choixAttendus,
	citationsDe,
	ditObjetNeSeDeplacePas,
	estObjet,
	groupeRemplace,
	indexCitation,
	MODELES_L3,
	montreDeplacementPuisSuppression,
	nieAutour,
	supprimeeAttendue,
	variantesDeplacee,
} from './gardes-complements';
import { DETERMINANTS } from './gardes-adjectif-cm1';

const L1 = 'fr-gram-complement-objet-cc';
const L2 = 'fr-gram-cod-coi';
const L3 = 'fr-gram-pronom-objet';
const IDS = [L1, L2, L3];

function def(id: string): LessonDef {
	const l = getLessonById(id);
	expect(l, `leçon ${id} absente du catalogue`).toBeDefined();
	return l!;
}

type LeconClic = Exclude<Lecon, 'pronom'>;
const BANQUE_CLIC: Record<LeconClic, readonly EntreeComplement[]> = {
	'objet-cc': PHRASES_OBJET_CC,
	'cod-coi': PHRASES_COD_COI,
};

/** Les fonctions que l'enfant peut avoir à désigner, recalculées depuis la consigne du
    critère : en leçon 1, tout complément ; en leçon 2, le COD ou le COI seulement. */
const ciblesAttendues = (lecon: LeconClic, e: EntreeComplement): Fonction[] =>
	e.groupes.filter((g) => lecon === 'objet-cc' || g.fonction !== 'cc').map((g) => g.fonction);

const groupeDe = (e: EntreeComplement, f: Fonction): Groupe => {
	const g = e.groupes.filter((x) => x.fonction === f);
	expect(g.length, `${e.texte} : ${g.length} groupe(s) ${f}`).toBe(1);
	return g[0];
};

/** Tous les items (entrée, fonction, item) d'une leçon « clique ». */
function itemsDe(lecon: LeconClic): { e: EntreeComplement; f: Fonction; p: PhraseClicMot }[] {
	return BANQUE_CLIC[lecon].flatMap((e) =>
		ciblesAttendues(lecon, e).map((f) => ({ e, f, p: phraseClic(e, f) })),
	);
}

const cle = (x: { tokens: readonly string[]; cibleIndices: readonly number[] }): string =>
	`${x.tokens.join(' ')} #${x.cibleIndices.join(',')}`;

const motsDe = (p: { tokens: readonly string[] }, indices: readonly number[]): string =>
	indices.map((i) => p.tokens[i]).join(' ');

/* ============================================================
   Critère 1 (+ 22, A5, A6) — catalogue.
   ============================================================ */
describe('#757 critère 1 : les trois leçons au catalogue CM1 de la grammaire', () => {
	it('critère 1 : chaque leçon existe, en français, en grammaire, au CM1 seul, sans rubrique', () => {
		for (const id of IDS) {
			const l = def(id);
			expect(l.subject, id).toBe('francais');
			expect(l.category, id).toBe('fr-grammaire');
			expect(l.levels, id).toEqual(['cm1']);
			expect(l.rubrique, id).toBeUndefined();
		}
		const ce2 = getLessonsByCategory('fr-grammaire', 'ce2').map((l) => l.id);
		for (const id of IDS) expect(ce2, `${id} servie au CE2`).not.toContain(id);
	});

	it('critère 1, arbitrage A5 : objet ou circonstanciel, puis COD ou COI, puis pronom objet, entre le sujet et l’adjectif', () => {
		const ids = getLessonsByCategory('fr-grammaire', 'cm1').map((l) => l.id);
		const i = ids.indexOf('fr-gram-clic-sujet');
		expect(i, 'fr-gram-clic-sujet absente du CM1').toBeGreaterThanOrEqual(0);
		expect(ids.slice(i, i + 5)).toEqual(['fr-gram-clic-sujet', L1, L2, L3, 'fr-gram-clic-adj']);
		// Le pronom objet suppose le repérage du pronom complément (« Clique sur le pronom »).
		expect(ids.indexOf(L3)).toBeGreaterThan(ids.indexOf('fr-gram-clic-pron'));
	});

	it('critère 22 : aucun glisser-déposer — leçons 1 et 2 au geste « segment », leçon 3 en QCM seul', () => {
		for (const id of [L1, L2]) {
			const l = def(id);
			expect(isClicMotLesson(l), id).toBe(true);
			expect(
				l.exerciseType.modes?.map((m) => m.id),
				id,
			).toEqual(['segment']);
		}
		const l3 = def(L3);
		expect(l3.exerciseType.modes?.map((m) => m.id)).toEqual(['qcm']);
		const ex = withSeed(1, () => l3.exerciseType.generate({ level: 'cm1', mode: 'qcm' }));
		expect(ex.type).toBe('qcm');
	});

	it('sprint, arbitrage A6 : la leçon 3 (quatre phrases à lire) est exclue du sprint', () => {
		const l3 = def(L3);
		expect(l3.excludeFromSprint).toBe(true);
		for (const id of IDS) expect(estEligibleSprintHorsNiveau(def(id)), id).toBe(false);
	});
});

/* ============================================================
   Critère 4 — le groupe ENTIER, par ses deux bornes.
   ============================================================ */
describe('#757 critère 4 : l’enfant désigne le groupe entier demandé', () => {
	for (const lecon of ['objet-cc', 'cod-coi'] as const) {
		it(`critère 4 (${lecon}) : un item par complément à désigner, et itemsBanque n’en sert pas d’autre`, () => {
			const attendus = itemsDe(lecon).map((x) => cle(x.p));
			expect(attendus.length).toBeGreaterThanOrEqual(8);
			expect(itemsBanque(lecon).map(cle).sort()).toEqual([...attendus].sort());
			for (const e of BANQUE_CLIC[lecon])
				expect(new Set(ciblesPossibles(e)), e.texte).toEqual(new Set(ciblesAttendues(lecon, e)));
		});

		it(`critère 4 (${lecon}) : la cible est le groupe ENTIER, un segment d’au moins deux mots`, () => {
			for (const { e, f, p } of itemsDe(lecon)) {
				const g = groupeDe(e, f);
				expect(p.segment, `${e.texte} [${f}] : pas un segment`).toBe(true);
				expect(p.tokens, e.texte).toEqual(e.tokens);
				expect(p.cibleIndices, `${e.texte} [${f}]`).toEqual(g.indices);
				expect(p.cibleIndices.length, `${e.texte} [${f}]`).toBeGreaterThanOrEqual(2);
			}
		});
	}

	for (const [id, lecon] of [
		[L1, 'objet-cc'],
		[L2, 'cod-coi'],
	] as const) {
		it(`critère 4 (${id}) : la leçon sert exactement ces items, sous le geste segment, de façon reproductible`, () => {
			const items = new Set(itemsBanque(lecon).map(cle));
			const vus = new Set<string>();
			const type = def(id).exerciseType;
			const gen = () => type.generate({ level: 'cm1', mode: 'segment' });
			withSeed(757, () => {
				for (let k = 0; k < 40 * items.size; k++) {
					const ex = gen();
					if (ex.type !== 'clicMot') throw new Error(`${id} : format ${ex.type}`);
					expect(ex.segment, `${id} : pas un segment`).toBe(true);
					expect(items.has(cle(ex)), `${id} : item hors banque « ${ex.tokens.join(' ')} »`).toBe(
						true,
					);
					vus.add(cle(ex));
				}
			});
			expect(vus.size, `${id} : items jamais tirés`).toBe(items.size);
			expect(withSeed(12, gen)).toEqual(withSeed(12, gen));
		});
	}
});

/* ============================================================
   Critères 5 et 10 — phrases à deux groupes : l'autre groupe est compté faux.
   ============================================================ */
describe('#757 critères 5 et 10 : dans une phrase à deux groupes, désigner l’autre est faux', () => {
	for (const lecon of ['objet-cc', 'cod-coi'] as const) {
		it(`critère ${lecon === 'objet-cc' ? 5 : 10} (${lecon}) : l’autre groupe compté faux, et la consigne dit lequel est demandé`, () => {
			let doubles = 0;
			for (const e of BANQUE_CLIC[lecon]) {
				const cibles = ciblesAttendues(lecon, e);
				if (cibles.length < 2) continue;
				doubles++;
				const [a, b] = cibles.map((f) => phraseClic(e, f));
				const n = e.tokens.length;
				expect(motsChoisisJustes(a.cibleIndices, a.cibleIndices, n), e.texte).toBe(true);
				expect(
					motsChoisisJustes(b.cibleIndices, a.cibleIndices, n),
					`${e.texte} : l'autre groupe accepté`,
				).toBe(false);
				expect(
					motsChoisisJustes(a.cibleIndices, b.cibleIndices, n),
					`${e.texte} : l'autre groupe accepté`,
				).toBe(false);
				expect(a.consigne, `${e.texte} : même consigne pour les deux groupes`).not.toBe(b.consigne);
			}
			expect(doubles, `${lecon} : aucune phrase à deux groupes`).toBeGreaterThan(0);
		});
	}

	it('critère 4 : la leçon 1 demande « le complément d’objet », sans distinguer COD et COI ; la leçon 2 les distingue', () => {
		const libelles = (lecon: LeconClic, fs: Fonction[]) =>
			new Set(
				itemsDe(lecon)
					.filter((x) => fs.includes(x.f))
					.map((x) => x.p.cibleLabel ?? ''),
			);
		const objet1 = libelles('objet-cc', ['cod', 'coi']);
		const cc1 = libelles('objet-cc', ['cc']);
		expect(objet1.size, [...objet1].join(' | ')).toBe(1);
		expect(cc1.size, [...cc1].join(' | ')).toBe(1);
		expect([...objet1][0]).not.toBe([...cc1][0]);
		for (const l of [...objet1, ...cc1])
			expect(l, 'COD/COI nommés en leçon 1').not.toMatch(/\bCO[DI]\b/u);
		const cod2 = libelles('cod-coi', ['cod']);
		const coi2 = libelles('cod-coi', ['coi']);
		expect(cod2.size).toBe(1);
		expect(coi2.size).toBe(1);
		expect([...cod2][0]).not.toBe([...coi2][0]);
	});
});

/* ============================================================
   Critère 6 — groupe incomplet ou débordant compté faux.
   ============================================================ */
describe('#757 critère 6 : un groupe incomplet ou débordant est compté faux', () => {
	for (const lecon of ['objet-cc', 'cod-coi'] as const) {
		it(`critère 6 (${lecon}) : un mot de moins ou un mot voisin de plus est faux, et l’écart est nommé`, () => {
			let debordants = 0;
			let sansDeterminant = 0;
			for (const { e, f, p } of itemsDe(lecon)) {
				const c = p.cibleIndices;
				const n = p.tokens.length;
				const attendu = intervalleDe(c)!;
				const essais: { quoi: string; choisi: number[] }[] = [
					{ quoi: 'sans son premier mot', choisi: c.slice(1) },
					{ quoi: 'sans son dernier mot', choisi: c.slice(0, -1) },
				];
				const avant = c[0] - 1;
				const apres = c[c.length - 1] + 1;
				if (avant >= 0 && !estPonctuation(p.tokens[avant]))
					essais.push({ quoi: 'avec le mot d’avant', choisi: [avant, ...c] });
				if (apres < n && !estPonctuation(p.tokens[apres]))
					essais.push({ quoi: 'avec le mot d’après', choisi: [...c, apres] });
				debordants += essais.length - 2;
				if (DETERMINANTS.has(p.tokens[c[0]].toLowerCase())) sansDeterminant++;
				for (const x of essais) {
					const quoi = `${e.texte} [${f}] ${x.quoi} : « ${motsDe(p, x.choisi)} »`;
					expect(motsChoisisJustes(x.choisi, c, n), `${quoi} accepté`).toBe(false);
					expect(
						ecartBornes(intervalleDe(x.choisi), attendu),
						`${quoi} sans diagnostic`,
					).not.toBeNull();
				}
			}
			expect(debordants, `${lecon} : aucun débordement possible`).toBeGreaterThan(0);
			expect(sansDeterminant, `${lecon} : aucun groupe ouvert par un déterminant`).toBeGreaterThan(
				0,
			);
		});

		it(`critère 6 (${lecon}) : la correction montre le groupe attendu`, () => {
			for (const { e, f, p } of itemsDe(lecon)) {
				const g = groupeDe(e, f);
				expect(p.explication.toLowerCase(), `${e.texte} [${f}]`).toContain(g.texte.toLowerCase());
				expect(p.explicationNommeCible, `${e.texte} [${f}]`).toBe(true);
			}
		});
	}
});

/* ============================================================
   Critère 7 — l'étayage de la leçon 1 montre les deux manipulations.
   ============================================================ */
describe('#757 critère 7 : l’étayage de la leçon 1', () => {
	const panneau = () => {
		const c = etayagePour(def(L1), 'cm1', 'segment');
		expect(c, 'aucun panneau d’étayage pour la leçon 1').toBeDefined();
		return c!;
	};
	const textes = (): string[] => {
		const c = panneau();
		return [c.titre, c.regle ?? '', ...(c.etapes ?? [])];
	};

	it('critère 7 : un exemple montre le groupe DÉPLACÉ, puis SUPPRIMÉ', () => {
		const cites = textes().flatMap(citationsDe);
		expect(montreDeplacementPuisSuppression(cites), `citations : ${cites.join(' | ')}`).toBe(true);
	});

	it('critère 7 : le panneau dit qu’un complément d’objet ne se déplace pas', () => {
		expect(ditObjetNeSeDeplacePas(textes().join('. '))).toBe(true);
	});
});

/* ============================================================
   Critère 8 — la phrase transformée qui tranche.
   ============================================================ */
type Opts = Parameters<typeof entree>[2];

interface Cas8 {
	balisee: string;
	opts: Opts;
	/** Par fonction : la (ou les) phrase(s) déplacée(s) acceptée(s), la phrase supprimée. */
	attendus: Partial<Record<Fonction, { deplacee: string[]; supprimee: string | null }>>;
}

/* Écrites à la main, depuis le critère 8 et l'arbitrage A4. Deux lectures écrites
   coexistent pour l'objet d'une phrase à circonstanciel FINAL (cf. `variantesDeplacee`) :
   les deux sont acceptées, jamais une virgule. */
const CAS_8: Cas8[] = [
	{
		balisee: '[CC Chaque soir], [S Léa] [V caresse] [COD son lapin].',
		opts: { infinitif: 'caresser', sujetNomPropre: true },
		attendus: {
			cc: { deplacee: ['Léa caresse son lapin chaque soir.'], supprimee: 'Léa caresse son lapin.' },
			cod: { deplacee: ['Son lapin Léa caresse.'], supprimee: null },
		},
	},
	{
		balisee: '[S Le jardinier] [V taille] [COD les rosiers] [CC avec soin].',
		opts: { infinitif: 'tailler' },
		attendus: {
			cc: {
				deplacee: ['Avec soin, le jardinier taille les rosiers.'],
				supprimee: 'Le jardinier taille les rosiers.',
			},
			cod: {
				deplacee: [
					'Les rosiers le jardinier taille.',
					'Les rosiers le jardinier taille avec soin.',
				],
				supprimee: null,
			},
		},
	},
	{
		balisee: '[S Le chat], [CC sans bruit], [V attrape] [COD la souris].',
		opts: { infinitif: 'attraper' },
		attendus: {
			cc: {
				deplacee: ['Sans bruit, le chat attrape la souris.'],
				supprimee: 'Le chat attrape la souris.',
			},
			cod: { deplacee: ['La souris le chat attrape.'], supprimee: null },
		},
	},
	{
		balisee: '[S Hugo], [CC ce matin], [V répare] [COD son vélo].',
		opts: { infinitif: 'réparer', sujetNomPropre: true },
		attendus: {
			cc: { deplacee: ['Ce matin, Hugo répare son vélo.'], supprimee: 'Hugo répare son vélo.' },
		},
	},
	{
		balisee: '[CC Après le repas], [S les enfants] [V ramassent] [COD les feuilles].',
		opts: { infinitif: 'ramasser' },
		attendus: {
			cc: {
				deplacee: ['Les enfants ramassent les feuilles après le repas.'],
				supprimee: 'Les enfants ramassent les feuilles.',
			},
			cod: { deplacee: ['Les feuilles les enfants ramassent.'], supprimee: null },
		},
	},
	{
		balisee: '[S Les enfants] [V dansent] [CC sous la pluie].',
		opts: { infinitif: 'danser' },
		attendus: {
			cc: { deplacee: ['Sous la pluie, les enfants dansent.'], supprimee: 'Les enfants dansent.' },
		},
	},
	// Plus d'objet indirect en leçon 1 (lecture du 28/12/2026, A2 annulé) : un objet de
	// lieu à la place, celui que le critère 9 demande (« Il visite la ville »).
	{
		balisee: '[S Tom] [V visite] [COD la vieille ville].',
		opts: { infinitif: 'visiter', sujetNomPropre: true, objetLieuOuMoment: true },
		attendus: { cod: { deplacee: ['La vieille ville Tom visite.'], supprimee: null } },
	},
	{
		balisee: '[CC Ce matin], [S Hugo] [V a réparé] [COD son vélo].',
		opts: { infinitif: 'réparer', sujetNomPropre: true },
		attendus: {
			cc: { deplacee: ['Hugo a réparé son vélo ce matin.'], supprimee: 'Hugo a réparé son vélo.' },
			cod: { deplacee: ['Son vélo Hugo a réparé.'], supprimee: null },
		},
	},
];

describe('#757 critère 8 : la correction montre la phrase transformée qui tranche', () => {
	for (const c of CAS_8) {
		it(`critère 8 : ${c.balisee}`, () => {
			const e = entree('objet-cc', c.balisee, c.opts);
			for (const [f, a] of Object.entries(c.attendus)) {
				const g = e.groupes.find((x) => x.fonction === f)!;
				expect(a.deplacee, `${f} déplacé`).toContain(phraseDeplacee(e, g));
				expect(phraseSupprimee(e, g), `${f} supprimé`).toBe(a.supprimee);
			}
		});
	}

	it('critère 8, arbitrage A4 : le déplacement raté de l’objet ne porte jamais de virgule', () => {
		for (const e of PHRASES_OBJET_CC)
			for (const g of e.groupes.filter(estObjet))
				expect(phraseDeplacee(e, g), `${e.texte} : virgule sur l'objet déplacé`).not.toContain(',');
	});

	it('critère 8 : sur toute la banque de la leçon 1, déplacer et supprimer donnent la phrase attendue', () => {
		for (const e of PHRASES_OBJET_CC)
			for (const g of e.groupes) {
				expect(variantesDeplacee(e, g), `${e.texte} : « ${g.texte} » déplacé`).toContain(
					phraseDeplacee(e, g),
				);
				expect(phraseSupprimee(e, g), `${e.texte} : « ${g.texte} » supprimé`).toBe(
					supprimeeAttendue(e, g),
				);
			}
	});

	it('critère 8 : une surcharge écrite à la main prime, jusque dans la correction', () => {
		const surcharge = 'Avec soin, le jardinier taille ses rosiers.';
		const e = entree('objet-cc', '[S Le jardinier] [V taille] [COD les rosiers] [CC avec soin].', {
			infinitif: 'tailler',
			surcharges: { 'avec soin': { deplacee: surcharge } },
		});
		const cc = groupeDe(e, 'cc');
		expect(phraseDeplacee(e, cc)).toBe(surcharge);
		expect(indexCitation(phraseClic(e, 'cc').explication, surcharge)).toBeGreaterThanOrEqual(0);
	});

	/* La correction d'un item de la leçon 1 montre la preuve de CHAQUE groupe de la
	   phrase (A4) : c'est ce qui tranche quand l'enfant a désigné l'autre (critère 5).
	   Circonstanciel : déplacé, PUIS supprimé, la phrase tient. Objet : la phrase ratée,
	   présentée comme ratée (une négation l'entoure). */
	it('critère 8 : chaque correction de la leçon 1 montre la preuve de chaque groupe de la phrase', () => {
		for (const { e, f, p } of itemsDe('objet-cc')) {
			const ou = `${e.texte} [${f}]`;
			for (const g of e.groupes) {
				if (estObjet(g)) {
					const ratees = variantesDeplacee(e, g)
						.map((s) => ({ s, i: indexCitation(p.explication, s) }))
						.filter((x) => x.i >= 0);
					expect(
						ratees.length,
						`${ou} : objet déplacé absent de « ${p.explication} »`,
					).toBeGreaterThan(0);
					expect(
						ratees.some((x) => nieAutour(p.explication, x.i, x.s.length)),
						`${ou} : la phrase ratée n'est pas dite ratée — « ${p.explication} »`,
					).toBe(true);
					continue;
				}
				const d = indexCitation(p.explication, phraseDeplacee(e, g));
				const s = indexCitation(p.explication, phraseSupprimee(e, g) ?? '');
				expect(d, `${ou} : CC déplacé absent de « ${p.explication} »`).toBeGreaterThanOrEqual(0);
				expect(s, `${ou} : CC supprimé absent de « ${p.explication} »`).toBeGreaterThanOrEqual(0);
				expect(d, `${ou} : la suppression avant le déplacement`).toBeLessThan(s);
			}
		}
	});

	/* Nuance du pédagogue (commentaire daté du 28/12/2026) : « Le printemps ma petite sœur
	   adore » s'entend à l'oral familier. La preuve du COD ne dit donc pas que la phrase
	   est impossible, elle dit qu'on ne la dit pas « d'habitude » : la formule précède la
	   phrase ratée. */
	it('critère 8, lecture du 28/12 : la preuve de l’objet dit « on ne dit pas d’habitude » avant la phrase ratée', () => {
		const D_HABITUDE = /on ne dit pas d['’]habitude/giu;
		let vus = 0;
		for (const { e, f, p } of itemsDe('objet-cc')) {
			for (const g of e.groupes.filter(estObjet)) {
				vus++;
				const ratee = variantesDeplacee(e, g)
					.map((s) => indexCitation(p.explication, s))
					.find((i) => i >= 0);
				const formules = [...p.explication.matchAll(D_HABITUDE)].map((m) => m.index);
				expect(
					ratee !== undefined && formules.some((i) => i < ratee),
					`${e.texte} [${f}] : « ${p.explication} »`,
				).toBe(true);
			}
		}
		expect(vus, 'aucun objet dans les items de la leçon 1').toBeGreaterThan(0);
	});

	it('critère 8 : pour l’objet, la suppression n’est jamais montrée comme une preuve', () => {
		const e = entree('objet-cc', '[S Ma petite sœur] [V adore] [COD le printemps].', {
			infinitif: 'adorer',
			objetLieuOuMoment: true,
		});
		const p = phraseClic(e, 'cod');
		expect(
			indexCitation(p.explication, 'Le printemps ma petite sœur adore.'),
		).toBeGreaterThanOrEqual(0);
		expect(indexCitation(p.explication, 'Ma petite sœur adore.'), p.explication).toBe(-1);
	});

	it('critère 8 : preuvesBanque rend, pour relecture, la sortie de chaque groupe de la leçon 1', () => {
		const preuves = preuvesBanque();
		for (const e of PHRASES_OBJET_CC)
			for (const g of e.groupes) {
				const r = preuves.find((x) => x.phrase === e.texte && x.groupe === g.texte);
				expect(r, `${e.texte} : « ${g.texte} » sans preuve`).toBeDefined();
				expect(variantesDeplacee(e, g), e.texte).toContain(r!.deplacee);
				expect(r!.supprimee, e.texte).toBe(supprimeeAttendue(e, g));
			}
	});

	it('critère 10 (correction) : la leçon 2 tranche par la tournure du verbe (« obéir à quelqu’un »)', () => {
		for (const { e, f, p } of itemsDe('cod-coi')) {
			const tournure = VERBES_COMPLEMENTS[e.infinitif]?.tournure ?? '';
			expect(tournure, `${e.texte} : tournure absente`).not.toBe('');
			expect(p.explication.toLowerCase(), `${e.texte} [${f}]`).toContain(tournure.toLowerCase());
		}
	});
});

/* ============================================================
   Critères 12 à 15 — le pronom objet.
   ============================================================ */
const parErreur = (e: EntreeComplement): Record<string, string> =>
	Object.fromEntries(choixPronom(e).map((c) => [c.erreur, c.phrase]));

const qcm = (ex: Exercise) => {
	if (ex.type !== 'qcm') throw new Error(`leçon 3 : format ${ex.type}`);
	return ex;
};

describe('#757 critères 12 à 15 : remplacer le groupe par un pronom objet', () => {
	for (const m of MODELES_L3) {
		it(`critères 12 à 15 : ${m.balisee} → ${m.choix.aucune}`, () => {
			const e = entree('pronom', m.balisee, {
				infinitif: m.infinitif,
				sujetNomPropre: m.sujetNomPropre,
				genre: m.genre,
				nombre: m.nombre,
			});
			expect(phrasePronom(e)).toBe(m.choix.aucune);
			expect(choixPronom(e)).toHaveLength(4);
			expect(parErreur(e)).toEqual(m.choix);
		});
	}

	it('critère 12 (exemple de l’issue) : « Léa regarde Paul » → « Léa le regarde »', () => {
		const e = entree('pronom', '[S Léa] [V regarde] [COD Paul].', {
			infinitif: 'regarder',
			sujetNomPropre: true,
			genre: 'm',
			nombre: 's',
		});
		expect(phrasePronom(e)).toBe('Léa le regarde.');
	});

	it('critères 12, 13, 15 : sur toute la banque, la bonne phrase et les trois fautes attendues', () => {
		for (const e of PHRASES_PRONOM_OBJET) {
			const attendus = Object.fromEntries(choixAttendus(e));
			expect(phrasePronom(e), e.texte).toBe(attendus.aucune);
			const choix = choixPronom(e);
			expect(choix, e.texte).toHaveLength(4);
			expect(new Set(choix.map((c) => c.phrase)).size, `${e.texte} : deux choix identiques`).toBe(
				4,
			);
			expect(
				choix.filter((c) => c.erreur === 'aucune'),
				e.texte,
			).toHaveLength(1);
			expect(parErreur(e), e.texte).toEqual(attendus);
		}
	});

	it('critères 13 et 21 : jamais « leurs », « en », « y » ni pronom d’impératif parmi les phrases proposées', () => {
		for (const e of PHRASES_PRONOM_OBJET)
			for (const c of choixPronom(e)) {
				const mots = tokeniser(c.phrase).map((t) => t.toLowerCase());
				for (const interdit of ['leurs', 'en', 'y'])
					expect(mots, `${e.texte} : « ${c.phrase} »`).not.toContain(interdit);
				expect(
					mots.some((m) => /-(?:le|la|les|lui|leur|en|y)$/u.test(m)),
					c.phrase,
				).toBe(false);
			}
	});

	it('critère 14 : le pronom sujet figure parmi les fautes de tout item COD et d’une partie des items COI', () => {
		let coiAvecSujet = 0;
		for (const e of PHRASES_PRONOM_OBJET) {
			const aSujet = choixPronom(e).some((c) => c.erreur === 'sujet');
			if (groupeRemplace(e).fonction === 'cod')
				expect(aSujet, `${e.texte} : pas de « il »`).toBe(true);
			else if (aSujet) coiAvecSujet++;
		}
		expect(coiAvecSujet, 'aucun item COI ne propose le pronom sujet').toBeGreaterThan(0);
	});

	it('critère 14, arbitrage A3 : quand « il » est proposé, la correction le nomme pronom sujet', () => {
		for (const e of PHRASES_PRONOM_OBJET) {
			const faute = choixPronom(e).find((c) => c.erreur === 'sujet');
			if (!faute) continue;
			const ex = qcm(exercicePronom(e));
			const pronom = tokeniser(faute.phrase).find((t) =>
				['il', 'elle', 'ils', 'elles'].includes(t),
			)!;
			const expl = ex.explication ?? '';
			expect(expl, `${e.texte} : « pronom sujet » absent`).toMatch(/pronom sujet/iu);
			expect(
				tokeniser(expl).map((t) => t.toLowerCase()),
				`${e.texte} : « ${pronom} » non cité`,
			).toContain(pronom);
		}
	});

	it('critères 12 à 15 : l’exercice propose les quatre phrases, le groupe à remplacer en gras et cité', () => {
		for (const e of PHRASES_PRONOM_OBJET) {
			const ex = qcm(exercicePronom(e));
			const g = groupeRemplace(e);
			expect(ex.answer, e.texte).toBe(phrasePronom(e));
			expect(ex.choices, e.texte).toHaveLength(4);
			expect(new Set(ex.choices), e.texte).toEqual(new Set(choixPronom(e).map((c) => c.phrase)));
			expect(ex.question, e.texte).toContain(`**${g.texte}**`);
			// Lisible sans le gras (journal de l'encadrant) : le groupe y est aussi cité.
			expect(ex.question.replace(/\*\*/gu, ''), e.texte).toContain(`« ${g.texte} »`);
			expect(ex.question, e.texte).not.toContain('@');
			expect(ex.parle ?? '', e.texte).not.toContain('**');
		}
	});

	it('critères 12 à 15 : la leçon tire ses items de la banque, de façon reproductible', () => {
		const reponses = new Set(PHRASES_PRONOM_OBJET.map((e) => phrasePronom(e)));
		const type = def(L3).exerciseType;
		const gen = () => qcm(type.generate({ level: 'cm1', mode: 'qcm' }));
		withSeed(757, () => {
			for (let k = 0; k < 300; k++) expect(reponses.has(gen().answer)).toBe(true);
		});
		expect(withSeed(3, gen)).toEqual(withSeed(3, gen));
	});
});
