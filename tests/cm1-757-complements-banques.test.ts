/* ============================================================
   #757 — compléments du verbe (CM1) : critères de BANQUE.

   Écrit AVANT l'implémentation (skill /cadrer) : rouge à l'arrivée, le module
   `complements-moteur` n'existant pas encore. Les attendus viennent des critères de
   l'issue et de leurs commentaires datés du 28/12/2026, du contrat d'implémentation
   (section « Arbitrages tranchés » en priorité) et du matériau du `pedagogue-primaire`
   (listes de verbes, pièges) ; jamais d'une ligne de code.

   Les critères 5, 9 et 10 se lisent sur la BANQUE, pas sur une série de 8 (arbitrage
   A12) : on compte des PHRASES (entrées), pas des items dépliés.

   Les positions, la famille de fin de phrase, l'ouverture d'un groupe sont RECALCULÉES
   ici depuis les tokens (`gardes-complements.ts`), puis confrontées à ce que l'entrée
   déclare : une banque qui dirait « milieu » d'un groupe final mentirait au test au lieu
   de le satisfaire.

   Les gardes de construction (`entree`, contrat §2) sont éprouvées une par une, chacune
   par une phrase FAUTIVE et par sa JUMELLE valide : sans la jumelle, une `entree` qui
   lèverait sur tout rendrait chaque cas vert sans rien prouver.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, type LessonDef } from '../src/core/catalog';
import { consignePourNiveau } from '../src/core/exercise';
import { estPonctuation, tokeniser } from '../src/data/francais/grammaire-clic-mot';
import {
	choixPronom,
	ciblesPossibles,
	entree,
	exercicePronom,
	familleFin,
	phraseClic,
	VERBES_COMPLEMENTS,
	VERBES_EXCLUS,
	type Construction,
	type EntreeComplement,
	type Groupe,
	type Lecon,
} from '../src/data/francais/complements-moteur';
import {
	PHRASES_COD_COI,
	PHRASES_OBJET_CC,
	PHRASES_PRONOM_OBJET,
} from '../src/data/francais/complements-banques';
import {
	choixAttendus,
	commenceParVoyelle,
	dernierMot,
	ditObjetNonSupprimable,
	estObjet,
	familleDe,
	introduitCoi,
	motsDeClassement,
	ouvreEnA,
	ouvreEnDe,
	ouvreParPreposition,
	positionDe,
	pronomAttendu,
	verbesEtatDans,
} from './gardes-complements';
import { VERBES_ETAT } from './gardes-adjectif-cm1';

const L1 = 'fr-gram-complement-objet-cc';
const L2 = 'fr-gram-cod-coi';
const L3 = 'fr-gram-pronom-objet';

interface Banque {
	lecon: Lecon;
	nom: string;
	entrees: readonly EntreeComplement[];
}
const BANQUES: Banque[] = [
	{ lecon: 'objet-cc', nom: 'PHRASES_OBJET_CC', entrees: PHRASES_OBJET_CC },
	{ lecon: 'cod-coi', nom: 'PHRASES_COD_COI', entrees: PHRASES_COD_COI },
	{ lecon: 'pronom', nom: 'PHRASES_PRONOM_OBJET', entrees: PHRASES_PRONOM_OBJET },
];
const TOUTES = BANQUES.flatMap((b) => b.entrees.map((e) => ({ b, e })));

const bas = (s: string): string => s.toLowerCase();
const premierMot = (e: EntreeComplement, g: Groupe): string => bas(e.tokens[g.indices[0]]);
const construction = (e: EntreeComplement): Construction | undefined =>
	VERBES_COMPLEMENTS[e.infinitif]?.construction;
const objets = (e: EntreeComplement): Groupe[] => e.groupes.filter(estObjet);
const ccs = (e: EntreeComplement): Groupe[] => e.groupes.filter((g) => g.fonction === 'cc');
const aDeuxFonctions = (
	e: EntreeComplement,
	a: (g: Groupe) => boolean,
	b: (g: Groupe) => boolean,
) => e.groupes.some(a) && e.groupes.some(b);
const part = (n: number, total: number): string => `${n}/${total}`;

/* ---------- Listes du matériau du pédagogue (§1), recopiées à la main ---------- */

const MATERIAU: Record<Construction, string[]> = {
	cod: [
		'adorer',
		'admirer',
		'apercevoir',
		'attraper',
		'caresser',
		'chercher',
		'découvrir',
		'enfiler',
		'éplucher',
		'fabriquer',
		'promener',
		'ramasser',
		'réparer',
		'rencontrer',
		'saluer',
		'secouer',
		'soulever',
		'tailler',
		'cueillir',
		'capturer',
		'visiter',
		'attendre',
		// Ajouté par l'arbitrage du 28/12/2026 : il sert dans une phrase modèle de la leçon 3.
		'regarder',
	],
	'coi-a-personne': [
		'obéir',
		'désobéir',
		'ressembler',
		'plaire',
		'déplaire',
		'sourire',
		'téléphoner',
		'mentir',
		'résister',
		'appartenir',
		'nuire',
		'survivre',
		'échapper',
	],
	'coi-a': ['participer', 'assister', 'renoncer'],
	// « se » fait partie du verbe (matériau §1) : la clé est l'infinitif pronominal.
	'coi-de': [
		'se moquer',
		"s'occuper",
		'se méfier',
		'se servir',
		'se souvenir',
		'se débarrasser',
		'se plaindre',
		'se soucier',
		"s'emparer",
		'se contenter',
		'profiter',
		'raffoler',
		'dépendre',
		'triompher',
	],
	'deux-objets': [
		'offrir',
		'donner',
		'prêter',
		'envoyer',
		'montrer',
		'apporter',
		'distribuer',
		'confier',
		'lancer',
		'rendre',
	],
	'sans-objet': [
		'dormir',
		'danser',
		'nager',
		'rire',
		'courir',
		'marcher',
		'jouer',
		'travailler',
		'chanter',
	],
};

/* Exclus du matériau §1, par raison. « jouer » (admis en sans-objet) et « rendre » (admis
   en deux-objets) n'y sont pas : ils sont tenus à part, sur leur seule construction. */
const EXCLUS_DOUBLE_CONSTRUCTION = [
	'parler',
	'penser',
	'rêver',
	'tenir',
	'manquer',
	'servir',
	'croire',
	'répondre',
	'pardonner',
	'écrire',
	'changer',
	'toucher',
	'goûter',
];
const EXCLUS_SANS_COMPLEMENT = ['casser', 'fermer', 'ouvrir', 'sonner', 'cuire', 'sécher'];
const EXCLUS_ATTRIBUT = ['trouver', 'sentir'];
const EXCLUS_CRITERE_19 = ['aller', 'habiter', 'mettre', 'coûter', 'peser', 'durer'];
const EXCLUS_APPARENTES_19 = [
	'passer',
	'rester',
	'arriver',
	'revenir',
	'entrer',
	'monter',
	'vivre',
	"s'approcher",
];
const TOUS_EXCLUS = [
	...EXCLUS_DOUBLE_CONSTRUCTION,
	...EXCLUS_SANS_COMPLEMENT,
	...EXCLUS_ATTRIBUT,
	...EXCLUS_CRITERE_19,
	...EXCLUS_APPARENTES_19,
];

/* Constructions admises par leçon (contrat §2). Leçon 1 : COD et verbes sans objet
   seulement. L'arbitrage A2 (une minorité d'objets indirects en leçon 1) est ANNULÉ par
   le commentaire daté du 28/12/2026 sur l'issue : un COI déplacé en tête reste du
   français correct (« À son maître le chien obéit »), la preuve « on ne dit pas » y
   serait fausse. */
const ADMISES: Record<Lecon, Construction[]> = {
	'objet-cc': ['cod', 'sans-objet'],
	'cod-coi': ['cod', 'coi-a-personne', 'coi-a', 'coi-de', 'deux-objets'],
	pronom: ['cod', 'coi-a-personne'],
};

/* ============================================================
   Inventaire et analyse du balisage.
   ============================================================ */
describe('#757 — inventaire des trois banques et analyse du balisage (contrat §2)', () => {
	/* Plancher anti-test-à-vide : le runner tire 8 phrases DISTINCTES par série ; en
	   dessous, la série ne peut pas se former et tous les tests de banque passeraient à
	   vide. Ce n'est pas un objectif de taille (le plancher « 50-100 items » est écarté
	   par docs/architecture/tests.md). */
	for (const b of BANQUES) {
		it(`${b.nom} : au moins 8 phrases, toutes distinctes, toutes de la leçon ${b.lecon}`, () => {
			expect(b.entrees.length, `${b.nom} : ${b.entrees.length} phrases`).toBeGreaterThanOrEqual(8);
			const textes = b.entrees.map((e) => e.texte);
			expect(new Set(textes).size, `${b.nom} : phrase en double`).toBe(textes.length);
			for (const e of b.entrees) expect(e.lecon, e.texte).toBe(b.lecon);
		});
	}

	it('critère 20 (structure) : chaque mot appartient à UN constituant balisé, aucun complément caché', () => {
		for (const { e } of TOUTES) {
			expect(e.tokens, e.texte).toEqual(tokeniser(e.texte));
			const vus = new Map<number, string>();
			const marque = (indices: readonly number[], role: string) => {
				for (const i of indices) {
					expect(vus.has(i), `${e.texte} : « ${e.tokens[i]} » dans deux constituants`).toBe(false);
					vus.set(i, role);
				}
			};
			marque(e.sujet, 'S');
			marque(e.verbe, 'V');
			for (const g of e.groupes) marque(g.indices, g.fonction);
			e.tokens.forEach((t, i) => {
				if (estPonctuation(t)) return;
				expect(vus.has(i), `${e.texte} : « ${t} » n'appartient à aucun constituant`).toBe(true);
			});
		}
	});

	it('contrat §2 : chaque groupe est contigu, son texte est le sien, sa position est juste', () => {
		for (const { e } of TOUTES) {
			for (const g of e.groupes) {
				const contigu = g.indices.every((v, k) => k === 0 || v === g.indices[k - 1] + 1);
				expect(contigu, `${e.texte} : groupe « ${g.texte} » non contigu`).toBe(true);
				expect(tokeniser(g.texte), e.texte).toEqual(g.indices.map((i) => e.tokens[i]));
				expect(g.position, `${e.texte} : « ${g.texte} »`).toBe(positionDe(e, g.indices));
			}
			expect(e.sujet[0], `${e.texte} : le sujet vient avant le verbe`).toBeLessThan(e.verbe[0]);
		}
	});
});

/* ============================================================
   Verbes : table, exclusions, constructions.
   ============================================================ */
describe('#757 — verbes admis et exclus (critères 11, 17, 18, 19)', () => {
	it('matériau §1 : chaque verbe admis par le pédagogue est dans la table, avec sa construction', () => {
		for (const [c, verbes] of Object.entries(MATERIAU)) {
			for (const v of verbes) {
				expect(VERBES_COMPLEMENTS[v]?.construction, `« ${v} »`).toBe(c);
			}
		}
	});

	it('contrat §2 : tout verbe à complément porte sa tournure (« obéir à quelqu’un »)', () => {
		const verbes = Object.entries(VERBES_COMPLEMENTS);
		expect(verbes.length).toBeGreaterThanOrEqual(70);
		for (const [v, d] of verbes) {
			if (d.construction === 'sans-objet') continue;
			expect(d.tournure, `« ${v} » sans tournure`).toBeTruthy();
			expect(bas(d.tournure ?? ''), `tournure de « ${v} »`).toContain(
				bas(v.replace(/^s'|^se /u, '')),
			);
		}
	});

	it('critères 11, 17, 18, 19 : chaque verbe exclu par le matériau est dans VERBES_EXCLUS et hors de la table', () => {
		for (const v of TOUS_EXCLUS) {
			expect(VERBES_EXCLUS.has(v), `« ${v} » absent de VERBES_EXCLUS`).toBe(true);
			expect(VERBES_COMPLEMENTS[v], `« ${v} » admis dans la table`).toBeUndefined();
		}
		for (const v of Object.keys(VERBES_COMPLEMENTS)) {
			expect(VERBES_EXCLUS.has(v), `« ${v} » à la fois admis et exclu`).toBe(false);
		}
	});

	it('critère 18 : « jouer » n’est admis que sans complément, « rendre » qu’à deux objets', () => {
		expect(VERBES_COMPLEMENTS.jouer?.construction).toBe('sans-objet');
		expect(VERBES_COMPLEMENTS.rendre?.construction).toBe('deux-objets');
	});

	it('critères 11, 17 à 19 : chaque phrase a un verbe de la table, admis par sa leçon', () => {
		for (const { b, e } of TOUTES) {
			const c = construction(e);
			expect(c, `${e.texte} : « ${e.infinitif} » hors table`).toBeDefined();
			expect(VERBES_EXCLUS.has(e.infinitif), `${e.texte} : verbe exclu`).toBe(false);
			expect(ADMISES[b.lecon], `${e.texte} : construction ${c} en ${b.lecon}`).toContain(c);
			expect(TOUS_EXCLUS, e.texte).not.toContain(e.infinitif);
			expect(Object.keys(VERBES_ETAT), `${e.texte} : verbe d'état`).not.toContain(e.infinitif);
			if (c === 'sans-objet') expect(objets(e), `${e.texte} : verbe sans objet`).toEqual([]);
		}
	});

	it('critère 17 : aucune forme de verbe d’état dans aucune phrase (ni attribut)', () => {
		for (const { e } of TOUTES) expect(verbesEtatDans(e.tokens), e.texte).toEqual([]);
	});

	it('critère 11 : tout COI s’ouvre par à, au, aux, de, du, des ou d’, selon la construction du verbe', () => {
		let coi = 0;
		for (const { e } of TOUTES) {
			for (const g of e.groupes.filter((x) => x.fonction === 'coi')) {
				coi++;
				const mot = premierMot(e, g);
				expect(introduitCoi(mot), `${e.texte} : COI « ${g.texte} »`).toBe(true);
				const c = construction(e);
				if (c === 'coi-de') expect(ouvreEnDe(mot), `${e.texte} : verbe en « de »`).toBe(true);
				else expect(ouvreEnA(mot), `${e.texte} : verbe en « à »`).toBe(true);
			}
			// Un COD n'est jamais introduit par « à » : il serait lu comme un COI.
			for (const g of e.groupes.filter((x) => x.fonction === 'cod'))
				expect(ouvreEnA(premierMot(e, g)), `${e.texte} : COD « ${g.texte} »`).toBe(false);
		}
		expect(coi).toBeGreaterThan(0);
	});

	it('critère 18 : aucun CC en « à » après un verbe qui attend « à », aucun CC en « de » après un verbe en « de »', () => {
		for (const { e } of TOUTES) {
			const c = construction(e);
			for (const g of ccs(e)) {
				const mot = premierMot(e, g);
				// Les verbes à deux objets attendent eux aussi un complément en « à » : « Léa
				// prête un livre à la bibliothèque » se lit des deux façons.
				if (c === 'coi-a-personne' || c === 'coi-a' || c === 'deux-objets')
					expect(ouvreEnA(mot), `${e.texte} : CC « ${g.texte} » lisible comme COI`).toBe(false);
				if (c === 'coi-de')
					expect(ouvreEnDe(mot), `${e.texte} : CC « ${g.texte} » lisible comme COI`).toBe(false);
			}
		}
	});
});

/* ============================================================
   Leçon 1 — critères 5 et 9.
   ============================================================ */
describe('#757 — banque de la leçon 1 (critères 5 et 9)', () => {
	const E = PHRASES_OBJET_CC;

	it('critère 20 : une phrase compte un ou deux compléments, jamais plus', () => {
		for (const { e } of TOUTES) {
			expect(e.groupes.length, e.texte).toBeGreaterThanOrEqual(1);
			expect(e.groupes.length, e.texte).toBeLessThanOrEqual(2);
		}
	});

	/* « Une partie » : lue comme au moins une phrase sur cinq (une série de 8 en montre
	   en moyenne plus d'une), et pas toutes (sinon ce n'est plus une partie). */
	it('critère 5 : une partie des phrases porte à la fois un objet et un circonstanciel', () => {
		const deux = E.filter((e) => aDeuxFonctions(e, estObjet, (g) => g.fonction === 'cc'));
		expect(deux.length * 5, part(deux.length, E.length)).toBeGreaterThanOrEqual(E.length);
		expect(deux.length, part(deux.length, E.length)).toBeLessThan(E.length);
		for (const e of E) {
			expect(objets(e).length, `${e.texte} : deux objets en leçon 1`).toBeLessThanOrEqual(1);
			expect(ccs(e).length, `${e.texte} : deux CC en leçon 1`).toBeLessThanOrEqual(1);
		}
	});

	it('critère 9 : en fin de phrase, autant de compléments d’objet que de circonstanciels', () => {
		let objet = 0;
		let cc = 0;
		for (const e of E) {
			const f = familleDe(e);
			expect(familleFin(e), e.texte).toBe(f);
			if (f === 'objet') objet++;
			if (f === 'cc') cc++;
		}
		expect(objet, 'aucune phrase ne finit par un objet').toBeGreaterThan(0);
		expect(objet, `fin de phrase : ${objet} objets, ${cc} circonstanciels`).toBe(cc);
	});

	it('critère 9 : des circonstanciels en début, au milieu et en fin de phrase', () => {
		const positions = new Set(E.flatMap((e) => ccs(e).map((g) => positionDe(e, g.indices))));
		expect([...positions].sort()).toEqual(['debut', 'fin', 'milieu']);
	});

	it('critère 9 : des circonstanciels sans préposition (« chaque soir »), et avec', () => {
		const sans = E.flatMap((e) => ccs(e).filter((g) => !ouvreParPreposition(premierMot(e, g))));
		const avec = E.flatMap((e) => ccs(e).filter((g) => ouvreParPreposition(premierMot(e, g))));
		expect(sans.length, 'aucun CC sans préposition').toBeGreaterThan(0);
		expect(avec.length, 'aucun CC avec préposition').toBeGreaterThan(0);
	});

	it('critère 9 : des compléments d’objet qui désignent un lieu ou un moment', () => {
		const lieuMoment = E.filter((e) => e.objetLieuOuMoment);
		expect(lieuMoment.length, 'aucune phrase « Il visite la ville »').toBeGreaterThan(0);
		for (const e of lieuMoment) expect(objets(e).length, `${e.texte} : sans objet`).toBe(1);
	});

	/* Lecture du 28/12/2026 (commentaire daté, A2 annulé) : les compléments d'objet de la
	   leçon 1 sont des COD. Le critère 9 y tient par les deux moyens qu'il nomme, testés
	   ci-dessus : des circonstanciels sans préposition, des objets de lieu ou de moment.
	   Un groupe introduit par une préposition y est donc toujours un circonstanciel :
	   limite assumée sur l'issue, pour que la preuve par le déplacement reste juste. */
	it('critère 9, lecture du 28/12 : aucun objet indirect en leçon 1, ses objets sont des COD', () => {
		for (const e of E) {
			const indirects = e.groupes.filter((g) => g.fonction === 'coi').map((g) => g.texte);
			expect(indirects, `${e.texte} : objet indirect en leçon 1`).toEqual([]);
			expect(construction(e) ?? '', `${e.texte} : verbe à objet indirect`).not.toMatch(/^coi-/u);
		}
		expect(E.filter((e) => objets(e).length > 0).length, 'aucun COD en leçon 1').toBeGreaterThan(0);
	});

	it('critère 9 (sens), matériau §3 : aucun objet de moment lisible comme circonstanciel', () => {
		// « Elle attend le soir » se lit aussi « elle attend, le soir ».
		const AMBIGUS = /^(?:le|la|ce|cette) (?:matin|soir|nuit|midi)$/u;
		for (const e of [...PHRASES_OBJET_CC, ...PHRASES_COD_COI])
			for (const g of objets(e)) expect(AMBIGUS.test(bas(g.texte)), e.texte).toBe(false);
	});
});

/* ============================================================
   Leçon 2 — critères 10 et 11.
   ============================================================ */
describe('#757 — banque de la leçon 2 (critères 10 et 11)', () => {
	const E = PHRASES_COD_COI;
	const cod = (g: Groupe) => g.fonction === 'cod';
	const coi = (g: Groupe) => g.fonction === 'coi';

	it('critère 10 : une partie des phrases porte un COD ET un COI (« Léa offre des fleurs à sa mère »)', () => {
		const deux = E.filter((e) => aDeuxFonctions(e, cod, coi));
		expect(deux.length * 5, part(deux.length, E.length)).toBeGreaterThanOrEqual(E.length);
		expect(deux.length, part(deux.length, E.length)).toBeLessThan(E.length);
		for (const e of deux) expect(construction(e), e.texte).toBe('deux-objets');
	});

	it('critère 10 : chaque phrase a au moins un objet, au plus un COD et un COI', () => {
		for (const e of E) {
			expect(objets(e).length, e.texte).toBeGreaterThanOrEqual(1);
			expect(e.groupes.filter(cod).length, e.texte).toBeLessThanOrEqual(1);
			expect(e.groupes.filter(coi).length, e.texte).toBeLessThanOrEqual(1);
		}
	});

	it('critère 10 : des phrases à COD seul et à COI seul (le nombre de groupes ne trahit rien)', () => {
		expect(E.some((e) => e.groupes.some(cod) && !e.groupes.some(coi))).toBe(true);
		expect(E.some((e) => e.groupes.some(coi) && !e.groupes.some(cod))).toBe(true);
	});

	it('critère 11 : des COI en « à » et des COI en « de »', () => {
		const intros = E.flatMap((e) => e.groupes.filter(coi).map((g) => premierMot(e, g)));
		expect(intros.some(ouvreEnA), 'aucun COI en « à »').toBe(true);
		expect(intros.some(ouvreEnDe), 'aucun COI en « de »').toBe(true);
	});
});

/* ============================================================
   Leçon 3 — critères 12, 13, 15, 21.
   ============================================================ */
describe('#757 — banque de la leçon 3 (critères 12, 13, 15, 21)', () => {
	const E = PHRASES_PRONOM_OBJET;

	it('contrat §2 : un seul objet, juste après le verbe (en un mot) ; un CC seulement en fin', () => {
		for (const e of E) {
			const o = objets(e);
			expect(o.length, e.texte).toBe(1);
			expect(e.verbe.length, `${e.texte} : verbe en plusieurs mots`).toBe(1);
			expect(o[0].indices[0], `${e.texte} : objet pas collé au verbe`).toBe(e.verbe[0] + 1);
			for (const g of ccs(e)) expect(g.position, e.texte).toBe('fin');
			expect(e.genre, e.texte).toBeDefined();
			expect(e.nombre, e.texte).toBeDefined();
			// « l' » devant un « h » se décide mot à mot (muet, aspiré) : verbes en « h » écartés.
			expect(bas(e.tokens[e.verbe[0]]).startsWith('h'), e.texte).toBe(false);
		}
	});

	it('critère 12 : les quatre formes le, la, l’ et les sont demandées', () => {
		const formes = new Set(
			E.filter((e) => objets(e)[0].fonction === 'cod').map((e) => {
				const p = pronomAttendu(e);
				return p !== 'les' && commenceParVoyelle(e.tokens[e.verbe[0]]) ? "l'" : p;
			}),
		);
		expect([...formes].sort()).toEqual(["l'", 'la', 'le', 'les']);
	});

	it('critère 13 : des COI de personne au singulier (lui) et au pluriel (leur)', () => {
		const coi = E.filter((e) => objets(e)[0].fonction === 'coi');
		for (const e of coi)
			expect(construction(e), `${e.texte} : COI pas « de personne »`).toBe('coi-a-personne');
		expect(new Set(coi.map((e) => pronomAttendu(e)))).toEqual(new Set(['lui', 'leur']));
	});

	it('commentaire daté du 28/12 : aucun verbe à deux objets en leçon 3', () => {
		for (const e of E) expect(construction(e), e.texte).not.toBe('deux-objets');
	});

	it('critère 15 : chaque type d’erreur visé figure dans la banque', () => {
		const types = new Set(E.flatMap((e) => choixPronom(e).map((c) => c.erreur)));
		for (const t of ['sujet', 'genre', 'nombre', 'position', 'cod-pour-coi'] as const)
			expect(types.has(t), `aucune mauvaise réponse de type ${t}`).toBe(true);
	});

	it('critère 15 : « la » à la place de « lui » est proposé (COI féminin, verbe à consonne)', () => {
		const laPourLui = E.filter((e) => {
			const faute = choixAttendus(e).get('cod-pour-coi');
			return faute !== undefined && tokeniser(faute).includes('la');
		});
		expect(laPourLui.length, 'aucune phrase « Tom la sourit »').toBeGreaterThan(0);
		for (const e of laPourLui)
			expect(choixPronom(e).map((c) => c.phrase)).toContain(choixAttendus(e).get('cod-pour-coi'));
	});

	it('critère 21 : ni « en », ni « y », ni impératif (un sujet ouvre chaque phrase), ni négation', () => {
		for (const e of E) {
			const mots = e.tokens.map(bas);
			for (const interdit of ['en', 'y', 'ne', "n'", 'pas'])
				expect(mots, `${e.texte} : « ${interdit} »`).not.toContain(interdit);
			expect(
				mots.some((m) => m.startsWith("n'")),
				e.texte,
			).toBe(false);
			expect(e.sujet[0], `${e.texte} : pas de sujet en tête (impératif ?)`).toBe(0);
		}
	});
});

/* ============================================================
   Critères négatifs sur toutes les banques.
   ============================================================ */
describe('#757 — ce qui ne doit pas arriver, sur les trois banques (critères 16 à 21)', () => {
	it('critère 21 : jamais le pronom « y » ; « en » seulement comme préposition d’un CC', () => {
		for (const { e } of TOUTES) {
			e.tokens.forEach((t, i) => {
				expect(bas(t), `${e.texte} : « y »`).not.toBe('y');
				if (bas(t) !== 'en') return;
				const dansUnCc = ccs(e).some((g) => g.indices[0] === i);
				expect(dansUnCc, `${e.texte} : « en » hors d'un circonstanciel`).toBe(true);
			});
		}
	});

	it('leçons 1 et 2 : le groupe cible fait au moins deux mots et n’apparaît qu’une fois', () => {
		for (const b of BANQUES.filter((x) => x.lecon !== 'pronom')) {
			for (const e of b.entrees) {
				const cibles = e.groupes.filter((g) => b.lecon === 'objet-cc' || g.fonction !== 'cc');
				expect(new Set(ciblesPossibles(e)), e.texte).toEqual(
					new Set(cibles.map((g) => g.fonction)),
				);
				for (const g of cibles) {
					expect(g.indices.length, `${e.texte} : « ${g.texte} »`).toBeGreaterThanOrEqual(2);
					const mots = g.indices.map((i) => bas(e.tokens[i]));
					let occurrences = 0;
					for (let i = 0; i + mots.length <= e.tokens.length; i++)
						if (mots.every((m, k) => bas(e.tokens[i + k]) === m)) occurrences++;
					expect(occurrences, `${e.texte} : « ${g.texte} » apparaît ${occurrences} fois`).toBe(1);
				}
			}
		}
	});

	it('virgules (contrat §2) : CC de tête suivi d’une virgule, du milieu entre deux, final sans ; objet jamais contre une virgule', () => {
		for (const { e } of TOUTES) {
			const t = (i: number) => e.tokens[i] ?? '';
			for (const g of e.groupes) {
				const avant = t(g.indices[0] - 1);
				const apres = t(g.indices[g.indices.length - 1] + 1);
				if (estObjet(g)) {
					expect([avant, apres], `${e.texte} : objet « ${g.texte} »`).not.toContain(',');
					continue;
				}
				if (g.position === 'debut') expect(apres, `${e.texte} : « ${g.texte} »`).toBe(',');
				if (g.position === 'milieu') {
					expect([avant, apres], `${e.texte} : « ${g.texte} »`).toEqual([',', ',']);
					// Entre le sujet et le verbe.
					expect(g.indices[0], e.texte).toBeGreaterThan(e.sujet[e.sujet.length - 1]);
					expect(g.indices[g.indices.length - 1], e.texte).toBeLessThan(e.verbe[0]);
				}
				if (g.position === 'fin') {
					expect(avant, `${e.texte} : « ${g.texte} »`).not.toBe(',');
					expect(g.indices[g.indices.length - 1], e.texte).toBe(dernierMot(e));
				}
			}
		}
	});

	/* Tout texte affiché qui PARLE de la phrase : consignes, nom de la cible, explications,
	   libellés, mots-clés, consigne de fiche, étayages. Les phrases elles-mêmes (et les
	   citations dans les explications) ne classent rien. Deux tests : les textes des
	   items, puis ceux des leçons (qui supposent le catalogue). */
	it('critère 16 : aucun « lieu », « temps », « manière », CCL, CCT ni CCM dans les consignes et explications des items', () => {
		const textes = textesDesItems();
		expect(textes.length).toBeGreaterThan(50);
		expect(fautesDeClassement(textes)).toEqual([]);
	});

	it('critère 16 : ni dans les libellés, mots-clés, modes, consignes de fiche et étayages des trois leçons', () => {
		const textes = textesDesLecons();
		expect(textes.length).toBeGreaterThan(8);
		expect(fautesDeClassement(textes)).toEqual([]);
	});

	it('matériau du pédagogue : aucune explication ne dit l’objet « non supprimable » (« Léa lit » tient)', () => {
		const textes = textesDesItems().filter((x) => x.ou.endsWith(' explication'));
		expect(textes.filter((x) => ditObjetNonSupprimable(x.texte)).map((x) => x.ou)).toEqual([]);
	});

	it('matériau du pédagogue : aucun étayage ne dit l’objet « non supprimable »', () => {
		const textes = textesDesLecons().filter((x) => x.ou.endsWith(' étayage'));
		expect(textes.length, 'aucun étayage').toBeGreaterThan(0);
		expect(textes.filter((x) => ditObjetNonSupprimable(x.texte)).map((x) => x.texte)).toEqual([]);
	});
});

interface TexteAffiche {
	ou: string;
	texte: string;
}

function textesDesItems(): TexteAffiche[] {
	const textes: TexteAffiche[] = [];
	for (const b of BANQUES.filter((x) => x.lecon !== 'pronom'))
		for (const e of b.entrees)
			for (const f of ciblesPossibles(e)) {
				const p = phraseClic(e, f);
				textes.push({ ou: `${e.texte} [${f}] consigne`, texte: p.consigne ?? '' });
				textes.push({ ou: `${e.texte} [${f}] cible`, texte: p.cibleLabel ?? '' });
				textes.push({ ou: `${e.texte} [${f}] explication`, texte: p.explication });
			}
	for (const e of PHRASES_PRONOM_OBJET) {
		const ex = exercicePronom(e);
		if (ex.type !== 'qcm') throw new Error(`leçon 3 : format ${ex.type}`);
		textes.push({ ou: `${e.texte} consigne`, texte: ex.consigne ?? '' });
		textes.push({ ou: `${e.texte} explication`, texte: ex.explication ?? '' });
	}
	return textes;
}

function textesDesLecons(): TexteAffiche[] {
	const textes: TexteAffiche[] = [];
	for (const id of [L1, L2, L3]) {
		const l = lecon(id);
		const t = l.exerciseType;
		textes.push({ ou: `${id} libellé`, texte: l.label });
		for (const v of Object.values(l.labelNiveau ?? {}))
			textes.push({ ou: `${id} libellé`, texte: v ?? '' });
		textes.push({ ou: `${id} libellé imprimé`, texte: l.labelImpression ?? '' });
		for (const v of Object.values(l.labelImpressionNiveau ?? {}))
			textes.push({ ou: `${id} libellé imprimé`, texte: v ?? '' });
		for (const m of l.motsCles ?? []) textes.push({ ou: `${id} mot-clé`, texte: m });
		textes.push({ ou: `${id} consigne de fiche`, texte: consignePourNiveau(t, 'cm1') ?? '' });
		for (const m of t.modes ?? []) textes.push({ ou: `${id} mode`, texte: m.label });
		for (const et of l.etayage ?? [])
			for (const s of [et.contenu.titre, et.contenu.regle ?? '', ...(et.contenu.etapes ?? [])])
				textes.push({ ou: `${id} étayage`, texte: s });
	}
	return textes;
}

function fautesDeClassement(textes: TexteAffiche[]): string[] {
	return textes
		.map((x) => ({ ...x, mots: motsDeClassement(x.texte) }))
		.filter((x) => x.mots.length > 0)
		.map((x) => `${x.ou} : ${x.mots.join(', ')} — « ${x.texte} »`);
}

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	expect(l, `leçon ${id} absente du catalogue`).toBeDefined();
	return l!;
}

/* ============================================================
   Gardes de construction (`entree`, contrat §2) : chaque `throw`.
   ============================================================ */
type Opts = Parameters<typeof entree>[2];

interface CasGarde {
	garde: string;
	lecon: Lecon;
	valide: string;
	fautive: string;
	opts: Opts;
	/** Options de la fautive, quand c'est ELLES qui portent la faute. */
	optsFautive?: Opts;
	/** Leçon de la fautive, quand c'est la leçon qui porte la faute. */
	leconFautive?: Lecon;
}

const LEA: Opts = { infinitif: 'caresser', sujetNomPropre: true };
const V1 = '[CC Chaque soir], [S Léa] [V caresse] [COD son lapin].';
const V2 = '[S Les enfants] [V dansent] [CC sous la pluie].';
const V3 = '[S Hugo], [CC ce matin], [V répare] [COD son vélo].';
const V4 = '[S Le chien] [V obéit] [COI à son maître].';
const V5 = '[S Léa] [V offre] [COD des fleurs] [COI à sa mère].';
const V8 = '[S Léa] [V attrape] [COD le ballon] [CC chaque matin].';
const DANSER: Opts = { infinitif: 'danser' };
const HUGO: Opts = { infinitif: 'réparer', sujetNomPropre: true };
const OBEIR: Opts = { infinitif: 'obéir' };
const OFFRIR: Opts = { infinitif: 'offrir', sujetNomPropre: true };
const ATTRAPER_L3: Opts = { infinitif: 'attraper', sujetNomPropre: true, genre: 'm', nombre: 's' };

const GARDES: CasGarde[] = [
	// --- Constituants ---
	{
		garde: 'sujet absent (impératif)',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [V caresse] [COD son lapin].',
	},
	{
		garde: 'deux sujets',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [S et Tom] [V caressent] [COD son lapin].',
	},
	{
		garde: 'verbe absent',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa caresse] [COD son lapin].',
	},
	{
		garde: 'deux verbes',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [V caresse] [V et brosse] [COD son lapin].',
	},
	{
		garde: 'verbe avant le sujet',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [V caresse] [S Léa] [COD son lapin].',
	},
	{
		garde: 'mot hors de tout constituant',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [V caresse] doucement [COD son lapin].',
	},
	{
		garde: 'balise inconnue',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [V caresse] [OBJ son lapin].',
	},
	{
		garde: 'balise mal fermée',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [V caresse] [COD son lapin.',
	},
	{
		garde: 'balises imbriquées',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir, [S Léa]] [V caresse] [COD son lapin].',
	},
	// --- Verbe ---
	{
		garde: 'infinitif hors table',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: V1,
		optsFautive: { infinitif: 'zigouiller', sujetNomPropre: true },
	},
	{
		garde: 'critère 19 : verbe exclu (aller)',
		lecon: 'objet-cc',
		valide: '[S Tom] [V nage] [CC à la piscine].',
		opts: { infinitif: 'nager', sujetNomPropre: true },
		fautive: '[S Tom] [V va] [CC à la piscine].',
		optsFautive: { infinitif: 'aller', sujetNomPropre: true },
	},
	{
		garde: 'critère 19 : verbe exclu (habiter)',
		lecon: 'objet-cc',
		valide: '[S Tom] [V visite] [COD une grande maison].',
		opts: { infinitif: 'visiter', sujetNomPropre: true },
		fautive: '[S Tom] [V habite] [COD une grande maison].',
		optsFautive: { infinitif: 'habiter', sujetNomPropre: true },
	},
	{
		garde: 'leçon 1 : verbe à deux objets refusé',
		lecon: 'cod-coi',
		leconFautive: 'objet-cc',
		valide: '[S Léa] [V offre] [COD des fleurs].',
		opts: OFFRIR,
		fautive: '[S Léa] [V offre] [COD des fleurs].',
	},
	// Leçon 1 sans objet indirect (lecture du 28/12/2026, A2 annulé) : la même phrase,
	// valide en leçon 2, est refusée en leçon 1 pour chaque construction indirecte.
	{
		garde: 'leçon 1 : objet indirect en « à » de chose (participer) refusé',
		lecon: 'cod-coi',
		leconFautive: 'objet-cc',
		valide: '[S Les élèves] [V participent] [COI au spectacle].',
		opts: { infinitif: 'participer' },
		fautive: '[S Les élèves] [V participent] [COI au spectacle].',
	},
	{
		garde: 'leçon 1 : objet indirect en « à » de personne (obéir) refusé',
		lecon: 'cod-coi',
		leconFautive: 'objet-cc',
		valide: V4,
		opts: OBEIR,
		fautive: V4,
	},
	{
		garde: 'leçon 1 : objet indirect en « de » (profiter) refusé',
		lecon: 'cod-coi',
		leconFautive: 'objet-cc',
		valide: '[S Les enfants] [V profitent] [COI du soleil].',
		opts: { infinitif: 'profiter' },
		fautive: '[S Les enfants] [V profitent] [COI du soleil].',
	},
	{
		garde: 'leçon 1 : objet indirect balisé comme un COD refusé',
		lecon: 'cod-coi',
		leconFautive: 'objet-cc',
		valide: V4,
		opts: OBEIR,
		fautive: '[S Le chien] [V obéit] [COD à son maître].',
	},
	{
		garde: 'leçon 2 : verbe sans objet refusé',
		lecon: 'objet-cc',
		leconFautive: 'cod-coi',
		valide: V2,
		opts: DANSER,
		fautive: V2,
	},
	{
		garde: 'leçon 3 : COI en « de » refusé',
		lecon: 'cod-coi',
		leconFautive: 'pronom',
		valide: '[S Les enfants] [V profitent] [COI du soleil].',
		opts: { infinitif: 'profiter' },
		fautive: '[S Les enfants] [V profitent] [COI du soleil].',
		optsFautive: { infinitif: 'profiter', genre: 'm', nombre: 's' },
	},
	{
		garde: 'leçon 3 : verbe à deux objets refusé',
		lecon: 'cod-coi',
		leconFautive: 'pronom',
		valide: '[S Léa] [V offre] [COD des fleurs].',
		opts: OFFRIR,
		fautive: '[S Léa] [V offre] [COD des fleurs].',
		optsFautive: { ...OFFRIR, genre: 'f', nombre: 'p' },
	},
	{
		garde: 'verbe sans objet suivi d’un objet',
		lecon: 'objet-cc',
		valide: V2,
		opts: DANSER,
		fautive: '[S Les enfants] [V dansent] [COD une valse].',
	},
	// --- Nombre de compléments ---
	{
		garde: 'aucun complément',
		lecon: 'objet-cc',
		valide: V2,
		opts: DANSER,
		fautive: '[S Les enfants] [V dansent].',
	},
	{
		garde: 'critère 20 : trois compléments (leçon 1)',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [V caresse] [COD son lapin] [CC avec douceur].',
	},
	{
		garde: 'critère 20 : trois compléments (leçon 2)',
		lecon: 'cod-coi',
		valide: V5,
		opts: OFFRIR,
		fautive: '[CC Ce matin], [S Léa] [V offre] [COD des fleurs] [COI à sa mère].',
	},
	{
		garde: 'leçon 1 : deux circonstanciels',
		lecon: 'objet-cc',
		valide: V2,
		opts: DANSER,
		fautive: '[CC Chaque soir], [S les enfants] [V dansent] [CC sous la pluie].',
	},
	{
		garde: 'leçon 2 : aucun objet',
		lecon: 'cod-coi',
		valide: '[S Le jardinier] [V taille] [COD les rosiers] [CC avec soin].',
		opts: { infinitif: 'tailler' },
		fautive: '[S Le jardinier] [V taille] [CC avec soin].',
	},
	{
		garde: 'leçon 2 : deux COD',
		lecon: 'cod-coi',
		valide: V5,
		opts: OFFRIR,
		fautive: '[S Léa] [V offre] [COD des fleurs] [COD un livre].',
	},
	{
		garde: 'leçon 3 : CC en tête',
		lecon: 'pronom',
		valide: V8,
		opts: ATTRAPER_L3,
		fautive: '[CC Chaque matin], [S Léa] [V attrape] [COD le ballon].',
	},
	// --- COI et critère 18 ---
	{
		garde: 'critère 11 : COI sans « à » ni « de »',
		lecon: 'cod-coi',
		valide: V4,
		opts: OBEIR,
		fautive: '[S Le chien] [V obéit] [COI son maître].',
	},
	{
		garde: 'critère 18 : CC en « à » après un verbe en « à »',
		lecon: 'cod-coi',
		valide: '[S Le chien] [V obéit] [COI à son maître] [CC chaque matin].',
		opts: OBEIR,
		fautive: '[S Le chien] [V obéit] [COI à son maître] [CC au printemps].',
	},
	{
		garde: 'critère 18 : CC en « de » après un verbe en « de »',
		lecon: 'cod-coi',
		valide: '[S Les enfants] [V profitent] [COI du soleil] [CC chaque matin].',
		opts: { infinitif: 'profiter' },
		fautive: '[S Les enfants] [V profitent] [COI du soleil] [CC du matin au soir].',
	},
	// --- Virgules ---
	{
		garde: 'CC de tête sans virgule',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir] [S Léa] [V caresse] [COD son lapin].',
	},
	{
		garde: 'CC du milieu sans ses virgules',
		lecon: 'objet-cc',
		valide: V3,
		opts: HUGO,
		fautive: '[S Hugo] [CC ce matin] [V répare] [COD son vélo].',
	},
	{
		garde: 'CC du milieu hors de « sujet … verbe »',
		lecon: 'objet-cc',
		valide: V3,
		opts: HUGO,
		fautive: '[S Hugo] [V répare], [CC ce matin], [COD son vélo].',
	},
	{
		garde: 'CC final précédé d’une virgule',
		lecon: 'objet-cc',
		valide: V2,
		opts: DANSER,
		fautive: '[S Les enfants] [V dansent], [CC sous la pluie].',
	},
	{
		garde: 'objet contre une virgule',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [V caresse], [COD son lapin].',
	},
	// --- Groupe cible (leçons 1 et 2) ---
	{
		garde: 'leçon 1 : groupe cible d’un seul mot',
		lecon: 'objet-cc',
		valide: V1,
		opts: LEA,
		fautive: '[CC Chaque soir], [S Léa] [V caresse] [COD Caramel].',
	},
	{
		garde: 'leçon 2 : groupe cible d’un seul mot',
		lecon: 'cod-coi',
		valide: '[S Lina] [V caresse] [COD le petit lapin].',
		opts: LEA,
		fautive: '[S Lina] [V caresse] [COD Caramel].',
	},
	{
		garde: 'groupe cible présent deux fois dans la phrase',
		lecon: 'objet-cc',
		valide: '[S Le chien de Léa] [V cherche] [COD la voisine].',
		opts: { infinitif: 'chercher' },
		fautive: '[S Le chien de la voisine] [V cherche] [COD la voisine].',
	},
	// --- Leçon 3 ---
	{
		garde: 'leçon 3 : verbe en deux mots (passé composé)',
		lecon: 'pronom',
		valide: '[S Hugo] [V répare] [COD son vélo].',
		opts: { ...HUGO, genre: 'm', nombre: 's' },
		fautive: '[S Hugo] [V a réparé] [COD son vélo].',
	},
	{
		garde: 'leçon 3 : genre manquant',
		lecon: 'pronom',
		valide: V8,
		opts: ATTRAPER_L3,
		fautive: V8,
		optsFautive: { infinitif: 'attraper', sujetNomPropre: true, nombre: 's' },
	},
	{
		garde: 'leçon 3 : nombre manquant',
		lecon: 'pronom',
		valide: V8,
		opts: ATTRAPER_L3,
		fautive: V8,
		optsFautive: { infinitif: 'attraper', sujetNomPropre: true, genre: 'm' },
	},
	{
		garde: 'critère 21 : « en » en leçon 3',
		lecon: 'pronom',
		valide: V8,
		opts: ATTRAPER_L3,
		fautive: '[S Léa] [V attrape] [COD le ballon] [CC en hiver].',
	},
	// Garde non isolable : une négation laisse forcément des mots hors constituant, ou les
	// range dans un groupe qui n'en est pas un. On exige seulement que la phrase soit refusée.
	{
		garde: 'leçon 3 : négation',
		lecon: 'pronom',
		valide: V8,
		opts: ATTRAPER_L3,
		fautive: '[S Léa] ne [V attrape] pas [COD le ballon].',
	},
	// --- Critère 17 et surcharges ---
	{
		garde: 'critère 17 : forme de verbe d’état dans la phrase',
		lecon: 'objet-cc',
		valide: '[S Léa] [V caresse] [COD le chat roux].',
		opts: LEA,
		fautive: '[S Léa] [V caresse] [COD le chat qui est roux].',
	},
	{
		garde: 'surcharge sur un groupe inexistant',
		lecon: 'objet-cc',
		valide: V1,
		opts: { ...LEA, surcharges: { 'son lapin': { deplacee: 'Son lapin Léa caresse.' } } },
		fautive: V1,
		optsFautive: { ...LEA, surcharges: { 'son chat': { deplacee: 'Son chat Léa caresse.' } } },
	},
	{
		garde: 'suppression surchargée sur un objet',
		lecon: 'objet-cc',
		valide: V3,
		opts: { ...HUGO, surcharges: { 'ce matin': { supprimee: 'Hugo répare son vélo.' } } },
		fautive: V3,
		optsFautive: { ...HUGO, surcharges: { 'son vélo': { supprimee: 'Hugo répare.' } } },
	},
];

describe('#757 — gardes de construction de `entree` (contrat §2)', () => {
	it('inventaire : chaque famille de garde du contrat a son cas', () => {
		expect(GARDES.length).toBeGreaterThanOrEqual(40);
	});

	for (const c of GARDES) {
		it(`${c.garde} : la jumelle passe, la fautive lève`, () => {
			expect(
				() => entree(c.lecon, c.valide, c.opts),
				`jumelle refusée : ${c.valide}`,
			).not.toThrow();
			expect(
				() => entree(c.leconFautive ?? c.lecon, c.fautive, c.optsFautive ?? c.opts),
				`acceptée : ${c.fautive}`,
			).toThrow();
		});
	}

	it('critère 12 : l’exemple de l’issue se construit en leçon 3 (objet d’un seul mot permis)', () => {
		expect(() =>
			entree('pronom', '[S Léa] [V regarde] [COD Paul].', {
				infinitif: 'regarder',
				sujetNomPropre: true,
				genre: 'm',
				nombre: 's',
			}),
		).not.toThrow();
	});

	it('analyse : texte propre, tokens, indices et positions de l’exemple du contrat', () => {
		const e = entree('objet-cc', V1, LEA);
		expect(e.texte).toBe('Chaque soir, Léa caresse son lapin.');
		expect(e.tokens).toEqual(['Chaque', 'soir', ',', 'Léa', 'caresse', 'son', 'lapin', '.']);
		expect(e.sujet).toEqual([3]);
		expect(e.verbe).toEqual([4]);
		expect(e.infinitif).toBe('caresser');
		expect(e.sujetNomPropre).toBe(true);
		const g = [...e.groupes].sort((a, b) => a.indices[0] - b.indices[0]);
		expect(g.map((x) => [x.fonction, x.indices, x.position])).toEqual([
			['cc', [0, 1], 'debut'],
			['cod', [5, 6], 'fin'],
		]);
	});
});
