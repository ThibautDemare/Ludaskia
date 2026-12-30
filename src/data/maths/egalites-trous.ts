/* ============================================================
   Égalités à trous (#826, CM1, catégorie « Algèbre ») : deux leçons sur un même
   générateur.
   - « Je trouve le nombre manquant » : □ + 25 = 80 ; l'enfant tape le nombre de la case.
   - « La lettre qui cache un nombre » : 7 × n = 56 ; la lettre (n, a ou b) remplace la case.
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   Programme CM1 (`cm1-maths.md` § 1.7, « L'algèbre (initiation) ») : trouver le nombre
   inconnu d'une égalité, écrit d'abord par une case, puis par une lettre.

   Représentation : une opération (+, -, ×, ÷), le nombre ÉCRIT dans l'opération (`connu`),
   le nombre seul de l'autre côté du « = » (`resultat`), la place de l'inconnue (premier ou
   second terme) et le sens de l'égalité (« 80 = □ + 25 », retournée). L'inconnue est donc
   toujours un des deux termes de l'opération, d'un seul côté (critère 9).

   Texte linéaire : « □ + 25 = 80, donc □ = @ ». Il sert au journal, au nom du champ et au
   corrigé lisible. L'écran et le papier le dessinent autrement (indice `egalite`, rendu par
   `egaliteHTML`, core/items.ts) : la case EST le champ (leçon □), ou « n = [case] » sous
   l'égalité (leçon à lettre). Arbitrages D2 et D3 du 30/12/2026.

   Domaine (`estEgaliteAdmissible`, contrat § 2.2, D10) : les trois nombres (donné, résultat,
   réponse) entiers de 2 à 1 000, la réponse différente des deux autres ; + et - « de tête »
   (les trois nombres jusqu'à 100, ou tous multiples de 10) ; × : réponse dans les tables
   (2 à 10), facteur donné jusqu'à 10 ou 20, 25, 50 ; ÷ : diviseur et quotient de 2 à 9.

   Exclusions de tirage (#490, D14) : aucune égalité dont la réponse est écrite dans un
   panneau d'aide. Le panneau du nombre manquant écrit 30 + 40 = 70, celui de la lettre
   6 × 7 = 42 : toute égalité de la même famille (+/- ou ×/÷) sur les mêmes trois nombres
   est écartée, quels que soient opération, place et sens.

   Testabilité : tout l'aléa passe par un `r` injecté (`randFloat` par défaut, donc rejoué
   par `withSeed` pour le corrigé). Un `r` constant termine aussi : après quelques rejets,
   la recherche passe à une énumération dans un ordre fixe (`tirerOuEnumerer`, core/utils.ts).
   ============================================================ */
import type { CorrectionSaisie, Exercise, ExerciseType } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import { formatNombre } from '../../core/nombres';
import {
	entierDans,
	entre,
	majusculeInitiale,
	randFloat,
	sample,
	tirerOuEnumerer,
} from '../../core/utils';
import { etayageRedige, type LessonInput } from '../_shared';

/* ---------- Représentation ---------- */

/** Signe de l'opération : « - » ASCII, « × » U+00D7, « ÷ » U+00F7 (signes de l'appli). */
export type OperationEgalite = '+' | '-' | '×' | '÷';
/** Jamais « x » : confondu avec « × », et lu « fois » par la lecture vocale. */
export type LettreInconnue = 'n' | 'a' | 'b';
/** « □ » U+25A1 : la case de la première leçon. */
export type SymboleInconnue = '□' | LettreInconnue;

export interface EgaliteTrous {
	op: OperationEgalite;
	/** Le nombre écrit dans l'opération (25 dans □ + 25 = 80). */
	connu: number;
	/** Le nombre seul de l'autre côté du « = » (80 dans □ + 25 = 80). */
	resultat: number;
	/** □ + 25 (vrai) ou 25 + □ (faux). */
	inconnueEnPremier: boolean;
	/** « 80 = □ + 25 » (vrai) ou « □ + 25 = 80 » (faux). */
	retournee: boolean;
}

/** La réponse, par l'opération inverse (entière ou non : `estEgaliteAdmissible` trie). */
export function reponseEgalite(e: EgaliteTrous): number {
	const { connu: k, resultat: c } = e;
	switch (e.op) {
		case '+':
			return c - k;
		case '-':
			return e.inconnueEnPremier ? c + k : k - c;
		case '×':
			return c / k;
		case '÷':
			return e.inconnueEnPremier ? c * k : k / c;
	}
}

/* ---------- Domaine ---------- */

const NOMBRE_MIN = 2; // ni 0 ni 1 (avis du 29/12)
const NOMBRE_MAX = 1000; // critère 4
const DE_TETE_MAX = 100; // + et - « de tête » (D10)
const TABLE_MAX = 10; // réponse d'un produit, facteur donné « ordinaire »
const DIVISION_MAX = 9; // diviseur et quotient d'une division
const FACTEURS_GROS: readonly number[] = [20, 25, 50];

/** Vrai ssi l'égalité respecte le domaine (voir l'en-tête). Ne regarde pas les exemples
 *  d'étayage : le tirage les écarte à part (`estFaitEtayageEgalite`). */
export function estEgaliteAdmissible(e: EgaliteTrous): boolean {
	const v = reponseEgalite(e);
	const trois = [e.connu, e.resultat, v];
	if (!trois.every((x) => entierDans(x, NOMBRE_MIN, NOMBRE_MAX))) return false;
	if (v === e.connu || v === e.resultat) return false;
	switch (e.op) {
		case '+':
		case '-':
			return trois.every((x) => x <= DE_TETE_MAX) || trois.every((x) => x % 10 === 0);
		case '×':
			return v <= TABLE_MAX && (e.connu <= TABLE_MAX || FACTEURS_GROS.includes(e.connu));
		case '÷': {
			const diviseur = e.inconnueEnPremier ? e.connu : v;
			return diviseur <= DIVISION_MAX && e.resultat <= DIVISION_MAX;
		}
	}
}

/* ---------- Exemples des panneaux d'aide (#490, D14) ---------- */

/** L'exemple du nombre manquant (□ + 30 = 70) et celui de la lettre (6 × n = 42). */
const EXEMPLE_CASE = { op: '+', connu: 30, resultat: 70 } as const;
const EXEMPLE_LETTRE = { op: '×', connu: 6, resultat: 42 } as const;

type Exemple = typeof EXEMPLE_CASE | typeof EXEMPLE_LETTRE;

/** Vrai pour l'un des deux exemples, quels que soient la place de l'inconnue et le sens. */
export function estExempleEtayageEgalite(e: EgaliteTrous): boolean {
	return [EXEMPLE_CASE, EXEMPLE_LETTRE].some(
		(x) => e.op === x.op && e.connu === x.connu && e.resultat === x.resultat,
	);
}

const estAdditive = (op: OperationEgalite): boolean => op === '+' || op === '-';
const troisNombres = (connu: number, resultat: number, reponse: number): string =>
	[connu, resultat, reponse].sort((a, b) => a - b).join('|');
const faitDe = (x: Exemple): string =>
	troisNombres(
		x.connu,
		x.resultat,
		reponseEgalite({ ...x, inconnueEnPremier: true, retournee: false }),
	);

/** D14 : l'égalité porte un fait écrit dans un panneau (30 + 40 = 70, 6 × 7 = 42), sous
 *  n'importe quelle opération de la même famille, place ou sens (40 + □ = 70, 70 - □ = 30,
 *  42 ÷ □ = 6, □ ÷ 6 = 7…). */
export function estFaitEtayageEgalite(e: EgaliteTrous): boolean {
	const fait = troisNombres(e.connu, e.resultat, reponseEgalite(e));
	return fait === faitDe(estAdditive(e.op) ? EXEMPLE_CASE : EXEMPLE_LETTRE);
}

/** Ce que le tirage peut rendre : le domaine, sans aucun fait d'un panneau. */
const estTirable = (e: EgaliteTrous): boolean =>
	estEgaliteAdmissible(e) && !estFaitEtayageEgalite(e);

/* ---------- Écriture ---------- */

/** L'égalité écrite, `place` à la place de l'inconnue (« □ », une lettre, « combien », ou
 *  la réponse pour l'égalité vérifiée). Nombres écrits par `formatNombre` (D15). Toujours
 *  « 7 × n », jamais « 7n ». */
export function ecrireEgalite(e: EgaliteTrous, place: string): string {
	const connu = formatNombre(e.connu);
	const [x, y] = e.inconnueEnPremier ? [place, connu] : [connu, place];
	const operation = `${x} ${e.op} ${y}`;
	const resultat = formatNombre(e.resultat);
	return e.retournee ? `${resultat} = ${operation}` : `${operation} = ${resultat}`;
}

/* ---------- Tirage ---------- */

/** Ce qu'un plan de série fixe d'avance ; le tirage ne choisit plus que les nombres. */
type Forme = Pick<EgaliteTrous, 'op' | 'inconnueEnPremier' | 'retournee'>;

type Choisir = (min: number, max: number) => number;

const PART_DIZAINES = 1 / 3; // + et - : palier « multiples de 10 au-delà de 100 »
const PART_GROS_FACTEUR = 0.15; // × : facteur donné 20, 25 ou 50 (« quelques »)

/** Une égalité de la forme. `grand` : palier des dizaines au-delà de 100 (+ et -), ou gros
 *  facteur donné (×) ; sans effet pour ÷. + et - partent d'un TOUT et de ses deux parties,
 *  rangés ensuite selon l'opération et la place de l'inconnue. */
function brouillon(forme: Forme, grand: boolean, choisir: Choisir): EgaliteTrous {
	switch (forme.op) {
		case '+':
		case '-': {
			const tout = grand ? 10 * choisir(11, 100) : choisir(12, DE_TETE_MAX);
			const partie = grand ? 10 * choisir(1, tout / 10 - 1) : choisir(2, tout - 2);
			const autre = tout - partie;
			// + : □ + partie = tout ; □ - partie = autre ; tout - □ = autre.
			if (forme.op === '+') return { ...forme, connu: partie, resultat: tout };
			return forme.inconnueEnPremier
				? { ...forme, connu: partie, resultat: autre }
				: { ...forme, connu: tout, resultat: autre };
		}
		case '×': {
			const reponse = choisir(2, TABLE_MAX);
			const connu = grand
				? FACTEURS_GROS[choisir(0, FACTEURS_GROS.length - 1)]
				: choisir(2, TABLE_MAX);
			return { ...forme, connu, resultat: connu * reponse };
		}
		case '÷': {
			const a = choisir(2, DIVISION_MAX);
			const quotient = choisir(2, DIVISION_MAX);
			// □ ÷ a = quotient ; (a × quotient) ÷ □ = quotient, la réponse étant a.
			return forme.inconnueEnPremier
				? { ...forme, connu: a, resultat: quotient }
				: { ...forme, connu: a * quotient, resultat: quotient };
		}
	}
}

/** Valeurs parcourues par l'énumération : tout le palier « de tête », puis les dizaines
 *  jusqu'à 1 000. Couvre le domaine de chaque opération. */
const VALEURS_ENUMEREES: readonly number[] = [
	...Array.from({ length: DE_TETE_MAX - NOMBRE_MIN + 1 }, (_, i) => NOMBRE_MIN + i),
	...Array.from({ length: 90 }, (_, i) => 110 + 10 * i),
];

/** Les égalités de la forme, dans un ordre fixe (énumération de `tirerOuEnumerer`). */
function* candidatsForme(forme: Forme): Generator<EgaliteTrous> {
	for (const connu of VALEURS_ENUMEREES)
		for (const resultat of VALEURS_ENUMEREES) yield { ...forme, connu, resultat };
}

/** Une égalité tirable de la forme, que `libre` accepte (série : triplet pas encore posé). */
function tirerDansForme(
	forme: Forme,
	grand: boolean,
	r: () => number,
	libre: (e: EgaliteTrous) => boolean,
): EgaliteTrous {
	const choisir: Choisir = (min, max) => entre(r, min, max);
	return tirerOuEnumerer(
		() => brouillon(forme, grand, choisir),
		(e) => estTirable(e) && libre(e),
		() => candidatsForme(forme),
		estTirable,
	);
}

/** Place de l'inconnue : moitié-moitié, sauf ÷ (□ ÷ a trois fois sur quatre, a ÷ □ une). */
const tirerPlace = (op: OperationEgalite, r: () => number): boolean =>
	r() < (op === '÷' ? 3 / 4 : 1 / 2);
const tirerGrand = (op: OperationEgalite, r: () => number): boolean =>
	r() < (op === '×' ? PART_GROS_FACTEUR : PART_DIZAINES);

/** Tirage isolé (sprint, révision, `generate`) : + 30 %, - 30 %, × 28 %, ÷ 12 % ; une
 *  égalité retournée sur trois. */
export function tirerEgalite(r: () => number = randFloat): EgaliteTrous {
	const u = r();
	const op: OperationEgalite = u < 0.3 ? '+' : u < 0.6 ? '-' : u < 0.88 ? '×' : '÷';
	const forme: Forme = { op, inconnueEnPremier: tirerPlace(op, r), retournee: r() < 1 / 3 };
	return tirerDansForme(forme, tirerGrand(op, r), r, () => true);
}

/** Clé de doublon d'une série : deux égalités de même triplet ne vont pas ensemble
 *  (□ + 25 = 80 et 80 = 25 + □), quels que soient place et sens. */
const cleTriplet = (e: EgaliteTrous): string => `${e.op}|${e.connu}|${e.resultat}`;

/** Série de `count` égalités (fiche, bilan, impression, lien partagé) : exactement
 *  round(count / 3) retournées, floor(15 % de count) divisions, le reste réparti entre +, -
 *  et × à un près (le surplus attribué par `r`), aucun triplet deux fois, ordre mélangé. */
export function tirerSerieEgalites(count: number, r: () => number = randFloat): EgaliteTrous[] {
	const n = Math.max(0, Math.floor(count));
	const nDivisions = Math.floor((15 * n) / 100);
	const reste = n - nDivisions;
	const surplus = sample(['+', '-', '×'] as const, reste % 3, r);
	const ops: OperationEgalite[] = [];
	for (const op of ['+', '-', '×'] as const) {
		const nombre = Math.floor(reste / 3) + (surplus.includes(op) ? 1 : 0);
		for (let i = 0; i < nombre; i++) ops.push(op);
	}
	for (let i = 0; i < nDivisions; i++) ops.push('÷');
	const rangs = Array.from({ length: n }, (_, i) => i);
	const retournees = new Set(sample(rangs, Math.round(n / 3), r));
	const poses = new Set<string>();
	const serie = ops.map((op, i) => {
		const forme: Forme = { op, inconnueEnPremier: tirerPlace(op, r), retournee: retournees.has(i) };
		const e = tirerDansForme(forme, tirerGrand(op, r), r, (x) => !poses.has(cleTriplet(x)));
		poses.add(cleTriplet(e));
		return e;
	});
	return sample(serie, serie.length, r);
}

/** Lettre de la seconde leçon : n trois fois sur cinq, a et b une fois sur cinq chacune. */
export function tirerLettre(r: () => number = randFloat): LettreInconnue {
	const u = r();
	return u < 0.6 ? 'n' : u < 0.8 ? 'a' : 'b';
}

/* ---------- Correction ---------- */

/** Phrases assemblées, `false` sautée (la conclusion n'existe qu'en version lettre pour
 *  □ - a et □ ÷ a, où le calcul la dit déjà). */
const phrases = (morceaux: (string | false)[]): string =>
	morceaux.filter((m): m is string => m !== false).join(' ');

/** Les morceaux communs aux corrections d'une égalité, nombres déjà écrits (D15). */
interface MotsCorrection {
	/** Le nombre écrit dans l'opération, le résultat, la réponse. */
	k: string;
	c: string;
	R: string;
	/** « Tu trouves R. » (case) ou « Donc la lettre n vaut R. » (lettre, T1 du 30/12). */
	conclusion: string;
	/** La conclusion en version lettre seulement (`false` pour la case). */
	seulementLettre: string | false;
	verifie: string;
}

/** Une correction générale, et la ciblée de l'opération faite au lieu de l'inverse. */
interface Redaction {
	generale: string;
	ciblee?: { vise: number; texte: string };
}

/** □ + a = c : on enlève. Ciblée : l'addition faite (c + a). */
function correctionAddition(e: EgaliteTrous, m: MotsCorrection): Redaction {
	const { k, c, conclusion, verifie } = m;
	const enleve = `Enlève ${k} à ${c}.`;
	return {
		generale: phrases([enleve, conclusion, verifie]),
		ciblee: {
			vise: e.resultat + e.connu,
			texte: phrases([
				`Tu as ajouté ${k} à ${c}, mais ${c} est déjà le total.`,
				enleve,
				conclusion,
				verifie,
			]),
		},
	};
}

/** □ - a = c : on remet ce qu'on a enlevé ; a - □ = c : on cherche ce qu'on enlève.
 *  Ciblées : la soustraction refaite (c - a), ou l'addition (a + c). */
function correctionSoustraction(e: EgaliteTrous, m: MotsCorrection): Redaction {
	const { k, c, R, conclusion, seulementLettre, verifie } = m;
	if (e.inconnueEnPremier) {
		const remise = `${c} + ${k} = ${R}.`;
		return {
			generale: phrases([`Remets les ${k} enlevés.`, remise, seulementLettre, verifie]),
			ciblee: {
				vise: e.resultat - e.connu,
				texte: phrases([
					`Tu as encore enlevé ${k}.`,
					'Il faut les remettre.',
					remise,
					seulementLettre,
					verifie,
				]),
			},
		};
	}
	const calcul = `Calcule ${k} - ${c}.`;
	return {
		generale: phrases([
			`Cherche ce qu'il faut enlever à ${k} pour avoir ${c}.`,
			calcul,
			conclusion,
			verifie,
		]),
		ciblee: {
			vise: e.connu + e.resultat,
			texte: phrases([
				`Tu as ajouté, mais on enlève un nombre à ${k}.`,
				calcul,
				conclusion,
				verifie,
			]),
		},
	};
}

/** □ × a = c : la table, ou le comptage de a en a pour un gros facteur. Le fait de table
 *  porte la vérification : jamais retourné, facteurs dans l'ordre de l'énoncé. */
function correctionMultiplication(e: EgaliteTrous, m: MotsCorrection): Redaction {
	const { k, c, R, conclusion } = m;
	const fait = e.inconnueEnPremier ? `${R} × ${k} = ${c}.` : `${k} × ${R} = ${c}.`;
	if (e.connu <= TABLE_MAX)
		return { generale: phrases([`Cherche dans la table de ${k}.`, fait, conclusion]) };
	return {
		generale: phrases([
			`Compte de ${k} en ${k} jusqu'à ${c}.`,
			`Tu comptes ${R} fois ${k}.`,
			fait,
			conclusion,
		]),
	};
}

/** □ ÷ a = c : ce qu'on fait au nombre caché, puis on le défait (T2 du 30/12) ;
 *  a ÷ □ = c : la table de c. */
function correctionDivision(e: EgaliteTrous, m: MotsCorrection): Redaction {
	const { k, c, R, conclusion, seulementLettre, verifie } = m;
	if (e.inconnueEnPremier)
		return {
			generale: phrases([
				`Le nombre caché, divisé par ${k}, donne ${c}.`,
				`Multiplie ${c} par ${k}.`,
				`${c} × ${k} = ${R}.`,
				seulementLettre,
				verifie,
			]),
		};
	return {
		generale: phrases([
			`Cherche dans la table de ${c}.`,
			`${c} × ${R} = ${k}.`,
			conclusion,
			verifie,
		]),
	};
}

const CORRECTIONS: Record<OperationEgalite, (e: EgaliteTrous, m: MotsCorrection) => Redaction> = {
	'+': correctionAddition,
	'-': correctionSoustraction,
	'×': correctionMultiplication,
	'÷': correctionDivision,
};

/** Correction rédigée (contrat § 2.5, D7, D8, D15, T1, T2) : une étape par phrase, la
 *  vérification à la fin (sauf × : le fait de table la porte), « Tu trouves R. » (case) ou
 *  « Donc la lettre n vaut R. » (lettre). Jamais de « □ » : la correction est lue telle
 *  quelle par le lecteur d'écran. Ciblée sur l'opération de l'énoncé faite au lieu de
 *  l'inverse (+ et -), si la réponse visée se tape (au moins 1) et n'est pas la bonne.
 *  Espace insécable avant « : ». */
export function correctionEgalite(e: EgaliteTrous, s: SymboleInconnue): CorrectionSaisie {
	const v = reponseEgalite(e);
	const R = formatNombre(v);
	const lettre = s !== '□';
	const conclusion = lettre ? `Donc la lettre ${s} vaut ${R}.` : `Tu trouves ${R}.`;
	const { generale, ciblee } = CORRECTIONS[e.op](e, {
		k: formatNombre(e.connu),
		c: formatNombre(e.resultat),
		R,
		conclusion,
		seulementLettre: lettre && conclusion,
		verifie: `Vérifie\u00a0: ${ecrireEgalite(e, R)}.`,
	});
	if (!ciblee || ciblee.vise < 1 || ciblee.vise === v) return { generale };
	return { generale, ciblees: [{ reponse: String(ciblee.vise), texte: ciblee.texte }] };
}

/* ---------- Exercice ---------- */

/** L'exercice d'une égalité. Pure : la même égalité et le même symbole donnent le même
 *  exercice. `parle` : la case se dit « combien » à sa place (« Combien plus 25 égale 80 ? ») ;
 *  la lettre se dit, puis se nomme. La réponse n'est jamais dite. */
export function exerciceEgalite(e: EgaliteTrous, s: SymboleInconnue): Exercise {
	return {
		type: 'text',
		question: `${ecrireEgalite(e, s)}, donc ${s} = @`,
		answer: String(reponseEgalite(e)),
		egalite: true,
		parle:
			s === '□'
				? `${majusculeInitiale(ecrireEgalite(e, 'combien'))} ?`
				: `${ecrireEgalite(e, s)}. Quel nombre se cache derrière la lettre ${s} ?`,
		correction: correctionEgalite(e, s),
	};
}

function egaliteType(inconnue: 'case' | 'lettre', consigne: string): ExerciseType {
	const exercice = (e: EgaliteTrous): Exercise =>
		exerciceEgalite(e, inconnue === 'case' ? '□' : tirerLettre());
	return {
		consigne,
		generate: () => exercice(tirerEgalite()),
		generateSession: (count: number) => tirerSerieEgalites(count).map(exercice),
		check: checkNumerique,
		levels: ['cm1'],
	};
}

/* ---------- Catalogue ---------- */
export const EGALITES_TROUS_LESSONS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	{
		id: 'math-nombre-manquant',
		label: 'Je trouve le nombre manquant',
		motsCles: ['nombre manquant', 'égalité à trous', 'case', 'opération à trous'],
		exerciseType: egaliteType('case', 'Quel nombre va dans la case ?'),
		// Exemple jamais posé, ni aucune égalité sur 30, 40 et 70 (`estFaitEtayageEgalite`).
		// La case de l'exemple est dessinée (`dessinerCasesInconnues`) et dite « combien ».
		// Formulations T5 du 30/12 (relecture langue, arbitrage du pédagogue).
		etayage: [
			etayageRedige(
				'Le nombre manquant',
				'La case cache un nombre\u00a0: cherche-le, puis vérifie en le mettant dans la case.',
				[
					'Dans □ + 30 = 70, cherche combien il faut ajouter à 30 pour avoir 70.',
					'Enlève 30 à 70\u00a0: 70 - 30 = 40.',
					'Vérifie\u00a0: 40 + 30 = 70. Le nombre de la case est 40.',
				],
			),
		],
	},
	{
		id: 'math-lettre-inconnue',
		label: 'La lettre qui cache un nombre',
		motsCles: ['lettre', 'inconnue', 'nombre caché', 'algèbre'],
		exerciseType: egaliteType('lettre', 'Quel nombre se cache derrière la lettre ?'),
		// Exemple jamais posé, ni aucune égalité sur 6, 7 et 42 (`estFaitEtayageEgalite`).
		// Conclusion de la correction (T1) et formulations T4 du 30/12.
		etayage: [
			etayageRedige(
				'La lettre qui cache un nombre',
				'La lettre n remplace un nombre, comme une case. On le cherche de la même façon.',
				[
					"Dans 6 × n = 42, n est le nombre qu'on multiplie par 6 pour avoir 42.",
					'Cherche dans la table de 6\u00a0: 6 × 7 = 42.',
					'Donc la lettre n vaut 7. Avec la lettre a ou b, on fait pareil.',
				],
			),
		],
		// Commentaire du 29/12/2026 : seule la leçon de la case entre au sprint.
		excludeFromSprint: true,
	},
];
