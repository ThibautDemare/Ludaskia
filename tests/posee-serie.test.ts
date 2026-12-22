/* ============================================================
   #808 — Opérations posées jouées une par écran : la série et le verdict (logique pure).
   ------------------------------------------------------------
   Écrits AVANT l'implémentation (règle #584), depuis les critères de l'issue et le contrat
   de `core/posee-serie.ts` : rouges tant que ses fonctions lèvent.

   Les attendus viennent de l'issue, jamais du code :
   - critère 2 : 4 opérations par série, jamais deux fois la même (même opérateur, mêmes
     nombres) ;
   - critère 3 : mêmes tirages qu'aujourd'hui (les nombres sortent du générateur de la
     leçon, tels quels ; la variante CM1 décide des cases notées, elle doit survivre) ;
   - critère 5 : une opération sans aucune case notée remplie n'est pas corrigée ;
   - critères 7 et 8 : « juste » (seul verdict qui vaut le point) si toutes les cases
     notées sont justes ; « presque » si EXACTEMENT une est fausse ou vide ; « à revoir »
     au-delà. Une case vide compte comme une erreur dès qu'une autre est remplie.

   Les clés d'identité des tests (`cleTest`) sont posées ici, séparateur compris : on ne
   juge pas `cleOperation` avec sa propre sortie.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { getLessonById, type LessonDef, type SchoolLevel } from '../src/core/catalog';
import type { Exercise } from '../src/core/exercise';
import type { PosedSpec } from '../src/core/items';
import { withSeed } from '../src/core/utils';
import {
	OPERATIONS_PAR_SERIE,
	cleOperation,
	tirerOperations,
	verdictOperation,
	type CaseNotee,
	type VerdictOperation,
} from '../src/core/posee-serie';

/* ---------- Outils ---------- */

type Posee = Extract<Exercise, { type: 'posed' }>;

/** Les quatre leçons concernées (issue #808), avec le niveau où chacune se joue. */
const LECONS: ReadonlyArray<{ id: string; niveau: SchoolLevel; cm1: boolean }> = [
	{ id: 'calc-addition-posee', niveau: 'ce2', cm1: false },
	{ id: 'calc-soustraction-posee', niveau: 'ce2', cm1: false },
	{ id: 'calc-multiplication-posee', niveau: 'ce2', cm1: false },
	{ id: 'calc-multiplication-posee-cm1', niveau: 'cm1', cm1: true },
];

function lecon(id: string): LessonDef {
	const l = getLessonById(id);
	if (!l) throw new Error(`leçon ${id} absente du catalogue`);
	return l;
}

function pose(op: Posee['op'], a: number, b: number, variante?: 'cm1'): Posee {
	return { type: 'posed', op, a, b, ...(variante ? { variante } : {}) };
}

/** Un exercice qui n'est pas une opération posée. */
const TEXTE: Exercise = { type: 'text', question: '12 + 3 = @', answer: '15' };

/** Identité d'une opération pour les tests : opérateur et nombres, séparés. */
const cleTest = (s: PosedSpec): string => `${s.op}|${s.a}|${s.b}`;

/** Ce qui fait une opération (sans le `type` d'exercice, que le contrat ne demande pas). */
const projection = (s: PosedSpec): PosedSpec => ({
	op: s.op,
	a: s.a,
	b: s.b,
	...(s.variante ? { variante: s.variante } : {}),
});

/** Plafond d'appels au-delà duquel un `tirer` scripté lève : une boucle sans fin
    SYNCHRONE ne serait jamais interrompue par le délai de Vitest, elle figerait la suite. */
const PLAFOND_APPELS = 10_000;

/** `tirer` scripté : rend `suite` dans l'ordre, puis `repli` indéfiniment. */
function scripte(
	suite: readonly Exercise[],
	repli: Exercise,
): { tirer: () => Exercise; appels: () => number } {
	let n = 0;
	return {
		tirer: () => {
			n++;
			if (n > PLAFOND_APPELS) throw new Error(`tirer appelé plus de ${PLAFOND_APPELS} fois`);
			return suite[n - 1] ?? repli;
		},
		appels: () => n,
	};
}

/** `tirer` branché sur le vrai générateur de la leçon, qui garde tout ce qu'il a produit. */
function tirageReel(
	id: string,
	niveau: SchoolLevel,
): { tirer: () => Exercise; produits: Exercise[] } {
	const l = lecon(id);
	const produits: Exercise[] = [];
	return {
		tirer: () => {
			const ex = l.exerciseType.generate({ level: niveau });
			produits.push(ex);
			return ex;
		},
		produits,
	};
}

const SERIES = 250;

/* ---------- Critère 2 : la taille de la série ---------- */

describe('#808 critère 2 — une série compte 4 opérations', () => {
	it('OPERATIONS_PAR_SERIE vaut 4 (décision du 22/12/2026, comme la division)', () => {
		expect(OPERATIONS_PAR_SERIE).toBe(4);
	});

	it.each(LECONS)(
		'$id : sans `n` explicite, une série tirée du vrai générateur compte 4 opérations',
		({ id, niveau }) => {
			withSeed(808, () => {
				for (let s = 0; s < SERIES; s++) {
					const { tirer } = tirageReel(id, niveau);
					expect(tirerOperations(tirer)).toHaveLength(4);
				}
			});
		},
	);
});

/* ---------- Critère 2 : jamais deux fois la même opération ---------- */

describe('#808 critère 2 — quatre opérations distinctes', () => {
	it.each(LECONS)(
		'$id : sur 250 séries, aucune ne contient deux fois la même opération',
		({ id, niveau }) => {
			withSeed(8080, () => {
				for (let s = 0; s < SERIES; s++) {
					const { tirer } = tirageReel(id, niveau);
					const cles = tirerOperations(tirer).map(cleTest);
					expect(new Set(cles).size).toBe(cles.length);
				}
			});
		},
	);

	it('un doublon tiré est écarté, pas compté : la série va chercher une autre opération', () => {
		const A = pose('+', 345, 278);
		const B = pose('+', 506, 97);
		const C = pose('+', 129, 864);
		const D = pose('+', 38, 451);
		const E = pose('+', 700, 300);
		// Doublons consécutifs ET non consécutifs (A revient après B).
		const { tirer } = scripte([A, A, B, A, C, B, D], E);
		const serie = tirerOperations(tirer);
		expect(serie).toHaveLength(4);
		expect(serie.map(cleTest).sort()).toEqual([A, B, C, D].map(cleTest).sort());
	});

	it('piège : « 12 + 3 » et « 1 + 23 » sont deux opérations différentes, la série les garde toutes deux', () => {
		const { tirer } = scripte(
			[pose('+', 12, 3), pose('+', 1, 23), pose('+', 123, 4), pose('+', 1, 234)],
			pose('+', 12, 3),
		);
		const cles = tirerOperations(tirer).map(cleTest);
		expect(cles).toHaveLength(4);
		expect(cles).toContain('+|12|3');
		expect(cles).toContain('+|1|23');
		expect(cles).toContain('+|123|4');
		expect(cles).toContain('+|1|234');
	});

	it('mêmes nombres, opérateur différent : ce ne sont pas des doublons', () => {
		const { tirer } = scripte(
			[pose('+', 52, 7), pose('-', 52, 7), pose('x', 52, 7), pose('+', 52, 7)],
			pose('+', 61, 8),
		);
		const cles = tirerOperations(tirer).map(cleTest);
		expect(cles).toHaveLength(4);
		expect(cles).toEqual(expect.arrayContaining(['+|52|7', '-|52|7', 'x|52|7']));
	});
});

/* ---------- Critère 2 : une série plus courte plutôt qu'une boucle sans fin ---------- */

describe('#808 critère 2 — tirage borné', () => {
	it('un tirage qui ne renvoie que des doublons rend une série plus courte, sans boucler', () => {
		const A = pose('x', 47, 6);
		const { tirer, appels } = scripte([], A);
		const serie = tirerOperations(tirer);
		expect(serie.map(cleTest)).toEqual([cleTest(A)]);
		expect(appels()).toBeLessThan(PLAFOND_APPELS);
	});

	it('le nombre d’essais passé en paramètre borne la recherche (pas d’appels au-delà de quelques-uns)', () => {
		const essais = 5;
		const { tirer, appels } = scripte([], pose('x', 47, 6));
		tirerOperations(tirer, OPERATIONS_PAR_SERIE, essais);
		// Un tirage utile, puis `essais` doublons ; une marge d'un appel pour la convention de compte.
		expect(appels()).toBeLessThanOrEqual(1 + essais + 1);
	});

	it('les essais se comptent en doublons CONSÉCUTIFS : quelques doublons entre chaque nouvelle opération ne raccourcissent pas la série', () => {
		const A = pose('-', 503, 287);
		const B = pose('-', 914, 58);
		const C = pose('-', 260, 179);
		const D = pose('-', 777, 333);
		// 3 doublons d'affilée au plus, 9 en tout, pour 5 essais autorisés.
		const { tirer } = scripte([A, A, A, A, B, B, B, B, C, C, C, C, D], D);
		const serie = tirerOperations(tirer, 4, 5);
		expect(serie.map(cleTest).sort()).toEqual([A, B, C, D].map(cleTest).sort());
	});
});

/* ---------- Critère 2 : un exercice non posé arrête le tirage ---------- */

describe('#808 — un exercice qui n’est pas une opération posée arrête le tirage', () => {
	it('ce qui a été tiré avant est rendu, rien après', () => {
		const A = pose('+', 345, 278);
		const B = pose('+', 506, 97);
		const { tirer } = scripte(
			[A, B, TEXTE, pose('+', 129, 864), pose('+', 38, 451)],
			pose('+', 1, 1),
		);
		expect(tirerOperations(tirer).map(cleTest)).toEqual([cleTest(A), cleTest(B)]);
	});

	it('dès le premier tirage : série vide, et `tirer` n’est pas rappelé', () => {
		const { tirer, appels } = scripte([TEXTE], pose('+', 345, 278));
		expect(tirerOperations(tirer)).toEqual([]);
		expect(appels()).toBe(1);
	});
});

/* ---------- Critère 3 : mêmes nombres, mêmes cases notées ---------- */

describe('#808 critère 3 — les opérations sont celles du générateur, variante CM1 comprise', () => {
	it.each(LECONS)(
		'$id : chaque opération de la série est un tirage du générateur, nombres inchangés',
		({ id, niveau }) => {
			withSeed(80800, () => {
				for (let s = 0; s < SERIES; s++) {
					const { tirer, produits } = tirageReel(id, niveau);
					const serie = tirerOperations(tirer);
					const tires = produits.flatMap((ex) => (ex.type === 'posed' ? [projection(ex)] : []));
					for (const spec of serie) expect(tires).toContainEqual(projection(spec));
				}
			});
		},
	);

	it.each(LECONS)(
		'$id : la variante CM1 est conservée (et absente au CE2)',
		({ id, niveau, cm1 }) => {
			withSeed(808000, () => {
				for (let s = 0; s < 50; s++) {
					const { tirer } = tirageReel(id, niveau);
					for (const spec of tirerOperations(tirer))
						expect(spec.variante).toBe(cm1 ? 'cm1' : undefined);
				}
			});
		},
	);

	it('reproductible : même graine, même série (aucun aléa hors du générateur de la leçon)', () => {
		const une = (): PosedSpec[] =>
			withSeed(4242, () =>
				tirerOperations(tirageReel('calc-multiplication-posee-cm1', 'cm1').tirer),
			).map(projection);
		expect(une()).toEqual(une());
	});
});

/* ---------- Critère 2 : l'identité d'une opération ---------- */

describe('#808 — cleOperation : même opérateur et mêmes nombres, même clé', () => {
	it('deux opérations identiques (objets distincts) ont la même clé', () => {
		expect(cleOperation({ op: '+', a: 345, b: 278 })).toBe(
			cleOperation({ op: '+', a: 345, b: 278 }),
		);
		expect(cleOperation({ op: 'x', a: 389, b: 804, variante: 'cm1' })).toBe(
			cleOperation({ op: 'x', a: 389, b: 804, variante: 'cm1' }),
		);
	});

	it('un opérateur différent change la clé', () => {
		const cles = (['+', '-', 'x'] as const).map((op) => cleOperation({ op, a: 52, b: 7 }));
		expect(new Set(cles).size).toBe(3);
	});

	it('un nombre différent change la clé', () => {
		const ref = cleOperation({ op: '-', a: 503, b: 287 });
		expect(cleOperation({ op: '-', a: 504, b: 287 })).not.toBe(ref);
		expect(cleOperation({ op: '-', a: 503, b: 288 })).not.toBe(ref);
	});

	it('piège : « 12 + 3 », « 1 + 23 », « 123 + 4 », « 1 + 234 » et « 12 + 34 » ont cinq clés différentes', () => {
		const cles = [
			{ a: 12, b: 3 },
			{ a: 1, b: 23 },
			{ a: 123, b: 4 },
			{ a: 1, b: 234 },
			{ a: 12, b: 34 },
		].map(({ a, b }) => cleOperation({ op: '+', a, b }));
		expect(new Set(cles).size).toBe(5);
	});
});

/* ---------- Critères 5, 7, 8 : le verdict d'une opération ---------- */

const JUSTE = (chiffre = '4'): CaseNotee => ({ saisie: chiffre, correct: true });
const FAUX = (chiffre = '7'): CaseNotee => ({ saisie: chiffre, correct: false });
const VIDE = (): CaseNotee => ({ saisie: '', correct: false });

describe('#808 critère 5 — une opération sans case remplie n’est pas corrigée', () => {
	it('liste vide : pas de verdict', () => {
		expect(verdictOperation([])).toBeNull();
	});

	it('toutes les cases notées vides : pas de verdict (ni « presque », ni « à revoir »)', () => {
		expect(verdictOperation([VIDE()])).toBeNull();
		expect(verdictOperation([VIDE(), VIDE(), VIDE(), VIDE()])).toBeNull();
	});
});

describe('#808 critères 7 et 8 — juste, presque, à revoir', () => {
	const cas: ReadonlyArray<[string, CaseNotee[], VerdictOperation]> = [
		['toutes les cases remplies et justes', [JUSTE('3'), JUSTE('0'), JUSTE('9')], 'juste'],
		['une seule case notée, remplie et juste', [JUSTE()], 'juste'],
		['exactement une case fausse parmi des cases remplies', [JUSTE(), FAUX(), JUSTE()], 'presque'],
		[
			'toutes remplies sauf une, juste par ailleurs (la case vide est l’unique erreur)',
			[JUSTE(), JUSTE(), VIDE()],
			'presque',
		],
		['une seule case notée, remplie et fausse (une erreur, pas deux)', [FAUX()], 'presque'],
		['deux cases fausses', [FAUX(), JUSTE(), FAUX()], 'aRevoir'],
		['une case vide plus une fausse (deux erreurs)', [VIDE(), FAUX(), JUSTE()], 'aRevoir'],
		[
			'une seule case remplie, et fausse, parmi trois (trois erreurs)',
			[FAUX(), VIDE(), VIDE()],
			'aRevoir',
		],
		[
			'une seule case remplie, juste, parmi trois (deux vides = deux erreurs)',
			[JUSTE(), VIDE(), VIDE()],
			'aRevoir',
		],
		['toutes remplies et fausses', [FAUX(), FAUX(), FAUX()], 'aRevoir'],
	];
	it.each(cas)('%s', (_nom, cases, attendu) => {
		expect(verdictOperation(cases)).toBe(attendu);
	});

	it('l’unique erreur donne « presque » quelle que soit sa place (première, milieu, dernière case)', () => {
		const n = 6;
		for (let i = 0; i < n; i++) {
			const fausse = Array.from({ length: n }, (_, k) => (k === i ? FAUX() : JUSTE()));
			const videe = Array.from({ length: n }, (_, k) => (k === i ? VIDE() : JUSTE()));
			expect(verdictOperation(fausse), `case fausse en position ${i}`).toBe('presque');
			expect(verdictOperation(videe), `case vide en position ${i}`).toBe('presque');
		}
	});

	it('grille CM1 la plus longue (25 cases) : une erreur = « presque », deux = « à revoir »', () => {
		const grille = (erreurs: number): CaseNotee[] =>
			Array.from({ length: 25 }, (_, k) => (k < erreurs ? FAUX() : JUSTE()));
		expect(verdictOperation(grille(0))).toBe('juste');
		expect(verdictOperation(grille(1))).toBe('presque');
		expect(verdictOperation(grille(2))).toBe('aRevoir');
	});

	it('toutes les combinaisons de 1 à 5 cases (vide / fausse / juste) suivent la règle de l’issue', () => {
		// Oracle écrit depuis les critères 5 et 8, pas depuis le code.
		const oracle = (cases: readonly CaseNotee[]): VerdictOperation | null => {
			if (!cases.some((c) => c.saisie !== '')) return null;
			const erreurs = cases.filter((c) => c.saisie === '' || !c.correct).length;
			if (erreurs === 0) return 'juste';
			return erreurs === 1 ? 'presque' : 'aRevoir';
		};
		const etats = [VIDE, () => FAUX(), () => JUSTE()];
		let combinaisons = 0;
		const parcourir = (prefixe: CaseNotee[], reste: number): void => {
			if (prefixe.length > 0) {
				combinaisons++;
				expect(verdictOperation(prefixe), JSON.stringify(prefixe)).toBe(oracle(prefixe));
			}
			if (reste === 0) return;
			for (const etat of etats) parcourir([...prefixe, etat()], reste - 1);
		};
		parcourir([], 5);
		// 3 + 9 + 27 + 81 + 243 : l'énumération n'a pas été court-circuitée.
		expect(combinaisons).toBe(363);
	});
});
