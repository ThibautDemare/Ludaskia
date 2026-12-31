/* ============================================================
   #760 : lecteurs et oracles PROPRES AUX TESTS, partagés par
   `cm1-760-probabilites.test.ts`, `cm1-760-denombrement.test.ts` et
   `figures-roue.test.ts`. Pas une suite : le nom sans `.test.` le tient hors de l'include
   de Vitest. Ses détecteurs ont leurs témoins dans `cm1-760-lecteurs.test.ts`, qui tourne
   SANS le code de #760 : un lecteur trop permissif rendrait les trois suites vertes à vide,
   un lecteur faux les rendrait rouges pour une mauvaise raison.

   Rien ici n'importe le code de #760. Tout est dérivé des textes validés par le
   pedagogue-primaire le 31/12/2026, du tableau de son matériau (§ 2) et des premiers
   principes : compter les cas favorables, programmation dynamique pour les pièces,
   recherche exhaustive pour les boîtes, énumération des associations.
   ============================================================ */
import type { Exercise } from '../src/core/exercise';

export type ExQcm = Extract<Exercise, { type: 'qcm' }>;
export type ExProbleme = Extract<Exercise, { type: 'probleme' }>;
export type Sorte = 'issues' | 'classement' | 'comparaison';

export const NBSP = '\u00A0';
export const MOINS = '\u2212';
export const norm = (s: string): string => s.replace(/\s+/g, ' ').trim();
export const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));
export const mod360 = (x: number): number => ((x % 360) + 360) % 360;

/** Espaces insécables admises : U+00A0, et l'insécable fine U+202F. */
const INSECABLE = /[\u00A0\u202F]/;
/**
 * Écarts typographiques d'un texte IMPRIMÉ (correction A6 : le « : » de « Événement : « … » »
 * partait seul en début de ligne). Chaque « : ; ? ! » et chaque « » » sont précédés d'une
 * espace INSÉCABLE, chaque « « » en est suivi. Une espace sécable (ou rien du tout) à ces
 * places est un écart : coller la ponctuation n'est pas plus juste que la laisser se couper.
 * Ne lit pas `norm()` : il écrase justement les insécables en espaces ordinaires.
 */
export function espacesSecables(texte: string): string[] {
	const ecarts: string[] = [];
	const chars = [...texte];
	const voir = (i: number): string => `« ${chars.slice(Math.max(0, i - 12), i + 12).join('')} »`;
	chars.forEach((c, i) => {
		if (/[:;?!»]/.test(c) && !INSECABLE.test(chars[i - 1] ?? ''))
			ecarts.push(`pas d'insécable avant « ${c} » : ${voir(i)}`);
		if (c === '«' && !INSECABLE.test(chars[i + 1] ?? ''))
			ecarts.push(`pas d'insécable après « « » : ${voir(i)}`);
	});
	return ecarts;
}

/* ============================================================
   PROBABILITÉS : textes fixés
   ============================================================ */

export const CHOIX: readonly string[] = [
	'Impossible',
	'Peu probable',
	'Une chance sur deux',
	'Probable',
	'Certain',
];
export type Etiquette =
	'Impossible' | 'Peu probable' | 'Une chance sur deux' | 'Probable' | 'Certain';
export const EGALITE = 'Les deux ont autant de chances.';
export const Q_ISSUES = 'Quelles sont toutes les issues possibles ?';
export const Q_COMPARAISON = 'Quel événement est le plus probable ?';
export const CONSIGNE_PROBA = "Lis bien l'expérience, puis choisis ta réponse.";
export const CONSIGNE_PROBA_IMPRIMEE = "Lis bien l'expérience, puis coche la bonne réponse.";
export const PREAMBULE_DE = 'On lance un dé. Ses 6 faces sont numérotées de 1 à 6.';
export const PREAMBULE_PIECE = 'On lance une pièce. Elle tombe sur pile ou sur face.';
export const FIN_ROUE = "On fait tourner la roue et on note la couleur où elle s'arrête.";
export const EXPLICATION_ISSUES_DE =
	"Le dé a 6 faces : on peut obtenir 1, 2, 3, 4, 5 ou 6. Il n'y a pas de face 0.";

/* ============================================================
   PROBABILITÉS : lecteur d'expérience et d'événement
   ============================================================ */

export type Couleur = 'rouge' | 'bleu' | 'vert' | 'jaune';
export const COULEURS: readonly Couleur[] = ['rouge', 'bleu', 'vert', 'jaune'];
const FACES = ['1', '2', '3', '4', '5', '6'];
export const feminin = (c: Couleur): string => (c === 'bleu' || c === 'vert' ? `${c}e` : c);
const couleurMasculine = (mot: string, pluriel: boolean): Couleur | undefined =>
	COULEURS.find((c) => mot === (pluriel ? `${c}s` : c));
const couleurFeminine = (mot: string, pluriel: boolean): Couleur | undefined =>
	COULEURS.find((c) => mot === (pluriel ? `${feminin(c)}s` : feminin(c)));

export interface Experience {
	kind: 'de' | 'piece' | 'sac' | 'roue';
	/** Issue → poids (faces, côtés, jetons, parts ; roue inégale : 3 contre 1), ordre d'écriture.
	 *  Roue inégale : le texte ne donne pas l'angle ; 3 contre 1 est le cas le plus serré admis
	 *  (petite part de 90°, un quart exactement), et toute petite part de 60 à 90° donne la même
	 *  étiquette. L'angle se vérifie à part, sur le dessin. */
	poids: Map<string, number>;
	/** Clé des tables du corpus : `de`, `piece`, `sac:bleu1,rouge3`, `roue4:…`, `roue-inegale`. */
	cle: string;
	/** Roue : la phrase de partage relue (« partagée en 4 parts égales : 3 rouges, 1 bleue. »). */
	partage?: string;
	inegale?: { grande: Couleur; petite: Couleur };
}

export const compo = (poids: Map<string, number>): string =>
	[...poids]
		.map(([c, n]) => `${c}${n}`)
		.sort()
		.join(',');

/** « 3 jetons rouges et 1 jeton bleu » ; « 4 jetons rouges, 2 jetons bleus et 2 jetons verts ». */
function lireJetons(texte: string): Map<string, number> {
	const morceaux = texte.split(/, | et /);
	const reecrit =
		morceaux.length === 1
			? morceaux[0]
			: `${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}`;
	if (reecrit !== texte) throw new Error(`composition mal ponctuée : « ${texte} »`);
	const poids = new Map<string, number>();
	for (const m of morceaux) {
		const r = /^(\d+) (jetons?) (\S+)$/.exec(m);
		if (!r) throw new Error(`composition illisible : « ${m} »`);
		const n = Number(r[1]);
		const pluriel = n > 1;
		const c = couleurMasculine(r[3], pluriel);
		if (n < 1 || (r[2] === 'jetons') !== pluriel || !c || poids.has(c))
			throw new Error(`composition mal accordée ou répétée : « ${m} »`);
		poids.set(c, n);
	}
	return poids;
}

/** « 3 rouges, 1 bleue » (parts : féminin), dont la somme fait le nombre de parts annoncé. */
function lireParts(texte: string, total: number): Map<string, number> {
	const poids = new Map<string, number>();
	for (const m of texte.split(', ')) {
		const r = /^(\d+) (\S+)$/.exec(m);
		if (!r) throw new Error(`partage illisible : « ${m} »`);
		const n = Number(r[1]);
		const c = couleurFeminine(r[2], n > 1);
		if (n < 1 || !c || poids.has(c)) throw new Error(`partage mal accordé ou répété : « ${m} »`);
		poids.set(c, n);
	}
	const somme = [...poids.values()].reduce((s, n) => s + n, 0);
	if (somme !== total)
		throw new Error(`partage en ${total} parts, ${somme} comptées : « ${texte} »`);
	return poids;
}

const FIN_ROUE_RE = "On fait tourner la roue et on note la couleur où elle s'arrête\\.";
const RE_SAC = /^Un sac contient (.+?)\. On tire un jeton sans regarder\.(?: |$)/;
const RE_ROUE = new RegExp(
	`^La roue est (partagée en (\\d+) parts égales : (.+?)\\.) ${FIN_ROUE_RE}(?: |$)`,
);
const RE_ROUE_INEGALE = new RegExp(
	`^La roue est (partagée en 2 parts inégales : une très grande part (\\S+) et une petite part (\\S+)\\.) ${FIN_ROUE_RE}(?: |$)`,
);

/** Relit le préambule d'une question (déjà normalisée) ; rend l'expérience et la suite.
 *  Lève sur toute expérience hors du critère 4 (deux dés, cartes, sac sans composition…). */
export function lireExperience(q: string): { exp: Experience; reste: string } {
	if (q.startsWith(`${PREAMBULE_DE} `)) {
		const poids = new Map(FACES.map((f) => [f, 1]));
		return { exp: { kind: 'de', poids, cle: 'de' }, reste: q.slice(PREAMBULE_DE.length + 1) };
	}
	if (q.startsWith(`${PREAMBULE_PIECE} `)) {
		const poids = new Map([
			['pile', 1],
			['face', 1],
		]);
		return {
			exp: { kind: 'piece', poids, cle: 'piece' },
			reste: q.slice(PREAMBULE_PIECE.length + 1),
		};
	}
	const sac = RE_SAC.exec(q);
	if (sac) {
		const poids = lireJetons(sac[1]);
		return {
			exp: { kind: 'sac', poids, cle: `sac:${compo(poids)}` },
			reste: q.slice(sac[0].length),
		};
	}
	const roue = RE_ROUE.exec(q);
	if (roue) {
		const n = Number(roue[2]);
		const poids = lireParts(roue[3], n);
		return {
			exp: { kind: 'roue', poids, cle: `roue${n}:${compo(poids)}`, partage: roue[1] },
			reste: q.slice(roue[0].length),
		};
	}
	const inegale = RE_ROUE_INEGALE.exec(q);
	if (inegale) {
		const grande = couleurFeminine(inegale[2], false);
		const petite = couleurFeminine(inegale[3], false);
		if (!grande || !petite || grande === petite)
			throw new Error(`roue inégale illisible : « ${inegale[1]} »`);
		const poids = new Map<string, number>([
			[grande, 3],
			[petite, 1],
		]);
		return {
			exp: {
				kind: 'roue',
				poids,
				cle: 'roue-inegale',
				partage: inegale[1],
				inegale: { grande, petite },
			},
			reste: q.slice(inegale[0].length),
		};
	}
	throw new Error(`expérience illisible (critère 4) : « ${q} »`);
}

const faces = (garde: (f: number) => boolean): Set<string> =>
	new Set(FACES.filter((f) => garde(Number(f))));

/** Issues qui réalisent un événement, relues sur son texte. */
export function lireEvenement(exp: Experience, texte: string): Set<string> {
	if (exp.kind === 'de') {
		let m = /^On obtient (\d+)\.$/.exec(texte);
		if (m) {
			const n = Number(m[1]);
			return faces((f) => f === n);
		}
		if (texte === 'On obtient un nombre pair.') return faces((f) => f % 2 === 0);
		if (texte === 'On obtient un nombre impair.') return faces((f) => f % 2 === 1);
		m = /^On obtient un nombre plus grand que (\d+)\.$/.exec(texte);
		if (m) {
			const n = Number(m[1]);
			return faces((f) => f > n);
		}
		m = /^On obtient un nombre plus petit que (\d+)\.$/.exec(texte);
		if (m) {
			const n = Number(m[1]);
			return faces((f) => f < n);
		}
		m = /^On obtient un autre nombre que (\d+)\.$/.exec(texte);
		if (m) {
			const n = Number(m[1]);
			return faces((f) => f !== n);
		}
		throw new Error(`événement du dé illisible : « ${texte} »`);
	}
	if (exp.kind === 'piece') {
		if (texte === 'On obtient pile.') return new Set(['pile']);
		if (texte === 'On obtient face.') return new Set(['face']);
		throw new Error(`événement de la pièce illisible : « ${texte} »`);
	}
	if (exp.kind === 'sac') {
		const mots = texte.toLowerCase().split(/[^\p{L}]+/u);
		if (
			!texte.startsWith('On tire ') ||
			!texte.endsWith('.') ||
			mots.some((m) => ['pas', 'autre', 'aucun', 'deux'].includes(m))
		)
			throw new Error(`événement du sac illisible : « ${texte} »`);
		const couleurs = mots.flatMap((m) => COULEURS.filter((c) => c === m));
		if (!couleurs.length) throw new Error(`événement du sac sans couleur : « ${texte} »`);
		return new Set(couleurs);
	}
	const m = /^La roue s'arrête sur une part (\S+?)(?: ou sur une part (\S+?))?\.$/.exec(texte);
	if (!m) throw new Error(`événement de la roue illisible (texte validé) : « ${texte} »`);
	const mots = m[2] ? [m[1], m[2]] : [m[1]];
	const lues = mots
		.map((w) => couleurFeminine(w, false))
		.filter((c): c is Couleur => c !== undefined);
	if (lues.length !== mots.length) throw new Error(`couleur de roue mal accordée : « ${texte} »`);
	return new Set(lues);
}

export function chances(exp: Experience, issues: Set<string>): { f: number; t: number } {
	let f = 0;
	let t = 0;
	for (const [issue, p] of exp.poids) {
		t += p;
		if (issues.has(issue)) f += p;
	}
	return { f, t };
}

/** Critère 6 et précision du 31/12 : 0 ; au plus un quart ; une demie ; au moins trois quarts
 *  (sans être 1) ; 1. Tout le reste n'est PAS classable (réservé à la comparaison). */
export function etiquetteAttendue(f: number, t: number): Etiquette | null {
	if (f === 0) return 'Impossible';
	if (f === t) return 'Certain';
	if (2 * f === t) return 'Une chance sur deux';
	if (4 * f <= t) return 'Peu probable';
	if (4 * f >= 3 * t) return 'Probable';
	return null;
}

const deuxIssues = (exp: Experience, issues: Set<string>): boolean =>
	exp.poids.size === 2 && issues.size === 1 && [...issues].every((i) => exp.poids.has(i));
/** Critère 8 : deux issues NON équiprobables, l'événement en est une (« une chance sur deux » faux). */
export const estPiege = (exp: Experience, issues: Set<string>): boolean =>
	deuxIssues(exp, issues) && new Set(exp.poids.values()).size === 2;
/** Critère 8 : deux issues équiprobables, l'événement en est une (« une chance sur deux » juste). */
export const estEquiprobable = (exp: Experience, issues: Set<string>): boolean =>
	deuxIssues(exp, issues) && new Set(exp.poids.values()).size === 1;

export type Lu =
	| { sorte: 'issues'; exp: Experience; reste: string }
	| { sorte: 'classement'; exp: Experience; evenement: string; issues: Set<string> }
	| { sorte: 'comparaison'; exp: Experience; a: Set<string>; b: Set<string> };

export function lireItem(ex: ExQcm): Lu {
	const q = norm(ex.question);
	const { exp, reste } = lireExperience(q);
	if (reste.endsWith(Q_ISSUES)) return { sorte: 'issues', exp, reste };
	if (reste === Q_COMPARAISON)
		return {
			sorte: 'comparaison',
			exp,
			a: lireEvenement(exp, norm(ex.choices[0] ?? '')),
			b: lireEvenement(exp, norm(ex.choices[1] ?? '')),
		};
	const c = /^Événement : « (.+) » Que peut-on dire de cet événement \?$/.exec(reste);
	if (c) return { sorte: 'classement', exp, evenement: c[1], issues: lireEvenement(exp, c[1]) };
	throw new Error(`question illisible : « ${q} »`);
}

export const sorteDe = (ex: ExQcm): Sorte | 'illisible' => {
	try {
		return lireItem(ex).sorte;
	} catch {
		return 'illisible';
	}
};

/* ============================================================
   PROBABILITÉS : corpus validé (oracle du pédagogue + explications)
   ============================================================ */

export const cleEvenement = (exp: Experience, texte: string, issues: Set<string>): string =>
	exp.kind === 'de' || exp.kind === 'piece' ? texte : [...issues].sort().join('+');

const peuProbableDe = (n: number): string =>
	`Le ${n} est sur 1 seule face, les 5 autres portent un autre nombre. C'est possible, mais peu probable.`;
const SAUF_LE_6 = "Toutes les faces sauf le 6 conviennent : c'est probable, mais pas certain.";

/** [expérience, événement, étiquette du pédagogue (§ 2), explication validée]. */
export const CORPUS_CLASSEMENT: [string, string, Etiquette, string][] = [
	['de', 'On obtient 7.', 'Impossible', "Aucune face du dé ne porte le 7 : c'est impossible."],
	['de', 'On obtient 0.', 'Impossible', "Aucune face du dé ne porte le 0 : c'est impossible."],
	[
		'de',
		'On obtient un nombre plus grand que 6.',
		'Impossible',
		"Aucune face ne porte un nombre plus grand que 6 : c'est impossible.",
	],
	['de', 'On obtient 6.', 'Peu probable', peuProbableDe(6)],
	['de', 'On obtient 1.', 'Peu probable', peuProbableDe(1)],
	['de', 'On obtient 4.', 'Peu probable', peuProbableDe(4)],
	[
		'de',
		'On obtient un nombre pair.',
		'Une chance sur deux',
		'3 faces sont paires et 3 faces sont impaires : une chance sur deux.',
	],
	[
		'de',
		'On obtient un nombre impair.',
		'Une chance sur deux',
		'3 faces sont paires et 3 faces sont impaires : une chance sur deux.',
	],
	[
		'de',
		'On obtient un nombre plus petit que 4.',
		'Une chance sur deux',
		'1, 2 et 3 sont plus petits que 4, mais pas 4, 5 et 6 : une chance sur deux.',
	],
	[
		'de',
		'On obtient un nombre plus grand que 3.',
		'Une chance sur deux',
		'4, 5 et 6 sont plus grands que 3, mais pas 1, 2 et 3 : une chance sur deux.',
	],
	[
		'de',
		'On obtient un nombre plus grand que 1.',
		'Probable',
		"Toutes les faces sauf le 1 conviennent : c'est probable, mais pas certain.",
	],
	['de', 'On obtient un nombre plus petit que 6.', 'Probable', SAUF_LE_6],
	['de', 'On obtient un autre nombre que 6.', 'Probable', SAUF_LE_6],
	[
		'de',
		'On obtient un nombre plus petit que 7.',
		'Certain',
		"Toutes les faces du dé portent un nombre plus petit que 7 : c'est certain.",
	],
	[
		'de',
		'On obtient un nombre plus grand que 0.',
		'Certain',
		"Toutes les faces du dé portent un nombre plus grand que 0 : c'est certain.",
	],
	[
		'piece',
		'On obtient pile.',
		'Une chance sur deux',
		'La pièce a 2 côtés, pile et face : pile a une chance sur deux.',
	],
	[
		'piece',
		'On obtient face.',
		'Une chance sur deux',
		'La pièce a 2 côtés, pile et face : face a une chance sur deux.',
	],
	[
		'sac:bleu1,rouge3',
		'rouge',
		'Probable',
		"Il y a 3 jetons rouges et 1 seul bleu : ce n'est pas une chance sur deux. Tirer un rouge est probable, mais pas certain.",
	],
	[
		'sac:bleu1,rouge3',
		'bleu',
		'Peu probable',
		"Il y a 1 seul jeton bleu et 3 rouges : ce n'est pas une chance sur deux. Tirer le bleu est possible, mais peu probable.",
	],
	[
		'sac:bleu1,rouge3',
		'vert',
		'Impossible',
		"Il n'y a aucun jeton vert dans le sac : c'est impossible.",
	],
	[
		'sac:bleu1,rouge3',
		'bleu+rouge',
		'Certain',
		"Tous les jetons sont rouges ou bleus : c'est certain.",
	],
	[
		'sac:bleu2,rouge2',
		'rouge',
		'Une chance sur deux',
		'Il y a autant de jetons rouges que de jetons bleus : une chance sur deux.',
	],
	[
		'sac:bleu2,rouge2',
		'jaune',
		'Impossible',
		"Il n'y a aucun jeton jaune dans le sac : c'est impossible.",
	],
	[
		'sac:bleu7,rouge1',
		'rouge',
		'Peu probable',
		"Il y a 1 seul jeton rouge et 7 bleus : ce n'est pas une chance sur deux. Tirer le rouge est possible, mais peu probable.",
	],
	[
		'sac:bleu7,rouge1',
		'bleu',
		'Probable',
		"Il y a 7 jetons bleus et 1 seul rouge : ce n'est pas une chance sur deux. Tirer un bleu est probable, mais pas certain.",
	],
	['sac:vert5', 'vert', 'Certain', "Tous les jetons sont verts : c'est certain."],
	[
		'sac:vert5',
		'rouge',
		'Impossible',
		"Il n'y a aucun jeton rouge dans le sac : c'est impossible.",
	],
	[
		'sac:bleu2,rouge4,vert2',
		'rouge',
		'Une chance sur deux',
		"Il y a 4 jetons rouges et 4 jetons d'une autre couleur : une chance sur deux.",
	],
	[
		'sac:bleu2,rouge4,vert2',
		'bleu',
		'Peu probable',
		"Il y a 2 jetons bleus et 6 jetons d'une autre couleur : c'est peu probable.",
	],
	[
		'sac:bleu1,jaune6,vert1',
		'jaune',
		'Probable',
		"Il y a 6 jetons jaunes et 2 jetons d'une autre couleur : c'est probable, mais pas certain.",
	],
	[
		'sac:bleu1,jaune6,vert1',
		'vert',
		'Peu probable',
		"Il y a 1 jeton vert et 7 jetons d'une autre couleur : c'est peu probable.",
	],
	// Correction A3 : un événement à « ou » n'est pas toujours certain.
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
	[
		'roue4:bleu1,rouge3',
		'rouge',
		'Probable',
		"La roue a 3 parts rouges et 1 seule bleue : ce n'est pas une chance sur deux. C'est probable, mais pas certain.",
	],
	[
		'roue4:bleu1,rouge3',
		'bleu',
		'Peu probable',
		"La roue a 1 seule part bleue et 3 rouges : ce n'est pas une chance sur deux. C'est possible, mais peu probable.",
	],
	[
		'roue4:bleu1,rouge3',
		'vert',
		'Impossible',
		"Il n'y a aucune part verte sur la roue : c'est impossible.",
	],
	[
		'roue4:bleu1,rouge3',
		'bleu+rouge',
		'Certain',
		"Toutes les parts sont rouges ou bleues : c'est certain.",
	],
	[
		'roue8:bleu2,jaune4,vert2',
		'jaune',
		'Une chance sur deux',
		"La roue a 4 parts jaunes et 4 parts d'une autre couleur : une chance sur deux.",
	],
	[
		'roue8:bleu2,jaune4,vert2',
		'vert',
		'Peu probable',
		"La roue a 2 parts vertes et 6 parts d'une autre couleur : c'est peu probable.",
	],
];
const CORPUS_C = new Map(CORPUS_CLASSEMENT.map(([e, v, et, x]) => [`${e}|${v}`, { et, x }]));

const estMoities = (exp: Experience): boolean =>
	exp.kind === 'roue' &&
	!exp.inegale &&
	exp.poids.size === 2 &&
	[...exp.poids.values()].every((p) => p === 1);

/** Étiquette et explication validées d'un couple, `undefined` hors du corpus. Les roues à
 *  parts inégales et les roues à deux moitiés valent pour toute paire de couleurs. */
export function corpusClassement(
	exp: Experience,
	texte: string,
	issues: Set<string>,
): { et: Etiquette; x: string } | undefined {
	if (exp.inegale) {
		const { grande: G, petite: P } = exp.inegale;
		if (issues.size === 1 && issues.has(G))
			return {
				et: 'Probable',
				x: `La part ${feminin(G)} est bien plus grande que la part ${feminin(P)} : ce n'est pas une chance sur deux. S'arrêter sur le ${G} est probable, mais pas certain.`,
			};
		if (issues.size === 1 && issues.has(P))
			return {
				et: 'Peu probable',
				x: `La part ${feminin(P)} est bien plus petite que la part ${feminin(G)} : ce n'est pas une chance sur deux. S'arrêter sur le ${P} est possible, mais peu probable.`,
			};
		return undefined;
	}
	if (estMoities(exp) && issues.size === 1 && [...issues].every((i) => exp.poids.has(i)))
		return {
			et: 'Une chance sur deux',
			x: 'Les 2 parts ont la même taille : une chance sur deux.',
		};
	return CORPUS_C.get(`${exp.cle}|${cleEvenement(exp, texte, issues)}`);
}

const PLUS_ROUGES =
	'Il y a plus de jetons rouges que de jetons bleus : tirer un rouge est plus probable.';
const PLUS_BLEUS =
	'Il y a plus de jetons bleus que de jetons rouges : tirer un bleu est plus probable.';
/** [expérience, événement A, événement B (ordre indifférent), explication validée]. */
export const CORPUS_COMPARAISON: [string, string, string, string][] = [
	[
		'de',
		'On obtient 6.',
		'On obtient 1.',
		'Le 6 et le 1 sont chacun sur une seule face : les deux ont autant de chances.',
	],
	[
		'de',
		'On obtient un nombre pair.',
		'On obtient un nombre impair.',
		'Il y a 3 faces paires et 3 faces impaires : les deux ont autant de chances.',
	],
	[
		'de',
		'On obtient un nombre plus grand que 4.',
		'On obtient un nombre plus petit que 3.',
		'5 et 6 font 2 faces, 1 et 2 font aussi 2 faces : les deux ont autant de chances.',
	],
	[
		'piece',
		'On obtient pile.',
		'On obtient face.',
		'La pièce a un côté pile et un côté face : les deux ont autant de chances.',
	],
	[
		'sac:bleu2,rouge2',
		'rouge',
		'bleu',
		'Il y a autant de jetons rouges que de jetons bleus : les deux ont autant de chances.',
	],
	[
		'roue8:bleu2,jaune4,vert2',
		'vert',
		'bleu',
		'Il y a 2 parts vertes et 2 parts bleues : les deux ont autant de chances.',
	],
	[
		'de',
		'On obtient un nombre pair.',
		'On obtient 6.',
		'3 faces sont paires, 1 seule porte le 6 : obtenir un nombre pair est plus probable.',
	],
	[
		'de',
		'On obtient un nombre pair.',
		'On obtient un nombre plus grand que 4.',
		'3 faces sont paires, 2 portent un nombre plus grand que 4 : obtenir un nombre pair est plus probable.',
	],
	// Correction A2 : « pair » doit pouvoir perdre une comparaison.
	[
		'de',
		'On obtient un nombre plus grand que 2.',
		'On obtient un nombre pair.',
		'3, 4, 5 et 6 font 4 faces, et il y a 3 faces paires : obtenir un nombre plus grand que 2 est plus probable.',
	],
	[
		'de',
		'On obtient un nombre impair.',
		'On obtient 2.',
		'3 faces sont impaires, 1 seule porte le 2 : obtenir un nombre impair est plus probable.',
	],
	['sac:bleu1,rouge3', 'rouge', 'bleu', PLUS_ROUGES],
	['sac:bleu1,rouge5', 'rouge', 'bleu', PLUS_ROUGES],
	['sac:bleu2,rouge3', 'rouge', 'bleu', PLUS_ROUGES],
	['sac:bleu7,rouge1', 'rouge', 'bleu', PLUS_BLEUS],
	// Correction A4 : en comparaison de sacs, le bleu gagne aussi.
	['sac:bleu3,rouge2', 'rouge', 'bleu', PLUS_BLEUS],
	['sac:bleu5,rouge1', 'rouge', 'bleu', PLUS_BLEUS],
	['sac:bleu2,rouge4,vert2', 'rouge', 'bleu', PLUS_ROUGES],
	[
		'sac:bleu1,jaune6,vert1',
		'jaune',
		'vert',
		'Il y a plus de jetons jaunes que de jetons verts : tirer un jaune est plus probable.',
	],
	[
		'roue8:bleu2,jaune4,vert2',
		'jaune',
		'vert',
		"Il y a plus de parts jaunes que de parts vertes : s'arrêter sur le jaune est plus probable.",
	],
];
export const clePaire = (e: string, a: string, b: string): string =>
	`${e}|${[a, b].sort().join('/')}`;
const CORPUS_P = new Map(CORPUS_COMPARAISON.map(([e, a, b, x]) => [clePaire(e, a, b), x]));

export function corpusComparaison(
	exp: Experience,
	ta: string,
	tb: string,
	a: Set<string>,
	b: Set<string>,
): string | undefined {
	if (exp.inegale) {
		const { grande: G, petite: P } = exp.inegale;
		const cles = [cleEvenement(exp, ta, a), cleEvenement(exp, tb, b)].sort().join('/');
		return cles === [G, P].sort().join('/')
			? `La part ${feminin(G)} est plus grande que la part ${feminin(P)} : s'arrêter sur le ${G} est plus probable.`
			: undefined;
	}
	return CORPUS_P.get(clePaire(exp.cle, cleEvenement(exp, ta, a), cleEvenement(exp, tb, b)));
}

/* ============================================================
   PROBABILITÉS : ce qui ne doit pas arriver (critères 12, 13, 14, 15)
   ============================================================ */

const NOMBRES_MOTS = 'deux|trois|quatre|cinq|six|sept|huit|neuf|dix';
/** Critère 12 : aucune probabilité chiffrée (ni fraction, ni pourcentage, ni fréquence).
 *  « Une chance sur deux », étiquette du programme, est la seule « chance sur » permise. */
export function probaChiffree(texte: string): string | undefined {
	const s = norm(texte);
	if (/\d\s*\/\s*\d/.test(s)) return 'fraction écrite';
	if (/%|pour ?cent/i.test(s)) return 'pourcentage';
	const mots = s.toLowerCase().split(/[^\p{L}]+/u);
	const interdits = [
		'quart',
		'quarts',
		'tiers',
		'moitié',
		'moitiés',
		'demi',
		'demie',
		'fraction',
		'fréquence',
		'pourcentage',
	];
	const mot = interdits.find((m) => mots.includes(m));
	if (mot) return `« ${mot} »`;
	const reste = s.replace(/une chance sur deux/gi, '');
	// « N sur M », « N chances sur M », « une part sur quatre » : un nombre AVANT et APRÈS
	// « sur ». « Le 6 est sur 1 seule face » (texte validé) n'est pas une proportion.
	if (
		new RegExp(
			`\\b(\\d+|un|une|${NOMBRES_MOTS})\\s+(?:(?:chances?|parts?|jetons?|faces?|cas)\\s+)?sur\\s+(\\d+|${NOMBRES_MOTS})\\b`,
			'i',
		).test(reste)
	)
		return '« N sur M »';
	if (new RegExp(`\\b(\\d+|${NOMBRES_MOTS}) fois\\b`, 'i').test(reste))
		return 'fréquence ou tirage réel (« N fois »)';
	return undefined;
}

/** Critère 13 : une seule épreuve, avec remise, sans carte ni dé truqué. */
export function epreuveInterdite(texte: string): string | undefined {
	const s = norm(texte).toLowerCase();
	const motifs: [RegExp, string][] = [
		[/(^|[^\p{L}])dés([^\p{L}]|$)/u, 'deux dés'],
		[/(^|[^\p{L}])sommes?([^\p{L}]|$)/u, 'somme'],
		[/remise/, 'tirage sans remise'],
		[/(^|[^\p{L}])cartes?([^\p{L}]|$)/u, 'carte à jouer'],
		[/truqu/, 'dé truqué'],
		[/\b(tire|tirer|lance|lancer)\s+(deux|trois|2|3)\b/, 'épreuve à deux étapes'],
		[/\bpuis (on )?(re)?(tire|lance)\b/, 'épreuve à deux étapes'],
	];
	return motifs.find(([re]) => re.test(s))?.[1];
}

/** Critère 15 : ni « toujours », ni « jamais », ni « sûr » dans l'énoncé. */
const SOUFFLEURS = ['toujours', 'jamais', 'sûr', 'sûre', 'sûrs', 'sûres', 'sûrement'];
export const motsQuiSoufflent = (texte: string): string[] =>
	norm(texte)
		.toLowerCase()
		.split(/[^\p{L}]+/u)
		.filter((m) => SOUFFLEURS.includes(m));

/* ============================================================
   ROUE : lecture du dessin (parts et mots)
   ============================================================ */

export const ariaDe = (svg: string): string => norm(/aria-label="([^"]*)"/.exec(svg)?.[1] ?? '');
export const descDe = (svg: string): string => norm(/<desc>([^<]*)<\/desc>/.exec(svg)?.[1] ?? '');
export const titreDe = (svg: string): string =>
	norm(/<title>([^<]*)<\/title>/.exec(svg)?.[1] ?? '');

export interface PartDessinee {
	couleur: string;
	trait: string;
	cx: number;
	cy: number;
	/** Rayon déclaré dans l'arc, et distances réelles des deux extrémités au centre. */
	r: number;
	r1: number;
	r2: number;
	/** Angle de départ (convention de `polar` : 0° = est, sens horaire), dans [0, 360). */
	debut: number;
	/** Angle couvert, en degrés. */
	etendue: number;
	/** Le drapeau « grand arc » s'accorde à l'angle couvert sur CE cercle (sinon SVG trace un
	 *  arc d'un autre cercle et la part n'est pas celle qu'on croit). */
	coherente: boolean;
	ferme: boolean;
}

const atan2Deg = (y: number, x: number): number => (Math.atan2(y, x) * 180) / Math.PI;

/** Une part de disque : « M cx cy L x1 y1 A r r rot grand sens x2 y2 Z ». `undefined` pour
 *  tout autre chemin. */
export function lirePart(d: string, couleur = '?', trait = ''): PartDessinee | undefined {
	if (d.replace(/[^A-Za-z]/g, '') !== 'MLAZ') return undefined;
	const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
	if (n.length !== 11) return undefined;
	const [cx, cy, x1, y1, rx, , , grand, sens, x2, y2] = n;
	const a1 = atan2Deg(y1 - cy, x1 - cx);
	const a2 = atan2Deg(y2 - cy, x2 - cx);
	const debut = sens === 1 ? mod360(a1) : mod360(a2);
	const etendue = sens === 1 ? mod360(a2 - a1) : mod360(a1 - a2);
	const coherente = Math.abs(etendue - 180) < 0.5 || etendue > 180 === (grand === 1);
	return {
		couleur,
		trait,
		cx,
		cy,
		r: rx,
		r1: Math.hypot(x1 - cx, y1 - cy),
		r2: Math.hypot(x2 - cx, y2 - cy),
		debut,
		etendue,
		coherente,
		ferme: /Z\s*$/i.test(d.trim()),
	};
}

/** Tous les `<path>` d'un SVG, lus comme des parts (`undefined` pour un chemin qui n'en est pas une). */
export function partsDessinees(svg: string): (PartDessinee | undefined)[] {
	return [...svg.matchAll(/<path\b([^>]*)>/g)].map((m) => {
		const a = m[1];
		const couleur = /\bfill="var\(--roue-(\w+)\)"/.exec(a)?.[1] ?? '?';
		const trait = /\bstroke="([^"]*)"/.exec(a)?.[1] ?? '';
		return lirePart(/\bd="([^"]*)"/.exec(a)?.[1] ?? '', couleur, trait);
	});
}

export interface MotDessine {
	x: number;
	y: number;
	mot: string;
	fill: string;
}
export function motsDessines(svg: string): MotDessine[] {
	return [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map((m) => ({
		x: Number(/\bx="([^"]*)"/.exec(m[1])?.[1]),
		y: Number(/\by="([^"]*)"/.exec(m[1])?.[1]),
		mot: m[2].trim(),
		fill: /\bfill="([^"]*)"/.exec(m[1])?.[1] ?? '',
	}));
}

/** Le point (x, y) tombe-t-il dans la part (angle et rayon) ? */
export function dansLaPart(p: PartDessinee, x: number, y: number): boolean {
	const ray = Math.hypot(x - p.cx, y - p.cy);
	return ray < p.r && mod360(atan2Deg(y - p.cy, x - p.cx) - p.debut) < p.etendue;
}

/* ============================================================
   PROBABILITÉS : vérification complète d'un exercice
   ============================================================ */

/** Le dessin dit la même chose que l'énoncé : même phrase pour le lecteur d'écran, même
 *  composition, et la petite part d'une roue inégale mesure de 60 à 90°. L'énoncé seul
 *  suffit donc au journal, où la figure n'est qu'un marqueur « avec dessin ». */
export function ecartsRoue(svg: string, exp: Experience): string[] {
	const ecarts: string[] = [];
	const attendu = `Roue ${exp.partage ?? ''}`;
	if (ariaDe(svg) !== attendu) ecarts.push(`aria-label « ${ariaDe(svg)} », attendu « ${attendu} »`);
	if (descDe(svg) !== attendu) ecarts.push(`<desc> « ${descDe(svg)} », attendu « ${attendu} »`);
	const parts = partsDessinees(svg);
	const dessinees = new Map<string, number>();
	for (const p of parts)
		dessinees.set(p?.couleur ?? '?', (dessinees.get(p?.couleur ?? '?') ?? 0) + 1);
	if (exp.inegale) {
		const { grande, petite } = exp.inegale;
		if (parts.length !== 2 || dessinees.get(grande) !== 1 || dessinees.get(petite) !== 1)
			ecarts.push(`dessin ${compo(dessinees)} pour une roue ${grande}/${petite}`);
		const angle = parts.find((p) => p?.couleur === petite)?.etendue;
		if (angle === undefined || angle < 59.5 || angle > 90.5)
			ecarts.push(`petite part de ${angle ?? '?'}°, hors de 60 à 90°`);
	} else if (compo(dessinees) !== compo(exp.poids))
		ecarts.push(`dessin ${compo(dessinees)}, énoncé ${compo(exp.poids)}`);
	return ecarts;
}

const liste = (choix: string): string[] =>
	norm(choix)
		.split(';')
		.map((s) => s.trim());

/** Une insécable avant chaque « ; » (aucune ligne ne commence par « ; »), une espace
 *  ordinaire après (la liste reste sécable). */
export function ecartsSeparateur(choix: string): string[] {
	const morceaux = choix.split(';');
	const ecarts: string[] = [];
	morceaux.forEach((m, i) => {
		if (i < morceaux.length - 1 && !m.endsWith(NBSP))
			ecarts.push(`« ; » sans insécable avant : « ${choix} »`);
		if (i > 0 && !m.startsWith(' ')) ecarts.push(`« ; » sans espace après : « ${choix} »`);
	});
	return ecarts;
}

/** « rouge, bleu ou vert » → ['rouge', 'bleu', 'vert']. */
function lireEnumerationOu(texte: string): string[] {
	const i = texte.lastIndexOf(' ou ');
	if (i < 0) return [texte];
	return [...texte.slice(0, i).split(', '), texte.slice(i + 4)];
}

function ecartsIssues(ex: ExQcm, exp: Experience, reste: string): string[] {
	const ecarts: string[] = [];
	if (exp.kind === 'piece')
		ecarts.push('pièce en « issues » (décision : distracteurs trop faibles)');
	if (exp.kind === 'sac' && exp.poids.size < 2)
		ecarts.push("sac d'une seule couleur en « issues » (l'oubli serait vide)");
	if (
		exp.kind === 'roue' &&
		(exp.inegale || [...exp.poids.values()].reduce((s, p) => s + p, 0) === 2)
	)
		ecarts.push('roue à 2 parts en « issues » (la liste répétée égale la juste)');
	const finAttendue =
		exp.kind === 'de'
			? `On note le nombre obtenu. ${Q_ISSUES}`
			: exp.kind === 'sac'
				? `On note la couleur du jeton. ${Q_ISSUES}`
				: Q_ISSUES;
	if (reste !== finAttendue)
		ecarts.push(`fin de question « ${reste} », attendu « ${finAttendue} »`);
	for (const c of ex.choices) ecarts.push(...ecartsSeparateur(c));

	const issues = [...exp.poids.keys()];
	const dedans = new Set(issues);
	const sansRepetition = (l: string[]): boolean => new Set(l).size === l.length;
	const juste = (l: string[]): boolean =>
		sansRepetition(l) && l.length === issues.length && l.every((x) => dedans.has(x));
	const oubli = (l: string[]): boolean =>
		sansRepetition(l) && l.length === issues.length - 1 && l.every((x) => dedans.has(x));
	const inexistante = (l: string[]): boolean => {
		const etrangeres = l.filter((x) => !dedans.has(x));
		const possibles: readonly string[] =
			exp.kind === 'de' ? ['0', '7'] : COULEURS.filter((c) => !dedans.has(c));
		return (
			sansRepetition(l) &&
			l.length === issues.length + 1 &&
			issues.every((x) => l.includes(x)) &&
			etrangeres.length === 1 &&
			possibles.includes(etrangeres[0])
		);
	};
	const repetee = (l: string[]): boolean =>
		l.length > issues.length &&
		issues.every((x) => l.filter((y) => y === x).length === exp.poids.get(x)) &&
		l.every((x) => dedans.has(x));

	const listes = ex.choices.map(liste);
	if (!juste(liste(ex.answer)))
		ecarts.push(`réponse « ${norm(ex.answer)} » : chaque issue une fois attendue`);
	if (listes.filter(juste).length !== 1)
		ecarts.push(`${listes.filter(juste).length} listes justes`);
	const autres = listes.filter((_, i) => ex.choices[i] !== ex.answer);
	if (exp.kind === 'de') {
		if (ex.choices.length !== 3) ecarts.push(`${ex.choices.length} choix pour le dé, 3 attendus`);
		const vus = ex.choices.map(norm);
		for (const t of ['1 ; 2 ; 3 ; 4 ; 5 ; 6', '1 ; 2 ; 3 ; 4 ; 5', '0 ; 1 ; 2 ; 3 ; 4 ; 5 ; 6'])
			if (!vus.includes(t)) ecarts.push(`liste du dé « ${t} » absente (pédagogue, § 4)`);
		if (norm(ex.explication ?? '') !== EXPLICATION_ISSUES_DE)
			ecarts.push(`explication « ${ex.explication ?? ''} »`);
		return ecarts;
	}
	if (ex.choices.length !== 4) ecarts.push(`${ex.choices.length} choix, 4 attendus`);
	const oublis = autres.filter(oubli);
	if (oublis.length !== 1)
		ecarts.push(`${oublis.length} liste(s) qui oublient une issue, 1 attendue`);
	else {
		const oubliee = issues.find((x) => !oublis[0].includes(x)) ?? '';
		if (exp.poids.get(oubliee) !== Math.min(...exp.poids.values()))
			ecarts.push(`l'issue oubliée « ${oubliee} » n'est pas la plus rare`);
	}
	if (autres.filter(inexistante).length !== 1)
		ecarts.push("pas exactement une liste avec une issue qui n'existe pas");
	if (autres.filter(repetee).length !== 1)
		ecarts.push('pas exactement une liste « une entrée par jeton ou par part »');
	const m =
		/^On note la couleur : on peut obtenir (.+)\. Chaque issue s'écrit une seule fois\.$/.exec(
			norm(ex.explication ?? ''),
		);
	if (!m || !juste(lireEnumerationOu(m[1])))
		ecarts.push(`explication « ${ex.explication ?? ''} » (chaque issue une fois, « a, b ou c »)`);
	return ecarts;
}

function marqueursEtiquette(et: Etiquette, expl: string): string[] {
	const ok: Record<Etiquette, boolean> = {
		Impossible: expl.includes('impossible'),
		'Peu probable': expl.includes('peu probable'),
		'Une chance sur deux':
			expl.includes('une chance sur deux') && !expl.includes('pas une chance sur deux'),
		Probable: expl.includes('probable, mais pas certain'),
		Certain: expl.includes('certain') && !expl.includes('pas certain'),
	};
	return ok[et] ? [] : [`l'explication ne dit pas « ${et.toLowerCase()} » : « ${expl} »`];
}

function ecartsClassement(
	ex: ExQcm,
	exp: Experience,
	evenement: string,
	issues: Set<string>,
): string[] {
	const ecarts: string[] = [];
	if (JSON.stringify(ex.choices) !== JSON.stringify(CHOIX))
		ecarts.push(
			`choix « ${ex.choices.join(' | ')} » : les cinq étiquettes, dans l'ordre de l'échelle`,
		);
	const { f, t } = chances(exp, issues);
	const attendue = etiquetteAttendue(f, t);
	const expl = norm(ex.explication ?? '');
	if (!attendue)
		ecarts.push(`événement non classable (critère 6) : ${f} cas favorables, ${t} possibles`);
	else {
		if (ex.answer !== attendue)
			ecarts.push(
				`réponse « ${ex.answer} », « ${attendue} » attendu (${f} cas favorables, ${t} possibles)`,
			);
		ecarts.push(...marqueursEtiquette(attendue, expl));
	}
	if (estPiege(exp, issues) && !expl.includes("ce n'est pas une chance sur deux"))
		ecarts.push(`piège à deux issues sans « ce n'est pas une chance sur deux » : « ${expl} »`);
	const valide = corpusClassement(exp, evenement, issues);
	if (!valide) ecarts.push(`couple hors du corpus validé : « ${evenement} »`);
	else {
		if (attendue && valide.et !== attendue)
			ecarts.push(`le test se contredit : oracle « ${valide.et} », seuils « ${attendue} »`);
		if (expl !== valide.x) ecarts.push(`explication « ${expl} », attendu « ${valide.x} »`);
	}
	return ecarts;
}

function ecartsComparaison(ex: ExQcm, exp: Experience, a: Set<string>, b: Set<string>): string[] {
	const ecarts: string[] = [];
	const ta = norm(ex.choices[0] ?? '');
	const tb = norm(ex.choices[1] ?? '');
	if (ex.choices.length !== 3 || ex.choices[2] !== EGALITE)
		ecarts.push(`choix « ${ex.choices.join(' | ')} » : A, B, puis « ${EGALITE} »`);
	if (ta === tb) ecarts.push('les deux événements sont le même');
	const A = chances(exp, a);
	const B = chances(exp, b);
	if (A.f === 0 || A.f === A.t || B.f === 0 || B.f === B.t)
		ecarts.push(
			`un événement impossible ou certain en comparaison (${A.f} et ${B.f}, ${A.t} possibles)`,
		);
	const attendue = A.f > B.f ? ex.choices[0] : B.f > A.f ? ex.choices[1] : EGALITE;
	if (ex.answer !== attendue) ecarts.push(`réponse « ${ex.answer} », « ${attendue} » attendu`);
	const expl = norm(ex.explication ?? '');
	// Égalité : « les deux ont autant de chances », comme le choix (correction A5 : « ils »
	// n'avait pas de référent, un événement n'est ni masculin ni pluriel).
	const marqueur =
		A.f === B.f
			? expl.includes('les deux ont autant de chances') && !/\bils\b/i.test(expl)
			: expl.includes('plus probable') && !expl.includes('autant de chances');
	if (!marqueur)
		ecarts.push(
			`explication sans « les deux ont autant de chances » / « plus probable » : « ${expl} »`,
		);
	const valide = corpusComparaison(exp, ta, tb, a, b);
	if (!valide) ecarts.push(`paire hors du corpus validé : « ${ta} » / « ${tb} »`);
	else if (expl !== valide) ecarts.push(`explication « ${expl} », attendu « ${valide} »`);
	return ecarts;
}

/** Tous les écarts d'un exercice de probabilités au contrat validé ; vide si tout tient. */
export function ecartsExerciceProba(ex: ExQcm): string[] {
	const q = norm(ex.question);
	let lu: Lu;
	try {
		lu = lireItem(ex);
	} catch (err) {
		return [message(err)];
	}
	const { exp } = lu;
	const ecarts: string[] = [];
	if (ex.choicesEmpilees !== true) ecarts.push('choix non empilés (arbitrage designer du 31/12)');
	if (norm(ex.consigne ?? '') !== CONSIGNE_PROBA) ecarts.push(`consigne « ${ex.consigne ?? ''} »`);
	if (!ex.choices.includes(ex.answer)) ecarts.push(`réponse « ${ex.answer} » hors des choix`);
	if (new Set(ex.choices.map(norm)).size !== ex.choices.length)
		ecarts.push('deux choix identiques');
	const svg = ex.figure?.balisage;
	if ((exp.kind === 'roue') !== Boolean(svg))
		ecarts.push(
			exp.kind === 'roue'
				? 'roue sans dessin (critère 4)'
				: `dessin sur « ${exp.kind} » (seule la roue est dessinée)`,
		);
	if (svg && exp.kind === 'roue') ecarts.push(...ecartsRoue(svg, exp));
	const textes = [
		q,
		...ex.choices,
		ex.explication ?? '',
		...(svg ? [ariaDe(svg), descDe(svg)] : []),
	];
	for (const t of textes) {
		const p = probaChiffree(t);
		if (p) ecarts.push(`probabilité chiffrée (critère 12, ${p}) : « ${t} »`);
		const e = epreuveInterdite(t);
		if (e) ecarts.push(`épreuve interdite (critère 13, ${e}) : « ${t} »`);
	}
	const souffleurs = motsQuiSoufflent([q, ...ex.choices].join(' '));
	if (souffleurs.length)
		ecarts.push(`mot qui souffle la réponse (critère 15) : ${souffleurs.join(', ')}`);
	if (lu.sorte === 'issues') ecarts.push(...ecartsIssues(ex, exp, lu.reste));
	else if (lu.sorte === 'classement')
		ecarts.push(...ecartsClassement(ex, exp, lu.evenement, lu.issues));
	else ecarts.push(...ecartsComparaison(ex, exp, lu.a, lu.b));
	return ecarts.map((x) => `${x} — « ${q} »`);
}

/* ============================================================
   DÉNOMBREMENT : lecteur d'énoncé
   ============================================================ */

export type HabillageLu = 'tenues' | 'menus' | 'glaces';
export type FamilleLue = 'simple' | 'interdit' | 'limite' | 'pieces' | 'boites';
export type GroupeLu = 'simple' | 'contrainte' | 'optimisation';
export type ProblemeLu =
	| { famille: 'simple' | 'interdit' | 'limite'; habillage: HabillageLu; a: number; b: number }
	| { famille: 'pieces'; somme: number }
	| { famille: 'boites'; total: number };

export const groupeDe = (p: ProblemeLu): GroupeLu =>
	p.famille === 'simple'
		? 'simple'
		: p.famille === 'interdit' || p.famille === 'limite'
			? 'contrainte'
			: 'optimisation';

export const CONSIGNE_DENOMBREMENT =
	'Résous le problème. Tu peux faire une liste sur ton brouillon.';
export const Q_PIECES = 'Combien de pièces et de billets te faut-il au minimum ?';
export const Q_BOITES = 'Combien de boîtes faut-il au minimum ?';

interface GabaritAssociation {
	/** Base de l'énoncé ; groupes : (prénom ?) a, b, contrainte facultative. */
	base: RegExp;
	question: RegExp;
	interdit: RegExp;
	limite: RegExp;
}
/** Textes validés (31/12) : contraintes et questions de chaque habillage. */
const GABARITS: Record<HabillageLu, GabaritAssociation> = {
	tenues: {
		base: /^(?:[A-ZÀ-Ý][a-zà-ÿ]+) a (\d+) hauts différents et (\d+) bas différents\. Une tenue, c'est un haut et un bas\.(?: (.+))?$/,
		question: /^Combien de tenues différentes peut-(?:elle|il) faire \?$/,
		interdit: /^(?:Elle|Il) refuse de mettre le haut rouge avec le bas vert\.$/,
		limite: /^Le haut rouge va seulement avec le bas noir\.$/,
	},
	menus: {
		base: /^À la cantine, il y a (\d+) entrées différentes et (\d+) desserts différents\. Un menu, c'est une entrée et un dessert\.(?: (.+))?$/,
		question: /^Combien de menus différents peut-on composer \?$/,
		interdit: /^On ne peut pas prendre la salade avec la tarte\.$/,
		limite: /^Avec la salade, on peut seulement prendre la compote\.$/,
	},
	glaces: {
		base: /^Le glacier propose (\d+) parfums différents et (\d+) cornets différents\. Une glace, c'est un parfum dans un cornet\.(?: (.+))?$/,
		question: /^Combien de glaces différentes peut-on choisir \?$/,
		interdit: /^Le glacier ne met pas le citron dans le cornet au chocolat\.$/,
		limite: /^Le citron va seulement dans le cornet nature\.$/,
	},
};

/** « 1 € et de 2 € » ; « 5 €, de 10 € et de 20 € » → les valeurs. Correction B4 (convention
 *  #722) : la préposition se répète devant chaque valeur après la première. */
function lireValeurs(texte: string): number[] {
	const morceaux = texte.split(/, de | et de /);
	const reecrit =
		morceaux.length === 1
			? morceaux[0]
			: `${morceaux.slice(0, -1).join(', de ')} et de ${morceaux[morceaux.length - 1]}`;
	if (reecrit !== texte || !morceaux.every((m) => /^\d+ €$/.test(m)))
		throw new Error(`liste de valeurs illisible : « ${texte} »`);
	return morceaux.map((m) => Number(m.slice(0, -2)));
}

/** Relit un problème (énoncé et question normalisés). Lève sur tout énoncé hors des textes
 *  validés : deux contraintes, contrainte non validée, valeurs disponibles non écrites… */
export function lireProbleme(enonce: string, question: string): ProblemeLu {
	for (const habillage of ['tenues', 'menus', 'glaces'] as const) {
		const g = GABARITS[habillage];
		const m = g.base.exec(enonce);
		if (!m) continue;
		if (!g.question.test(question))
			throw new Error(`question « ${question} » pour des ${habillage}`);
		const a = Number(m[1]);
		const b = Number(m[2]);
		const contrainte = m[3];
		if (contrainte === undefined) return { famille: 'simple', habillage, a, b };
		if (g.interdit.test(contrainte)) return { famille: 'interdit', habillage, a, b };
		if (g.limite.test(contrainte)) return { famille: 'limite', habillage, a, b };
		throw new Error(`contrainte non validée (ou plusieurs) : « ${contrainte} »`);
	}
	const p =
		/^Tu veux payer (\d+) € exactement avec des pièces de (.+?), et des billets de (.+?)\. Tu en as autant que tu veux\.$/.exec(
			enonce,
		);
	if (p) {
		if (question !== Q_PIECES) throw new Error(`question « ${question} » pour des pièces`);
		const pieces = lireValeurs(p[2]);
		const billets = lireValeurs(p[3]);
		if (pieces.join(',') !== '1,2' || billets.join(',') !== '5,10,20')
			throw new Error(
				`valeurs disponibles « ${p[2]} » / « ${p[3]} » : 1 et 2 €, 5, 10 et 20 € attendus`,
			);
		return { famille: 'pieces', somme: Number(p[1]) };
	}
	const bx =
		/^On range (\d+) œufs dans des boîtes de (\d+) et des boîtes de (\d+)\. Toutes les boîtes utilisées doivent être pleines\.$/.exec(
			enonce,
		);
	if (bx) {
		if (question !== Q_BOITES) throw new Error(`question « ${question} » pour des boîtes`);
		if (bx[2] !== '6' || bx[3] !== '4')
			throw new Error(`boîtes de ${bx[2]} et ${bx[3]} : 6 et 4 seulement`);
		return { famille: 'boites', total: Number(bx[1]) };
	}
	throw new Error(`énoncé illisible : « ${enonce} »`);
}

/* ============================================================
   DÉNOMBREMENT : oracles indépendants
   ============================================================ */

/** Énumère les associations. Élément 0 de la première catégorie = celui que la contrainte
 *  nomme (haut rouge, salade, citron) ; élément 0 de la seconde = son partenaire nommé. */
export function compterAssociations(
	famille: 'simple' | 'interdit' | 'limite',
	a: number,
	b: number,
): number {
	let n = 0;
	for (let i = 0; i < a; i++)
		for (let j = 0; j < b; j++) {
			if (famille === 'interdit' && i === 0 && j === 0) continue;
			if (famille === 'limite' && i === 0 && j !== 0) continue;
			n++;
		}
	return n;
}

export const VALEURS = [1, 2, 5, 10, 20];
/** Nombre minimal de pièces et de billets, par programmation dynamique (aucun glouton). */
export function minPiecesDP(somme: number): number {
	const best = new Array<number>(somme + 1).fill(Infinity);
	best[0] = 0;
	for (let s = 1; s <= somme; s++)
		for (const v of VALEURS) if (v <= s && best[s - v] + 1 < best[s]) best[s] = best[s - v] + 1;
	return best[somme];
}
/** La méthode de l'étayage : prendre ce qui vaut le plus sans dépasser, recommencer. */
export function glouton(somme: number): number[] {
	const out: number[] = [];
	let reste = somme;
	for (const v of [...VALEURS].reverse())
		while (reste >= v) {
			out.push(v);
			reste -= v;
		}
	return out;
}

/** Toutes les façons de ranger `total` œufs en boîtes PLEINES de 6 et de 4, minimales en
 *  nombre de boîtes (recherche exhaustive). Vide si c'est impossible. */
export function boitesOptimales(total: number): { grandes: number; petites: number }[] {
	const sols: { grandes: number; petites: number }[] = [];
	for (let g = 0; 6 * g <= total; g++)
		for (let p = 0; 6 * g + 4 * p <= total; p++)
			if (6 * g + 4 * p === total) sols.push({ grandes: g, petites: p });
	if (!sols.length) return [];
	const min = Math.min(...sols.map((s) => s.grandes + s.petites));
	return sols.filter((s) => s.grandes + s.petites === min);
}
/** Totaux pairs ≤ 30 dont TOUTE solution optimale utilise les deux tailles : le domaine des
 *  bornes du pédagogue avant la correction B2. Calculé ici, pas recopié. */
export const DOMAINE_BOITES_DEUX_TAILLES: number[] = Array.from({ length: 31 }, (_, t) => t).filter(
	(t) => {
		const opt = boitesOptimales(t);
		return t % 2 === 0 && opt.length > 0 && opt.every((s) => s.grandes > 0 && s.petites > 0);
	},
);
/** Correction B2 : 18 et 24 (3 et 4 boîtes de 6, une seule taille) rejoignent le domaine,
 *  contre-exemples à « diviser par 6 puis ajouter 1 ». Seuls ces deux totaux sont cités : 12
 *  ou 30 (une seule taille aussi) restent hors du domaine tant que le pédagogue ne les ajoute
 *  pas. */
export const TOTAUX_UNE_TAILLE = [18, 24];
export const DOMAINE_BOITES: number[] = [...DOMAINE_BOITES_DEUX_TAILLES, ...TOTAUX_UNE_TAILLE].sort(
	(x, y) => x - y,
);
/** La règle fausse que les contre-exemples B2 doivent démentir : le quotient entier de
 *  total ÷ 6, plus 1. Elle tombe juste sur tout total dont le reste par 6 n'est pas nul. */
export const regleDivisePar6Plus1 = (total: number): number => Math.floor(total / 6) + 1;
/** La méthode de l'étayage des boîtes : le plus de grandes, puis UNE grande de moins si le
 *  reste ne remplit pas exactement des petites. `undefined` si l'étape 2 ne suffit pas. */
export function methodeBoites(total: number): number | undefined {
	let g = Math.floor(total / 6);
	if ((total - 6 * g) % 4 !== 0) g--;
	if (g < 0 || (total - 6 * g) % 4 !== 0) return undefined;
	return g + (total - 6 * g) / 4;
}

export function reponseAttendue(p: ProblemeLu): number {
	if (p.famille === 'pieces') return minPiecesDP(p.somme);
	if (p.famille === 'boites') {
		const opt = boitesOptimales(p.total);
		return opt.length ? opt[0].grandes + opt[0].petites : NaN;
	}
	return compterAssociations(p.famille, p.a, p.b);
}

/* ============================================================
   DÉNOMBREMENT : explications validées
   ============================================================ */

const repete = (v: number, n: number): string =>
	Array.from({ length: n }, () => String(v)).join(' + ');

const MOTS_HABILLAGE: Record<
	HabillageLu,
	{
		chacun: string;
		items: string;
		avec: string;
		resultats: string;
		un: string;
		interdit: string;
		special: string;
		resultat1: string;
		autre: string;
		autres: string;
		chacun2: string;
	}
> = {
	tenues: {
		chacun: 'Chacun',
		items: 'hauts',
		avec: 'bas',
		resultats: 'tenues',
		un: 'une',
		interdit: 'interdite',
		special: 'Le haut rouge',
		resultat1: 'tenue',
		autre: "L'autre haut",
		autres: 'autres hauts',
		chacun2: 'chacun',
	},
	menus: {
		chacun: 'Chacune',
		items: 'entrées',
		avec: 'desserts',
		resultats: 'menus',
		un: 'un',
		interdit: 'interdit',
		special: 'La salade',
		resultat1: 'menu',
		autre: "L'autre entrée",
		autres: 'autres entrées',
		chacun2: 'chacune',
	},
	glaces: {
		chacun: 'Chacun',
		items: 'parfums',
		avec: 'cornets',
		resultats: 'glaces',
		un: 'une',
		interdit: 'interdite',
		special: 'Le citron',
		resultat1: 'glace',
		autre: "L'autre parfum",
		autres: 'autres parfums',
		chacun2: 'chacun',
	},
};

/** Explication attendue, d'après les textes validés (31/12) et le matériau (§ 8). */
export function explicationAttendue(p: ProblemeLu): string {
	if (p.famille === 'pieces') {
		const d = glouton(p.somme);
		const billets = d.filter((v) => v >= 5).length;
		const pieces = d.length - billets;
		const morceaux = [
			billets ? `${billets} billet${billets > 1 ? 's' : ''}` : '',
			pieces ? `${pieces} pièce${pieces > 1 ? 's' : ''}` : '',
		].filter(Boolean);
		const somme = `${p.somme} € = ${d.map((v) => `${v} €`).join(' + ')}`;
		// Correction B3 : un seul type, « il faut 2 billets. » (« 2 billets, donc 2 » répétait
		// le nombre) ; les deux types gardent « 1 billet et 1 pièce, donc 2. ».
		return morceaux.length === 1
			? `${somme} : il faut ${morceaux[0]}.`
			: `${somme} : ${morceaux.join(' et ')}, donc ${d.length}.`;
	}
	if (p.famille === 'boites') {
		const [s] = boitesOptimales(p.total);
		const termes = [...Array<number>(s.grandes).fill(6), ...Array<number>(s.petites).fill(4)];
		return `${termes.join(' + ')} = ${p.total} : il faut ${termes.length} boîtes.`;
	}
	const w = MOTS_HABILLAGE[p.habillage];
	const { a, b } = p;
	if (p.famille === 'simple')
		return `${w.chacun} des ${a} ${w.items} va avec ${b} ${w.avec} : ${repete(b, a)} = ${a * b} ${w.resultats}.`;
	if (p.famille === 'interdit')
		return `On peut former ${a * b} ${w.resultats}, mais ${w.un} est ${w.interdit} : ${a * b} ${MOINS} 1 = ${a * b - 1}.`;
	const suite =
		a === 2
			? `${w.autre} en donne ${b} : 1 + ${b} = ${b + 1}.`
			: `Les ${a - 1} ${w.autres} en donnent ${b} ${w.chacun2} : 1 + ${repete(b, a - 1)} = ${(a - 1) * b + 1}.`;
	return `${w.special} donne 1 ${w.resultat1}. ${suite}`;
}

/* ============================================================
   DÉNOMBREMENT : bornes et interdits
   ============================================================ */

/** Bornes du pédagogue (§ 7), critère 9 (au plus 30 cas), textes validés (glaces : 2 ou 3
 *  cornets) et corrections du 31/12 (B1 : réponse ≠ a + b ; B2 : boîtes de 18 et 24). */
export function ecartsBornes(p: ProblemeLu): string[] {
	const e: string[] = [];
	if (p.famille === 'pieces') {
		const n = minPiecesDP(p.somme);
		if (p.somme < 6 || p.somme > 49) e.push(`somme ${p.somme} €, hors de 6 à 49 €`);
		if (n < 2 || n > 5) e.push(`${n} pièce(s) et billet(s) au minimum, hors de 2 à 5`);
		return e;
	}
	if (p.famille === 'boites') {
		if (!DOMAINE_BOITES.includes(p.total))
			e.push(`${p.total} œufs : hors du domaine (${DOMAINE_BOITES.join(', ')})`);
		return e;
	}
	const { a, b } = p;
	if (a < 2 || a > 6 || b < 2 || b > 6) e.push(`${a} et ${b} : de 2 à 6 par catégorie`);
	if (a * b > 30) e.push(`${a * b} cas à lister (critère 9 : au plus 30)`);
	if (p.habillage === 'glaces' && b > 3) e.push(`${b} cornets (2 ou 3 seulement)`);
	const r = compterAssociations(p.famille, a, b);
	if (p.famille === 'simple' && r > 24) e.push(`association simple ${a} × ${b} (résultat ≤ 24)`);
	// Correction B1 : additionner les deux nombres ne doit jamais tomber juste (simple 2 et 2,
	// interdit 2 et 3 ou 3 et 2, limite 3 et 2).
	if (r === a + b) e.push(`${p.famille} ${a} et ${b} : ${a} + ${b} = ${r} donne la réponse`);
	if (p.famille !== 'simple' && r > 20) e.push(`résultat ${r} > 20 avec une contrainte`);
	return e;
}

/** Critère 17 : aucun arbre, aucune factorielle, aucun rangement ordonné, aucune démarche à rédiger. */
export function demarcheInterdite(texte: string): string | undefined {
	const s = norm(texte).toLowerCase();
	const motifs: [RegExp, string][] = [
		[/(^|[^\p{L}])arbres?([^\p{L}]|$)/u, 'arbre'],
		[/!/, 'factorielle'],
		[/factorielle/, 'factorielle'],
		[/(^|[^\p{L}])ordres?([^\p{L}]|$)/u, 'rangement ordonné'],
		[/façons?[^.?!]*(ranger|placer|aligner|asseoir|classer)/, 'rangement ordonné'],
		[/(^|[^\p{L}])(aligne|alignés|alignées|file)([^\p{L}]|$)/u, 'rangement ordonné'],
		[/(^|[^\p{L}])(explique|justifie|rédige|démarche)([^\p{L}]|$)/u, 'démarche à rédiger'],
	];
	return motifs.find(([re]) => re.test(s))?.[1];
}

/** Tous les écarts d'un problème de dénombrement ; vide si tout tient. La famille d'étayage
 *  (champ ajouté par #760) est vérifiée par la suite, pas ici : ce module ne dépend que du
 *  type `Exercise` d'aujourd'hui. */
export function ecartsProbleme(ex: ExProbleme): string[] {
	const enonce = norm(ex.enonce);
	const quoi = `« ${enonce} »`;
	const e: string[] = [];
	if (ex.etapes.length !== 1)
		return [`${ex.etapes.length} sous-questions, une seule attendue — ${quoi}`];
	const [etape] = ex.etapes;
	const question = norm(etape.question);
	if (etape.calcul) e.push('sous-question avec `calcul` (déroulerait une multiplication)');
	if (etape.unite !== undefined) e.push(`unité « ${etape.unite} » sur un NOMBRE d'objets`);
	if (!enonce.endsWith('.')) e.push('énoncé non clos par un point');
	if (!Number.isInteger(etape.answer) || etape.answer < 1)
		e.push(`réponse ${etape.answer} non entière`);
	for (const t of [enonce, question]) {
		const d = demarcheInterdite(t);
		if (d) e.push(`critère 17 (${d}) : « ${t} »`);
	}
	let p: ProblemeLu;
	try {
		p = lireProbleme(enonce, question);
	} catch (err) {
		return [...e, message(err)].map((x) => `${x} — ${quoi}`);
	}
	e.push(...ecartsBornes(p));
	const attendue = reponseAttendue(p);
	if (etape.answer !== attendue) e.push(`réponse ${etape.answer}, ${attendue} attendu`);
	const expl = explicationAttendue(p);
	if (norm(ex.explication ?? '') !== expl)
		e.push(`explication « ${norm(ex.explication ?? '')} », attendu « ${expl} »`);
	return e.map((x) => `${x} — ${quoi}`);
}

/** Famille d'étayage attendue (textes validés, 31/12) : rien pour les tenues (entrée générale). */
export function familleEtayageAttendue(p: ProblemeLu): string | undefined {
	if (p.famille === 'pieces') return 'pieces';
	if (p.famille === 'boites') return 'boites';
	return p.habillage === 'tenues' ? undefined : p.habillage;
}

/** Nombres écrits dans un énoncé (pour « multiplier les nombres de l'énoncé », critère 10). */
export const nombresDe = (texte: string): number[] => (norm(texte).match(/\d+/g) ?? []).map(Number);
