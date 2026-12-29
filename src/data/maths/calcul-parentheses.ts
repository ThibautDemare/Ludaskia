/* ============================================================
   Calculs avec des parenthèses (#825, CM1) : leçon de calcul mental.
   Module PUR (aucun DOM, aucun effet de bord à l'import).

   Programme CM1 (`cm1-maths.md` l.135) : « effectuer un calcul contenant des
   parenthèses ». L'enfant saisit la valeur d'une expression à deux opérations dont une
   entre parenthèses, avec +, - et × (critère 4).

   Formes (lecture du 29/12/2026) : parenthèse EN FIN, a × (b + c), a × (b - c),
   a - (b + c), a - (b - c) ; parenthèse EN TÊTE, (a - b) × c, (a + b) × c, environ un item
   sur quatre. Ces six formes sont exactement celles que le critère 6 laisse passer parmi
   les 18 combinaisons de +, - et × quand les nombres valent au moins 2 : `estAdmissible`
   ne les liste pas, il applique les critères.

   Domaine (`estAdmissible`) : nombres de 2 à 99, parenthèse de 2 à 100, résultat de 0 à
   1 000, un facteur au plus 10 dans la multiplication finale (parenthèse calculée
   comprise : 7 × (20 + 8) oui, 12 × (20 + 8) non). Le critère 5 (de gauche à droite sans
   les parenthèses, le résultat change) vaut pour les parenthèses en fin seulement ; une
   parenthèse en tête se calcule justement de gauche à droite. Le critère 6 vaut pour
   toutes. Aucun négatif dans le bon calcul : la parenthèse vaut au moins 2 et le résultat
   au moins 0.

   Série (`tirerSerieParentheses`) : `nbParenthesesEnTete(n)` items en tête, les formes en
   tournante (une fiche de 8 montre les six), puis un mélange. Deux items ne posent jamais
   le même calcul à commutation près (6 × (4 + 3), 6 × (3 + 4), (4 + 3) × 6), ni la même
   clé de dédoublonnage de `core/build.ts` (`commKey` de l'énoncé et réponse) : le chemin
   `generateSession` ne recomplète pas une série amputée.

   Correction : `checkNumerique` ; la réponse est calculée et STOCKÉE à la génération.
   Après une erreur (`CorrectionSaisie`, #758), les deux étapes, une par phrase, jamais en
   chaîne : « D'abord la parenthèse : 4 + 3 = 7. Ensuite : 6 × 7 = 42. » Texte ciblé
   (arbitrage du 29/12) quand la saisie vaut le calcul fait de gauche à droite, pour une
   parenthèse en fin, et seulement si ce calcul ne donne pas un négatif (il ne se tape pas).

   Écriture : signe « - » ASCII, comme les autres énoncés de calcul mental (arbitrage du
   29/12). La lecture vocale dit les parenthèses (`core/tts-text.ts`), sans `parle`.

   Testabilité : tout l'aléa passe par un `r` injecté (`randFloat` par défaut, donc rejoué
   par `withSeed` pour le corrigé imprimé). Un `r` constant termine aussi : après
   `ESSAIS` rejets, la recherche passe à une énumération déterministe de la forme.
   ============================================================ */
import type { CorrectionSaisie, Exercise, ExerciseType } from '../../core/exercise';
import { checkNumerique } from '../../core/check-helpers';
import { commKey, randFloat } from '../../core/utils';
import { etayageRedige, type LessonInput } from '../_shared';

/* ---------- Représentation ---------- */

/** Opération d'une expression : « - » ASCII, écrit tel quel à l'écran. */
export type Operation = '+' | '-' | '×';

/** Expression à deux opérations dont une entre parenthèses, nombres dans l'ordre d'écriture.
 *  place 'fin'  : a externe (b interne c), ex. 6 × (4 + 3) ;
 *  place 'tete' : (a interne b) externe c, ex. (12 - 5) × 4. */
export interface ExpressionParentheses {
	place: 'tete' | 'fin';
	interne: Operation;
	externe: Operation;
	a: number;
	b: number;
	c: number;
}

/** Les six formes tirées par la leçon. */
export type FormeParentheses =
	'a×(b+c)' | 'a×(b-c)' | 'a-(b+c)' | 'a-(b-c)' | '(a-b)×c' | '(a+b)×c';

type Structure = Pick<ExpressionParentheses, 'place' | 'interne' | 'externe'>;

export const FORMES_PARENTHESES: Record<FormeParentheses, Structure> = {
	'a×(b+c)': { place: 'fin', interne: '+', externe: '×' },
	'a×(b-c)': { place: 'fin', interne: '-', externe: '×' },
	'a-(b+c)': { place: 'fin', interne: '+', externe: '-' },
	'a-(b-c)': { place: 'fin', interne: '-', externe: '-' },
	'(a-b)×c': { place: 'tete', interne: '-', externe: '×' },
	'(a+b)×c': { place: 'tete', interne: '+', externe: '×' },
};

/** Ordre de la tournante d'une série : les formes citées par le critère 4 d'abord. */
export const FORMES_EN_FIN: readonly FormeParentheses[] = [
	'a×(b+c)',
	'a-(b+c)',
	'a×(b-c)',
	'a-(b-c)',
];
export const FORMES_EN_TETE: readonly FormeParentheses[] = ['(a-b)×c', '(a+b)×c'];
const FORMES: readonly FormeParentheses[] = [...FORMES_EN_FIN, ...FORMES_EN_TETE];

/** Forme d'une expression, ou `undefined` si sa structure n'est pas l'une des six. */
export function formeDe(e: ExpressionParentheses): FormeParentheses | undefined {
	return FORMES.find((f) => {
		const s = FORMES_PARENTHESES[f];
		return s.place === e.place && s.interne === e.interne && s.externe === e.externe;
	});
}

/* ---------- Évaluation ---------- */

function appliquer(x: number, op: Operation, y: number): number {
	switch (op) {
		case '+':
			return x + y;
		case '-':
			return x - y;
		case '×':
			return x * y;
	}
}

/** Les deux nombres de la parenthèse, dans l'ordre d'écriture. */
function operandesParenthese(e: ExpressionParentheses): [number, number] {
	return e.place === 'fin' ? [e.b, e.c] : [e.a, e.b];
}

/** Valeur de la parenthèse : fin → b interne c ; tête → a interne b. */
export function valeurParenthese(e: ExpressionParentheses): number {
	const [x, y] = operandesParenthese(e);
	return appliquer(x, e.interne, y);
}

/** Les deux nombres de la dernière opération du bon calcul, parenthèse calculée. */
function derniereOperation(e: ExpressionParentheses): [number, number] {
	const p = valeurParenthese(e);
	return e.place === 'fin' ? [e.a, p] : [p, e.c];
}

/** Bonne valeur : fin → a externe p ; tête → p externe c. */
export function evaluer(e: ExpressionParentheses): number {
	const [g, d] = derniereOperation(e);
	return appliquer(g, e.externe, d);
}

/** La suite écrite x1 o1 x2 o2 x3, parenthèses effacées. */
function suiteEcrite(e: ExpressionParentheses): [number, Operation, number, Operation, number] {
	return e.place === 'fin'
		? [e.a, e.externe, e.b, e.interne, e.c]
		: [e.a, e.interne, e.b, e.externe, e.c];
}

/** Critère 5 : de gauche à droite, sans tenir compte des parenthèses. Égal à `evaluer`
 *  pour une parenthèse en tête. */
export function evaluerGaucheADroite(e: ExpressionParentheses): number {
	const [x1, o1, x2, o2, x3] = suiteEcrite(e);
	return appliquer(appliquer(x1, o1, x2), o2, x3);
}

/** Critère 6 : l'écriture SANS parenthèses, lue avec la priorité usuelle (× avant + et -,
 *  puis de gauche à droite). Peut être négative : (12 - 5) × 4 → 12 - 5 × 4 = -8. */
export function evaluerSansParentheses(e: ExpressionParentheses): number {
	const [x1, o1, x2, o2, x3] = suiteEcrite(e);
	return o2 === '×' && o1 !== '×'
		? appliquer(x1, o1, x2 * x3)
		: appliquer(appliquer(x1, o1, x2), o2, x3);
}

/* ---------- Domaine ---------- */

const NOMBRE_MIN = 2; // ni 0 ni 1 (lecture du 29/12)
const NOMBRE_MAX = 99; // 1 ou 2 chiffres (critère 4)
const PARENTHESE_MAX = 100; // calcul mental jusqu'à 100 (lecture du 29/12)
const RESULTAT_MAX = 1000; // critère 4
const FACTEUR_MAX = 10; // un facteur au plus 10 dans la multiplication finale (29/12)

const estNombreAdmis = (n: number): boolean =>
	Number.isInteger(n) && n >= NOMBRE_MIN && n <= NOMBRE_MAX;

/** Vrai ssi l'expression respecte les critères 4 à 8 et les lectures du 29/12 (voir l'en-tête). */
export function estAdmissible(e: ExpressionParentheses): boolean {
	if (!estNombreAdmis(e.a) || !estNombreAdmis(e.b) || !estNombreAdmis(e.c)) return false;
	const p = valeurParenthese(e);
	if (p < NOMBRE_MIN || p > PARENTHESE_MAX) return false;
	const v = evaluer(e);
	if (v < 0 || v > RESULTAT_MAX) return false;
	if (e.externe === '×' && Math.min(...derniereOperation(e)) > FACTEUR_MAX) return false;
	if (e.place === 'fin' && evaluerGaucheADroite(e) === v) return false;
	return evaluerSansParentheses(e) !== v;
}

/** Le calcul posé, à commutation près : deux expressions de même clé font faire les mêmes
 *  opérations sur les mêmes nombres (6 × (4 + 3), 6 × (3 + 4) et (4 + 3) × 6). */
function cleCalcul(e: ExpressionParentheses): string {
	const noeud = (op: Operation, g: string, d: string): string =>
		op !== '-' && d < g ? `${op}[${d},${g}]` : `${op}[${g},${d}]`;
	const [x, y] = operandesParenthese(e);
	const dedans = noeud(e.interne, String(x), String(y));
	return e.place === 'fin'
		? noeud(e.externe, String(e.a), dedans)
		: noeud(e.externe, dedans, String(e.c));
}

/** L'exemple de l'étayage (#490 : jamais posé), avec ses jumeaux par commutation. */
const EXEMPLE_ETAYAGE: ExpressionParentheses = {
	place: 'fin',
	interne: '+',
	externe: '×',
	a: 5,
	b: 2,
	c: 6,
};

/** Vrai pour 5 × (2 + 6), 5 × (6 + 2), (2 + 6) × 5 et (6 + 2) × 5. */
export function estExempleEtayage(e: ExpressionParentheses): boolean {
	return cleCalcul(e) === cleCalcul(EXEMPLE_ETAYAGE);
}

/* ---------- Écriture ---------- */

const ecrireOperation = (x: number, op: Operation, y: number): string => `${x} ${op} ${y}`;

/** Écriture affichée, sans « = » : « 6 × (4 + 3) », « (12 - 5) × 4 », « 40 - (12 + 9) ». */
export function ecrireExpression(e: ExpressionParentheses): string {
	return e.place === 'fin'
		? `${e.a} ${e.externe} (${ecrireOperation(e.b, e.interne, e.c)})`
		: `(${ecrireOperation(e.a, e.interne, e.b)}) ${e.externe} ${e.c}`;
}

const enonce = (e: ExpressionParentheses): string => `${ecrireExpression(e)} = @`;

/** Clé de dédoublonnage de la fiche (`cleItem` de core/build.ts, sans figure). */
const cleFiche = (e: ExpressionParentheses): string =>
	`${commKey(enonce(e))}¦${String(evaluer(e))}`;

/* ---------- Tirage ---------- */

type Choisir = (min: number, max: number) => number;

/** Une expression de la forme, nombres pris par `choisir` (bornes comprises). Calibrage
 *  (avis pedagogue-primaire) : surtout des petits nombres, les deux chiffres en
 *  a - (b + c) et a × (b + c). Les bornes dépendantes construisent une parenthèse d'au
 *  moins 2 et une soustraction finale positive ; le reste passe par `estAdmissible`. */
function brouillon(forme: FormeParentheses, choisir: Choisir): ExpressionParentheses {
	const s = FORMES_PARENTHESES[forme];
	switch (forme) {
		case 'a×(b+c)': {
			const a = choisir(2, 9);
			const b = choisir(2, 25);
			return { ...s, a, b, c: choisir(2, 9) };
		}
		case 'a×(b-c)': {
			const a = choisir(2, 9);
			const b = choisir(5, 20);
			return { ...s, a, b, c: choisir(2, b - 2) };
		}
		case 'a-(b+c)': {
			const b = choisir(2, 40);
			const c = choisir(2, 9);
			return { ...s, a: choisir(Math.max(20, b + c), 99), b, c };
		}
		case 'a-(b-c)': {
			const b = choisir(5, 20);
			const c = choisir(2, b - 2);
			return { ...s, a: choisir(Math.max(10, b - c), 40), b, c };
		}
		case '(a-b)×c': {
			const a = choisir(5, 20);
			const b = choisir(2, a - 2);
			return { ...s, a, b, c: choisir(2, 9) };
		}
		case '(a+b)×c': {
			const a = choisir(2, 15);
			const b = choisir(2, 9);
			return { ...s, a, b, c: choisir(2, 9) };
		}
	}
}

/** Entier de [min, max] tiré par `r` (borné : un `r` qui rendrait 1 reste dans la plage). */
function entre(r: () => number, min: number, max: number): number {
	const n = max - min + 1;
	return min + Math.min(n - 1, Math.floor(r() * n));
}

function piocher<T>(r: () => number, t: readonly T[]): T {
	return t[Math.min(t.length - 1, Math.floor(r() * t.length))];
}

/** Première expression de la forme acceptée par `accepte`, dans un ordre fixe : les choix
 *  de `brouillon` parcourus comme un compteur kilométrique (le dernier choix tourne le plus
 *  vite ; ceux qui le suivent repartent de leur minimum quand un choix avance). */
function chercherDansLOrdre(
	forme: FormeParentheses,
	accepte: (e: ExpressionParentheses) => boolean,
): ExpressionParentheses | undefined {
	const chemin: number[] = [];
	for (;;) {
		const etendues: number[] = [];
		const e = brouillon(forme, (min, max) => {
			const rang = etendues.length;
			etendues.push(max - min + 1);
			return min + Math.min(chemin[rang] ?? 0, max - min);
		});
		if (accepte(e)) return e;
		let i = etendues.length - 1;
		while (i >= 0 && (chemin[i] ?? 0) + 1 >= etendues[i]) i--;
		if (i < 0) return undefined;
		chemin[i] = (chemin[i] ?? 0) + 1;
		chemin.length = i + 1;
	}
}

/** Repli de dernier recours, admissible pour chaque forme (jamais atteint : chaque forme a
 *  des expressions admissibles dans ses plages). */
const REPLIS: Record<FormeParentheses, ExpressionParentheses> = {
	'a×(b+c)': { ...FORMES_PARENTHESES['a×(b+c)'], a: 6, b: 4, c: 3 },
	'a×(b-c)': { ...FORMES_PARENTHESES['a×(b-c)'], a: 7, b: 20, c: 8 },
	'a-(b+c)': { ...FORMES_PARENTHESES['a-(b+c)'], a: 40, b: 12, c: 9 },
	'a-(b-c)': { ...FORMES_PARENTHESES['a-(b-c)'], a: 30, b: 15, c: 6 },
	'(a-b)×c': { ...FORMES_PARENTHESES['(a-b)×c'], a: 12, b: 5, c: 4 },
	'(a+b)×c': { ...FORMES_PARENTHESES['(a+b)×c'], a: 9, b: 6, c: 3 },
};

const ESSAIS = 50;

const estTirable = (e: ExpressionParentheses): boolean => estAdmissible(e) && !estExempleEtayage(e);

/** Une expression tirable de la forme, que `libre` accepte (série : pas déjà posée). */
function tirerDansForme(
	forme: FormeParentheses,
	r: () => number,
	libre: (e: ExpressionParentheses) => boolean,
): ExpressionParentheses {
	const choisir: Choisir = (min, max) => entre(r, min, max);
	for (let essai = 0; essai < ESSAIS; essai++) {
		const e = brouillon(forme, choisir);
		if (estTirable(e) && libre(e)) return e;
	}
	return (
		chercherDansLOrdre(forme, (e) => estTirable(e) && libre(e)) ??
		chercherDansLOrdre(forme, estTirable) ??
		REPLIS[forme]
	);
}

/** Une expression admissible de la forme demandée, hors exemple d'étayage. */
export function tirerExpression(
	forme: FormeParentheses,
	r: () => number = randFloat,
): ExpressionParentheses {
	return tirerDansForme(forme, r, () => true);
}

/** Formes en fin pondérées pour un tirage isolé : celles du critère 4 comptent double. */
const FORMES_EN_FIN_PONDEREES: readonly FormeParentheses[] = [
	'a×(b+c)',
	'a×(b+c)',
	'a-(b+c)',
	'a-(b+c)',
	'a×(b-c)',
	'a-(b-c)',
];

/** Tirage isolé (révision, `generate`) : parenthèse en tête une fois sur quatre. */
export function tirerExpressionSeule(r: () => number = randFloat): ExpressionParentheses {
	const forme = r() < 1 / 4 ? piocher(r, FORMES_EN_TETE) : piocher(r, FORMES_EN_FIN_PONDEREES);
	return tirerExpression(forme, r);
}

/** Nombre d'items à parenthèse en tête dans une série de `count` : à moins de 1 de
 *  count / 4, toujours minoritaires (2 sur une fiche de 8, 1 sur un bilan de 3). */
export function nbParenthesesEnTete(count: number): number {
	return Math.max(0, Math.floor((count + 1) / 4));
}

/** Mélange de Fisher-Yates conduit par `r` (et non par l'aléa global). */
function melanger<T>(t: readonly T[], r: () => number): T[] {
	const c = [...t];
	for (let i = c.length - 1; i > 0; i--) {
		const j = Math.min(i, Math.floor(r() * (i + 1)));
		[c[i], c[j]] = [c[j], c[i]];
	}
	return c;
}

/** Série de `count` expressions distinctes (calcul et clé de fiche), mélangée (voir l'en-tête). */
export function tirerSerieParentheses(
	count: number,
	r: () => number = randFloat,
): ExpressionParentheses[] {
	const nTete = nbParenthesesEnTete(count);
	const plan: FormeParentheses[] = [];
	for (let i = 0; i < count - nTete; i++) plan.push(FORMES_EN_FIN[i % FORMES_EN_FIN.length]);
	for (let i = 0; i < nTete; i++) plan.push(FORMES_EN_TETE[i % FORMES_EN_TETE.length]);
	const calculs = new Set<string>();
	const cles = new Set<string>();
	const serie = plan.map((forme) => {
		const e = tirerDansForme(forme, r, (x) => !calculs.has(cleCalcul(x)) && !cles.has(cleFiche(x)));
		calculs.add(cleCalcul(e));
		cles.add(cleFiche(e));
		return e;
	});
	return melanger(serie, r);
}

/* ---------- Correction et exercice ---------- */

/** Les deux étapes du bon calcul, une par phrase. */
function etapesCorrection(e: ExpressionParentheses): string {
	const [x, y] = operandesParenthese(e);
	const [g, d] = derniereOperation(e);
	return `D'abord la parenthèse : ${ecrireOperation(x, e.interne, y)} = ${valeurParenthese(e)}. Ensuite : ${ecrireOperation(g, e.externe, d)} = ${evaluer(e)}.`;
}

/** Correction rédigée : les étapes ; et, pour une parenthèse en fin, un texte ciblé sur le
 *  calcul fait de gauche à droite, sauf si ce calcul donne un négatif (réponse impossible
 *  à saisir). Pour une parenthèse en tête, ce calcul est le bon : pas de ciblée. */
export function correctionParentheses(e: ExpressionParentheses): CorrectionSaisie {
	const generale = etapesCorrection(e);
	const gaucheADroite = evaluerGaucheADroite(e);
	if (e.place === 'tete' || gaucheADroite < 0) return { generale };
	return {
		generale,
		ciblees: [
			{
				reponse: String(gaucheADroite),
				texte: `${gaucheADroite}, c'est le calcul fait de gauche à droite, sans commencer par la parenthèse. ${generale}`,
			},
		],
	};
}

/** L'exercice d'une expression. Pure : la même expression donne le même exercice. */
export function exerciceParentheses(e: ExpressionParentheses): Exercise {
	return {
		type: 'text',
		question: enonce(e),
		answer: String(evaluer(e)),
		correction: correctionParentheses(e),
	};
}

function parenthesesType(): ExerciseType {
	return {
		consigne: 'Calcule. Commence par les parenthèses.',
		generate: () => exerciceParentheses(tirerExpressionSeule()),
		generateSession: (count: number) => tirerSerieParentheses(count).map(exerciceParentheses),
		check: checkNumerique,
		levels: ['cm1'],
	};
}

/* ---------- Catalogue ---------- */
export const CALCUL_PARENTHESES_LESSONS: (LessonInput & { excludeFromSprint?: boolean })[] = [
	{
		id: 'math-calcul-parentheses',
		label: 'Calculs avec des parenthèses',
		motsCles: ['parenthèse', 'entre parenthèses', 'deux calculs'],
		exerciseType: parenthesesType(),
		// Exemple jamais posé par la leçon (`estExempleEtayage`). Lu à voix haute : la
		// parenthèse de l'exemple s'entend (`texteParle`).
		etayage: [
			etayageRedige(
				'Calculer avec des parenthèses',
				"On calcule toujours d'abord ce qui est entre parenthèses, que la parenthèse soit au début ou à la fin du calcul.",
				[
					"Cherche le calcul entre parenthèses : dans 5 × (2 + 6), c'est 2 + 6.",
					"Fais-le d'abord : 2 + 6 = 8.",
					'Remplace la parenthèse par son résultat, puis finis le calcul : 5 × 8 = 40.',
				],
			),
		],
		// Deux étapes à garder en tête (lecture du 29/12/2026) : hors chrono, comme le palier 2
		// de la fraction d'une grandeur (#758).
		excludeFromSprint: true,
	},
];
