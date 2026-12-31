/* ============================================================
   « Le hasard et les chances » (#760) : leçon CM1 de probabilités, en QCM.

   Tests écrits AVANT le code, par un auteur distinct de l'intégrateur. Sources, par ordre
   de priorité : textes et arbitrages validés par le pedagogue-primaire le 31/12/2026,
   critères gelés de l'issue et précision datée du 31/12, contrat technique (seuls les
   NOMS, les SIGNATURES et la stratégie de test de son § 4 sont repris).

   Rien n'est recalculé par les fonctions du module. Chaque exercice est RELU sur son texte
   affiché par le lecteur de `cm1-760-lecteurs.ts` (témoins dans `cm1-760-lecteurs.test.ts`) :
   le préambule donne la composition de l'expérience, l'événement donne les issues qui le
   réalisent, et la bonne réponse se recompte en entiers (cas favorables contre cas
   possibles). L'oracle externe est le tableau du pédagogue (§ 2 du matériau) ; les
   explications attendues sont les textes validés, recopiés tels quels. Les textes se
   comparent après `replace(/\s+/g, ' ')` : une insécable reste permise là où le français
   la demande.

   Hors de ce fichier : la figure « roue » (`figures-roue.test.ts`), le journal de
   l'encadrant et le rendu imprimé (e2e). La fiche est vue ici par `genItems` (critère 3 :
   huit items, ordre de l'échelle gardé, corrigé juste).
   ============================================================ */
import { describe, it, expect } from 'vitest';
import {
	BANQUE_CLASSEMENT,
	BANQUE_COMPARAISON,
	BANQUE_ISSUES,
	exerciceProba,
	planSerieProba,
	tirerItemProba,
	tirerSerieProba,
} from '../src/data/maths/probabilites';
import type { ItemProba } from '../src/data/maths/probabilites';
import {
	estEligibleSprintHorsNiveau,
	genLessonItem,
	getLessonById,
	getLessonsByCategory,
	getLessonsBySubject,
	isLegacyMathLesson,
} from '../src/core/catalog';
import type { LessonDef } from '../src/core/catalog';
import { genItems } from '../src/core/build';
import { etayagePour } from '../src/core/etayage';
import { consignePourNiveau, defaultMode } from '../src/core/exercise';
import type { Exercise } from '../src/core/exercise';
import { ordreLecons } from '../src/core/ordre';
import { commKey, randFloat, withSeed } from '../src/core/utils';
import {
	CHOIX,
	CONSIGNE_PROBA,
	CONSIGNE_PROBA_IMPRIMEE,
	CORPUS_CLASSEMENT,
	CORPUS_COMPARAISON,
	EGALITE,
	EXPLICATION_ISSUES_DE,
	NBSP,
	PREAMBULE_DE,
	Q_COMPARAISON,
	Q_ISSUES,
	ariaDe,
	chances,
	cleEvenement,
	clePaire,
	ecartsExerciceProba,
	espacesSecables,
	estEquiprobable,
	estPiege,
	etiquetteAttendue,
	lireItem,
	message,
	norm,
	probaChiffree,
	sorteDe,
} from './cm1-760-lecteurs';
import type { ExQcm, Lu, Sorte } from './cm1-760-lecteurs';

const ID = 'donnees-hasard';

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
function enQcm(ex: Exercise): ExQcm {
	if (ex.type !== 'qcm') throw new Error(`format « ${ex.type} », QCM attendu`);
	return ex;
}
const serie = (n: number, r: () => number): ExQcm[] =>
	tirerSerieProba(n, r).map((it) => enQcm(exerciceProba(it, r)));
/** Clé de dédoublonnage des runners et de la fiche (`core/build.ts`, `ui/lecon-qcm.ts`). */
const cleDedoublonnage = (ex: ExQcm): string =>
	`${commKey(ex.question)}¦${ex.answer}¦${ex.figure?.balisage ?? ''}`;
const premiers = (ecarts: string[], n = 8): string[] => ecarts.slice(0, n);

let cacheIsoles: ExQcm[] | undefined;
/** 3 000 tirages isolés par le module, `r` injecté. */
function isoles(): ExQcm[] {
	if (!cacheIsoles) {
		const r = prng(760);
		cacheIsoles = Array.from({ length: 3000 }, () => enQcm(exerciceProba(tirerItemProba(r), r)));
	}
	return cacheIsoles;
}
let cacheCatalogue: ExQcm[] | undefined;
/** 3 000 tirages par l'entrée publique du catalogue (`generate`), aléa global sous graine. */
function parCatalogue(): ExQcm[] {
	if (!cacheCatalogue) {
		const l = lecon();
		cacheCatalogue = withSeed(760, () =>
			Array.from({ length: 3000 }, () =>
				enQcm(l.exerciseType.generate({ level: 'cm1', mode: 'qcm' })),
			),
		);
	}
	return cacheCatalogue;
}
const ECHANTILLONS: [string, () => ExQcm[]][] = [
	['module, r injecté', isoles],
	['catalogue, generate', parCatalogue],
];

/* ---------- Items construits à la main (formes du contrat) ---------- */

const SAC_3R1B: ItemProba['experience'] = {
	kind: 'sac',
	jetons: [
		['rouge', 3],
		['bleu', 1],
	],
};
const ITEM_CLASSEMENT_SAC: ItemProba = {
	sorte: 'classement',
	experience: SAC_3R1B,
	evenement: { texte: 'On tire un jeton rouge.', issues: ['rouge'] },
	explication:
		"Il y a 3 jetons rouges et 1 seul bleu : ce n'est pas une chance sur deux. Tirer un rouge est probable, mais pas certain.",
};
const ITEM_COMPARAISON_DE: ItemProba = {
	sorte: 'comparaison',
	experience: { kind: 'de' },
	a: { texte: 'On obtient 6.', issues: ['6'] },
	b: { texte: 'On obtient 1.', issues: ['1'] },
	explication: 'Le 6 et le 1 sont chacun sur une seule face : les deux ont autant de chances.',
};
const ITEM_CLASSEMENT_ROUE: ItemProba = {
	sorte: 'classement',
	experience: { kind: 'roue', parts: ['rouge', 'rouge', 'rouge', 'bleu'] },
	evenement: { texte: "La roue s'arrête sur une part rouge.", issues: ['rouge'] },
	explication:
		"La roue a 3 parts rouges et 1 seule bleue : ce n'est pas une chance sur deux. C'est probable, mais pas certain.",
};

/* ============================================================
   Critère 1 : au catalogue CM1, « Organisation et gestion de données »
   ============================================================ */

describe('critère 1 : la leçon au catalogue CM1, catégorie données', () => {
	it('critère 1 : « Le hasard et les chances », maths, math-donnees, CM1 seul, sans rubrique', () => {
		const l = lecon();
		expect(l.label).toBe('Le hasard et les chances');
		expect(l.subject).toBe('math');
		expect(l.category).toBe('math-donnees');
		expect(l.levels).toEqual(['cm1']);
		expect(l.exerciseType.levels).toEqual(['cm1']);
		expect(l.rubrique).toBeUndefined();
		expect(isLegacyMathLesson(l)).toBe(false);
		expect(getLessonsByCategory('math-donnees', 'cm1').map((x) => x.id)).toContain(ID);
		expect(getLessonsBySubject('math', 'ce2').map((x) => x.id)).not.toContain(ID);
	});

	it('format QCM : un seul mode, « qcm », qui est le mode par défaut ; pas de runner dédié', () => {
		const t = lecon().exerciseType;
		expect((t.modes ?? []).map((m) => m.id)).toEqual(['qcm']);
		expect(defaultMode(t)).toBe('qcm');
		expect(t.exerciseKind).toBeUndefined();
	});

	it('hors du sprint chronométré (lecture dominante, le chrono pousse à deviner)', () => {
		expect(lecon().excludeFromSprint).toBe(true);
		expect(estEligibleSprintHorsNiveau(lecon())).toBe(false);
	});

	it('ordre CM1 : juste après donnees-tableau-lire ; absente de l’ordre CE2', () => {
		const ordre = ordreLecons('math', 'cm1');
		const i = ordre.indexOf(ID);
		expect(i, 'absente de l’ordre CM1').toBeGreaterThan(0);
		expect(ordre[i - 1]).toBe('donnees-tableau-lire');
		expect(ordreLecons('math', 'ce2')).not.toContain(ID);
	});

	it('consignes : écran « choisis ta réponse », papier « coche la bonne réponse » (textes validés)', () => {
		const t = lecon().exerciseType;
		expect(norm(consignePourNiveau(t, 'cm1') ?? '')).toBe(CONSIGNE_PROBA);
		expect(norm(t.consigneQcmImprimee ?? '')).toBe(CONSIGNE_PROBA_IMPRIMEE);
	});
});

/* ============================================================
   Textes validés, sur des items construits à la main
   ============================================================ */

describe('textes validés : question, choix, réponse recalculée', () => {
	it('classement, sac de 3 rouges et 1 bleu : « Événement : « On tire un jeton rouge. » Que peut-on dire de cet événement ? », réponse Probable', () => {
		const ex = enQcm(exerciceProba(ITEM_CLASSEMENT_SAC));
		expect(norm(ex.question)).toBe(
			'Un sac contient 3 jetons rouges et 1 jeton bleu. On tire un jeton sans regarder. Événement : « On tire un jeton rouge. » Que peut-on dire de cet événement ?',
		);
		expect(ex.choices).toEqual(CHOIX);
		expect(ex.answer).toBe('Probable');
		expect(ex.figure, 'un sac ne se dessine pas').toBeUndefined();
		expect(ecartsExerciceProba(ex)).toEqual([]);
	});

	it('comparaison, dé : 6 contre 1, trois choix fixes, réponse « Les deux ont autant de chances. »', () => {
		const ex = enQcm(exerciceProba(ITEM_COMPARAISON_DE));
		expect(norm(ex.question)).toBe(`${PREAMBULE_DE} ${Q_COMPARAISON}`);
		expect(ex.choices).toEqual(['On obtient 6.', 'On obtient 1.', EGALITE]);
		expect(ex.answer).toBe(EGALITE);
		expect(ecartsExerciceProba(ex)).toEqual([]);
	});

	it('issues, sac de 3 rouges et 1 bleu : les quatre listes du pédagogue, insécable avant « ; »', () => {
		for (const [, r] of R_CONSTANTS) {
			const ex = enQcm(exerciceProba({ sorte: 'issues', experience: SAC_3R1B }, r));
			expect(norm(ex.question)).toBe(
				`Un sac contient 3 jetons rouges et 1 jeton bleu. On tire un jeton sans regarder. On note la couleur du jeton. ${Q_ISSUES}`,
			);
			const s = `${NBSP}; `;
			expect([...ex.choices].sort()).toEqual(
				[
					`rouge${s}bleu`,
					'rouge',
					`rouge${s}bleu${s}vert`,
					`rouge${s}rouge${s}rouge${s}bleu`,
				].sort(),
			);
			expect(ex.answer).toBe(`rouge${s}bleu`);
			expect(ecartsExerciceProba(ex)).toEqual([]);
		}
	});

	it('issues, dé : « On note le nombre obtenu. », trois listes, explication validée (pas de face 0)', () => {
		const ex = enQcm(exerciceProba({ sorte: 'issues', experience: { kind: 'de' } }, prng(1)));
		expect(norm(ex.question)).toBe(`${PREAMBULE_DE} On note le nombre obtenu. ${Q_ISSUES}`);
		expect(ex.choices).toHaveLength(3);
		expect(norm(ex.answer)).toBe('1 ; 2 ; 3 ; 4 ; 5 ; 6');
		expect(norm(ex.explication ?? '')).toBe(EXPLICATION_ISSUES_DE);
		expect(ecartsExerciceProba(ex)).toEqual([]);
	});

	it('roue : « La roue est partagée en… », événement « La roue s’arrête sur une part rouge. », dessin décrit par la même phrase', () => {
		const ex = enQcm(exerciceProba(ITEM_CLASSEMENT_ROUE));
		expect(norm(ex.question)).toBe(
			"La roue est partagée en 4 parts égales : 3 rouges, 1 bleue. On fait tourner la roue et on note la couleur où elle s'arrête. Événement : « La roue s'arrête sur une part rouge. » Que peut-on dire de cet événement ?",
		);
		expect(ex.answer).toBe('Probable');
		const svg = ex.figure?.balisage ?? '';
		expect(svg, 'une roue porte toujours son dessin').toContain('<svg');
		expect(ariaDe(svg)).toBe('Roue partagée en 4 parts égales : 3 rouges, 1 bleue.');
		expect(ecartsExerciceProba(ex)).toEqual([]);
	});

	it('l’item fixe tout : classement et comparaison ne dépendent ni de r ni de l’aléa global', () => {
		for (const item of [ITEM_CLASSEMENT_SAC, ITEM_COMPARAISON_DE, ITEM_CLASSEMENT_ROUE]) {
			const [ref, ...autres] = [1, 4, 7, 8].map((g) =>
				JSON.stringify(withSeed(g, () => exerciceProba(item, prng(g)))),
			);
			for (const x of autres) expect(x).toBe(ref);
		}
	});
});

/* ============================================================
   Les banques, entrée par entrée
   ============================================================ */

describe('banques : chaque entrée relue, recalculée, comparée au corpus validé', () => {
	it('classement : réponse recalculée depuis la composition, dans les seuils, explication validée, marqueurs', () => {
		expect(BANQUE_CLASSEMENT.length, 'banque effondrée').toBeGreaterThanOrEqual(
			CORPUS_CLASSEMENT.length,
		);
		const ecarts = BANQUE_CLASSEMENT.flatMap((e) =>
			ecartsExerciceProba(enQcm(exerciceProba({ sorte: 'classement', ...e }))),
		);
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('oracle du pédagogue (§ 2) : chaque couple cité est dans la banque, avec son étiquette', () => {
		const vus = new Map<string, string>();
		for (const e of BANQUE_CLASSEMENT) {
			const ex = enQcm(exerciceProba({ sorte: 'classement', ...e }));
			try {
				const lu = lireItem(ex);
				if (lu.sorte === 'classement')
					vus.set(
						lu.exp.inegale
							? `roue-inegale|${lu.exp.inegale.grande === [...lu.issues][0] ? 'grande' : 'petite'}`
							: `${lu.exp.cle}|${cleEvenement(lu.exp, lu.evenement, lu.issues)}`,
						ex.answer,
					);
			} catch {
				// illisible : signalé par le test précédent
			}
		}
		const manquants: string[] = [];
		const oracle: [string, string][] = [
			...CORPUS_CLASSEMENT.map(([e, v, et]): [string, string] => [`${e}|${v}`, et]),
			['roue-inegale|grande', 'Probable'],
			['roue-inegale|petite', 'Peu probable'],
		];
		for (const [cle, et] of oracle) {
			const vu = vus.get(cle);
			if (vu === undefined) manquants.push(`absent : ${cle}`);
			else if (vu !== et) manquants.push(`${cle} : « ${vu} », « ${et} » attendu`);
		}
		expect(manquants).toEqual([]);
		const moities = [...vus].filter(([k]) => k.startsWith('roue2:'));
		expect(moities.length, 'aucune roue à deux moitiés classée').toBeGreaterThan(0);
		for (const [k, v] of moities) expect(v, k).toBe('Une chance sur deux');
	});

	it('aucune entrée de classement hors des cinq cas classables (0 ; ≤ 1/4 ; 1/2 ; ≥ 3/4 ; 1)', () => {
		const hors: string[] = [];
		for (const e of BANQUE_CLASSEMENT) {
			const ex = enQcm(exerciceProba({ sorte: 'classement', ...e }));
			try {
				const lu = lireItem(ex);
				if (lu.sorte !== 'classement') continue;
				const { f, t } = chances(lu.exp, lu.issues);
				if (etiquetteAttendue(f, t) === null) hors.push(`${f}/${t} : ${norm(ex.question)}`);
			} catch (err) {
				hors.push(message(err));
			}
		}
		expect(hors).toEqual([]);
	});

	it('comparaison : réponse recalculée dans les deux ordres A/B, événements possibles, explication validée', () => {
		expect(BANQUE_COMPARAISON.length, 'banque effondrée').toBeGreaterThanOrEqual(
			CORPUS_COMPARAISON.length,
		);
		const ecarts: string[] = [];
		for (const e of BANQUE_COMPARAISON) {
			ecarts.push(...ecartsExerciceProba(enQcm(exerciceProba({ sorte: 'comparaison', ...e }))));
			ecarts.push(
				...ecartsExerciceProba(
					enQcm(exerciceProba({ sorte: 'comparaison', ...e, a: e.b, b: e.a })),
				),
			);
		}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('comparaison : toutes les paires validées sont dans la banque, égalités comprises', () => {
		const vues = new Set<string>();
		for (const e of BANQUE_COMPARAISON) {
			const ex = enQcm(exerciceProba({ sorte: 'comparaison', ...e }));
			try {
				const lu = lireItem(ex);
				if (lu.sorte !== 'comparaison') continue;
				const ka = cleEvenement(lu.exp, norm(ex.choices[0]), lu.a);
				const kb = cleEvenement(lu.exp, norm(ex.choices[1]), lu.b);
				vues.add(lu.exp.inegale ? 'roue-inegale' : clePaire(lu.exp.cle, ka, kb));
			} catch {
				// signalé ailleurs
			}
		}
		const manquantes = CORPUS_COMPARAISON.map(([e, a, b]) => clePaire(e, a, b)).filter(
			(k) => !vues.has(k),
		);
		expect(manquantes).toEqual([]);
		expect(vues.has('roue-inegale'), 'aucune comparaison sur une roue inégale').toBe(true);
	});

	it('issues : chaque expérience, sous plusieurs r, a sa liste juste et ses distracteurs ; ni pièce, ni sac d’une couleur, ni roue à 2 parts', () => {
		expect(BANQUE_ISSUES.length, 'banque effondrée').toBeGreaterThanOrEqual(5);
		const tirages: (() => number)[] = [...R_CONSTANTS.map(([, r]) => r), prng(5)];
		const ecarts: string[] = [];
		for (const experience of BANQUE_ISSUES)
			for (const r of tirages)
				ecarts.push(
					...ecartsExerciceProba(enQcm(exerciceProba({ sorte: 'issues', experience }, r))),
				);
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});
});

/* ============================================================
   Échantillons : tirages isolés et par le catalogue
   ============================================================ */

describe('tirages isolés : tout ce qui sort tient le contrat', () => {
	it.each(ECHANTILLONS)(
		'%s : chaque exercice relu et recalculé ; ni probabilité chiffrée, ni épreuve interdite, ni mot qui souffle (critères 12, 13, 15)',
		(_n, ech) => {
			const ecarts = ech().flatMap(ecartsExerciceProba);
			expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : les trois sortes d’items sortent (au moins 10 % chacune)',
		(_n, ech) => {
			const exs = ech();
			for (const s of ['issues', 'classement', 'comparaison'] as const) {
				const part = exs.filter((ex) => sorteDe(ex) === s).length / exs.length;
				expect(part, s).toBeGreaterThanOrEqual(0.1);
			}
		},
	);

	it.each(ECHANTILLONS)(
		'%s : les cinq étiquettes de classement à parts à peu près égales (20 % ± 4)',
		(_n, ech) => {
			const classements = ech().filter((ex) => sorteDe(ex) === 'classement');
			expect(classements.length).toBeGreaterThan(800);
			for (const et of CHOIX) {
				const part = classements.filter((ex) => ex.answer === et).length / classements.length;
				expect(part, et).toBeGreaterThanOrEqual(0.16);
				expect(part, et).toBeLessThanOrEqual(0.24);
			}
		},
	);

	it.each(ECHANTILLONS)(
		'%s : environ une comparaison sur trois est une égalité (25 % à 42 %)',
		(_n, ech) => {
			const comparaisons = ech().filter((ex) => sorteDe(ex) === 'comparaison');
			expect(comparaisons.length).toBeGreaterThan(400);
			const part = comparaisons.filter((ex) => ex.answer === EGALITE).length / comparaisons.length;
			expect(part).toBeGreaterThanOrEqual(0.25);
			expect(part).toBeLessThanOrEqual(0.42);
		},
	);

	it.each(ECHANTILLONS)(
		'%s : critère 16, les deux cas de « une chance sur deux » sortent (deux issues inégales, deux issues équiprobables)',
		(_n, ech) => {
			let pieges = 0;
			let equis = 0;
			for (const ex of ech()) {
				try {
					const lu = lireItem(ex);
					if (lu.sorte !== 'classement') continue;
					if (estPiege(lu.exp, lu.issues)) pieges++;
					if (estEquiprobable(lu.exp, lu.issues)) equis++;
				} catch {
					// signalé ailleurs
				}
			}
			expect(pieges).toBeGreaterThan(20);
			expect(equis).toBeGreaterThan(20);
		},
	);

	it('une roue tirée porte sa figure ; aucune autre expérience n’est dessinée', () => {
		const estRoue = (ex: ExQcm): boolean => norm(ex.question).startsWith('La roue est');
		const roues = isoles().filter(estRoue);
		expect(roues.length).toBeGreaterThan(50);
		for (const ex of roues) expect(ex.figure?.balisage ?? '', ex.question).toContain('role="img"');
		for (const ex of isoles().filter((x) => !estRoue(x)))
			expect(ex.figure, ex.question).toBeUndefined();
	});
});

/* ============================================================
   Séries (critères 8 et 16, proportions du pédagogue, § 4 du contrat)
   ============================================================ */

const PROPORTIONS: Record<Sorte, number> = { issues: 0.2, classement: 0.5, comparaison: 0.3 };
/** Tableau du contrat (§ 4) : [issues, classement, comparaison]. 8 validé, 10 du pédagogue. */
const PLAN_CONTRAT: Record<number, [number, number, number]> = {
	1: [0, 1, 0],
	2: [0, 1, 1],
	3: [1, 1, 1],
	4: [1, 2, 1],
	5: [1, 3, 1],
	8: [2, 4, 2],
	10: [2, 5, 3],
	40: [8, 20, 12],
};

interface Bilan {
	ecarts: string[];
	sortes: Record<Sorte, number>;
	etiquettes: Map<string, number>;
	pieges: number;
	equis: number;
	egalites: number;
	inegalites: number;
}

function bilanSerie(exs: ExQcm[]): Bilan {
	const b: Bilan = {
		ecarts: exs.flatMap(ecartsExerciceProba),
		sortes: { issues: 0, classement: 0, comparaison: 0 },
		etiquettes: new Map(CHOIX.map((c) => [c, 0])),
		pieges: 0,
		equis: 0,
		egalites: 0,
		inegalites: 0,
	};
	const cles = new Set(exs.map(cleDedoublonnage));
	if (cles.size !== exs.length)
		b.ecarts.push(`${exs.length - cles.size} doublon(s) pour la clé de dédoublonnage (item perdu)`);
	for (const ex of exs) {
		let lu: Lu;
		try {
			lu = lireItem(ex);
		} catch {
			continue;
		}
		b.sortes[lu.sorte]++;
		if (lu.sorte === 'classement') {
			b.etiquettes.set(ex.answer, (b.etiquettes.get(ex.answer) ?? 0) + 1);
			if (estPiege(lu.exp, lu.issues)) b.pieges++;
			if (estEquiprobable(lu.exp, lu.issues)) b.equis++;
		}
		if (lu.sorte === 'comparaison') {
			if (ex.answer === EGALITE) b.egalites++;
			else b.inegalites++;
		}
	}
	return b;
}

describe('plan de série : répartition des trois sortes', () => {
	it('valeurs du contrat, dont 2/4/2 à 8 (validé) et 2/5/3 à 10 (pédagogue)', () => {
		for (const [n, [i, c, p]] of Object.entries(PLAN_CONTRAT))
			expect(planSerieProba(Number(n)), `série de ${n}`).toEqual({
				issues: i,
				classement: c,
				comparaison: p,
			});
	});

	it('de 1 à 40 items : la somme fait le compte, chaque sorte à moins d’un item de sa proportion', () => {
		for (let n = 1; n <= 40; n++) {
			const plan = planSerieProba(n);
			expect(plan.issues + plan.classement + plan.comparaison, `série de ${n}`).toBe(n);
			for (const s of ['issues', 'classement', 'comparaison'] as const)
				expect(Math.abs(plan[s] - n * PROPORTIONS[s]), `série de ${n}, ${s}`).toBeLessThan(1);
		}
	});
});

describe('séries tirées : garanties des critères 8 et 16, et du dédoublonnage', () => {
	it('de 1 à 40 items, 30 graines : longueur, composition, items valides, clés distinctes, étiquettes équilibrées, critère 8, égalité', () => {
		const ecarts: string[] = [];
		for (let n = 1; n <= 40; n++)
			for (let g = 1; g <= 30; g++) {
				const exs = serie(n, prng(1000 * n + g));
				const ou = `n = ${n}, graine ${g}`;
				if (exs.length !== n) ecarts.push(`${ou} : ${exs.length} items`);
				const b = bilanSerie(exs);
				ecarts.push(...b.ecarts.map((x) => `${ou} : ${x}`));
				const plan = planSerieProba(n);
				for (const s of ['issues', 'classement', 'comparaison'] as const)
					if (b.sortes[s] !== plan[s]) ecarts.push(`${ou} : ${b.sortes[s]} ${s}, plan ${plan[s]}`);
				const comptes = [...b.etiquettes.values()];
				if (Math.max(...comptes) - Math.min(...comptes) > 1)
					ecarts.push(
						`${ou} : étiquettes déséquilibrées ${[...b.etiquettes].map(([k, v]) => `${k} ${v}`).join(', ')}`,
					);
				// Correction A1 : seule la garantie du PIÈGE reste par série ; l'équiprobable
				// devient une garantie de leçon (test « une chance sur deux en série » plus bas).
				if (plan.classement >= 2 && b.pieges < 1)
					ecarts.push(`${ou} : aucun piège (deux issues non équiprobables)`);
				if (plan.comparaison >= 1 && b.egalites < 1) ecarts.push(`${ou} : aucune égalité`);
				if (plan.comparaison >= 2 && b.inegalites < 1) ecarts.push(`${ou} : que des égalités`);
			}
		expect(premiers(ecarts), `${ecarts.length} écart(s)`).toEqual([]);
	});

	it('série de 8 (validée) : 2 issues, 4 classements aux quatre étiquettes DISTINCTES, 2 comparaisons dont UNE égalité ; un piège', () => {
		for (let g = 1; g <= 300; g++) {
			const b = bilanSerie(serie(8, prng(g)));
			expect(b.ecarts, `graine ${g}`).toEqual([]);
			expect(b.sortes, `graine ${g}`).toEqual({ issues: 2, classement: 4, comparaison: 2 });
			expect(
				[...b.etiquettes.values()].filter((v) => v === 1),
				`graine ${g}`,
			).toHaveLength(4);
			expect(b.egalites, `graine ${g}`).toBe(1);
			expect(b.pieges, `graine ${g}`).toBeGreaterThanOrEqual(1);
		}
	});

	it('série de 10 : 2/5/3, les cinq étiquettes une fois chacune, au moins une égalité', () => {
		for (let g = 1; g <= 300; g++) {
			const b = bilanSerie(serie(10, prng(g)));
			expect(b.ecarts, `graine ${g}`).toEqual([]);
			expect(b.sortes, `graine ${g}`).toEqual({ issues: 2, classement: 5, comparaison: 3 });
			expect([...b.etiquettes.values()], `graine ${g}`).toEqual([1, 1, 1, 1, 1]);
			expect(b.egalites, `graine ${g}`).toBeGreaterThanOrEqual(1);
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

	it('par le catalogue : generateSession(8) rend exactement 8 exercices aux clés distinctes, 300 graines', () => {
		const l = lecon();
		const ecarts: string[] = [];
		for (let g = 1; g <= 300; g++) {
			const session = withSeed(g, () =>
				l.exerciseType.generateSession?.(8, { level: 'cm1', mode: 'qcm' }),
			);
			if (!session) {
				ecarts.push(`graine ${g} : pas de série (generateSession absent ou null)`);
				continue;
			}
			const exs = session.map(enQcm);
			if (exs.length !== 8) ecarts.push(`graine ${g} : ${exs.length} exercices`);
			ecarts.push(...bilanSerie(exs).ecarts.map((x) => `graine ${g} : ${x}`));
		}
		expect(premiers(ecarts)).toEqual([]);
	});

	it('critère 3 : la fiche (genItems) rend 8 items pour 1 000 graines ; classement dans l’ordre de l’échelle, corrigé juste', () => {
		const l = lecon();
		const ecarts: string[] = [];
		for (let g = 1; g <= 1000; g++) {
			const fiche = withSeed(g, () => genItems(l, 8, 'cm1'));
			if (fiche.length !== 8) ecarts.push(`graine ${g} : fiche de ${fiche.length}`);
			if (g > 50) continue;
			for (const it of fiche) {
				const ex: ExQcm = {
					type: 'qcm',
					question: it.text,
					answer: String(it.answer),
					choices: it.choices ?? [],
				};
				try {
					const lu = lireItem(ex);
					if (lu.sorte !== 'classement') continue;
					if (JSON.stringify(it.choices) !== JSON.stringify(CHOIX))
						ecarts.push(
							`graine ${g} : cases dans le désordre « ${(it.choices ?? []).join(' | ')} »`,
						);
					const { f, t } = chances(lu.exp, lu.issues);
					if (String(it.answer) !== etiquetteAttendue(f, t))
						ecarts.push(
							`graine ${g} : corrigé « ${String(it.answer)} » faux pour ${norm(it.text)}`,
						);
				} catch (err) {
					ecarts.push(`graine ${g} : ${message(err)}`);
				}
			}
		}
		expect(premiers(ecarts)).toEqual([]);
	});
});

/* ============================================================
   Corrections du 31/12 après relectures (A1 à A8, fichier de corrections)
   ============================================================ */

const lireOuRien = (ex: ExQcm): Lu | undefined => {
	try {
		return lireItem(ex);
	} catch {
		return undefined; // illisible : signalé par les tests de banque et d'échantillon
	}
};
const classements = (): ExQcm[] =>
	BANQUE_CLASSEMENT.map((e) => enQcm(exerciceProba({ sorte: 'classement', ...e })));
const comparaisons = (): ExQcm[] =>
	BANQUE_COMPARAISON.map((e) => enQcm(exerciceProba({ sorte: 'comparaison', ...e })));
const PAIR = 'On obtient un nombre pair.';

describe('corrections A2 à A5 : les banques', () => {
	it('A2 : sur la banque, l’événement « un nombre pair » perd au moins une comparaison', () => {
		let rencontres = 0;
		let perdues = 0;
		for (const ex of comparaisons()) {
			const lu = lireOuRien(ex);
			if (lu?.sorte !== 'comparaison') continue;
			const A = chances(lu.exp, lu.a).f;
			const B = chances(lu.exp, lu.b).f;
			if (norm(ex.choices[0]) === PAIR) {
				rencontres++;
				if (B > A) perdues++;
			}
			if (norm(ex.choices[1]) === PAIR) {
				rencontres++;
				if (A > B) perdues++;
			}
		}
		expect(rencontres, '« pair » absent des comparaisons').toBeGreaterThan(0);
		expect(perdues, `« pair » ne perd jamais (${rencontres} comparaisons)`).toBeGreaterThanOrEqual(
			1,
		);
	});

	it('A2 : les deux comparaisons au dé ajoutées, avec leur explication mot pour mot', () => {
		const attendues: [string, string, string][] = [
			[
				'On obtient un nombre plus grand que 2.',
				PAIR,
				'3, 4, 5 et 6 font 4 faces, et il y a 3 faces paires : obtenir un nombre plus grand que 2 est plus probable.',
			],
			[
				'On obtient un nombre impair.',
				'On obtient 2.',
				'3 faces sont impaires, 1 seule porte le 2 : obtenir un nombre impair est plus probable.',
			],
		];
		const vues = comparaisons().filter((ex) => lireOuRien(ex)?.exp.kind === 'de');
		for (const [a, b, x] of attendues) {
			const ex = vues.find((v) => {
				const paire = [norm(v.choices[0]), norm(v.choices[1])].sort().join('/');
				return paire === [a, b].sort().join('/');
			});
			expect(ex, `absente : « ${a} » / « ${b} »`).toBeDefined();
			expect(norm(ex?.explication ?? '')).toBe(x);
			expect(ex?.answer).toBe(a);
		}
	});

	it('A3 : les événements à « ou » de la banque de classement ne sont pas tous « Certain »', () => {
		const ou = classements().filter((ex) => {
			const lu = lireOuRien(ex);
			return lu?.sorte === 'classement' && lu.issues.size >= 2 && / ou /.test(lu.evenement);
		});
		expect(ou.length, 'aucun événement à « ou »').toBeGreaterThan(0);
		expect(
			ou.filter((ex) => ex.answer !== 'Certain').length,
			`${ou.length} événement(s) à « ou », tous « Certain »`,
		).toBeGreaterThan(0);
	});

	it('A3 : « rouge ou vert » (sac 4 R, 2 B, 2 V) probable, « bleu ou vert » (sac 6 J, 1 B, 1 V) peu probable, explications mot pour mot', () => {
		const attendus: [string, string, string, string][] = [
			[
				'sac:bleu2,rouge4,vert2',
				'rouge+vert',
				'Probable',
				"Il y a 6 jetons rouges ou verts et 2 jetons bleus : c'est probable, mais pas certain.",
			],
			[
				'sac:bleu1,jaune6,vert1',
				'bleu+vert',
				'Peu probable',
				"Il y a 2 jetons bleus ou verts et 6 jetons jaunes : c'est peu probable.",
			],
		];
		for (const [cle, ev, et, x] of attendus) {
			const ex = classements().find((c) => {
				const lu = lireOuRien(c);
				return (
					lu?.sorte === 'classement' &&
					lu.exp.cle === cle &&
					cleEvenement(lu.exp, lu.evenement, lu.issues) === ev
				);
			});
			expect(ex, `absent : ${cle} « ${ev} »`).toBeDefined();
			expect(ex?.answer).toBe(et);
			expect(norm(ex?.explication ?? '')).toBe(x);
		}
	});

	it('A4 : en comparaison de sacs, le bleu gagne dans au moins 3 entrées (2 R 3 B et 1 R 5 B ajoutés)', () => {
		const gagnants: string[] = [];
		for (const ex of comparaisons()) {
			const lu = lireOuRien(ex);
			if (lu?.sorte !== 'comparaison' || lu.exp.kind !== 'sac') continue;
			const A = chances(lu.exp, lu.a).f;
			const B = chances(lu.exp, lu.b).f;
			if (A === B) continue;
			gagnants.push([...(A > B ? lu.a : lu.b)].join('+'));
		}
		expect(gagnants.filter((c) => c === 'bleu').length, gagnants.join(', ')).toBeGreaterThanOrEqual(
			3,
		);
		const cles = comparaisons()
			.map(lireOuRien)
			.filter((lu) => lu?.sorte === 'comparaison')
			.map((lu) => lu?.exp.cle);
		expect(cles).toEqual(expect.arrayContaining(['sac:bleu3,rouge2', 'sac:bleu5,rouge1']));
	});

	it('A5 : chaque explication d’égalité dit « les deux ont autant de chances », jamais « ils »', () => {
		const fautes: string[] = [];
		let egalites = 0;
		for (const ex of comparaisons()) {
			if (ex.answer !== EGALITE) continue;
			egalites++;
			const x = norm(ex.explication ?? '');
			if (!x.includes('les deux ont autant de chances') || /\bils\b/i.test(x)) fautes.push(x);
		}
		expect(egalites, 'égalités effondrées').toBeGreaterThanOrEqual(6);
		expect(fautes).toEqual([]);
	});
});

describe('correction A6 : insécables dans les questions imprimées', () => {
	it('aucune question (banques, tirages isolés, séries) n’a d’espace sécable avant « : ; ? ! », après « « » ni avant « » »', () => {
		const questions = new Set<string>();
		for (const ex of classements()) questions.add(ex.question);
		for (const e of BANQUE_COMPARAISON) {
			questions.add(exerciceProba({ sorte: 'comparaison', ...e }).question);
			questions.add(exerciceProba({ sorte: 'comparaison', ...e, a: e.b, b: e.a }).question);
		}
		for (const experience of BANQUE_ISSUES)
			for (const r of [...R_CONSTANTS.map(([, x]) => x), prng(5)])
				questions.add(exerciceProba({ sorte: 'issues', experience }, r).question);
		for (const ex of [...isoles(), ...parCatalogue()]) questions.add(ex.question);
		for (let g = 1; g <= 20; g++) for (const ex of serie(10, prng(g))) questions.add(ex.question);
		const ecarts = [...questions].flatMap(espacesSecables);
		expect(premiers(ecarts), `${ecarts.length} écart(s) sur ${questions.size} questions`).toEqual(
			[],
		);
	});
});

describe('corrections A1, A7, A8 : les séries', () => {
	it.each([8, 10, 20])(
		'A1, série de %i : la case « Une chance sur deux » tombe sur deux issues égales ET sur les autres cas, chacun entre 30 % et 70 %',
		(n) => {
			let equis = 0;
			let autres = 0;
			for (let g = 1; g <= 400; g++)
				for (const ex of serie(n, prng(7600 + 31 * n + g))) {
					const lu = lireOuRien(ex);
					if (lu?.sorte !== 'classement' || ex.answer !== 'Une chance sur deux') continue;
					if (estEquiprobable(lu.exp, lu.issues)) equis++;
					else autres++;
				}
			const total = equis + autres;
			expect(total, 'aucune case « Une chance sur deux »').toBeGreaterThan(200);
			const bilan = `${equis} à deux issues égales, ${autres} autres`;
			expect(equis / total, bilan).toBeGreaterThanOrEqual(0.3);
			expect(equis / total, bilan).toBeLessThanOrEqual(0.7);
		},
	);

	it('A7, série de 10 : le piège ne tombe pas toujours sur la même case ; « Peu probable » comme « Probable » en sont privées dans au moins 5 % des séries', () => {
		// Le piège garanti est sur « Peu probable » ou sur « Probable » ; l'autre case peut en
		// porter un par hasard (beaucoup d'entrées « Probable » sont à deux issues inégales).
		// Témoin observable : des séries où une case n'a AUCUN piège, pour chacune des deux.
		const series = 400;
		const sansPiege = new Map([
			['Probable', 0],
			['Peu probable', 0],
		]);
		for (let g = 1; g <= series; g++) {
			const porteurs = new Set<string>();
			for (const ex of serie(10, prng(9100 + g))) {
				const lu = lireOuRien(ex);
				if (lu?.sorte === 'classement' && estPiege(lu.exp, lu.issues)) porteurs.add(ex.answer);
			}
			for (const [et, v] of sansPiege) if (!porteurs.has(et)) sansPiege.set(et, v + 1);
		}
		const bilan = [...sansPiege].map(([et, v]) => `« ${et} » sans piège : ${v}`).join(', ');
		for (const v of sansPiege.values())
			expect(v / series, `${bilan}, sur ${series}`).toBeGreaterThanOrEqual(0.05);
	});

	it.each([8, 10])(
		'A8, série de %i : les deux questions d’issues portent sur deux sortes d’épreuves différentes (dé, sac, roue)',
		(n) => {
			const ecarts: string[] = [];
			for (let g = 1; g <= 300; g++) {
				const sortes = serie(n, prng(4400 + 13 * n + g))
					.map(lireOuRien)
					.filter((lu) => lu?.sorte === 'issues')
					.map((lu) => lu?.exp.kind);
				if (sortes.length !== 2) ecarts.push(`graine ${g} : ${sortes.length} question(s) d’issues`);
				else if (sortes[0] === sortes[1]) ecarts.push(`graine ${g} : deux fois « ${sortes[0]} »`);
			}
			expect(premiers(ecarts), `${ecarts.length} série(s) sur 300`).toEqual([]);
		},
	);

	it('A8, de 1 à 40 items : dès deux questions d’issues, au moins deux sortes d’épreuves', () => {
		const ecarts: string[] = [];
		for (let n = 1; n <= 40; n++)
			for (let g = 1; g <= 20; g++) {
				const sortes = serie(n, prng(5500 + 100 * n + g))
					.map(lireOuRien)
					.filter((lu) => lu?.sorte === 'issues')
					.map((lu) => lu?.exp.kind);
				if (sortes.length >= 2 && new Set(sortes).size < 2)
					ecarts.push(`n = ${n}, graine ${g} : ${sortes.length} fois « ${sortes[0]} »`);
			}
		expect(premiers(ecarts), `${ecarts.length} série(s)`).toEqual([]);
	});
});

/* ============================================================
   Étayage (textes validés)
   ============================================================ */

describe('étayage : « Les chances d’un événement », une règle, trois étapes', () => {
	it('titre, règle et trois étapes validés, sans exemple, sans mode comme dans le mode qcm', () => {
		for (const mode of [undefined, 'qcm']) {
			const c = etayagePour(lecon(), 'cm1', mode);
			expect(c, `aucun étayage (mode ${mode ?? 'aucun'})`).toBeDefined();
			expect(c?.titre).toBe("Les chances d'un événement");
			expect(norm(c?.regle ?? '')).toBe(
				"Plus il y a de façons d'obtenir un événement, plus il a de chances d'arriver.",
			);
			expect((c?.etapes ?? []).map(norm)).toEqual([
				'Cherche toutes les issues : tout ce qui peut arriver.',
				"Compte les jetons, les faces ou les parts qui donnent l'événement, puis tous les autres. Sur une roue aux parts inégales, regarde leur taille.",
				'Aucun : impossible. Tous : certain. Autant que les autres : une chance sur deux. Beaucoup moins : peu probable. Beaucoup plus : probable.',
			]);
			expect(c?.exemple).toBeUndefined();
		}
	});

	it('l’étape 2 parle des parts INÉGALES et de leur taille (sinon 1 part contre 1 ferait dire « une chance sur deux »)', () => {
		const etape2 = norm(etayagePour(lecon(), 'cm1')?.etapes?.[1] ?? '');
		expect(etape2).toMatch(/inégales/);
		expect(etape2).toMatch(/taille/);
	});

	it('aucune probabilité chiffrée dans l’étayage (critère 12)', () => {
		const c = etayagePour(lecon(), 'cm1');
		expect(c).toBeDefined();
		for (const t of [c?.titre ?? '', c?.regle ?? '', ...(c?.etapes ?? [])])
			expect(probaChiffree(t), t).toBeUndefined();
	});
});

/* ============================================================
   Déterminisme : tout l'aléa passe par `r`
   ============================================================ */

describe('déterminisme du tirage', () => {
	it('même r injecté, même item et même série', () => {
		for (const g of [1, 7, 760, 2026]) {
			expect(tirerItemProba(prng(g))).toEqual(tirerItemProba(prng(g)));
			expect(tirerSerieProba(8, prng(g))).toEqual(tirerSerieProba(8, prng(g)));
			expect(serie(8, prng(g))).toEqual(serie(8, prng(g)));
		}
	});

	it('le tirage injecté ne consomme pas l’aléa global', () => {
		const temoin = withSeed(5, () => randFloat());
		const apres = withSeed(5, () => {
			tirerItemProba(prng(9));
			serie(10, prng(9));
			return randFloat();
		});
		expect(apres).toBe(temoin);
	});

	it('même graine globale, même item du catalogue (la fiche et son corrigé coïncident)', () => {
		const tirer = (): string => withSeed(42, () => JSON.stringify(genLessonItem(lecon(), 'cm1')));
		expect(tirer()).toBe(tirer());
	});
});
