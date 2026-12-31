/* ============================================================
   Témoins des lecteurs et oracles de `cm1-760-lecteurs.ts` (#760).

   Tourne SANS le code de #760, et doit être vert dès maintenant. Les trois suites de
   #760 (`cm1-760-probabilites`, `cm1-760-denombrement`, `figures-roue`) jugent ce que le
   code affiche avec ces lecteurs : un lecteur trop permissif les rendrait vertes à vide,
   un lecteur trop strict les rendrait rouges pour une mauvaise raison. D'où, pour chaque
   détecteur, des témoins POSITIFS (un texte validé passe) et NÉGATIFS (une faute connue
   est vue).

   Les exercices témoins sont construits à la main d'après les textes validés par le
   pedagogue-primaire (31/12/2026) : un exercice juste ne doit montrer AUCUN écart, et
   chaque mutation (réponse, explication, choix, dessin…) doit en montrer au moins un.
   ============================================================ */
import { describe, it, expect } from 'vitest';
import { brut } from '../src/core/html';
import {
	CHOIX,
	CONSIGNE_PROBA,
	CORPUS_CLASSEMENT,
	CORPUS_COMPARAISON,
	DOMAINE_BOITES,
	DOMAINE_BOITES_DEUX_TAILLES,
	EGALITE,
	EXPLICATION_ISSUES_DE,
	MOINS,
	NBSP,
	PREAMBULE_DE,
	PREAMBULE_PIECE,
	Q_BOITES,
	Q_COMPARAISON,
	Q_ISSUES,
	Q_PIECES,
	boitesOptimales,
	chances,
	compterAssociations,
	dansLaPart,
	demarcheInterdite,
	ecartsBornes,
	ecartsExerciceProba,
	ecartsProbleme,
	ecartsSeparateur,
	epreuveInterdite,
	espacesSecables,
	etiquetteAttendue,
	explicationAttendue,
	feminin,
	glouton,
	lireEvenement,
	lireExperience,
	lireProbleme,
	lirePart,
	methodeBoites,
	minPiecesDP,
	motsDessines,
	motsQuiSoufflent,
	norm,
	probaChiffree,
	regleDivisePar6Plus1,
	reponseAttendue,
} from './cm1-760-lecteurs';
import type { Couleur, Etiquette, ExProbleme, ExQcm, ProblemeLu } from './cm1-760-lecteurs';

/* ---------- Fabrique de témoins (textes validés) ---------- */

const enumeration = (morceaux: string[]): string =>
	morceaux.length === 1
		? morceaux[0]
		: `${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}`;
const jetons = (n: number, c: Couleur): string => (n > 1 ? `${n} jetons ${c}s` : `1 jeton ${c}`);

/** 'sac:bleu1,rouge3' → [['bleu', 1], ['rouge', 3]]. */
const lireCompo = (s: string): [Couleur, number][] =>
	s.split(',').map((x) => {
		const m = /^([a-z]+)(\d+)$/.exec(x);
		const c = ['rouge', 'bleu', 'vert', 'jaune'].find((k) => k === m?.[1]);
		if (!m || !c) throw new Error(`composition de témoin illisible : ${s}`);
		return [c as Couleur, Number(m[2])];
	});

const r2 = (n: number): number => Math.round(n * 100) / 100;
const polaire = (deg: number, r = 112): [number, number] => [
	r2(120 + r * Math.cos((deg * Math.PI) / 180)),
	r2(120 + r * Math.sin((deg * Math.PI) / 180)),
];
/** Une part de disque écrite à la main (même convention que `polar`). */
function partSvg(c: string, d1: number, d2: number, grand?: 0 | 1): string {
	const [x1, y1] = polaire(d1);
	const [x2, y2] = polaire(d2);
	const g = grand ?? (d2 - d1 > 180 ? 1 : 0);
	return `<path d="M 120 120 L ${x1} ${y1} A 112 112 0 ${g} 1 ${x2} ${y2} Z" fill="var(--roue-${c})" stroke="var(--roue-trait)" />`;
}
/** Une roue témoin : parts égales (ou petite part centrée en bas), mots à mi-angle. */
function roueSvg(parts: Couleur[], phrase: string, petite?: number): string {
	const secteurs: [Couleur, number, number][] =
		petite === undefined
			? parts.map((c, i) => [
					c,
					-90 + (360 / parts.length) * i,
					-90 + (360 / parts.length) * (i + 1),
				])
			: [
					[parts[0], 90 + petite / 2, 450 - petite / 2],
					[parts[1], 90 - petite / 2, 90 + petite / 2],
				];
	const corps = secteurs
		.map(([c, d1, d2]) => {
			const [x, y] = polaire((d1 + d2) / 2, 60);
			return `${partSvg(c, d1, d2)}<text x="${x}" y="${y}" fill="var(--roue-encre)">${c}</text>`;
		})
		.join('');
	return `<svg class="figure-svg figure-roue" viewBox="0 0 240 240" role="img" aria-label="${phrase}"><title>Roue de couleurs</title><desc>${phrase}</desc>${corps}</svg>`;
}

interface Experience760 {
	preambule: string;
	/** Texte d'un événement « une couleur » ou « deux couleurs ». */
	evenement?: (couleurs: Couleur[]) => string;
	figure?: string;
}
/** Une expérience du corpus, depuis sa clé (`de`, `piece`, `sac:…`, `roue4:…`, `roue8:…`). */
function experienceDe(cle: string): Experience760 {
	if (cle === 'de') return { preambule: PREAMBULE_DE };
	if (cle === 'piece') return { preambule: PREAMBULE_PIECE };
	const sac = /^sac:(.+)$/.exec(cle);
	if (sac) {
		const compo = lireCompo(sac[1]);
		return {
			preambule: `Un sac contient ${enumeration(compo.map(([c, n]) => jetons(n, c)))}. On tire un jeton sans regarder.`,
			evenement: (cs) => `On tire ${cs.map((c) => `un jeton ${c}`).join(' ou ')}.`,
		};
	}
	const roue = /^roue(\d+):(.+)$/.exec(cle);
	if (roue) {
		const compo = lireCompo(roue[2]);
		const partage = `partagée en ${roue[1]} parts égales : ${compo.map(([c, n]) => `${n} ${feminin(c)}${n > 1 ? 's' : ''}`).join(', ')}.`;
		const parts = compo.flatMap(([c, n]) => Array.from({ length: n }, () => c));
		return {
			preambule: `La roue est ${partage} On fait tourner la roue et on note la couleur où elle s'arrête.`,
			evenement: (cs) =>
				`La roue s'arrête ${cs.map((c) => `sur une part ${feminin(c)}`).join(' ou ')}.`,
			figure: roueSvg(parts, `Roue ${partage}`),
		};
	}
	throw new Error(`clé de témoin inconnue : ${cle}`);
}
const texteEvenement = (e: Experience760, cle: string): string =>
	e.evenement ? e.evenement(cle.split('+').map((c) => c as Couleur)) : cle;

const qcm = (q: Omit<ExQcm, 'type' | 'consigne' | 'choicesEmpilees'>): ExQcm => ({
	type: 'qcm',
	consigne: CONSIGNE_PROBA,
	choicesEmpilees: true,
	...q,
});
function classement(cle: string, ev: string, et: Etiquette, x: string): ExQcm {
	const e = experienceDe(cle);
	return qcm({
		question: `${e.preambule} Événement : « ${texteEvenement(e, ev)} » Que peut-on dire de cet événement ?`,
		choices: [...CHOIX],
		answer: et,
		explication: x,
		...(e.figure ? { figure: brut(e.figure) } : {}),
	});
}
function comparaison(
	cle: string,
	a: string,
	b: string,
	x: string,
	attendue: 'a' | 'b' | 'egalite',
): ExQcm {
	const e = experienceDe(cle);
	const ta = texteEvenement(e, a);
	const tb = texteEvenement(e, b);
	return qcm({
		question: `${e.preambule} ${Q_COMPARAISON}`,
		choices: [ta, tb, EGALITE],
		answer: attendue === 'a' ? ta : attendue === 'b' ? tb : EGALITE,
		explication: x,
		...(e.figure ? { figure: brut(e.figure) } : {}),
	});
}
const sep = (...l: string[]): string => l.join(`${NBSP}; `);
const ISSUES_SAC = qcm({
	question: `Un sac contient 3 jetons rouges et 1 jeton bleu. On tire un jeton sans regarder. On note la couleur du jeton. ${Q_ISSUES}`,
	choices: [
		sep('rouge', 'bleu'),
		'rouge',
		sep('rouge', 'bleu', 'vert'),
		sep('rouge', 'rouge', 'rouge', 'bleu'),
	],
	answer: sep('rouge', 'bleu'),
	explication:
		"On note la couleur : on peut obtenir rouge ou bleu. Chaque issue s'écrit une seule fois.",
});
const ISSUES_DE = qcm({
	question: `${PREAMBULE_DE} On note le nombre obtenu. ${Q_ISSUES}`,
	choices: [
		sep('1', '2', '3', '4', '5', '6'),
		sep('1', '2', '3', '4', '5'),
		sep('0', '1', '2', '3', '4', '5', '6'),
	],
	answer: sep('1', '2', '3', '4', '5', '6'),
	explication: EXPLICATION_ISSUES_DE,
});
const PHRASE_INEGALE =
	'partagée en 2 parts inégales : une très grande part rouge et une petite part bleue.';
const inegale = (ev: Couleur, et: Etiquette, x: string, petite = 72): ExQcm =>
	qcm({
		question: `La roue est ${PHRASE_INEGALE} On fait tourner la roue et on note la couleur où elle s'arrête. Événement : « La roue s'arrête sur une part ${feminin(ev)}. » Que peut-on dire de cet événement ?`,
		choices: [...CHOIX],
		answer: et,
		explication: x,
		figure: brut(roueSvg(['rouge', 'bleu'], `Roue ${PHRASE_INEGALE}`, petite)),
	});
const X_GRANDE =
	"La part rouge est bien plus grande que la part bleue : ce n'est pas une chance sur deux. S'arrêter sur le rouge est probable, mais pas certain.";
const X_PETITE =
	"La part bleue est bien plus petite que la part rouge : ce n'est pas une chance sur deux. S'arrêter sur le bleu est possible, mais peu probable.";

/* ============================================================
   Seuils et lecture
   ============================================================ */

describe('etiquetteAttendue : seuils du critère 6 et de la précision du 31/12', () => {
	it.each([
		[0, 4, 'Impossible'],
		[1, 4, 'Peu probable'],
		[1, 6, 'Peu probable'],
		[1, 8, 'Peu probable'],
		[2, 8, 'Peu probable'],
		[1, 2, 'Une chance sur deux'],
		[3, 6, 'Une chance sur deux'],
		[4, 8, 'Une chance sur deux'],
		[3, 4, 'Probable'],
		[5, 6, 'Probable'],
		[6, 8, 'Probable'],
		[4, 4, 'Certain'],
		[1, 3, null],
		[2, 3, null],
		[2, 6, null],
		[3, 8, null],
		[5, 8, null],
	])('%s cas favorables sur %s : %s', (f, t, et) => {
		expect(etiquetteAttendue(f, t)).toBe(et);
	});
});

describe('lireExperience : les quatre expériences du critère 4, et rien d’autre', () => {
	it('dé, pièce, sac (accords, ponctuation), roue égale et roue inégale', () => {
		expect(lireExperience(`${PREAMBULE_DE} Suite.`).exp.cle).toBe('de');
		expect(lireExperience(`${PREAMBULE_PIECE} Suite.`).exp.cle).toBe('piece');
		const sac = lireExperience(
			'Un sac contient 4 jetons rouges, 2 jetons bleus et 2 jetons verts. On tire un jeton sans regarder. Suite.',
		);
		expect(sac.exp.cle).toBe('sac:bleu2,rouge4,vert2');
		expect(sac.reste).toBe('Suite.');
		expect(
			lireExperience('Un sac contient 5 jetons verts. On tire un jeton sans regarder. X').exp.cle,
		).toBe('sac:vert5');
		const roue = lireExperience(
			"La roue est partagée en 4 parts égales : 3 rouges, 1 bleue. On fait tourner la roue et on note la couleur où elle s'arrête. X",
		);
		expect(roue.exp.cle).toBe('roue4:bleu1,rouge3');
		expect(roue.exp.partage).toBe('partagée en 4 parts égales : 3 rouges, 1 bleue.');
		const ineg = lireExperience(
			`La roue est ${PHRASE_INEGALE} On fait tourner la roue et on note la couleur où elle s'arrête. X`,
		);
		expect(ineg.exp.inegale).toEqual({ grande: 'rouge', petite: 'bleu' });
	});

	it.each([
		['deux dés', 'On lance deux dés. On note la somme. X'],
		[
			'virgule avant le dernier élément',
			'Un sac contient 3 jetons rouges, 1 jeton bleu. On tire un jeton sans regarder. X',
		],
		[
			'accord du nombre',
			'Un sac contient 3 jeton rouges et 1 jeton bleu. On tire un jeton sans regarder. X',
		],
		[
			'composition non écrite',
			'Un sac contient des jetons rouges et bleus. On tire un jeton sans regarder. X',
		],
		[
			'couleur répétée',
			'Un sac contient 3 jetons rouges et 1 jeton rouge. On tire un jeton sans regarder. X',
		],
		[
			'parts qui ne font pas le compte',
			"La roue est partagée en 4 parts égales : 3 rouges, 2 bleues. On fait tourner la roue et on note la couleur où elle s'arrête. X",
		],
		[
			'part au masculin',
			"La roue est partagée en 4 parts égales : 3 rouges, 1 bleu. On fait tourner la roue et on note la couleur où elle s'arrête. X",
		],
		['carte', 'On tire une carte dans un jeu. X'],
	])('refuse : %s', (_n, q) => {
		expect(() => lireExperience(q)).toThrow();
	});
});

describe('lireEvenement : les issues qui réalisent un événement', () => {
	const de = lireExperience(`${PREAMBULE_DE} X`).exp;
	const sac = lireExperience(
		'Un sac contient 3 jetons rouges et 1 jeton bleu. On tire un jeton sans regarder. X',
	).exp;
	const roue = lireExperience(
		"La roue est partagée en 4 parts égales : 3 rouges, 1 bleue. On fait tourner la roue et on note la couleur où elle s'arrête. X",
	).exp;

	it('dé : pair, plus grand que, plus petit que, autre que, un nombre', () => {
		expect([...lireEvenement(de, 'On obtient un nombre pair.')]).toEqual(['2', '4', '6']);
		expect([...lireEvenement(de, 'On obtient un nombre plus grand que 4.')]).toEqual(['5', '6']);
		expect([...lireEvenement(de, 'On obtient un nombre plus petit que 3.')]).toEqual(['1', '2']);
		expect([...lireEvenement(de, 'On obtient un autre nombre que 6.')]).toEqual([
			'1',
			'2',
			'3',
			'4',
			'5',
		]);
		expect([...lireEvenement(de, 'On obtient 7.')]).toEqual([]);
	});

	it('sac et roue : une ou deux couleurs, au bon genre', () => {
		expect([...lireEvenement(sac, 'On tire un jeton rouge ou un jeton bleu.')].sort()).toEqual([
			'bleu',
			'rouge',
		]);
		expect(
			[...lireEvenement(roue, "La roue s'arrête sur une part rouge ou sur une part bleue.")].sort(),
		).toEqual(['bleu', 'rouge']);
		expect(chances(roue, lireEvenement(roue, "La roue s'arrête sur une part bleue."))).toEqual({
			f: 1,
			t: 4,
		});
	});

	it.each([
		['négation', "On tire un jeton qui n'est pas rouge."],
		['deux jetons', 'On tire deux jetons rouges.'],
	])('sac, refuse : %s', (_n, t) => {
		expect(() => lireEvenement(sac, t)).toThrow();
	});

	it.each([
		['part au masculin', "La roue s'arrête sur une part bleu."],
		['texte non validé', 'On obtient rouge.'],
	])('roue, refuse : %s', (_n, t) => {
		expect(() => lireEvenement(roue, t)).toThrow();
	});
});

/* ============================================================
   Détecteurs des critères 12, 13, 15 et 17
   ============================================================ */

const TEXTES_VALIDES_PROBA: string[] = [
	...CORPUS_CLASSEMENT.flatMap(([, ev, , x]) => [ev, x]),
	...CORPUS_COMPARAISON.flatMap(([, a, b, x]) => [a, b, x]),
	X_GRANDE,
	X_PETITE,
	'Les 2 parts ont la même taille : une chance sur deux.',
	EXPLICATION_ISSUES_DE,
	PREAMBULE_DE,
	PREAMBULE_PIECE,
	PHRASE_INEGALE,
	'partagée en 8 parts égales : 4 jaunes, 2 vertes, 2 bleues.',
	"Compte les jetons, les faces ou les parts qui donnent l'événement, puis tous les autres. Sur une roue aux parts inégales, regarde leur taille.",
	'Aucun : impossible. Tous : certain. Autant que les autres : une chance sur deux. Beaucoup moins : peu probable. Beaucoup plus : probable.',
	...CHOIX,
	EGALITE,
];

describe('détecteurs : aucun texte validé n’est vu comme une faute', () => {
	it('critères 12, 13 et 15 : tout le corpus validé passe', () => {
		const vus = TEXTES_VALIDES_PROBA.flatMap((t) => {
			const e = [probaChiffree(t), epreuveInterdite(t), ...motsQuiSoufflent(t)].filter(Boolean);
			return e.length ? [`${t} → ${e.join(', ')}`] : [];
		});
		expect(vus).toEqual([]);
	});
});

describe('critère 12 : probaChiffree voit les probabilités chiffrées', () => {
	it.each([
		'3/4',
		'3 / 4',
		'75 %',
		'cinquante pour cent',
		'un quart des parts',
		'la moitié du sac',
		'un tiers',
		'trois chances sur quatre',
		'3 sur 4',
		'deux fois plus de chances',
		'5 fois sur 10',
		'la fréquence',
	])('« %s »', (t) => {
		expect(probaChiffree(t)).toBeDefined();
	});
});

describe('critère 13 : epreuveInterdite voit les épreuves hors programme', () => {
	it.each([
		'On lance deux dés.',
		'On fait la somme des deux dés.',
		'On tire un jeton sans remise.',
		'On tire une carte.',
		'Le dé est truqué.',
		'On tire deux jetons.',
		'On tire un jeton, puis on tire un autre jeton.',
	])('« %s »', (t) => {
		expect(epreuveInterdite(t)).toBeDefined();
	});
});

describe('critère 15 : motsQuiSoufflent', () => {
	it.each([
		'On gagne toujours.',
		'Ça ne tombe jamais sur 7.',
		'On est sûr de gagner.',
		'Sûrement rouge.',
	])('« %s »', (t) => {
		expect(motsQuiSoufflent(t).length).toBeGreaterThan(0);
	});
});

describe('critère 17 : demarcheInterdite', () => {
	it.each([
		'Dessine un arbre des possibilités.',
		'Calcule 5!.',
		'De combien de façons peut-on ranger 5 livres ?',
		'Explique ta démarche.',
		'Range-les dans le bon ordre.',
		'Les enfants sont alignés.',
	])('voit « %s »', (t) => {
		expect(demarcheInterdite(t)).toBeDefined();
	});

	it('les énoncés et questions validés passent', () => {
		for (const t of [
			"Lina a 3 hauts différents et 2 bas différents. Une tenue, c'est un haut et un bas. Elle refuse de mettre le haut rouge avec le bas vert.",
			'Combien de tenues différentes peut-elle faire ?',
			"À la cantine, il y a 4 entrées différentes et 3 desserts différents. Un menu, c'est une entrée et un dessert. Avec la salade, on peut seulement prendre la compote.",
			"Le glacier propose 5 parfums différents et 2 cornets différents. Une glace, c'est un parfum dans un cornet. Le glacier ne met pas le citron dans le cornet au chocolat.",
			'Tu veux payer 7 € exactement avec des pièces de 1 € et de 2 €, et des billets de 5 €, de 10 € et de 20 €. Tu en as autant que tu veux.',
			Q_PIECES,
			'On range 22 œufs dans des boîtes de 6 et des boîtes de 4. Toutes les boîtes utilisées doivent être pleines.',
			Q_BOITES,
		])
			expect(demarcheInterdite(t), t).toBeUndefined();
	});
});

/* ============================================================
   ecartsExerciceProba : justes sans écart, fautifs vus
   ============================================================ */

describe('corpus validé : chaque couple, mis en exercice juste, passe sans écart', () => {
	it.each(CORPUS_CLASSEMENT.map(([e, v, et, x]) => [`${e} / ${v}`, e, v, et, x] as const))(
		'classement %s',
		(_n, e, v, et, x) => {
			expect(ecartsExerciceProba(classement(e, v, et, x))).toEqual([]);
		},
	);

	it.each(CORPUS_COMPARAISON.map(([e, a, b, x]) => [`${e} / ${a} / ${b}`, e, a, b, x] as const))(
		'comparaison %s, dans les deux ordres',
		(_n, e, a, b, x) => {
			const ex = experienceDe(e);
			const lu = lireExperience(`${ex.preambule} X`).exp;
			const fa = chances(lu, lireEvenement(lu, texteEvenement(ex, a))).f;
			const fb = chances(lu, lireEvenement(lu, texteEvenement(ex, b))).f;
			const attendue = fa > fb ? 'a' : fb > fa ? 'b' : 'egalite';
			const inverse = attendue === 'a' ? 'b' : attendue === 'b' ? 'a' : 'egalite';
			expect(ecartsExerciceProba(comparaison(e, a, b, x, attendue))).toEqual([]);
			expect(ecartsExerciceProba(comparaison(e, b, a, x, inverse))).toEqual([]);
		},
	);

	it('roue inégale (grande, petite ; petite part de 60, 72 et 90°) et roue à deux moitiés', () => {
		for (const petite of [60, 72, 90]) {
			expect(ecartsExerciceProba(inegale('rouge', 'Probable', X_GRANDE, petite))).toEqual([]);
			expect(ecartsExerciceProba(inegale('bleu', 'Peu probable', X_PETITE, petite))).toEqual([]);
		}
		const moities = 'partagée en 2 parts égales : 1 rouge, 1 bleue.';
		const ex = qcm({
			question: `La roue est ${moities} On fait tourner la roue et on note la couleur où elle s'arrête. Événement : « La roue s'arrête sur une part bleue. » Que peut-on dire de cet événement ?`,
			choices: [...CHOIX],
			answer: 'Une chance sur deux',
			explication: 'Les 2 parts ont la même taille : une chance sur deux.',
			figure: brut(roueSvg(['rouge', 'bleu'], `Roue ${moities}`)),
		});
		expect(ecartsExerciceProba(ex)).toEqual([]);
	});

	it('issues : sac de 3 rouges et 1 bleu (quatre listes du pédagogue), dé (trois listes)', () => {
		expect(ecartsExerciceProba(ISSUES_SAC)).toEqual([]);
		expect(ecartsExerciceProba(ISSUES_DE)).toEqual([]);
	});

	it('les seuils et l’oracle du pédagogue concordent sur tout le corpus', () => {
		for (const [e, v, et] of CORPUS_CLASSEMENT) {
			const ex = experienceDe(e);
			const lu = lireExperience(`${ex.preambule} X`).exp;
			const { f, t } = chances(lu, lireEvenement(lu, texteEvenement(ex, v)));
			expect(etiquetteAttendue(f, t), `${e} / ${v}`).toBe(et);
		}
	});
});

const SAC_ROUGE = classement(
	'sac:bleu1,rouge3',
	'rouge',
	'Probable',
	"Il y a 3 jetons rouges et 1 seul bleu : ce n'est pas une chance sur deux. Tirer un rouge est probable, mais pas certain.",
);
const ROUE_ROUGE = classement(
	'roue4:bleu1,rouge3',
	'rouge',
	'Probable',
	"La roue a 3 parts rouges et 1 seule bleue : ce n'est pas une chance sur deux. C'est probable, mais pas certain.",
);
const COMPARAISON_SAC = comparaison(
	'sac:bleu1,rouge5',
	'rouge',
	'bleu',
	'Il y a plus de jetons rouges que de jetons bleus : tirer un rouge est plus probable.',
	'a',
);

describe('ecartsExerciceProba : chaque faute connue est vue', () => {
	const mutations: [string, ExQcm][] = [
		['classement : mauvaise étiquette', { ...SAC_ROUGE, answer: 'Une chance sur deux' }],
		[
			'classement : explication non validée',
			{ ...SAC_ROUGE, explication: 'Il y a plus de rouges : c’est probable, mais pas certain.' },
		],
		[
			'classement : piège sans « ce n’est pas une chance sur deux »',
			{ ...SAC_ROUGE, explication: 'Tirer un rouge est probable, mais pas certain.' },
		],
		['classement : échelle dans le désordre', { ...SAC_ROUGE, choices: [...CHOIX].reverse() }],
		['classement : choix non empilés', { ...SAC_ROUGE, choicesEmpilees: false }],
		['classement : consigne d’écran absente', { ...SAC_ROUGE, consigne: undefined }],
		['classement : dessin sur un sac', { ...SAC_ROUGE, figure: brut('<svg></svg>') }],
		[
			'classement : mot qui souffle',
			{
				...SAC_ROUGE,
				question: SAC_ROUGE.question.replace('sans regarder', 'sans regarder, toujours'),
			},
		],
		[
			'classement : probabilité chiffrée',
			{ ...SAC_ROUGE, explication: `${SAC_ROUGE.explication ?? ''} C'est 3 sur 4.` },
		],
		['roue : sans dessin', { ...ROUE_ROUGE, figure: undefined }],
		[
			'roue : dessin de 2 rouges et 2 bleues pour 3 rouges et 1 bleue',
			{
				...ROUE_ROUGE,
				figure: brut(
					roueSvg(
						['rouge', 'rouge', 'bleu', 'bleu'],
						'Roue partagée en 4 parts égales : 3 rouges, 1 bleue.',
					),
				),
			},
		],
		[
			'roue : aria-label qui dit autre chose que l’énoncé',
			{
				...ROUE_ROUGE,
				figure: brut(roueSvg(['rouge', 'rouge', 'rouge', 'bleu'], 'Roue de couleurs')),
			},
		],
		['roue inégale : petite part de 120°', inegale('rouge', 'Probable', X_GRANDE, 120)],
		['roue inégale : petite part de 45°', inegale('rouge', 'Probable', X_GRANDE, 45)],
		['comparaison : mauvaise réponse', { ...COMPARAISON_SAC, answer: EGALITE }],
		[
			'comparaison : égalité en « ils ont autant de chances » (correction A5)',
			comparaison(
				'piece',
				'On obtient pile.',
				'On obtient face.',
				'La pièce a un côté pile et un côté face : ils ont autant de chances.',
				'egalite',
			),
		],
		[
			'comparaison : égalité absente des choix',
			{ ...COMPARAISON_SAC, choices: COMPARAISON_SAC.choices.slice(0, 2) },
		],
		[
			'comparaison : un événement impossible',
			comparaison(
				'sac:bleu1,rouge3',
				'rouge',
				'vert',
				'Il y a plus de jetons rouges que de jetons verts : tirer un rouge est plus probable.',
				'a',
			),
		],
		[
			'issues : « ; » sans insécable',
			{
				...ISSUES_SAC,
				choices: ISSUES_SAC.choices.map((c) => c.split(NBSP).join(' ')),
				answer: 'rouge ; bleu',
			},
		],
		[
			'issues : la liste qui oublie une issue oublie la plus fréquente',
			{ ...ISSUES_SAC, choices: ISSUES_SAC.choices.map((c) => (c === 'rouge' ? 'bleu' : c)) },
		],
		[
			'issues : pas de liste « un par jeton »',
			{ ...ISSUES_SAC, choices: ISSUES_SAC.choices.slice(0, 3) },
		],
		[
			'issues du dé : explication sans « pas de face 0 »',
			{ ...ISSUES_DE, explication: 'Le dé a 6 faces.' },
		],
		[
			'issues du dé : liste du pédagogue absente',
			{
				...ISSUES_DE,
				choices: [
					ISSUES_DE.choices[0],
					ISSUES_DE.choices[1],
					sep('1', '2', '3', '4', '5', '6', '7'),
				],
			},
		],
	];
	it.each(mutations)('%s', (_n, ex) => {
		expect(ecartsExerciceProba(ex).length).toBeGreaterThan(0);
	});
});

describe('espacesSecables : insécable avant « : ; ? ! » et « » », après « « » (correction A6)', () => {
	const FINE = '\u202F';
	it.each([
		[
			'classement juste',
			`Événement${NBSP}: «${NBSP}On tire un jeton rouge.${NBSP}» Que peut-on dire de cet événement${NBSP}?`,
		],
		['insécable fine avant « ? »', `Quel événement est le plus probable${FINE}?`],
		['liste d’issues', `rouge${NBSP}; bleu`],
		['sans ponctuation haute', 'On lance un dé. Ses 6 faces sont numérotées de 1 à 6.'],
	])('juste : %s', (_n, t) => {
		expect(espacesSecables(t)).toEqual([]);
	});

	it.each([
		['espace ordinaire avant « : »', `Événement : «${NBSP}X${NBSP}»`],
		['espace ordinaire après « « »', `Événement${NBSP}: « X${NBSP}»`],
		['espace ordinaire avant « » »', `Événement${NBSP}: «${NBSP}X »`],
		['espace ordinaire avant « ? »', 'Que peut-on dire de cet événement ?'],
		['espace ordinaire avant « ; »', 'rouge ; bleu'],
		['espace ordinaire avant « ! »', 'Bravo !'],
		['« ? » collé', 'Que peut-on dire de cet événement?'],
		['« « » collé', `Événement${NBSP}: «X${NBSP}»`],
	])('fautif : %s', (_n, t) => {
		expect(espacesSecables(t).length).toBeGreaterThan(0);
	});

	it('la question de classement tout en espaces ordinaires : quatre écarts', () => {
		expect(
			espacesSecables(
				'Événement : « On tire un jeton rouge. » Que peut-on dire de cet événement ?',
			),
		).toHaveLength(4);
	});
});

describe('ecartsSeparateur : insécable avant « ; », espace après', () => {
	it('juste : insécable avant, espace ordinaire après', () => {
		expect(ecartsSeparateur(sep('rouge', 'bleu', 'vert'))).toEqual([]);
		expect(ecartsSeparateur('rouge')).toEqual([]);
	});
	it.each([
		['espace ordinaire avant', 'rouge ; bleu'],
		['rien après', `rouge${NBSP};bleu`],
		['insécable après au lieu d’avant', `rouge ;${NBSP}bleu`],
	])('fautif : %s', (_n, t) => {
		expect(ecartsSeparateur(t).length).toBeGreaterThan(0);
	});
});

/* ============================================================
   Dénombrement : lecture, oracles, explications
   ============================================================ */

describe('lireProbleme : les gabarits validés, et rien d’autre', () => {
	it.each([
		[
			"Lina a 3 hauts différents et 2 bas différents. Une tenue, c'est un haut et un bas.",
			'Combien de tenues différentes peut-elle faire ?',
			{ famille: 'simple', habillage: 'tenues', a: 3, b: 2 },
		],
		[
			"Hugo a 4 hauts différents et 3 bas différents. Une tenue, c'est un haut et un bas. Il refuse de mettre le haut rouge avec le bas vert.",
			'Combien de tenues différentes peut-il faire ?',
			{ famille: 'interdit', habillage: 'tenues', a: 4, b: 3 },
		],
		[
			"Lina a 3 hauts différents et 3 bas différents. Une tenue, c'est un haut et un bas. Le haut rouge va seulement avec le bas noir.",
			'Combien de tenues différentes peut-elle faire ?',
			{ famille: 'limite', habillage: 'tenues', a: 3, b: 3 },
		],
		[
			"À la cantine, il y a 4 entrées différentes et 3 desserts différents. Un menu, c'est une entrée et un dessert. On ne peut pas prendre la salade avec la tarte.",
			'Combien de menus différents peut-on composer ?',
			{ famille: 'interdit', habillage: 'menus', a: 4, b: 3 },
		],
		[
			"Le glacier propose 5 parfums différents et 2 cornets différents. Une glace, c'est un parfum dans un cornet. Le citron va seulement dans le cornet nature.",
			'Combien de glaces différentes peut-on choisir ?',
			{ famille: 'limite', habillage: 'glaces', a: 5, b: 2 },
		],
		[
			'Tu veux payer 7 € exactement avec des pièces de 1 € et de 2 €, et des billets de 5 €, de 10 € et de 20 €. Tu en as autant que tu veux.',
			Q_PIECES,
			{ famille: 'pieces', somme: 7 },
		],
		[
			'On range 22 œufs dans des boîtes de 6 et des boîtes de 4. Toutes les boîtes utilisées doivent être pleines.',
			Q_BOITES,
			{ famille: 'boites', total: 22 },
		],
	])('lit « %s »', (enonce, question, attendu) => {
		expect(lireProbleme(enonce, question)).toEqual(attendu);
	});

	it.each([
		[
			'deux contraintes',
			"Lina a 3 hauts différents et 2 bas différents. Une tenue, c'est un haut et un bas. Elle refuse de mettre le haut rouge avec le bas vert. Le haut rouge va seulement avec le bas noir.",
			'Combien de tenues différentes peut-elle faire ?',
		],
		[
			'« la jupe noire » (texte écarté)',
			"Lina a 3 hauts différents et 3 bas différents. Une tenue, c'est un haut et un bas. Le haut rouge va seulement avec la jupe noire.",
			'Combien de tenues différentes peut-elle faire ?',
		],
		[
			'question d’un autre habillage',
			"Lina a 3 hauts différents et 2 bas différents. Une tenue, c'est un haut et un bas.",
			'Combien de menus différents peut-on composer ?',
		],
		[
			'valeurs disponibles incomplètes',
			'Tu veux payer 7 € exactement avec des pièces de 1 € et de 2 €, et des billets de 5 € et de 10 €. Tu en as autant que tu veux.',
			Q_PIECES,
		],
		[
			'pièces : l’ancien énoncé, sans « de » répété (correction B4)',
			'Tu veux payer 7 € exactement avec des pièces de 1 € et 2 € et des billets de 5 €, 10 € et 20 €. Tu en as autant que tu veux.',
			Q_PIECES,
		],
		[
			'pièces : « de » répété, mais sans virgule avant « et des billets »',
			'Tu veux payer 7 € exactement avec des pièces de 1 € et de 2 € et des billets de 5 €, de 10 € et de 20 €. Tu en as autant que tu veux.',
			Q_PIECES,
		],
		[
			'pièces : « de » oublié devant une valeur',
			'Tu veux payer 7 € exactement avec des pièces de 1 € et de 2 €, et des billets de 5 €, 10 € et de 20 €. Tu en as autant que tu veux.',
			Q_PIECES,
		],
		[
			'boîtes de 5 et de 3',
			'On range 22 œufs dans des boîtes de 5 et des boîtes de 3. Toutes les boîtes utilisées doivent être pleines.',
			Q_BOITES,
		],
		['énoncé inconnu', 'De combien de façons peut-on ranger 5 livres ?', 'Combien ?'],
	])('refuse : %s', (_n, enonce, question) => {
		expect(() => lireProbleme(enonce, question)).toThrow();
	});
});

describe('oracles : énumération, programmation dynamique, recherche exhaustive', () => {
	it('associations énumérées : a × b ; une interdite, a × b − 1 ; un élément limité, (a − 1) × b + 1', () => {
		for (let a = 2; a <= 6; a++)
			for (let b = 2; b <= 6; b++) {
				expect(compterAssociations('simple', a, b)).toBe(a * b);
				expect(compterAssociations('interdit', a, b)).toBe(a * b - 1);
				expect(compterAssociations('limite', a, b)).toBe((a - 1) * b + 1);
			}
	});

	it.each([
		[6, 2],
		[7, 2],
		[8, 3],
		[9, 3],
		[10, 1],
		[13, 3],
		[30, 2],
		[39, 5],
		[44, 4],
		[48, 5],
		[49, 5],
	])('%s € : %s pièce(s) et billet(s) au minimum', (s, n) => {
		expect(minPiecesDP(s)).toBe(n);
	});

	it('la méthode de l’étayage des pièces (le plus grand d’abord) donne le minimum de 1 à 99 €', () => {
		for (let s = 1; s <= 99; s++) expect(glouton(s).length, `${s} €`).toBe(minPiecesDP(s));
	});

	it('boîtes : 20 œufs se rangent en 2 + 2 (6 + 6 + 6 laisse 2), 22 en 3 + 1, 11 jamais', () => {
		expect(boitesOptimales(20)).toEqual([{ grandes: 2, petites: 2 }]);
		expect(boitesOptimales(22)).toEqual([{ grandes: 3, petites: 1 }]);
		expect(boitesOptimales(11)).toEqual([]);
		expect(boitesOptimales(12)).toEqual([{ grandes: 2, petites: 0 }]);
	});

	it('domaine des boîtes : les sept totaux à deux tailles, plus 18 et 24 ; la méthode de l’étayage y suffit partout', () => {
		expect(DOMAINE_BOITES_DEUX_TAILLES).toEqual([10, 14, 16, 20, 22, 26, 28]);
		expect(DOMAINE_BOITES).toEqual([10, 14, 16, 18, 20, 22, 24, 26, 28]);
		expect(boitesOptimales(18)).toEqual([{ grandes: 3, petites: 0 }]);
		expect(boitesOptimales(24)).toEqual([{ grandes: 4, petites: 0 }]);
		for (const t of DOMAINE_BOITES) {
			const [s] = boitesOptimales(t);
			expect(methodeBoites(t), `${t} œufs`).toBe(s.grandes + s.petites);
		}
	});

	it('« diviser par 6 puis ajouter 1 » : juste sur les sept totaux à deux tailles, faux sur 18 et 24', () => {
		const optimum = (t: number): number => {
			const [s] = boitesOptimales(t);
			return s.grandes + s.petites;
		};
		for (const t of DOMAINE_BOITES_DEUX_TAILLES)
			expect(regleDivisePar6Plus1(t), `${t} œufs`).toBe(optimum(t));
		expect(regleDivisePar6Plus1(18)).toBe(4);
		expect(optimum(18)).toBe(3);
		expect(regleDivisePar6Plus1(24)).toBe(5);
		expect(optimum(24)).toBe(4);
	});

	it('réponses attendues des exemples validés', () => {
		const cas: [ProblemeLu, number][] = [
			[{ famille: 'simple', habillage: 'tenues', a: 3, b: 2 }, 6],
			[{ famille: 'interdit', habillage: 'tenues', a: 3, b: 2 }, 5],
			[{ famille: 'limite', habillage: 'tenues', a: 3, b: 3 }, 7],
			[{ famille: 'pieces', somme: 7 }, 2],
			[{ famille: 'boites', total: 22 }, 4],
		];
		for (const [p, n] of cas) expect(reponseAttendue(p)).toBe(n);
	});
});

describe('explicationAttendue : les textes validés, mot pour mot', () => {
	it.each([
		[
			{ famille: 'simple', habillage: 'tenues', a: 3, b: 2 },
			'Chacun des 3 hauts va avec 2 bas : 2 + 2 + 2 = 6 tenues.',
		],
		[
			{ famille: 'interdit', habillage: 'tenues', a: 3, b: 2 },
			`On peut former 6 tenues, mais une est interdite : 6 ${MOINS} 1 = 5.`,
		],
		[
			{ famille: 'limite', habillage: 'tenues', a: 3, b: 3 },
			'Le haut rouge donne 1 tenue. Les 2 autres hauts en donnent 3 chacun : 1 + 3 + 3 = 7.',
		],
		[
			{ famille: 'limite', habillage: 'tenues', a: 2, b: 3 },
			"Le haut rouge donne 1 tenue. L'autre haut en donne 3 : 1 + 3 = 4.",
		],
		[
			{ famille: 'simple', habillage: 'menus', a: 4, b: 3 },
			'Chacune des 4 entrées va avec 3 desserts : 3 + 3 + 3 + 3 = 12 menus.',
		],
		[
			{ famille: 'interdit', habillage: 'menus', a: 3, b: 2 },
			`On peut former 6 menus, mais un est interdit : 6 ${MOINS} 1 = 5.`,
		],
		[
			{ famille: 'limite', habillage: 'menus', a: 3, b: 3 },
			'La salade donne 1 menu. Les 2 autres entrées en donnent 3 chacune : 1 + 3 + 3 = 7.',
		],
		[
			{ famille: 'limite', habillage: 'menus', a: 2, b: 3 },
			"La salade donne 1 menu. L'autre entrée en donne 3 : 1 + 3 = 4.",
		],
		[
			{ famille: 'simple', habillage: 'glaces', a: 5, b: 2 },
			'Chacun des 5 parfums va avec 2 cornets : 2 + 2 + 2 + 2 + 2 = 10 glaces.',
		],
		[
			{ famille: 'interdit', habillage: 'glaces', a: 3, b: 2 },
			`On peut former 6 glaces, mais une est interdite : 6 ${MOINS} 1 = 5.`,
		],
		[
			{ famille: 'limite', habillage: 'glaces', a: 3, b: 3 },
			'Le citron donne 1 glace. Les 2 autres parfums en donnent 3 chacun : 1 + 3 + 3 = 7.',
		],
		[
			{ famille: 'limite', habillage: 'glaces', a: 2, b: 3 },
			"Le citron donne 1 glace. L'autre parfum en donne 3 : 1 + 3 = 4.",
		],
		[{ famille: 'pieces', somme: 7 }, '7 € = 5 € + 2 € : 1 billet et 1 pièce, donc 2.'],
		// Correction B3 : un seul type, « il faut N … » ; les deux types gardent « donc N ».
		[{ famille: 'pieces', somme: 30 }, '30 € = 20 € + 10 € : il faut 2 billets.'],
		[{ famille: 'pieces', somme: 45 }, '45 € = 20 € + 20 € + 5 € : il faut 3 billets.'],
		[{ famille: 'pieces', somme: 4 }, '4 € = 2 € + 2 € : il faut 2 pièces.'],
		[{ famille: 'pieces', somme: 27 }, '27 € = 20 € + 5 € + 2 € : 2 billets et 1 pièce, donc 3.'],
		[{ famille: 'boites', total: 22 }, '6 + 6 + 6 + 4 = 22 : il faut 4 boîtes.'],
	] as [ProblemeLu, string][])('%j', (p, x) => {
		expect(explicationAttendue(p)).toBe(x);
	});

	it('pièces : l’explication détaille autant de pièces et billets que le minimum', () => {
		for (let s = 6; s <= 49; s++) {
			const p: ProblemeLu = { famille: 'pieces', somme: s };
			if (ecartsBornes(p).length) continue;
			const termes = explicationAttendue(p).split(' : ')[0].split(' = ')[1].split(' + ');
			expect(termes.length, `${s} €`).toBe(minPiecesDP(s));
		}
	});
});

describe('ecartsBornes : bornes du pédagogue', () => {
	it.each([
		[{ famille: 'simple', habillage: 'tenues', a: 3, b: 2 }],
		[{ famille: 'simple', habillage: 'menus', a: 6, b: 4 }],
		[{ famille: 'limite', habillage: 'menus', a: 4, b: 6 }],
		[{ famille: 'interdit', habillage: 'tenues', a: 3, b: 3 }],
		[{ famille: 'limite', habillage: 'tenues', a: 2, b: 3 }],
		[{ famille: 'pieces', somme: 49 }],
		[{ famille: 'boites', total: 28 }],
		[{ famille: 'boites', total: 18 }],
		[{ famille: 'boites', total: 24 }],
	] as [ProblemeLu][])('admis : %j', (p) => {
		expect(ecartsBornes(p)).toEqual([]);
	});

	it.each([
		[{ famille: 'simple', habillage: 'tenues', a: 2, b: 2 }],
		// Correction B1 : a + b tombe juste.
		[{ famille: 'interdit', habillage: 'tenues', a: 3, b: 2 }],
		[{ famille: 'interdit', habillage: 'menus', a: 2, b: 3 }],
		[{ famille: 'limite', habillage: 'glaces', a: 3, b: 2 }],
		[{ famille: 'simple', habillage: 'tenues', a: 5, b: 6 }],
		[{ famille: 'interdit', habillage: 'tenues', a: 5, b: 5 }],
		[{ famille: 'limite', habillage: 'tenues', a: 6, b: 4 }],
		[{ famille: 'simple', habillage: 'glaces', a: 4, b: 4 }],
		[{ famille: 'simple', habillage: 'tenues', a: 7, b: 2 }],
		[{ famille: 'pieces', somme: 10 }],
		[{ famille: 'pieces', somme: 5 }],
		[{ famille: 'pieces', somme: 50 }],
		[{ famille: 'boites', total: 12 }],
		[{ famille: 'boites', total: 30 }],
		[{ famille: 'boites', total: 32 }],
	] as [ProblemeLu][])('refusé : %j', (p) => {
		expect(ecartsBornes(p).length).toBeGreaterThan(0);
	});
});

const PROBLEME_JUSTE: ExProbleme = {
	type: 'probleme',
	enonce:
		"Lina a 4 hauts différents et 3 bas différents. Une tenue, c'est un haut et un bas. Elle refuse de mettre le haut rouge avec le bas vert.",
	etapes: [{ question: 'Combien de tenues différentes peut-elle faire ?', answer: 11 }],
	parle: '',
	explication: `On peut former 12 tenues, mais une est interdite : 12 ${MOINS} 1 = 11.`,
};

describe('ecartsProbleme : juste sans écart, fautes vues', () => {
	it('le problème validé passe', () => {
		expect(ecartsProbleme(PROBLEME_JUSTE)).toEqual([]);
	});

	it.each([
		['réponse a × b', { ...PROBLEME_JUSTE, etapes: [{ ...PROBLEME_JUSTE.etapes[0], answer: 12 }] }],
		[
			'sous-question avec calcul',
			{
				...PROBLEME_JUSTE,
				etapes: [{ ...PROBLEME_JUSTE.etapes[0], calcul: { op: 'x', a: 4, b: 3 } }],
			},
		],
		[
			'interdit 3 et 2 : 3 + 2 = 5 donne la réponse (correction B1)',
			{
				...PROBLEME_JUSTE,
				enonce: PROBLEME_JUSTE.enonce.replace('4 hauts', '3 hauts').replace('3 bas', '2 bas'),
				etapes: [{ ...PROBLEME_JUSTE.etapes[0], answer: 5 }],
				explication: `On peut former 6 tenues, mais une est interdite : 6 ${MOINS} 1 = 5.`,
			},
		],
		[
			'unité sur un nombre d’objets',
			{ ...PROBLEME_JUSTE, etapes: [{ ...PROBLEME_JUSTE.etapes[0], unite: 'euro' }] },
		],
		['explication non validée', { ...PROBLEME_JUSTE, explication: '4 × 3 − 1 = 11.' }],
		[
			'deux sous-questions',
			{ ...PROBLEME_JUSTE, etapes: [PROBLEME_JUSTE.etapes[0], PROBLEME_JUSTE.etapes[0]] },
		],
		[
			'démarche à rédiger',
			{ ...PROBLEME_JUSTE, enonce: `${PROBLEME_JUSTE.enonce} Explique ta démarche.` },
		],
	] as [string, ExProbleme][])('%s', (_n, ex) => {
		expect(ecartsProbleme(ex).length).toBeGreaterThan(0);
	});
});

/* ============================================================
   Lecture du dessin
   ============================================================ */

describe('lirePart, dansLaPart, motsDessines', () => {
	it('le quart en haut à droite : départ 270°, 90° couverts, cohérent, fermé', () => {
		const p = lirePart('M 120 120 L 120 8 A 112 112 0 0 1 232 120 Z');
		expect(p).toMatchObject({
			cx: 120,
			cy: 120,
			r: 112,
			debut: 270,
			etendue: 90,
			coherente: true,
			ferme: true,
		});
	});

	it('drapeau « grand arc » faux : incohérent ; sens inverse : même part lue', () => {
		expect(lirePart('M 120 120 L 120 8 A 112 112 0 1 1 232 120 Z')?.coherente).toBe(false);
		const inverse = lirePart('M 120 120 L 232 120 A 112 112 0 0 0 120 8 Z');
		expect(inverse).toMatchObject({ debut: 270, etendue: 90, coherente: true });
	});

	it('un chemin qui n’est pas une part : undefined', () => {
		expect(lirePart('M 0 0 L 10 10')).toBeUndefined();
		expect(lirePart('M 120 8 A 112 112 0 0 1 232 120')).toBeUndefined();
	});

	it('un point dans la part, un point hors de la part', () => {
		const p = lirePart('M 120 120 L 120 8 A 112 112 0 0 1 232 120 Z');
		expect(p).toBeDefined();
		if (!p) return;
		expect(dansLaPart(p, 160, 80)).toBe(true);
		expect(dansLaPart(p, 80, 80)).toBe(false);
		expect(dansLaPart(p, 160, 160)).toBe(false);
		expect(dansLaPart(p, 230, 10)).toBe(false);
	});

	it('les mots, leur place et leur couleur', () => {
		const svg = roueSvg(['rouge', 'rouge', 'rouge', 'bleu'], 'X');
		const mots = motsDessines(svg);
		expect(mots.map((m) => m.mot)).toEqual(['rouge', 'rouge', 'rouge', 'bleu']);
		expect(
			mots.every(
				(m) => m.fill === 'var(--roue-encre)' && Number.isFinite(m.x) && Number.isFinite(m.y),
			),
		).toBe(true);
	});

	it('la roue témoin elle-même : écrite à la main, lue comme quatre parts', () => {
		const p = lirePart(/\bd="([^"]*)"/.exec(partSvg('rouge', -90, 0))?.[1] ?? '');
		expect(p).toMatchObject({ debut: 270, etendue: 90, coherente: true });
		expect(lirePart(/\bd="([^"]*)"/.exec(partSvg('rouge', -90, 0, 1))?.[1] ?? '')?.coherente).toBe(
			false,
		);
	});
});

/* Garde-fou : la prose de ce fichier et du module lecteur ne contient pas d'insécable
   littérale (ESLint `no-irregular-whitespace`) ; NBSP vaut bien U+00A0. */
describe('insécable', () => {
	it('NBSP est U+00A0, et norm la traite comme une espace', () => {
		expect(NBSP.charCodeAt(0)).toBe(0xa0);
		expect(norm(`a${NBSP}; b`)).toBe('a ; b');
	});
});
