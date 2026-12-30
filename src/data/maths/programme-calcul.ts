/* ============================================================
   Programme de calcul (#826, CM1, catégorie « Algèbre ») : « J'applique un programme de
   calcul ». Module PUR (aucun DOM, aucun effet de bord à l'import).

   Programme CM1 (`cm1-maths.md` § 1.7, « L'algèbre (initiation) ») : appliquer un
   programme de calcul à un nombre donné. L'enfant part d'un nombre, enchaîne deux ou trois
   étapes (une phrase chacune) et tape le nombre obtenu à la fin (critère 5).

   Domaine (`estProgrammeAdmissible`, contrat § 3.2, D10) : départ de 2 à 20 ; deux ou trois
   étapes, dont exactement une multiplication (par 2, 3, 4, 5 ou 10) et jamais de division ;
   ajouts et retraits de 2 à 50 ; chaque valeur obtenue de 1 à 200 ; sortie différente du
   départ (sinon recopier le départ suffirait).

   Tirages (contrat § 3.3) : trois étapes une fois sur cinq ; à deux étapes, la
   multiplication en premier une fois sur deux ; à trois, sa place uniforme. Série :
   round(count / 5) programmes à trois étapes, « × avant » et « × après » à un près parmi
   ceux à deux, jamais deux programmes identiques.

   Texte linéaire : « Nombre de départ : 5. Ajoute 2. Multiplie par 4. Quel nombre obtiens-tu
   à la fin ? @ ». Il sert au journal et au nom du champ (le programme entier, D5). L'écran
   et le papier le rendent en liste numérotée (indice `programme`, `programmeHTML` dans
   core/items.ts).

   Exclusion de tirage (#490, D14) : l'exemple du panneau d'aide (départ 6, ajoute 4,
   multiplie par 3) n'est jamais posé.

   Testabilité : tout l'aléa passe par un `r` injecté (`randFloat` par défaut, donc rejoué
   par `withSeed` pour le corrigé). Un `r` constant termine aussi : après `ESSAIS` rejets,
   la recherche passe à une énumération dans un ordre fixe.
   ============================================================ */
import type { CorrectionSaisie, Exercise, ExerciseType } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import { indice, randFloat, sample } from '../../core/utils';
import { etayageRedige, type LessonInput } from '../_shared';

/* ---------- Représentation ---------- */

/** Opération d'une étape : « - » ASCII, « × » U+00D7. Jamais de division (29/12/2026). */
export type OperationEtape = '+' | '-' | '×';
export interface EtapeProgramme {
	op: OperationEtape;
	nombre: number;
}
/** Deux ou trois étapes. */
export interface ProgrammeCalcul {
	depart: number;
	etapes: EtapeProgramme[];
}

function appliquer(x: number, e: EtapeProgramme): number {
	switch (e.op) {
		case '+':
			return x + e.nombre;
		case '-':
			return x - e.nombre;
		case '×':
			return x * e.nombre;
	}
}

/** La valeur obtenue après chaque étape (5, +2, ×4 → [7, 28]). */
export function valeursProgramme(p: ProgrammeCalcul): number[] {
	const valeurs: number[] = [];
	let x = p.depart;
	for (const e of p.etapes) {
		x = appliquer(x, e);
		valeurs.push(x);
	}
	return valeurs;
}

/** Le nombre obtenu à la fin (le départ, si le programme n'a aucune étape). */
export function sortieProgramme(p: ProgrammeCalcul): number {
	const valeurs = valeursProgramme(p);
	return valeurs.length ? valeurs[valeurs.length - 1] : p.depart;
}

/* ---------- Domaine ---------- */

const DEPART_MIN = 2;
const DEPART_MAX = 20;
const FACTEURS: readonly number[] = [2, 3, 4, 5, 10];
const AJOUT_MIN = 2;
const AJOUT_MAX = 50;
const VALEUR_MIN = 1;
const VALEUR_MAX = 200;

const entierDans = (n: number, min: number, max: number): boolean =>
	Number.isInteger(n) && n >= min && n <= max;

/** Vrai ssi le programme respecte le domaine (voir l'en-tête). Ne regarde pas l'exemple
 *  d'étayage : le tirage l'écarte à part. */
export function estProgrammeAdmissible(p: ProgrammeCalcul): boolean {
	if (!entierDans(p.depart, DEPART_MIN, DEPART_MAX)) return false;
	if (p.etapes.length < 2 || p.etapes.length > 3) return false;
	if (p.etapes.filter((e) => e.op === '×').length !== 1) return false;
	const nombresOk = p.etapes.every((e) =>
		e.op === '×' ? FACTEURS.includes(e.nombre) : entierDans(e.nombre, AJOUT_MIN, AJOUT_MAX),
	);
	if (!nombresOk) return false;
	if (!valeursProgramme(p).every((v) => entierDans(v, VALEUR_MIN, VALEUR_MAX))) return false;
	return sortieProgramme(p) !== p.depart;
}

/* ---------- Exemple du panneau d'aide (#490) ---------- */

const EXEMPLE_ETAYAGE: ProgrammeCalcul = {
	depart: 6,
	etapes: [
		{ op: '+', nombre: 4 },
		{ op: '×', nombre: 3 },
	],
};

/** Clé d'un programme : deux programmes de même clé posent exactement le même calcul. */
const cleProgramme = (p: ProgrammeCalcul): string =>
	`${p.depart}|${p.etapes.map((e) => `${e.op}${e.nombre}`).join(',')}`;

/** Vrai pour l'exemple du panneau d'aide, et lui seul : départ 6, ajoute 4, multiplie par 3. */
export function estExempleEtayageProgramme(p: ProgrammeCalcul): boolean {
	return cleProgramme(p) === cleProgramme(EXEMPLE_ETAYAGE);
}

const estTirable = (p: ProgrammeCalcul): boolean =>
	estProgrammeAdmissible(p) && !estExempleEtayageProgramme(p);

/* ---------- Tirage ---------- */

/** Ce qu'un plan de série fixe d'avance : le nombre d'étapes et la place de la ×. */
interface Structure {
	etapes: 2 | 3;
	placeFois: number;
}

/** Entier de [min, max] tiré par `r` (borné : un `r` qui rendrait 1 reste dans la plage). */
const entre = (r: () => number, min: number, max: number): number => min + indice(r, max - min + 1);

/** Un programme de la structure : départ, facteur, ajouts et retraits tirés par `r`, le
 *  signe + ou - à parts égales avant le filtre du domaine. */
function brouillon(s: Structure, r: () => number): ProgrammeCalcul {
	const depart = entre(r, DEPART_MIN, DEPART_MAX);
	const etapes = Array.from({ length: s.etapes }, (_, i): EtapeProgramme => {
		if (i === s.placeFois) return { op: '×', nombre: FACTEURS[indice(r, FACTEURS.length)] };
		const op = r() < 1 / 2 ? '+' : '-';
		return { op, nombre: entre(r, AJOUT_MIN, AJOUT_MAX) };
	});
	return { depart, etapes };
}

/** Premier programme de la structure accepté par `accepte`, dans un ordre fixe : départ,
 *  puis chaque étape (facteur, ou signe et nombre), comme un compteur kilométrique. */
function chercherDansLOrdre(
	s: Structure,
	accepte: (p: ProgrammeCalcul) => boolean,
): ProgrammeCalcul | undefined {
	const choixEtape = (i: number): EtapeProgramme[] =>
		i === s.placeFois
			? FACTEURS.map((nombre): EtapeProgramme => ({ op: '×', nombre }))
			: (['+', '-'] as const).flatMap((op) =>
					Array.from({ length: AJOUT_MAX - AJOUT_MIN + 1 }, (_, k): EtapeProgramme => ({
						op,
						nombre: AJOUT_MIN + k,
					})),
				);
	const parEtape = Array.from({ length: s.etapes }, (_, i) => choixEtape(i));
	const parcourir = (depart: number, debut: EtapeProgramme[]): ProgrammeCalcul | undefined => {
		if (debut.length === s.etapes) {
			const p = { depart, etapes: debut };
			return accepte(p) ? p : undefined;
		}
		for (const e of parEtape[debut.length]) {
			const trouve = parcourir(depart, [...debut, e]);
			if (trouve) return trouve;
		}
		return undefined;
	};
	for (let depart = DEPART_MIN; depart <= DEPART_MAX; depart++) {
		const trouve = parcourir(depart, []);
		if (trouve) return trouve;
	}
	return undefined;
}

/** Repli fixe, admissible (jamais atteint en pratique : l'énumération trouve avant). */
function repli(s: Structure): ProgrammeCalcul {
	const etapes = Array.from({ length: s.etapes }, (_, i): EtapeProgramme =>
		i === s.placeFois ? { op: '×', nombre: 2 } : { op: '+', nombre: 3 },
	);
	return { depart: 5, etapes };
}

const ESSAIS = 50;

function tirerDansStructure(
	s: Structure,
	r: () => number,
	libre: (p: ProgrammeCalcul) => boolean,
): ProgrammeCalcul {
	for (let essai = 0; essai < ESSAIS; essai++) {
		const p = brouillon(s, r);
		if (estTirable(p) && libre(p)) return p;
	}
	return chercherDansLOrdre(s, (p) => estTirable(p) && libre(p)) ?? repli(s);
}

const PART_TROIS_ETAPES = 1 / 5;

/** Tirage isolé (révision, `generate`) : trois étapes une fois sur cinq ; à deux étapes,
 *  la × en premier une fois sur deux ; à trois, à l'une des trois places. */
export function tirerProgramme(r: () => number = randFloat): ProgrammeCalcul {
	const etapes = r() < PART_TROIS_ETAPES ? 3 : 2;
	return tirerDansStructure({ etapes, placeFois: indice(r, etapes) }, r, () => true);
}

/** Série de `count` programmes (fiche, bilan, impression, lien partagé) : round(count / 5)
 *  à trois étapes, la × à tour de rôle à chaque place ; parmi ceux à deux étapes, « × avant »
 *  et « × après » à un près (l'impair tiré par `r`) ; jamais deux fois le même ; mélangée. */
export function tirerSerieProgrammes(
	count: number,
	r: () => number = randFloat,
): ProgrammeCalcul[] {
	const n = Math.max(0, Math.floor(count));
	const nTrois = Math.round(n / 5);
	const nDeux = n - nTrois;
	const nAvant = Math.floor(nDeux / 2) + (nDeux % 2 === 1 && r() < 1 / 2 ? 1 : 0);
	const debutTrois = indice(r, 3);
	const plan: Structure[] = [
		...Array.from({ length: nTrois }, (_, i): Structure => ({
			etapes: 3,
			placeFois: (debutTrois + i) % 3,
		})),
		...Array.from({ length: nDeux }, (_, i): Structure => ({
			etapes: 2,
			placeFois: i < nAvant ? 0 : 1,
		})),
	];
	const poses = new Set<string>();
	const serie = plan.map((s) => {
		const p = tirerDansStructure(s, r, (x) => !poses.has(cleProgramme(x)));
		poses.add(cleProgramme(p));
		return p;
	});
	return sample(serie, serie.length, r);
}

/* ---------- Écriture et correction ---------- */

const VERBE: Record<OperationEtape, string> = {
	'+': 'Ajoute',
	'-': 'Soustrais',
	'×': 'Multiplie par',
};

/** Une étape en une phrase : « Ajoute 5. », « Soustrais 3. », « Multiplie par 4. » */
export function phraseEtape(e: EtapeProgramme): string {
	return `${VERBE[e.op]} ${e.nombre}.`;
}

/** Énoncé linéaire : le départ, une phrase par étape, la question, puis le champ. */
export function enonceProgramme(p: ProgrammeCalcul): string {
	const etapes = p.etapes.map(phraseEtape).join(' ');
	return `Nombre de départ\u00a0: ${p.depart}. ${etapes} Quel nombre obtiens-tu à la fin ? @`;
}

/** Correction rédigée (avis mot pour mot) : « Tu pars de 5. », puis une phrase par étape
 *  avec la valeur obtenue, jamais d'écriture en chaîne. Pas de ciblée (D8). Espace
 *  insécable avant « : ». */
export function correctionProgramme(p: ProgrammeCalcul): CorrectionSaisie {
	const valeurs = valeursProgramme(p);
	const etapes = p.etapes.map(
		(e, i) => `${VERBE[e.op]} ${e.nombre}\u00a0: tu obtiens ${valeurs[i]}.`,
	);
	return { generale: [`Tu pars de ${p.depart}.`, ...etapes].join(' ') };
}

/** L'exercice d'un programme. Pure : le même programme donne le même exercice. Pas de
 *  `parle` : le texte se lit tel quel, sans la réponse. */
export function exerciceProgramme(p: ProgrammeCalcul): Exercise {
	return {
		type: 'text',
		question: enonceProgramme(p),
		answer: String(sortieProgramme(p)),
		programme: true,
		correction: correctionProgramme(p),
	};
}

function programmeType(): ExerciseType {
	return {
		consigne: "Suis les étapes dans l'ordre, à partir du nombre de départ.",
		generate: () => exerciceProgramme(tirerProgramme()),
		generateSession: (count: number) => tirerSerieProgrammes(count).map(exerciceProgramme),
		check: checkNumerique,
		levels: ['cm1'],
	};
}

/* ---------- Catalogue ---------- */
export const PROGRAMME_CALCUL_LESSONS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	{
		id: 'math-programme-calcul',
		label: "J'applique un programme de calcul",
		motsCles: ['programme de calcul', 'étapes', 'nombre de départ', 'algèbre'],
		exerciseType: programmeType(),
		// Exemple jamais posé (`estExempleEtayageProgramme`).
		etayage: [
			etayageRedige(
				'Le programme de calcul',
				"Un programme de calcul se suit dans l'ordre\u00a0: chaque étape part du nombre que tu viens de trouver.",
				[
					'Pars du nombre de départ\u00a0: 6.',
					'Première étape, ajoute 4\u00a0: 6 + 4 = 10.',
					'Deuxième étape, multiplie 10 par 3\u00a0: 10 × 3 = 30. Le nombre de la fin est 30.',
				],
			),
		],
		// Plusieurs étapes à garder en tête : hors chrono (commentaire du 29/12/2026).
		excludeFromSprint: true,
	},
];
