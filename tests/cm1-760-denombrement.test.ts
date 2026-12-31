/* ============================================================
   « Problèmes : compter et trouver le mieux » (#760) : leçon CM1 de dénombrement et
   d'optimisation, sur le runner de problèmes.

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources, par ordre
   de priorité : textes et arbitrages validés par le pedagogue-primaire le 31/12/2026,
   critères gelés de l'issue (9, 10, 11, 17 et le tronc commun 1, 3), bornes du matériau du
   pédagogue (§ 7), contrat technique (seuls les NOMS, les SIGNATURES et la stratégie de
   test de son § 4 sont repris).

   Rien n'est recalculé par les fonctions du module. Chaque problème est RELU sur son
   énoncé affiché (`lireProbleme`, témoins dans `cm1-760-lecteurs.test.ts`), et sa réponse
   est recalculée par un oracle indépendant : énumération des associations, programmation
   dynamique pour les pièces (aucun glouton), recherche exhaustive pour les boîtes.
   L'explication attendue est celle des textes validés.

   Hors de ce fichier : le journal de l'encadrant (critère 2) et le rendu imprimé (e2e) ;
   l'exception du gate `euros-reveles` (une réponse « pièces et billets » est un NOMBRE
   d'objets, pas un montant), dans ce gate lui-même.
   ============================================================ */
import { beforeEach, describe, it, expect } from 'vitest';
import {
	TOTAUX_BOITES,
	VALEURS_EUROS,
	estAdmissibleDenombrement,
	exerciceDenombrement,
	minBoites,
	minPiecesBillets,
	planSerieDenombrement,
	reponseDenombrement,
	tirerProblemeDenombrement,
	tirerSerieDenombrement,
} from '../src/data/maths/denombrement';
import type { ProblemeDenombrement } from '../src/data/maths/denombrement';
import {
	estEligibleSprintHorsNiveau,
	genLessonItem,
	getLessonById,
	getLessonsByCategory,
	getLessonsBySubject,
	isLegacyMathLesson,
	isProblemeLesson,
} from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { genItems } from '../src/core/build';
import { etayagePour } from '../src/core/etayage';
import type { EtayageContenu } from '../src/core/etayage';
import { consignePourNiveau } from '../src/core/exercise';
import type { Exercise } from '../src/core/exercise';
import { checkItemAnswer } from '../src/core/items';
import { ordreLecons } from '../src/core/ordre';
import { questionDeRevision } from '../src/core/revision-question';
import type { QuestionRevision } from '../src/core/revision-question';
import { initProfiles, touchActiveProfile } from '../src/core/profiles';
import { setOnDataWrite } from '../src/core/storage';
import { commKey, randFloat, withSeed } from '../src/core/utils';
import { genQuestionsProbleme } from '../src/ui/lecon-probleme';
import {
	CONSIGNE_DENOMBREMENT,
	DOMAINE_BOITES,
	MOINS,
	VALEURS,
	boitesOptimales,
	ecartsBornes,
	ecartsProbleme,
	groupeDe,
	lireProbleme,
	message,
	methodeBoites,
	minPiecesDP,
	norm,
	regleDivisePar6Plus1,
	reponseAttendue,
} from './cm1-760-lecteurs';
import type { ExProbleme, FamilleLue, GroupeLu, HabillageLu, ProblemeLu } from './cm1-760-lecteurs';

const ID = 'math-prob-denombrement';

/* `genQuestionsProbleme` lit le niveau de la leçon par le profil actif. */
beforeEach(() => {
	localStorage.clear();
	setOnDataWrite(touchActiveProfile);
	initProfiles();
});

/* ---------- Tirages ---------- */

/** PRNG déterministe local (mulberry32) : le générateur `r` injecté des tests. */
function prng(graine: number): () => number {
	let a = graine >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
/** `r` constants : bornes de [0, 1) et milieu. Le tirage doit terminer et rester valide. */
const R_CONSTANTS: [string, () => number][] = [
	['0', () => 0],
	['0,5', () => 0.5],
	['1 - ε', () => 1 - Number.EPSILON],
];

function lecon(): LessonDef {
	const l = getLessonById(ID);
	if (!l) throw new Error(`leçon ${ID} absente du catalogue`);
	return l;
}
function enProbleme(ex: Exercise): ExProbleme {
	if (ex.type !== 'probleme') throw new Error(`format « ${ex.type} », problème attendu`);
	return ex;
}
/** Le problème relu sur ce qui est AFFICHÉ (énoncé et unique sous-question). */
const lu = (ex: { enonce: string; etapes: { question: string }[] }): ProblemeLu =>
	lireProbleme(norm(ex.enonce), norm(ex.etapes[0]?.question ?? ''));
const serie = (n: number, r: () => number): ExProbleme[] =>
	tirerSerieDenombrement(n, r).map((p) => enProbleme(exerciceDenombrement(p)));
const premiers = (ecarts: string[], n = 8): string[] => ecarts.slice(0, n);

/** Un problème du module, vu par le lecteur (mêmes champs, aucune règle reprise). */
const versLu = (p: ProblemeDenombrement): ProblemeLu =>
	p.famille === 'pieces'
		? { famille: 'pieces', somme: p.somme }
		: p.famille === 'boites'
			? { famille: 'boites', total: p.total }
			: { famille: p.famille, habillage: p.habillage, a: p.a, b: p.b };

/** Tous les problèmes candidats, admissibles ou non, largement au-delà des bornes. */
function candidats(): ProblemeDenombrement[] {
	const out: ProblemeDenombrement[] = [];
	for (const famille of ['simple', 'interdit', 'limite'] as const)
		for (const habillage of ['tenues', 'menus', 'glaces'] as const)
			for (let a = 1; a <= 7; a++)
				for (let b = 1; b <= 7; b++) out.push({ famille, habillage, a, b });
	for (let somme = 1; somme <= 60; somme++) out.push({ famille: 'pieces', somme });
	for (let total = 0; total <= 40; total++) out.push({ famille: 'boites', total });
	return out;
}
const decrire = (p: ProblemeLu): string =>
	p.famille === 'pieces'
		? `pièces ${p.somme} €`
		: p.famille === 'boites'
			? `boîtes ${p.total}`
			: `${p.famille} ${p.habillage} ${p.a} × ${p.b}`;

/* ---------- Étayages validés (31/12) ---------- */

type CleEtayage = HabillageLu | 'pieces' | 'boites';
const TITRE_ASSOC = 'Compter toutes les associations';
const REGLE_ASSOC =
	"Pour compter toutes les possibilités, écris-les dans l'ordre : n'en oublie aucune et n'écris pas deux fois la même.";
const ETAPE3_ASSOC = "Barre ce qui n'est pas permis, s'il y en a, puis compte.";
const ETAYAGES: Record<CleEtayage, Required<Pick<EtayageContenu, 'titre' | 'regle' | 'etapes'>>> = {
	tenues: {
		titre: TITRE_ASSOC,
		regle: REGLE_ASSOC,
		etapes: [
			'Prends le premier haut et écris-le avec chaque bas.',
			'Fais pareil avec les autres hauts, un par un.',
			ETAPE3_ASSOC,
		],
	},
	menus: {
		titre: TITRE_ASSOC,
		regle: REGLE_ASSOC,
		etapes: [
			'Prends la première entrée et écris-la avec chaque dessert.',
			'Fais pareil avec les autres entrées, une par une.',
			ETAPE3_ASSOC,
		],
	},
	glaces: {
		titre: TITRE_ASSOC,
		regle: REGLE_ASSOC,
		etapes: [
			'Prends le premier parfum et écris-le avec chaque cornet.',
			'Fais pareil avec les autres parfums, un par un.',
			ETAPE3_ASSOC,
		],
	},
	pieces: {
		titre: 'Payer avec le moins de pièces et de billets',
		regle:
			"Pour utiliser le moins de pièces et de billets, prends d'abord ceux qui valent le plus.",
		etapes: [
			'Prends le billet ou la pièce qui vaut le plus, sans dépasser la somme.',
			'Regarde combien il reste à payer.',
			"Recommence jusqu'à 0, puis compte les billets et les pièces.",
		],
	},
	boites: {
		titre: 'Ranger avec le moins de boîtes',
		regle:
			'Pour utiliser le moins de boîtes, remplis le plus possible de grandes boîtes. Toutes les boîtes doivent être pleines.',
		etapes: [
			'Essaie avec le plus possible de grandes boîtes.',
			'Si le reste ne remplit pas exactement des petites boîtes, enlève une grande boîte.',
			'Compte toutes les boîtes, les grandes et les petites.',
		],
	},
};
const cleEtayageDe = (p: ProblemeLu): CleEtayage =>
	p.famille === 'pieces' || p.famille === 'boites' ? p.famille : p.habillage;
/** Le contenu tel que l'enfant le lit (espaces normalisés), sans exemple canonique : un
 *  problème ne se ramène pas à un exemple, c'est le sien que le runner déroule. */
const contenuLu = (c: EtayageContenu | undefined): unknown =>
	c && {
		titre: c.titre,
		regle: norm(c.regle ?? ''),
		etapes: (c.etapes ?? []).map(norm),
		exemple: c.exemple,
	};
const contenuAttendu = (cle: CleEtayage): unknown => ({ ...ETAYAGES[cle], exemple: undefined });

/** L'étayage qui s'ouvre sur CE problème (après un problème raté, et en révision). */
const etayageDuProbleme = (ex: ExProbleme): unknown =>
	contenuLu(etayagePour(lecon(), 'cm1', undefined, ex.familleEtayage));

/* ---------- Bilan d'une série ---------- */

interface Bilan {
	ecarts: string[];
	groupes: Record<GroupeLu, number>;
	familles: Record<FamilleLue, number>;
	habillages: Set<HabillageLu>;
	/** Critère 10 : associations où multiplier les deux nombres de l'énoncé est faux. */
	multiplierFaux: number;
}

/** Tenues : le pronom de la contrainte et celui de la question désignent la même personne. */
function ecartsPronom(ex: ExProbleme): string[] {
	const question = /peut-(elle|il) faire/.exec(norm(ex.etapes[0]?.question ?? ''))?.[1];
	const contrainte = /(?:^|\. )(Elle|Il) refuse/.exec(norm(ex.enonce))?.[1]?.toLowerCase();
	return question && contrainte && question !== contrainte
		? [`« ${contrainte} » dans l'énoncé, « ${question} » dans la question : « ${norm(ex.enonce)} »`]
		: [];
}

function bilanSerie(exs: ExProbleme[]): Bilan {
	const b: Bilan = {
		ecarts: [],
		groupes: { simple: 0, contrainte: 0, optimisation: 0 },
		familles: { simple: 0, interdit: 0, limite: 0, pieces: 0, boites: 0 },
		habillages: new Set(),
		multiplierFaux: 0,
	};
	const enonces = new Set<string>();
	for (const ex of exs) {
		b.ecarts.push(...ecartsProbleme(ex), ...ecartsPronom(ex));
		const cle = commKey(ex.enonce);
		if (cle !== ex.enonce) b.ecarts.push(`énoncé réduit par commKey à « ${cle} »`);
		if (enonces.has(cle))
			b.ecarts.push(`énoncé en double (le runner le sauterait) : « ${norm(ex.enonce)} »`);
		enonces.add(cle);
		let p: ProblemeLu;
		try {
			p = lu(ex);
		} catch {
			continue; // déjà compté par ecartsProbleme
		}
		b.groupes[groupeDe(p)]++;
		b.familles[p.famille]++;
		if (p.famille === 'simple' || p.famille === 'interdit' || p.famille === 'limite') {
			b.habillages.add(p.habillage);
			if (p.a * p.b !== ex.etapes[0]?.answer) b.multiplierFaux++;
		}
	}
	return b;
}
/* L'étayage de chaque problème est vérifié à part (tirages isolés, témoins, runner) : une
   série fausse et un étayage faux sont deux défauts distincts, chacun a son test. */

/* ============================================================
   Critère 1 : au catalogue CM1, « Résolution de problèmes »
   ============================================================ */

describe('critère 1 : la leçon au catalogue CM1, catégorie problèmes', () => {
	it('critère 1 : « Problèmes : compter et trouver le mieux », maths, math-problemes, CM1 seul, sans rubrique', () => {
		const l = lecon();
		expect(l.label).toBe('Problèmes : compter et trouver le mieux');
		expect(l.subject).toBe('math');
		expect(l.category).toBe('math-problemes');
		expect(l.levels).toEqual(['cm1']);
		expect(l.exerciseType.levels).toEqual(['cm1']);
		expect(l.rubrique).toBeUndefined();
		expect(isLegacyMathLesson(l)).toBe(false);
		expect(getLessonsByCategory('math-problemes', 'cm1').map((x) => x.id)).toContain(ID);
		expect(getLessonsBySubject('math', 'ce2').map((x) => x.id)).not.toContain(ID);
	});

	it('format : runner de problèmes, sans mode ; hors du sprint par ce format', () => {
		const l = lecon();
		expect(isProblemeLesson(l)).toBe(true);
		expect(l.exerciseType.modes ?? []).toEqual([]);
		expect(estEligibleSprintHorsNiveau(l)).toBe(false);
	});

	it('ordre CM1 : dernière leçon de problèmes, juste après math-prob-proportion-resoudre ; absente du CE2', () => {
		const ordre = ordreLecons('math', 'cm1');
		const i = ordre.indexOf(ID);
		expect(i, 'absente de l’ordre CM1').toBeGreaterThan(0);
		expect(ordre[i - 1]).toBe('math-prob-proportion-resoudre');
		const categorie = getLessonsByCategory('math-problemes', 'cm1').map((x) => x.id);
		expect(categorie[categorie.length - 1]).toBe(ID);
		expect(ordreLecons('math', 'ce2')).not.toContain(ID);
	});

	it('consigne validée : « Résous le problème. Tu peux faire une liste sur ton brouillon. »', () => {
		expect(norm(consignePourNiveau(lecon().exerciseType, 'cm1') ?? '')).toBe(CONSIGNE_DENOMBREMENT);
	});
});

/* ============================================================
   Textes validés, sur des problèmes construits à la main
   ============================================================ */

/** [problème, réponse, explication validée recopiée telle quelle]. */
const TEMOINS: [ProblemeDenombrement, number, string][] = [
	[
		{ famille: 'simple', habillage: 'tenues', a: 3, b: 2 },
		6,
		'Chacun des 3 hauts va avec 2 bas : 2 + 2 + 2 = 6 tenues.',
	],
	// Correction B1 : plus d'interdit 3 et 2 (3 + 2 = 5 tombait juste) ; mêmes textes.
	[
		{ famille: 'interdit', habillage: 'tenues', a: 3, b: 3 },
		8,
		`On peut former 9 tenues, mais une est interdite : 9 ${MOINS} 1 = 8.`,
	],
	[
		{ famille: 'limite', habillage: 'tenues', a: 3, b: 3 },
		7,
		'Le haut rouge donne 1 tenue. Les 2 autres hauts en donnent 3 chacun : 1 + 3 + 3 = 7.',
	],
	[
		{ famille: 'limite', habillage: 'tenues', a: 2, b: 3 },
		4,
		"Le haut rouge donne 1 tenue. L'autre haut en donne 3 : 1 + 3 = 4.",
	],
	[
		{ famille: 'simple', habillage: 'menus', a: 4, b: 3 },
		12,
		'Chacune des 4 entrées va avec 3 desserts : 3 + 3 + 3 + 3 = 12 menus.',
	],
	[
		{ famille: 'interdit', habillage: 'menus', a: 4, b: 3 },
		11,
		`On peut former 12 menus, mais un est interdit : 12 ${MOINS} 1 = 11.`,
	],
	[
		{ famille: 'limite', habillage: 'menus', a: 3, b: 3 },
		7,
		'La salade donne 1 menu. Les 2 autres entrées en donnent 3 chacune : 1 + 3 + 3 = 7.',
	],
	[
		{ famille: 'limite', habillage: 'menus', a: 2, b: 3 },
		4,
		"La salade donne 1 menu. L'autre entrée en donne 3 : 1 + 3 = 4.",
	],
	[
		{ famille: 'simple', habillage: 'glaces', a: 5, b: 2 },
		10,
		'Chacun des 5 parfums va avec 2 cornets : 2 + 2 + 2 + 2 + 2 = 10 glaces.',
	],
	[
		{ famille: 'interdit', habillage: 'glaces', a: 4, b: 2 },
		7,
		`On peut former 8 glaces, mais une est interdite : 8 ${MOINS} 1 = 7.`,
	],
	[
		{ famille: 'limite', habillage: 'glaces', a: 3, b: 3 },
		7,
		'Le citron donne 1 glace. Les 2 autres parfums en donnent 3 chacun : 1 + 3 + 3 = 7.',
	],
	[
		{ famille: 'limite', habillage: 'glaces', a: 2, b: 3 },
		4,
		"Le citron donne 1 glace. L'autre parfum en donne 3 : 1 + 3 = 4.",
	],
	[{ famille: 'pieces', somme: 7 }, 2, '7 € = 5 € + 2 € : 1 billet et 1 pièce, donc 2.'],
	// Correction B3 : un seul type, « il faut 2 billets. ».
	[{ famille: 'pieces', somme: 30 }, 2, '30 € = 20 € + 10 € : il faut 2 billets.'],
	[{ famille: 'pieces', somme: 45 }, 3, '45 € = 20 € + 20 € + 5 € : il faut 3 billets.'],
	[
		{ famille: 'pieces', somme: 49 },
		5,
		'49 € = 20 € + 20 € + 5 € + 2 € + 2 € : 3 billets et 2 pièces, donc 5.',
	],
	[{ famille: 'boites', total: 22 }, 4, '6 + 6 + 6 + 4 = 22 : il faut 4 boîtes.'],
	[{ famille: 'boites', total: 10 }, 2, '6 + 4 = 10 : il faut 2 boîtes.'],
	// Correction B2 : une seule taille. Explication sur le modèle validé des boîtes (le
	// fichier de corrections ne la cite pas).
	[{ famille: 'boites', total: 18 }, 3, '6 + 6 + 6 = 18 : il faut 3 boîtes.'],
	[{ famille: 'boites', total: 24 }, 4, '6 + 6 + 6 + 6 = 24 : il faut 4 boîtes.'],
];

describe('textes validés : énoncé, question, réponse et explication', () => {
	it.each(TEMOINS.map(([p, n, x]) => [decrire(versLu(p)), p, n, x] as const))(
		'%s : énoncé relu, une sous-question sans calcul ni unité, réponse et explication validées',
		(_nom, p, reponse, explication) => {
			const ex = enProbleme(exerciceDenombrement(p));
			expect(ecartsProbleme(ex)).toEqual([]);
			expect(lu(ex)).toEqual(versLu(p));
			expect(ex.etapes).toHaveLength(1);
			expect(ex.etapes[0].answer).toBe(reponse);
			expect(ex.etapes[0].calcul).toBeUndefined();
			expect(ex.etapes[0].unite).toBeUndefined();
			expect(norm(ex.explication ?? '')).toBe(explication);
			expect(reponseDenombrement(p)).toBe(reponse);
		},
	);

	it('énoncés validés des tenues, des menus, des glaces, des pièces et des boîtes', () => {
		const tenues = enProbleme(
			exerciceDenombrement({ famille: 'simple', habillage: 'tenues', a: 3, b: 2 }),
		);
		expect(norm(tenues.enonce)).toMatch(
			/^[A-ZÀ-Ý][a-zà-ÿ]+ a 3 hauts différents et 2 bas différents\. Une tenue, c'est un haut et un bas\.$/,
		);
		expect(norm(tenues.etapes[0].question)).toMatch(
			/^Combien de tenues différentes peut-(elle|il) faire \?$/,
		);
		const limite = enProbleme(
			exerciceDenombrement({ famille: 'limite', habillage: 'tenues', a: 3, b: 3 }),
		);
		expect(norm(limite.enonce)).toMatch(/ Le haut rouge va seulement avec le bas noir\.$/);
		expect(norm(limite.enonce)).not.toMatch(/jupe/);
		const menus = enProbleme(
			exerciceDenombrement({ famille: 'interdit', habillage: 'menus', a: 4, b: 3 }),
		);
		expect(norm(menus.enonce)).toBe(
			"À la cantine, il y a 4 entrées différentes et 3 desserts différents. Un menu, c'est une entrée et un dessert. On ne peut pas prendre la salade avec la tarte.",
		);
		expect(norm(menus.etapes[0].question)).toBe('Combien de menus différents peut-on composer ?');
		const glaces = enProbleme(
			exerciceDenombrement({ famille: 'limite', habillage: 'glaces', a: 5, b: 2 }),
		);
		expect(norm(glaces.enonce)).toBe(
			"Le glacier propose 5 parfums différents et 2 cornets différents. Une glace, c'est un parfum dans un cornet. Le citron va seulement dans le cornet nature.",
		);
		expect(norm(glaces.etapes[0].question)).toBe('Combien de glaces différentes peut-on choisir ?');
		const pieces = enProbleme(exerciceDenombrement({ famille: 'pieces', somme: 7 }));
		expect(norm(pieces.enonce)).toBe(
			'Tu veux payer 7 € exactement avec des pièces de 1 € et de 2 €, et des billets de 5 €, de 10 € et de 20 €. Tu en as autant que tu veux.',
		);
		expect(norm(pieces.etapes[0].question)).toBe(
			'Combien de pièces et de billets te faut-il au minimum ?',
		);
		const boites = enProbleme(exerciceDenombrement({ famille: 'boites', total: 22 }));
		expect(norm(boites.enonce)).toBe(
			'On range 22 œufs dans des boîtes de 6 et des boîtes de 4. Toutes les boîtes utilisées doivent être pleines.',
		);
		expect(norm(boites.etapes[0].question)).toBe('Combien de boîtes faut-il au minimum ?');
	});

	it('la synthèse vocale lit l’énoncé et la question', () => {
		for (const [p] of TEMOINS) {
			const ex = enProbleme(exerciceDenombrement(p));
			expect(norm(ex.parle)).toContain(norm(ex.enonce));
			expect(norm(ex.parle)).toContain(norm(ex.etapes[0].question));
		}
	});

	it('exerciceDenombrement est pur : même problème, même exercice, quel que soit l’aléa global', () => {
		for (const [p] of TEMOINS) {
			const a = withSeed(1, () => JSON.stringify(exerciceDenombrement(p)));
			const b = withSeed(2, () => JSON.stringify(exerciceDenombrement(p)));
			expect(b, decrire(versLu(p))).toBe(a);
		}
	});
});

/* ============================================================
   Bornes (critère 9, matériau § 7, textes validés)
   ============================================================ */

describe('bornes : estAdmissibleDenombrement, recalculées par le test', () => {
	it('aucun problème admis hors des bornes (2 à 6 par catégorie, au plus 30 cas, glaces à 2 ou 3 cornets, réponse ≠ a + b, pièces 6 à 49 € en 2 à 5, boîtes du domaine)', () => {
		const ecarts = candidats()
			.filter((p) => estAdmissibleDenombrement(p))
			.flatMap((p) => ecartsBornes(versLu(p)).map((x) => `${decrire(versLu(p))} admis : ${x}`));
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('tout problème dans les bornes est admis (la variété promise est tirable)', () => {
		const refuses = candidats()
			.filter((p) => ecartsBornes(versLu(p)).length === 0 && !estAdmissibleDenombrement(p))
			.map((p) => decrire(versLu(p)));
		expect(premiers(refuses), `${refuses.length} refusé(s) à tort`).toEqual([]);
	});

	it('témoins : admis et refusés nommés par le pédagogue', () => {
		const admis: ProblemeDenombrement[] = [
			{ famille: 'simple', habillage: 'tenues', a: 3, b: 2 },
			{ famille: 'simple', habillage: 'menus', a: 6, b: 4 },
			{ famille: 'interdit', habillage: 'tenues', a: 3, b: 3 },
			{ famille: 'interdit', habillage: 'menus', a: 2, b: 4 },
			{ famille: 'limite', habillage: 'tenues', a: 3, b: 3 },
			{ famille: 'limite', habillage: 'tenues', a: 2, b: 3 },
			{ famille: 'limite', habillage: 'menus', a: 4, b: 6 },
			{ famille: 'simple', habillage: 'glaces', a: 6, b: 3 },
			{ famille: 'pieces', somme: 7 },
			{ famille: 'pieces', somme: 49 },
			{ famille: 'boites', total: 22 },
			{ famille: 'boites', total: 18 },
			{ famille: 'boites', total: 24 },
		];
		const refuses: [ProblemeDenombrement, string][] = [
			[
				{ famille: 'simple', habillage: 'tenues', a: 2, b: 2 },
				'2 + 2 = 2 × 2 : additionner suffirait',
			],
			[
				{ famille: 'interdit', habillage: 'tenues', a: 3, b: 2 },
				'3 + 2 = 3 × 2 − 1 : additionner suffirait (B1)',
			],
			[
				{ famille: 'interdit', habillage: 'menus', a: 2, b: 3 },
				'2 + 3 = 2 × 3 − 1 : additionner suffirait (B1)',
			],
			[
				{ famille: 'limite', habillage: 'glaces', a: 3, b: 2 },
				'3 + 2 = 2 × 2 + 1 : additionner suffirait (B1)',
			],
			[{ famille: 'simple', habillage: 'tenues', a: 5, b: 6 }, 'résultat 30 > 24'],
			[{ famille: 'interdit', habillage: 'menus', a: 5, b: 5 }, 'résultat 24 > 20'],
			[{ famille: 'limite', habillage: 'tenues', a: 6, b: 4 }, 'résultat 21 > 20'],
			[{ famille: 'simple', habillage: 'glaces', a: 4, b: 4 }, '4 cornets'],
			[{ famille: 'simple', habillage: 'tenues', a: 7, b: 2 }, '7 hauts'],
			[{ famille: 'simple', habillage: 'tenues', a: 1, b: 5 }, '1 seul haut'],
			[{ famille: 'pieces', somme: 10 }, '1 seul billet'],
			[{ famille: 'pieces', somme: 20 }, '1 seul billet'],
			[{ famille: 'pieces', somme: 5 }, 'moins de 6 €'],
			[{ famille: 'pieces', somme: 50 }, 'plus de 49 €'],
			[{ famille: 'boites', total: 12 }, 'deux grandes boîtes suffisent (seuls 18 et 24 ajoutés)'],
			[{ famille: 'boites', total: 30 }, 'cinq grandes boîtes suffisent (seuls 18 et 24 ajoutés)'],
			[{ famille: 'boites', total: 32 }, 'plus de 30 œufs'],
			[{ famille: 'boites', total: 11 }, 'impair : aucune solution'],
		];
		for (const p of admis) expect(estAdmissibleDenombrement(p), decrire(versLu(p))).toBe(true);
		for (const [p, raison] of refuses)
			expect(estAdmissibleDenombrement(p), `${decrire(versLu(p))} : ${raison}`).toBe(false);
	});

	it('chaque problème admissible se rend en texte validé, avec la bonne réponse et la bonne explication', () => {
		const ecarts: string[] = [];
		for (const p of candidats().filter((q) => estAdmissibleDenombrement(q))) {
			try {
				const ex = enProbleme(exerciceDenombrement(p));
				ecarts.push(...ecartsProbleme(ex), ...ecartsPronom(ex));
				const relu = lu(ex);
				if (JSON.stringify(relu) !== JSON.stringify(versLu(p)))
					ecarts.push(`${decrire(versLu(p))} relu comme ${decrire(relu)}`);
			} catch (err) {
				ecarts.push(`${decrire(versLu(p))} : ${message(err)}`);
			}
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('reponseDenombrement : la réponse de l’oracle pour tout problème admissible', () => {
		const ecarts = candidats()
			.filter((p) => estAdmissibleDenombrement(p))
			.filter((p) => reponseDenombrement(p) !== reponseAttendue(versLu(p)))
			.map(
				(p) =>
					`${decrire(versLu(p))} : ${reponseDenombrement(p)}, ${reponseAttendue(versLu(p))} attendu`,
			);
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Critère 11 : optimisation (pièces, boîtes)
   ============================================================ */

describe('critère 11 : le minimum, recalculé sans glouton', () => {
	it('pièces de 1 € et 2 €, billets de 5 €, 10 € et 20 €', () => {
		expect([...VALEURS_EUROS]).toEqual(VALEURS);
	});

	it('minPiecesBillets : une décomposition exacte, décroissante, aussi courte que le minimum (programmation dynamique), de 1 à 99 €', () => {
		const ecarts: string[] = [];
		for (let s = 1; s <= 99; s++) {
			const d = minPiecesBillets(s);
			if (d.reduce((x, v) => x + v, 0) !== s) ecarts.push(`${s} € : ${d.join(' + ')}`);
			if (d.some((v) => !VALEURS.includes(v)))
				ecarts.push(`${s} € : valeur hors du choix, ${d.join(' + ')}`);
			if (d.some((v, i) => i > 0 && v > d[i - 1]))
				ecarts.push(`${s} € : pas décroissante, ${d.join(' + ')}`);
			if (d.length !== minPiecesDP(s))
				ecarts.push(`${s} € : ${d.length} au lieu de ${minPiecesDP(s)}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('minBoites : une solution optimale en boîtes pleines de 6 et de 4 (recherche exhaustive), null si aucune, de 0 à 40 œufs', () => {
		const ecarts: string[] = [];
		for (let t = 0; t <= 40; t++) {
			const m = minBoites(t);
			const opt = boitesOptimales(t);
			if (!opt.length) {
				if (m !== null) ecarts.push(`${t} œufs : ${JSON.stringify(m)} au lieu de null`);
				continue;
			}
			if (!m || !opt.some((s) => s.grandes === m.grandes && s.petites === m.petites))
				ecarts.push(`${t} œufs : ${JSON.stringify(m)}, optimum ${JSON.stringify(opt)}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('TOTAUX_BOITES : les totaux à deux tailles, plus 18 et 24 (correction B2)', () => {
		expect([...TOTAUX_BOITES]).toEqual(expect.arrayContaining([18, 24]));
		expect([...TOTAUX_BOITES].sort((a, b) => a - b)).toEqual(DOMAINE_BOITES);
	});

	it('B2 : « diviser par 6 puis ajouter 1 » se trompe sur au moins un total de la banque', () => {
		const dementis = [...TOTAUX_BOITES].filter(
			(t) => regleDivisePar6Plus1(t) !== minBoitesOracle(t),
		);
		expect(dementis, 'la règle tombe juste sur toute la banque').not.toEqual([]);
	});
});

/** Le nombre minimal de boîtes, par recherche exhaustive. */
const minBoitesOracle = (t: number): number => {
	const [s] = boitesOptimales(t);
	return s ? s.grandes + s.petites : NaN;
};

/* ============================================================
   Corrections B1 et B3 (fichier de corrections du 31/12)
   ============================================================ */

describe('corrections B1 et B3', () => {
	it('B1 : pour tout problème d’association admissible, la réponse diffère de a + b (additionner ne réussit jamais)', () => {
		const fautes = candidats()
			.filter((p) => estAdmissibleDenombrement(p))
			.flatMap((p) =>
				p.famille === 'simple' || p.famille === 'interdit' || p.famille === 'limite'
					? reponseDenombrement(p) === p.a + p.b
						? [`${decrire(versLu(p))} : ${p.a} + ${p.b} = ${reponseDenombrement(p)}`]
						: []
					: [],
			);
		expect(fautes).toEqual([]);
	});

	it('B1 : ni dans les tirages isolés ni dans les séries, une association dont la réponse vaut a + b', () => {
		const exs = [...isoles(), ...parCatalogue()];
		for (let g = 1; g <= 50; g++) exs.push(...serie(10, prng(8800 + g)));
		const fautes = relus(exs).flatMap((p) =>
			'habillage' in p && reponseAttendue(p) === p.a + p.b ? [decrire(p)] : [],
		);
		expect(premiers(fautes), `${fautes.length} problème(s)`).toEqual([]);
	});

	it('B3 : aucune explication ne contient « N billets, donc N » ni « N pièces, donc N »', () => {
		const explications = new Set<string>();
		for (const p of candidats().filter((q) => estAdmissibleDenombrement(q)))
			explications.add(norm(enProbleme(exerciceDenombrement(p)).explication ?? ''));
		for (const ex of [...isoles(), ...parCatalogue()]) explications.add(norm(ex.explication ?? ''));
		const fautes = [...explications].filter((x) =>
			/(?:^|[^\d])(\d+) (?:billets?|pièces?), donc \1\./.test(x),
		);
		expect(premiers(fautes), `${fautes.length} explication(s)`).toEqual([]);
	});

	it('B3 : le motif cherché voit bien la faute, et laisse passer les deux types', () => {
		const motif = /(?:^|[^\d])(\d+) (?:billets?|pièces?), donc \1\./;
		expect(motif.test('30 € = 20 € + 10 € : 2 billets, donc 2.')).toBe(true);
		expect(motif.test('4 € = 2 € + 2 € : 2 pièces, donc 2.')).toBe(true);
		expect(motif.test('30 € = 20 € + 10 € : il faut 2 billets.')).toBe(false);
		expect(motif.test('7 € = 5 € + 2 € : 1 billet et 1 pièce, donc 2.')).toBe(false);
		expect(
			motif.test('49 € = 20 € + 20 € + 5 € + 2 € + 2 € : 3 billets et 2 pièces, donc 5.'),
		).toBe(false);
	});
});

/* ============================================================
   C5 : la révision recopie la famille d'étayage
   ============================================================ */

/** La méthode d'un problème, reconnue à son seul sujet : C5 ne doit pas dépendre du mot à
 *  mot des énoncés (B4 change celui des pièces), que `lireProbleme` vérifie ailleurs. */
function methodeDeLEnonce(enonce: string): CleEtayage | undefined {
	const e = norm(enonce);
	if (e.startsWith('Tu veux payer ')) return 'pieces';
	if (e.startsWith('On range ') && e.includes(' œufs ')) return 'boites';
	if (/ \d+ hauts différents /.test(e)) return 'tenues';
	if (/ \d+ entrées différentes /.test(e)) return 'menus';
	if (/ \d+ parfums différents /.test(e)) return 'glaces';
	return undefined;
}

/** Écarts d'une question de révision à la famille d'étayage attendue pour son problème. */
function ecartsRevision(q: QuestionRevision | null): string[] {
	if (q?.kind !== 'probleme') return [`question de révision « ${q?.kind ?? 'null'} »`];
	const cle = methodeDeLEnonce(q.enonce);
	if (!cle) return [`méthode non reconnue : « ${norm(q.enonce)} »`];
	// Les tenues n'ont pas de famille : elles ouvrent l'entrée générale de la leçon.
	if (cle === 'tenues')
		return 'familleEtayage' in q
			? [`tenues : familleEtayage « ${String(q.familleEtayage)} » (clé à omettre)`]
			: [];
	if (q.familleEtayage !== cle)
		return [`${cle} : familleEtayage « ${String(q.familleEtayage)} », « ${cle} » attendu`];
	const ouvert = contenuLu(etayagePour(lecon(), 'cm1', undefined, q.familleEtayage));
	return JSON.stringify(ouvert) === JSON.stringify(contenuAttendu(cle))
		? []
		: [`${cle} : l'étayage ouvert n'est pas le sien`];
}

describe('C5 : questionDeRevision recopie familleEtayage (menus, glaces, pièces, boîtes), l’omet pour les tenues', () => {
	it('300 graines : chaque question de révision porte la famille de son problème, et les cinq méthodes sortent', () => {
		const ecarts: string[] = [];
		const vues = new Set<string>();
		for (let g = 1; g <= 300; g++) {
			const q = withSeed(g, () => questionDeRevision(lecon(), 'cm1'));
			ecarts.push(...ecartsRevision(q).map((x) => `graine ${g} : ${x}`));
			const cle = q?.kind === 'probleme' ? methodeDeLEnonce(q.enonce) : undefined;
			if (cle) vues.add(cle);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		expect([...vues].sort()).toEqual(['boites', 'glaces', 'menus', 'pieces', 'tenues']);
	});

	it('le contrôle voit les deux défauts possibles : famille perdue, ou clé posée sur des tenues', () => {
		const tenues = enProbleme(
			exerciceDenombrement({ famille: 'simple', habillage: 'tenues', a: 3, b: 2 }),
		);
		const boites = enProbleme(exerciceDenombrement({ famille: 'boites', total: 22 }));
		const revision = (
			ex: ExProbleme,
			famille?: string,
		): Extract<QuestionRevision, { kind: 'probleme' }> => ({
			kind: 'probleme',
			lessonId: ID,
			enonce: ex.enonce,
			etapes: ex.etapes,
			parle: ex.parle,
			...(famille === undefined ? {} : { familleEtayage: famille }),
		});
		expect(ecartsRevision(revision(boites, 'boites'))).toEqual([]);
		expect(ecartsRevision(revision(tenues))).toEqual([]);
		// Le spread conditionnel retiré : la famille ne suit plus.
		expect(ecartsRevision(revision(boites))).not.toEqual([]);
		// Recopie inconditionnelle : la clé existe, à undefined, sur des tenues.
		expect(ecartsRevision({ ...revision(tenues), familleEtayage: undefined })).not.toEqual([]);
		// Mauvaise famille.
		expect(ecartsRevision(revision(boites, 'pieces'))).not.toEqual([]);
	});
});

/* ============================================================
   Tirages isolés (révision, repli)
   ============================================================ */

let cacheIsoles: ExProbleme[] | undefined;
/** 3 000 tirages isolés par le module, `r` injecté. */
function isoles(): ExProbleme[] {
	if (!cacheIsoles) {
		const r = prng(760);
		cacheIsoles = Array.from({ length: 3000 }, () =>
			enProbleme(exerciceDenombrement(tirerProblemeDenombrement(r))),
		);
	}
	return cacheIsoles;
}
let cacheCatalogue: ExProbleme[] | undefined;
/** 3 000 tirages par l'entrée publique du catalogue (`generate`), aléa global sous graine. */
function parCatalogue(): ExProbleme[] {
	if (!cacheCatalogue) {
		const l = lecon();
		cacheCatalogue = withSeed(760, () =>
			Array.from({ length: 3000 }, () => enProbleme(l.exerciseType.generate({ level: 'cm1' }))),
		);
	}
	return cacheCatalogue;
}
const ECHANTILLONS: [string, () => ExProbleme[]][] = [
	['module, r injecté', isoles],
	['catalogue, generate', parCatalogue],
];
const relus = (exs: ExProbleme[]): ProblemeLu[] =>
	exs.flatMap((ex) => {
		try {
			return [lu(ex)];
		} catch {
			return [];
		}
	});

describe('tirages isolés : tout ce qui sort tient le contrat', () => {
	it.each(ECHANTILLONS)(
		'%s : texte validé, bornes, réponse recalculée, explication, critère 17',
		(_n, ech) => {
			const ecarts = ech().flatMap((ex) => [...ecartsProbleme(ex), ...ecartsPronom(ex)]);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : chaque problème ouvre l’étayage de sa méthode (habillage, pièces, boîtes)',
		(_n, ech) => {
			const etayages = ech().flatMap((ex) => {
				let p: ProblemeLu;
				try {
					p = lu(ex);
				} catch {
					return []; // déjà compté par ecartsProbleme
				}
				const vu = etayageDuProbleme(ex);
				return JSON.stringify(vu) === JSON.stringify(contenuAttendu(cleEtayageDe(p)))
					? []
					: [`${decrire(p)} : étayage ${JSON.stringify(vu)}`];
			});
			expect(premiers(etayages), `${etayages.length} étayage(s) faux`).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)('%s : les cinq familles et les trois habillages sortent', (_n, ech) => {
		const ps = relus(ech());
		for (const f of ['simple', 'interdit', 'limite', 'pieces', 'boites'] as const)
			expect(ps.filter((p) => p.famille === f).length / ps.length, f).toBeGreaterThan(0.08);
		const assoc = ps.filter(
			(p): p is Extract<ProblemeLu, { habillage: HabillageLu }> => 'habillage' in p,
		);
		for (const h of ['tenues', 'menus', 'glaces'] as const)
			expect(assoc.filter((p) => p.habillage === h).length / assoc.length, h).toBeGreaterThan(0.1);
	});

	it.each(ECHANTILLONS)(
		'%s : tous les totaux de boîtes du domaine sortent, et des sommes variées',
		(_n, ech) => {
			const ps = relus(ech());
			const totaux = new Set(ps.flatMap((p) => (p.famille === 'boites' ? [p.total] : [])));
			expect([...totaux].sort((a, b) => a - b)).toEqual(DOMAINE_BOITES);
			const sommes = new Set(ps.flatMap((p) => (p.famille === 'pieces' ? [p.somme] : [])));
			expect(sommes.size).toBeGreaterThanOrEqual(20);
		},
	);

	it.each(R_CONSTANTS)('r constant %s : le tirage isolé termine et reste valide', (_n, r) => {
		const ex = enProbleme(exerciceDenombrement(tirerProblemeDenombrement(r)));
		expect(ecartsProbleme(ex)).toEqual([]);
	});
});

/* ============================================================
   Plan de série
   ============================================================ */

describe('plan de série : simples, avec contrainte, optimisations', () => {
	it('valeurs du contrat, dont 2/3/3 à 8 (validé) et 3/4/3 à 10 (pédagogue)', () => {
		expect(planSerieDenombrement(3)).toEqual({ simple: 1, contrainte: 1, optimisation: 1 });
		expect(planSerieDenombrement(8)).toEqual({ simple: 2, contrainte: 3, optimisation: 3 });
		expect(planSerieDenombrement(10)).toEqual({ simple: 3, contrainte: 4, optimisation: 3 });
		expect(planSerieDenombrement(40)).toEqual({ simple: 12, contrainte: 16, optimisation: 12 });
	});

	it('de 1 à 40 problèmes : la somme fait le compte, chaque groupe à moins d’un problème de sa proportion', () => {
		const prop = { simple: 0.3, contrainte: 0.4, optimisation: 0.3 };
		for (let n = 1; n <= 40; n++) {
			const plan = planSerieDenombrement(n);
			expect(plan.simple + plan.contrainte + plan.optimisation, `n = ${n}`).toBe(n);
			for (const g of ['simple', 'contrainte', 'optimisation'] as const)
				expect(Math.abs(plan[g] - n * prop[g]), `n = ${n}, ${g}`).toBeLessThan(1);
		}
	});
});

/* ============================================================
   Séries tirées (critère 10, textes validés, dédoublonnage)
   ============================================================ */

describe('séries tirées : critère 10, variété des méthodes, dédoublonnage', () => {
	it('de 1 à 40 problèmes, 30 graines : longueur, composition, problèmes valides, énoncés distincts, variété, critère 10', () => {
		const ecarts: string[] = [];
		for (let n = 1; n <= 40; n++)
			for (let g = 1; g <= 30; g++) {
				const exs = serie(n, prng(1000 * n + g));
				const ou = `n = ${n}, graine ${g}`;
				if (exs.length !== n) ecarts.push(`${ou} : ${exs.length} problèmes`);
				const b = bilanSerie(exs);
				ecarts.push(...b.ecarts.map((x) => `${ou} : ${x}`));
				const plan = planSerieDenombrement(n);
				for (const k of ['simple', 'contrainte', 'optimisation'] as const)
					if (b.groupes[k] !== plan[k])
						ecarts.push(`${ou} : ${b.groupes[k]} ${k}, plan ${plan[k]}`);
				const { interdit, limite, pieces, boites } = b.familles;
				if (Math.abs(interdit - limite) > 1)
					ecarts.push(`${ou} : ${interdit} interdit(s), ${limite} limite(s)`);
				if (Math.abs(pieces - boites) > 1)
					ecarts.push(`${ou} : ${pieces} pièces, ${boites} boîtes`);
				if (b.groupes.simple + b.groupes.contrainte >= 3 && b.habillages.size < 3)
					ecarts.push(`${ou} : habillages ${[...b.habillages].join(', ')}`);
				if (b.multiplierFaux < (n >= 8 ? 3 : 1))
					ecarts.push(
						`${ou} : ${b.multiplierFaux} problème(s) où multiplier est faux (critère 10)`,
					);
			}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('série de 8 (validée) : 2 simples, 3 avec contrainte (interdit ET limite), 3 optimisations (pièces ET boîtes), 3 où multiplier est faux', () => {
		for (let g = 1; g <= 300; g++) {
			const b = bilanSerie(serie(8, prng(g)));
			expect(premiers(b.ecarts), `graine ${g}`).toEqual([]);
			expect(b.groupes, `graine ${g}`).toEqual({ simple: 2, contrainte: 3, optimisation: 3 });
			expect(b.familles.interdit * b.familles.limite, `graine ${g}`).toBeGreaterThan(0);
			expect(b.familles.pieces * b.familles.boites, `graine ${g}`).toBeGreaterThan(0);
			expect(b.multiplierFaux, `graine ${g}`).toBeGreaterThanOrEqual(3);
		}
	});

	it('série de 10 : 3/4/3, les trois habillages, au moins 3 où multiplier est faux', () => {
		for (let g = 1; g <= 300; g++) {
			const b = bilanSerie(serie(10, prng(g)));
			expect(premiers(b.ecarts), `graine ${g}`).toEqual([]);
			expect(b.groupes, `graine ${g}`).toEqual({ simple: 3, contrainte: 4, optimisation: 3 });
			expect(b.habillages.size, `graine ${g}`).toBe(3);
			expect(b.multiplierFaux, `graine ${g}`).toBeGreaterThanOrEqual(3);
		}
	});

	it.each(R_CONSTANTS)(
		'r constant %s : séries de 8 et de 10 complètes, valides, sans doublon',
		(_n, r) => {
			for (const n of [8, 10]) {
				const exs = serie(n, r);
				expect(exs).toHaveLength(n);
				expect(premiers(bilanSerie(exs).ecarts)).toEqual([]);
			}
		},
	);

	it('par le catalogue : generateSession(8) rend exactement 8 problèmes valides aux énoncés distincts, 300 graines', () => {
		const l = lecon();
		const ecarts: string[] = [];
		for (let g = 1; g <= 300; g++) {
			const session = withSeed(g, () => l.exerciseType.generateSession?.(8, { level: 'cm1' }));
			if (!session) {
				ecarts.push(`graine ${g} : pas de série (generateSession absent ou null)`);
				continue;
			}
			const exs = session.map(enProbleme);
			if (exs.length !== 8) ecarts.push(`graine ${g} : ${exs.length} problèmes`);
			const b = bilanSerie(exs);
			ecarts.push(...b.ecarts.map((x) => `graine ${g} : ${x}`));
			if (b.multiplierFaux < 3)
				ecarts.push(`graine ${g} : ${b.multiplierFaux} où multiplier est faux`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('le runner (genQuestionsProbleme) sert la série : 8 questions, 2/3/3, énoncés distincts, l’étayage de chaque famille', () => {
		const l = lecon();
		const ecarts: string[] = [];
		for (let g = 1; g <= 100; g++) {
			const qs = withSeed(g, () => genQuestionsProbleme(l, 8));
			const ou = `graine ${g}`;
			if (qs.length !== 8) ecarts.push(`${ou} : ${qs.length} questions`);
			const groupes: Record<GroupeLu, number> = { simple: 0, contrainte: 0, optimisation: 0 };
			const enonces = new Set<string>();
			for (const q of qs) {
				if (q.etapes.length !== 1) ecarts.push(`${ou} : ${q.etapes.length} sous-questions`);
				if (enonces.has(commKey(q.enonce))) ecarts.push(`${ou} : énoncé en double`);
				enonces.add(commKey(q.enonce));
				try {
					const p = lu(q);
					groupes[groupeDe(p)]++;
					const vu = contenuLu(etayagePour(l, 'cm1', undefined, q.familleEtayage));
					if (JSON.stringify(vu) !== JSON.stringify(contenuAttendu(cleEtayageDe(p))))
						ecarts.push(`${ou} : étayage ${JSON.stringify(vu)} pour ${decrire(p)}`);
				} catch (err) {
					ecarts.push(`${ou} : ${message(err)}`);
				}
			}
			if (JSON.stringify(groupes) !== JSON.stringify({ simple: 2, contrainte: 3, optimisation: 3 }))
				ecarts.push(`${ou} : composition ${JSON.stringify(groupes)}`);
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('critère 3 : la fiche (genItems) rend 8 items pour 1 000 graines ; corrigé recalculé, accepté par la correction', () => {
		const l = lecon();
		const ecarts: string[] = [];
		for (let g = 1; g <= 1000; g++) {
			const fiche = withSeed(g, () => genItems(l, 8, 'cm1'));
			if (fiche.length !== 8) ecarts.push(`graine ${g} : fiche de ${fiche.length}`);
			if (g > 50) continue;
			for (const it of fiche) {
				const m = /^(.*) \*\*(.*)\*\* @$/s.exec(it.text);
				if (!m) {
					ecarts.push(`graine ${g} : item illisible « ${it.text} »`);
					continue;
				}
				try {
					const attendu = String(reponseAttendue(lireProbleme(norm(m[1]), norm(m[2]))));
					if (String(it.answer) !== attendu)
						ecarts.push(
							`graine ${g} : corrigé « ${String(it.answer)} », ${attendu} attendu — « ${norm(m[1])} »`,
						);
					if (!checkItemAnswer(it, attendu)) ecarts.push(`graine ${g} : « ${attendu} » refusé`);
					if (checkItemAnswer(it, String(Number(attendu) + 1)))
						ecarts.push(`graine ${g} : « ${Number(attendu) + 1} » accepté`);
				} catch (err) {
					ecarts.push(`graine ${g} : ${message(err)}`);
				}
			}
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Étayage : un contenu par méthode (textes validés)
   ============================================================ */

describe('étayage : la méthode de CE problème, jamais celle d’un autre', () => {
	it('sans famille (bouton de l’en-tête, exemple d’avant-série) : l’entrée générale, celle des tenues', () => {
		expect(contenuLu(etayagePour(lecon(), 'cm1'))).toEqual(contenuAttendu('tenues'));
	});

	it('menus et glaces : leurs étapes à eux, même titre, même règle, même étape 3', () => {
		expect(contenuLu(etayagePour(lecon(), 'cm1', undefined, 'menus'))).toEqual(
			contenuAttendu('menus'),
		);
		expect(contenuLu(etayagePour(lecon(), 'cm1', undefined, 'glaces'))).toEqual(
			contenuAttendu('glaces'),
		);
	});

	it('pièces et boîtes : deux méthodes séparées (la règle des pièces est fausse pour 20 œufs)', () => {
		const pieces = etayageDuProbleme(
			enProbleme(exerciceDenombrement({ famille: 'pieces', somme: 7 })),
		);
		const boites = etayageDuProbleme(
			enProbleme(exerciceDenombrement({ famille: 'boites', total: 20 })),
		);
		expect(pieces).toEqual(contenuAttendu('pieces'));
		expect(boites).toEqual(contenuAttendu('boites'));
	});

	it('une famille inconnue retombe sur l’entrée générale, jamais sur rien', () => {
		expect(contenuLu(etayagePour(lecon(), 'cm1', undefined, 'inconnue'))).toEqual(
			contenuAttendu('tenues'),
		);
	});

	it('chaque problème témoin ouvre l’étayage de sa méthode', () => {
		for (const [p] of TEMOINS) {
			const ex = enProbleme(exerciceDenombrement(p));
			expect(etayageDuProbleme(ex), decrire(versLu(p))).toEqual(
				contenuAttendu(cleEtayageDe(versLu(p))),
			);
		}
	});

	it('la méthode des boîtes suffit sur chaque total tirable (au plus une grande boîte à enlever)', () => {
		for (const t of TOTAUX_BOITES) {
			const opt = boitesOptimales(t);
			expect(opt.length, `${t} œufs`).toBeGreaterThan(0);
			expect(methodeBoites(t), `${t} œufs`).toBe(opt[0].grandes + opt[0].petites);
		}
	});
});

/* ============================================================
   Déterminisme : tout l'aléa passe par `r`
   ============================================================ */

describe('déterminisme du tirage', () => {
	it('même r injecté, même problème et même série', () => {
		for (const g of [1, 7, 760, 2026]) {
			expect(tirerProblemeDenombrement(prng(g))).toEqual(tirerProblemeDenombrement(prng(g)));
			expect(tirerSerieDenombrement(8, prng(g))).toEqual(tirerSerieDenombrement(8, prng(g)));
		}
	});

	it('le tirage injecté ne consomme pas l’aléa global', () => {
		const temoin = withSeed(5, () => randFloat());
		const apres = withSeed(5, () => {
			tirerProblemeDenombrement(prng(9));
			tirerSerieDenombrement(10, prng(9));
			return randFloat();
		});
		expect(apres).toBe(temoin);
	});

	it('même graine globale, même item du catalogue (la fiche et son corrigé coïncident)', () => {
		const tirer = (): string => withSeed(42, () => JSON.stringify(genLessonItem(lecon(), 'cm1')));
		expect(tirer()).toBe(tirer());
	});
});
