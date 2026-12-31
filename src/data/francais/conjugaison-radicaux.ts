/* ============================================================
   Le radical qui change (#759, CM1) : trois leçons de saisie, rubrique « Le radical qui
   change ».
   - « Les verbes en -ger et -cer » : « ge » ou « ç » devant a ou o, au présent et à
     l'imparfait (nous mangeons, je mangeais, nous lançons, il lançait) ;
   - « Les verbes en -oyer et -uyer » : y devient i devant une terminaison muette (je
     nettoie, il essuie), au présent ;
   - « Les verbes où l'on entend « è » » : appeler et jeter doublent la consonne, les
     autres prennent un accent grave (j'appelle, je jette, je lève, j'achète, je cède), au
     présent.

   Environ un tiers des formes ne change PAS (nous mangions, vous lanciez, nous nettoyons,
   vous appelez, nous levons), dans la même leçon (décision du 31/12) : sans elles, on
   réussirait en appliquant la transformation partout (« nous mangeions »). Le tirage
   choisit donc d'abord entre forme qui change (deux fois sur trois) et forme qui ne
   change pas (une fois sur trois), puis la forme.

   Les formes se CALCULENT par la règle de la leçon (`formeRadical`), qui est aussi celle
   de l'étayage. Critère 20 : seulement des formes qui s'écrivent de même dans les deux
   orthographes, donc aucun verbe en -ayer, aucun -eler ou -eter autre qu'appeler, jeter
   et acheter, aucun futur. Corpus du pédagogue, sauf « appuyer » (geste d'écran),
   remplacé par « vouvoyer » : il n'existe pas d'autre verbe courant en -uyer.

   Corrections (A5) : une phrase générale par item, qui montre la forme juste ; aucune
   correction ciblée par faute, aucune notation phonétique entre crochets.
   ============================================================ */
import { etayageRedige, type LessonInput } from '../_shared';
import {
	checkAnswer,
	type Exercise,
	type ExerciseType,
	type ModeOption,
} from '../../core/exercise';
import { piocher, randFloat } from '../../core/utils';
import { PRONOUNS, displayPronoun } from './conjugaison';

/* ---------- Types ---------- */

type Temps = 'present' | 'imparfait';

/** Une leçon de radical : la rubrique de sa catégorie, et le sprint ouvert (une saisie
    d'un mot, comme les leçons verbe × temps). */
export interface RadicauxLessonInput extends LessonInput {
	rubrique: string;
	excludeFromSprint: boolean;
}

/** Une forme à écrire : infinitif, temps, personne (0 à 5). */
interface FormeDemandee {
	inf: string;
	temps: Temps;
	p: number;
}

/* ---------- Corpus ---------- */

export const VERBES_GER_CER: readonly string[] = [
	'manger',
	'ranger',
	'nager',
	'plonger',
	'changer',
	'partager',
	'voyager',
	'lancer',
	'placer',
	'avancer',
	'commencer',
	'effacer',
	'tracer',
];

export const VERBES_OYER_UYER: readonly string[] = [
	'nettoyer',
	'employer',
	'aboyer',
	'tutoyer',
	'vouvoyer',
	'envoyer',
	'essuyer',
	'ennuyer',
];

/** Appeler et jeter doublent la consonne ; tous les autres prennent un accent grave. */
export const VERBES_DOUBLEMENT: readonly string[] = ['appeler', 'jeter'];
export const VERBES_E_OUVERT: readonly string[] = [
	...VERBES_DOUBLEMENT,
	'acheter',
	'lever',
	'mener',
	'promener',
	'peser',
	'semer',
	'soulever',
	'céder',
	'préférer',
	'répéter',
	'espérer',
	'sécher',
	'compléter',
];

/* ---------- La règle ---------- */

const TERMINAISONS: Record<Temps, readonly string[]> = {
	present: ['e', 'es', 'e', 'ons', 'ez', 'ent'],
	imparfait: ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'],
};
/** Terminaisons qu'on n'entend pas. */
const MUETTES = ['e', 'es', 'ent'];

const baseDe = (inf: string): string => inf.slice(0, -2);
const terminaisonDe = (f: FormeDemandee): string => TERMINAISONS[f.temps][f.p];

/** Indice de la voyelle du radical qui devient « è » (le dernier e ou é). */
const voyelleChangeante = (base: string): number =>
	Math.max(base.lastIndexOf('e'), base.lastIndexOf('é'));

/** La forme juste, par la règle de la leçon. */
export function formeRadical(inf: string, temps: Temps, p: number): string {
	const base = baseDe(inf);
	const t = TERMINAISONS[temps][p];
	if (inf.endsWith('ger')) return /^[ao]/.test(t) ? `${base}e${t}` : base + t;
	if (inf.endsWith('cer')) return /^[ao]/.test(t) ? `${base.slice(0, -1)}ç${t}` : base + t;
	if (temps !== 'present' || !MUETTES.includes(t)) return base + t;
	if (/[ou]yer$/.test(inf)) return `${base.slice(0, -1)}i${t}`;
	if (VERBES_DOUBLEMENT.includes(inf)) return base + base.slice(-1) + t;
	const i = voyelleChangeante(base);
	return `${base.slice(0, i)}è${base.slice(i + 1)}${t}`;
}

/** La forme garde-t-elle le radical de l'infinitif tel quel ? */
const sansChangement = (f: FormeDemandee): boolean =>
	formeRadical(f.inf, f.temps, f.p) === baseDe(f.inf) + terminaisonDe(f);

/* ---------- Corrections ---------- */

/** « nous mangeons », « j'appelle » : la forme derrière son pronom. */
const avecPronom = (f: FormeDemandee, forme: string): string =>
	`${displayPronoun(f.p, forme)}${forme}`;

/** Pourquoi la forme s'écrit ainsi, selon le verbe et la terminaison. Le son se nomme
    « je » ou « se », jamais entre crochets (alphabet phonétique). */
function raison(f: FormeDemandee): string {
	const t = terminaisonDe(f);
	const change = !sansChangement(f);
	if (f.inf.endsWith('ger'))
		return change
			? `le e garde le son « je » devant ${t[0]}.`
			: `devant ${t[0]}, le g fait déjà le son « je ».`;
	if (f.inf.endsWith('cer'))
		return change
			? `la cédille garde le son « se » devant ${t[0]}.`
			: `devant ${t[0]}, le c fait déjà le son « se ».`;
	if (/[ou]yer$/.test(f.inf))
		return change
			? 'devant le e muet, le y devient i.'
			: `on entend la terminaison « -${t} », le y reste.`;
	if (!change) return `on entend la terminaison « -${t} », le radical ne change pas.`;
	const base = baseDe(f.inf);
	if (VERBES_DOUBLEMENT.includes(f.inf)) return `le ${base.slice(-1)} est doublé pour faire « è ».`;
	return base[voyelleChangeante(base)] === 'é' ? 'le é devient è.' : 'le e prend un accent grave.';
}

/* ---------- Exercice ---------- */

const LIBELLE_TEMPS: Record<Temps, string> = { present: 'présent', imparfait: 'imparfait' };
const PHRASE_TEMPS: Record<Temps, string> = { present: 'au présent', imparfait: "à l'imparfait" };

/** Énoncé au format des leçons verbe × temps (« manger · présent — nous @ ») : l'infinitif,
    le temps et le pronom devant le trou, ce que la fiche imprime aussi (critère 3). */
export function exerciceRadical(inf: string, temps: Temps, p: number): Exercise {
	const f = { inf, temps, p };
	const forme = formeRadical(inf, temps, p);
	return {
		type: 'text',
		question: `${inf} · ${LIBELLE_TEMPS[temps]} — ${displayPronoun(p, forme)}@`,
		answer: forme,
		parle: `Conjugue le verbe ${inf} ${PHRASE_TEMPS[temps]}, avec ${PRONOUNS[p]}.`,
		correction: { generale: `On écrit « ${avecPronom(f, forme)} » : ${raison(f)}` },
	};
}

/** Les formes d'une leçon, rangées en deux tas : celles où le radical change, celles où
    il reste. */
interface TasDeFormes {
	changent: FormeDemandee[];
	restent: FormeDemandee[];
}
function tasDeFormes(verbes: readonly string[], temps: readonly Temps[]): TasDeFormes {
	const toutes = verbes.flatMap((inf) =>
		temps.flatMap((t) => [0, 1, 2, 3, 4, 5].map((p) => ({ inf, temps: t, p }))),
	);
	return {
		changent: toutes.filter((f) => !sansChangement(f)),
		restent: toutes.filter(sansChangement),
	};
}

/** Part des formes sans changement (décision du 31/12 : environ un tiers). */
const PART_SANS_CHANGEMENT = 1 / 3;

export function tirageRadical(tas: TasDeFormes, r: () => number = randFloat): Exercise {
	const f = piocher(r, r() < PART_SANS_CHANGEMENT ? tas.restent : tas.changent);
	return exerciceRadical(f.inf, f.temps, f.p);
}

const MODE_SAISIE: ModeOption = {
	id: 'saisie',
	label: "J'écris le verbe",
	icon: 'pencil',
	recommended: true,
};

function radicalType(verbes: readonly string[], temps: readonly Temps[]): ExerciseType {
	const tas = tasDeFormes(verbes, temps);
	return {
		modes: [MODE_SAISIE],
		levels: ['cm1'],
		consigne: 'Écris le verbe au temps demandé.',
		generate: () => tirageRadical(tas),
		check: checkAnswer,
	};
}

/* ---------- Étayages (pédagogue, §7 à 9) ----------
   Aucun exemple de forme : rien n'y reprend une réponse de la banque. */

const ETAYAGE_GER_CER = etayageRedige(
	'Comment garder le bon son ?',
	'Devant a ou o, on écrit « ge » ou « ç » pour garder le son du radical.',
	[
		'Trouve la terminaison.',
		'Regarde sa première lettre.',
		"Si c'est a ou o, ajoute un e après le g ou une cédille sous le c ; sinon, ne change rien.",
	],
);

const ETAYAGE_OYER_UYER = etayageRedige(
	'Quand le y devient-il i ?',
	"Devant une terminaison qu'on n'entend pas (-e, -es, -ent), le y devient i.",
	['Trouve la terminaison.', 'Si elle est muette, écris i ; sinon, garde le y.'],
);

const ETAYAGE_E_OUVERT = etayageRedige(
	'Comment écrire le son « è » ?',
	"Devant une terminaison qu'on n'entend pas, le radical change pour faire le son « è ».",
	[
		"Si la terminaison est -ons ou -ez, garde le radical de l'infinitif.",
		'Sinon, appeler et jeter doublent la consonne.',
		'Les autres verbes de la leçon prennent un accent grave.',
	],
);

/* ---------- Les leçons ---------- */

const RUBRIQUE = 'Le radical qui change';

export const RADICAUX_LESSONS: RadicauxLessonInput[] = [
	{
		id: 'fr-conj-radical-ger-cer',
		label: 'Les verbes en -ger et -cer',
		motsCles: ['cédille', '-ger -cer'],
		exerciseType: radicalType(VERBES_GER_CER, ['present', 'imparfait']),
		etayage: [ETAYAGE_GER_CER],
		rubrique: RUBRIQUE,
		excludeFromSprint: false,
	},
	{
		id: 'fr-conj-radical-oyer-uyer',
		label: 'Les verbes en -oyer et -uyer',
		motsCles: ['y devient i', '-oyer -uyer'],
		exerciseType: radicalType(VERBES_OYER_UYER, ['present']),
		etayage: [ETAYAGE_OYER_UYER],
		rubrique: RUBRIQUE,
		excludeFromSprint: false,
	},
	{
		id: 'fr-conj-radical-e-ouvert',
		label: "Les verbes où l'on entend « è »",
		motsCles: ['accent grave', 'double consonne'],
		exerciseType: radicalType(VERBES_E_OUVERT, ['present']),
		etayage: [ETAYAGE_E_OUVERT],
		rubrique: RUBRIQUE,
		excludeFromSprint: false,
	},
];
