/* ============================================================
   Suites de nombres (#826, CM1, catégorie « Algèbre ») : « Je continue la suite de
   nombres ». Module PUR (aucun DOM, aucun effet de bord à l'import).

   Programme CM1 (`cm1-maths.md` § 1.7, « L'algèbre (initiation) ») : repérer la régularité
   d'une suite de nombres et la prolonger. Quatre termes montrés (trois ne départagent pas
   une règle multiplicative), seul le terme suivant est demandé (critère 10).

   Règles : ajouter ou enlever un même nombre (2 à 25), ou multiplier par 2 ou 3. Une suite
   est AMBIGUË quand ses deux premiers termes admettent les deux règles (2 ; 4 : ajouter 2
   ou multiplier par 2) : toute suite × l'est, une suite + l'est quand son pas vaut le départ
   ou son double. Le troisième terme départage toujours (critère 6).

   Domaine (`estSuiteAdmissible`, contrat § 4.2, D9) : départ au moins 1 ; + : départ
   jusqu'à 100 ; - : terme suivant de 1 à 100 (aucun négatif, pas de 0) ; × 2 : départ
   jusqu'à 60 ; × 3 : départ jusqu'à 12 ; les cinq termes de 1 à 1 000.

   Tirages (D9) : × 2 1/6, × 3 1/12, + ambiguë 1/8, + 5/12, - 5/24. Série : round(count / 4)
   suites ×, round(count / 8) + ambiguës, le reste en + et - à 2 pour 1, jamais deux fois la
   même suite (départ et règle).

   Exclusions de tirage (#490, D14) : le panneau d'aide écrit 4 ; 8 ; 16 ; 32, puis 64. Les
   suites × 2 qui commencent à 1, 2 ou 4 y ont leurs termes et leur réponse : jamais posées.

   Testabilité : tout l'aléa passe par un `r` injecté (`randFloat` par défaut, donc rejoué
   par `withSeed` pour le corrigé). Un `r` constant termine aussi : après `ESSAIS` rejets,
   la recherche passe à une énumération dans un ordre fixe.
   ============================================================ */
import type { CorrectionSaisie, Exercise, ExerciseType } from '../../core/exercise';
import { separateurSuite } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import { formatNombre } from '../../core/nombres';
import { indice, randFloat, sample } from '../../core/utils';
import { etayageRedige, type LessonInput } from '../_shared';

/* ---------- Représentation ---------- */

export type RegleSuite = { op: '+' | '-'; pas: number } | { op: '×'; pas: 2 | 3 };
export interface SuiteNombres {
	depart: number;
	regle: RegleSuite;
}

function suivant(r: RegleSuite, x: number): number {
	switch (r.op) {
		case '+':
			return x + r.pas;
		case '-':
			return x - r.pas;
		case '×':
			return x * r.pas;
	}
}

/** Cinq termes : les quatre montrés, puis la réponse. */
export function termesSuite(s: SuiteNombres): number[] {
	const termes = [s.depart];
	for (let i = 0; i < 4; i++) termes.push(suivant(s.regle, termes[i]));
	return termes;
}

/** Vrai ssi les deux premiers termes admettent aussi l'autre règle : le deuxième vaut le
 *  double du premier (+ départ ou × 2) ou son triple (+ deux fois le départ ou × 3). */
export function estSuiteAmbigue(s: SuiteNombres): boolean {
	const [t0, t1] = termesSuite(s);
	return t1 === 2 * t0 || t1 === 3 * t0;
}

/* ---------- Domaine ---------- */

const PAS_MIN = 2;
const PAS_MAX = 25;
const DEPART_PLUS_MAX = 100;
const SUIVANT_MOINS_MAX = 100;
const DEPART_FOIS_MAX: Record<2 | 3, number> = { 2: 60, 3: 12 };
const TERME_MIN = 1;
const TERME_MAX = 1000;

const entierDans = (n: number, min: number, max: number): boolean =>
	Number.isInteger(n) && n >= min && n <= max;

/** Vrai ssi la suite respecte le domaine (voir l'en-tête). Ne regarde pas les suites du
 *  panneau d'aide : le tirage les écarte à part. */
export function estSuiteAdmissible(s: SuiteNombres): boolean {
	const termes = termesSuite(s);
	if (!termes.every((t) => entierDans(t, TERME_MIN, TERME_MAX))) return false;
	switch (s.regle.op) {
		case '+':
			return entierDans(s.regle.pas, PAS_MIN, PAS_MAX) && s.depart <= DEPART_PLUS_MAX;
		case '-':
			return entierDans(s.regle.pas, PAS_MIN, PAS_MAX) && termes[4] <= SUIVANT_MOINS_MAX;
		case '×':
			return s.depart <= DEPART_FOIS_MAX[s.regle.pas];
	}
}

/* ---------- Suites du panneau d'aide (#490, D14) ---------- */

const EXEMPLE_ETAYAGE: SuiteNombres = { depart: 4, regle: { op: '×', pas: 2 } };

/** Vrai pour l'exemple du panneau (4 ; 8 ; 16 ; 32), et lui seul. */
export function estExempleEtayageSuite(s: SuiteNombres): boolean {
	return (
		s.depart === EXEMPLE_ETAYAGE.depart &&
		s.regle.op === EXEMPLE_ETAYAGE.regle.op &&
		s.regle.pas === EXEMPLE_ETAYAGE.regle.pas
	);
}

/** D14 : suites × 2 dont les termes et la réponse sont écrits dans le panneau (départs 1, 2
 *  et 4 : 1 ; 2 ; 4 ; 8 → 16, 2 ; 4 ; 8 ; 16 → 32, l'exemple lui-même). */
const DEPARTS_ECRITS_FOIS_2: readonly number[] = [1, 2, 4];
const estFaitEtayageSuite = (s: SuiteNombres): boolean =>
	s.regle.op === '×' && s.regle.pas === 2 && DEPARTS_ECRITS_FOIS_2.includes(s.depart);

const estTirable = (s: SuiteNombres): boolean => estSuiteAdmissible(s) && !estFaitEtayageSuite(s);

/* ---------- Tirage ---------- */

/** Les familles du tirage (D9). « plus-double » : le pas vaut le départ (le 2e terme est le
 *  double) ; « plus-triple » : le pas vaut deux fois le départ (le 2e terme est le triple). */
type Famille = 'fois-2' | 'fois-3' | 'plus-double' | 'plus-triple' | 'plus' | 'moins';

/** Entier de [min, max] tiré par `r` (borné : un `r` qui rendrait 1 reste dans la plage). */
const entre = (r: () => number, min: number, max: number): number => min + indice(r, max - min + 1);

/** Une suite de la famille, nombres tirés par `r`. */
function brouillon(f: Famille, r: () => number): SuiteNombres {
	switch (f) {
		case 'fois-2':
			return { depart: entre(r, 1, DEPART_FOIS_MAX[2]), regle: { op: '×', pas: 2 } };
		case 'fois-3':
			return { depart: entre(r, 1, DEPART_FOIS_MAX[3]), regle: { op: '×', pas: 3 } };
		case 'plus-double': {
			const depart = entre(r, PAS_MIN, PAS_MAX);
			return { depart, regle: { op: '+', pas: depart } };
		}
		case 'plus-triple': {
			const depart = entre(r, 1, Math.floor(PAS_MAX / 2));
			return { depart, regle: { op: '+', pas: 2 * depart } };
		}
		case 'plus':
			return {
				depart: entre(r, 1, DEPART_PLUS_MAX),
				regle: { op: '+', pas: entre(r, PAS_MIN, PAS_MAX) },
			};
		case 'moins': {
			// Le terme suivant d'abord (1 à 100), le départ s'en déduit : 4 pas plus haut.
			const pas = entre(r, PAS_MIN, PAS_MAX);
			return { depart: entre(r, TERME_MIN, SUIVANT_MOINS_MAX) + 4 * pas, regle: { op: '-', pas } };
		}
	}
}

/** La suite tirée appartient-elle bien à sa famille ? Une + « ordinaire » ne doit pas être
 *  ambiguë (son pas ne vaut ni le départ ni son double). */
function estDeLaFamille(f: Famille, s: SuiteNombres): boolean {
	if (f === 'plus') return !estSuiteAmbigue(s);
	return true;
}

/** Candidats de l'énumération de repli, par famille, dans un ordre fixe. */
function candidats(f: Famille): SuiteNombres[] {
	const departs = (max: number): number[] => Array.from({ length: max }, (_, i) => i + 1);
	const pas = Array.from({ length: PAS_MAX - PAS_MIN + 1 }, (_, i) => PAS_MIN + i);
	switch (f) {
		case 'fois-2':
			return departs(DEPART_FOIS_MAX[2]).map((depart) => ({ depart, regle: { op: '×', pas: 2 } }));
		case 'fois-3':
			return departs(DEPART_FOIS_MAX[3]).map((depart) => ({ depart, regle: { op: '×', pas: 3 } }));
		case 'plus-double':
			return pas.map((p) => ({ depart: p, regle: { op: '+', pas: p } }));
		case 'plus-triple':
			return departs(Math.floor(PAS_MAX / 2)).map((d) => ({
				depart: d,
				regle: { op: '+', pas: 2 * d },
			}));
		case 'plus':
			return departs(DEPART_PLUS_MAX).flatMap((depart) =>
				pas.map((p): SuiteNombres => ({ depart, regle: { op: '+', pas: p } })),
			);
		case 'moins':
			return departs(SUIVANT_MOINS_MAX + 4 * PAS_MAX).flatMap((depart) =>
				pas.map((p): SuiteNombres => ({ depart, regle: { op: '-', pas: p } })),
			);
	}
}

/** Repli fixe, admissible (jamais atteint en pratique : l'énumération trouve avant). */
const REPLIS: Record<Famille, SuiteNombres> = {
	'fois-2': { depart: 3, regle: { op: '×', pas: 2 } },
	'fois-3': { depart: 2, regle: { op: '×', pas: 3 } },
	'plus-double': { depart: 5, regle: { op: '+', pas: 5 } },
	'plus-triple': { depart: 3, regle: { op: '+', pas: 6 } },
	plus: { depart: 5, regle: { op: '+', pas: 4 } },
	moins: { depart: 50, regle: { op: '-', pas: 7 } },
};

const ESSAIS = 50;

function tirerDansFamille(
	f: Famille,
	r: () => number,
	libre: (s: SuiteNombres) => boolean,
): SuiteNombres {
	const accepte = (s: SuiteNombres): boolean => estTirable(s) && estDeLaFamille(f, s) && libre(s);
	for (let essai = 0; essai < ESSAIS; essai++) {
		const s = brouillon(f, r);
		if (accepte(s)) return s;
	}
	return candidats(f).find(accepte) ?? REPLIS[f];
}

/** Ambiguë additive : le pas vaut le départ ou son double, à parts égales. */
const tirerPlusAmbigue = (r: () => number): Famille =>
	r() < 1 / 2 ? 'plus-double' : 'plus-triple';

/** Tirage isolé (révision, `generate`), en 24es (D9) : × 2 4, × 3 2, + ambiguë 3, + 10, - 5. */
export function tirerSuite(r: () => number = randFloat): SuiteNombres {
	const u = indice(r, 24);
	const f: Famille =
		u < 4 ? 'fois-2' : u < 6 ? 'fois-3' : u < 9 ? tirerPlusAmbigue(r) : u < 19 ? 'plus' : 'moins';
	return tirerDansFamille(f, r, () => true);
}

const cleSuite = (s: SuiteNombres): string => `${s.depart}|${s.regle.op}|${s.regle.pas}`;

/** Série de `count` suites (fiche, bilan, impression, lien partagé), D9 : round(count / 4)
 *  suites × (× 2 deux fois sur trois), round(count / 8) + ambiguës, le reste en + et - à 2
 *  pour 1 (arrondi) ; jamais deux fois la même suite ; ordre mélangé. */
export function tirerSerieSuites(count: number, r: () => number = randFloat): SuiteNombres[] {
	const n = Math.max(0, Math.floor(count));
	const nFois = Math.round(n / 4);
	const nAmbigues = Math.round(n / 8);
	const reste = n - nFois - nAmbigues;
	const nPlus = Math.round((2 * reste) / 3);
	const plan: Famille[] = [
		...Array.from({ length: nFois }, (): Famille => (r() < 2 / 3 ? 'fois-2' : 'fois-3')),
		...Array.from({ length: nAmbigues }, () => tirerPlusAmbigue(r)),
		...Array.from({ length: nPlus }, (): Famille => 'plus'),
		...Array.from({ length: reste - nPlus }, (): Famille => 'moins'),
	];
	const poses = new Set<string>();
	const serie = plan.map((f) => {
		const s = tirerDansFamille(f, r, (x) => !poses.has(cleSuite(x)));
		poses.add(cleSuite(s));
		return s;
	});
	return sample(serie, serie.length, r);
}

/* ---------- Correction et exercice ---------- */

/** Correction rédigée (D9) et ciblée (D8). Suite ambiguë : les deux règles possibles, puis
 *  le troisième nombre qui départage, puis le calcul du suivant ; ciblée sur la règle
 *  concurrente appliquée. Sinon : comment on passe d'un nombre au suivant, puis le calcul.
 *  Espace insécable avant « : ». */
export function correctionSuite(s: SuiteNombres): CorrectionSaisie {
	const termes = termesSuite(s);
	const [a, b, c, d, e] = termes.map(formatNombre);
	const { regle } = s;
	const passage = "Regarde comment on passe d'un nombre au suivant.";
	if (regle.op === '-')
		return {
			generale: `${passage} Ici, on enlève ${regle.pas} à chaque fois. ${d} - ${regle.pas} = ${e}.`,
		};
	if (regle.op === '+' && !estSuiteAmbigue(s))
		return {
			generale: `${passage} Ici, on ajoute ${regle.pas} à chaque fois. ${d} + ${regle.pas} = ${e}.`,
		};
	// Suite ambiguë : ajouter l'écart des deux premiers termes, ou multiplier par leur quotient.
	const ecart = termes[1] - termes[0];
	const facteur = termes[1] / termes[0];
	const regarde = `Regarde le troisième nombre\u00a0: ${c}.`;
	const [generale, vise, texte]: [string, number, string] =
		regle.op === '×'
			? [
					`De ${a} à ${b}, on peut ajouter ${ecart} ou multiplier par ${regle.pas}. ${regarde} ${b} × ${regle.pas} = ${c}, donc on multiplie par ${regle.pas}. ${d} × ${regle.pas} = ${e}.`,
					termes[3] + ecart,
					`Ajouter ${ecart} marche de ${a} à ${b}, mais pas de ${b} à ${c}. Ici, on multiplie par ${regle.pas}. ${d} × ${regle.pas} = ${e}.`,
				]
			: [
					`De ${a} à ${b}, on peut ajouter ${regle.pas} ou multiplier par ${facteur}. ${regarde} ${b} + ${regle.pas} = ${c}, donc on ajoute ${regle.pas}. ${d} + ${regle.pas} = ${e}.`,
					termes[3] * facteur,
					`Multiplier par ${facteur} marche de ${a} à ${b}, mais pas de ${b} à ${c}. Ici, on ajoute ${regle.pas}. ${d} + ${regle.pas} = ${e}.`,
				];
	// La réponse visée n'est jamais la bonne (le troisième terme départage, critère 6) :
	// vérifié quand même, une ciblée sur la bonne réponse la ferait corriger à tort.
	if (vise === termes[4]) return { generale };
	return { generale, ciblees: [{ reponse: String(vise), texte }] };
}

/** L'exercice d'une suite. Pure : la même suite donne le même exercice. Les termes sont
 *  séparés par le point-virgule des nombres (`separateurSuite`, #448) : une virgule s'y
 *  lirait comme décimale. */
export function exerciceSuite(s: SuiteNombres): Exercise {
	const termes = termesSuite(s).map(formatNombre);
	const sep = separateurSuite('nombres');
	const montres = termes.slice(0, 4);
	return {
		type: 'text',
		question: [...montres, '@'].join(sep),
		answer: String(termesSuite(s)[4]),
		parle: `Voici une suite de nombres\u00a0: ${montres.join(sep)}. Quel est le nombre suivant ?`,
		correction: correctionSuite(s),
	};
}

function suiteType(): ExerciseType {
	return {
		consigne: 'Quel est le nombre suivant ?',
		generate: () => exerciceSuite(tirerSuite()),
		generateSession: (count: number) => tirerSerieSuites(count).map(exerciceSuite),
		check: checkNumerique,
		levels: ['cm1'],
	};
}

/* ---------- Catalogue ---------- */
export const SUITES_NOMBRES_LESSONS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	{
		id: 'math-suite-nombres',
		label: 'Je continue la suite de nombres',
		motsCles: ['suite de nombres', 'nombre suivant', 'régularité', 'algèbre'],
		exerciseType: suiteType(),
		// Exemple jamais posé, ni aucune suite × 2 depuis 1, 2 ou 4 (`estFaitEtayageSuite`).
		etayage: [
			etayageRedige(
				'La suite de nombres',
				"Pour continuer une suite, trouve comment on passe d'un nombre au suivant, et vérifie que c'est pareil à chaque fois.",
				[
					`Dans ${[4, 8, 16, 32].join(separateurSuite('nombres'))}, de 4 à 8, on peut ajouter 4 ou multiplier par 2.`,
					'Le nombre 16 permet de choisir\u00a0: 8 + 4 = 12, mais 8 × 2 = 16. On multiplie par 2.',
					'Le nombre suivant\u00a0: 32 × 2 = 64.',
				],
			),
		],
		// Quatre termes à lire et une règle à trouver : hors chrono (commentaire du 29/12).
		excludeFromSprint: true,
	},
];
