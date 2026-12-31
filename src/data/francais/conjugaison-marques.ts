/* ============================================================
   Les marques du verbe (#759, CM1) : deux leçons QCM de la rubrique « Reconnaître les
   verbes », une par palier (1er groupe, puis 2e groupe). Chaque item pose UNE des deux
   questions, au hasard :
   - la marque de temps d'une forme (« Quelle est la marque de temps dans « nous
     chantions » ? ») : aucune au présent, -ai- ou -i- à l'imparfait, -r- au futur ;
   - la personne qu'indique la fin du verbe, la forme affichée SANS son sujet (décision
     du 31/12 : sinon le pronom donne la réponse), avec des terminaisons sans ambiguïté
     seulement (« chante », « chantais », « choisis » sont écartés).

   Convention de découpage (critère 11, A4) : radical + marque de temps + marque de
   personne, noté « chant- + -i- + -ons ». Au présent, pas de marque : deux morceaux
   (« chant- + -ons »). Au futur, le radical est tout ce qui précède « -r- »
   (« chante- + -r- + -ons ») ; au 2e groupe, « iss » fait partie du radical
   (« choisiss- + -i- + -ons »). La correction de chaque item (`explication`) montre ce
   découpage (A3).

   Les formes se CALCULENT : les verbes retenus sont réguliers, sans radical qui varie.
   Corpus du pédagogue, sauf « écouter » (geste d'écran, remplacé par « marcher ») et
   « finir », qui sert d'exemple à l'étayage du 2e palier, comme « aimer » au 1er : un
   exemple d'étayage n'est jamais une forme tirée.
   ============================================================ */
import { MODE_QCM_CHECK, etayageRedige, type LessonInput } from '../_shared';
import { checkAnswer, type Exercise, type ExerciseType } from '../../core/exercise';
import { indice, piocher, randFloat, sample } from '../../core/utils';
import { displayPronoun } from './conjugaison';

/* ---------- Types ---------- */

/** Palier de la leçon : le groupe des verbes qu'elle montre. */
export type Palier = 1 | 2;
type Temps = 'present' | 'imparfait' | 'futur';
const TEMPS: readonly Temps[] = ['present', 'imparfait', 'futur'];
const PERSONNES = [0, 1, 2, 3, 4, 5] as const;

/** Une leçon descriptive des marques : la rubrique de sa catégorie, et le sprint exclu
    (choix entre étiquettes proches à lire sous le chrono). */
export interface MarquesLessonInput extends LessonInput {
	rubrique: string;
	excludeFromSprint: boolean;
}

/* ---------- Corpus ---------- */

export const VERBES_MARQUES_1ER: readonly string[] = [
	'chanter',
	'danser',
	'sauter',
	'parler',
	'jouer',
	'regarder',
	'trouver',
	'monter',
	'tomber',
	'marcher',
];

export const VERBES_MARQUES_2E: readonly string[] = [
	'choisir',
	'grandir',
	'rougir',
	'remplir',
	'obéir',
	'applaudir',
	'bâtir',
	'réfléchir',
	'saisir',
];

const VERBES: Record<Palier, readonly string[]> = { 1: VERBES_MARQUES_1ER, 2: VERBES_MARQUES_2E };

/** Étiquettes de personne, en toutes lettres, jamais un pronom (critère 10). */
export const PERSONNE_LABELS: readonly string[] = [
	'1re personne du singulier',
	'2e personne du singulier',
	'3e personne du singulier',
	'1re personne du pluriel',
	'2e personne du pluriel',
	'3e personne du pluriel',
];

/* ---------- Découpage ---------- */

/** Marque de personne après la marque de temps, à l'imparfait et au futur. */
const FIN_IMPARFAIT = ['s', 's', 't', 'ons', 'ez', 'ent'];
const FIN_FUTUR = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
const FIN_PRESENT: Record<Palier, readonly string[]> = {
	1: ['e', 'es', 'e', 'ons', 'ez', 'ent'],
	2: ['s', 's', 't', 'ons', 'ez', 'ent'],
};

/** Marque de l'imparfait : -i- devant -ons et -ez (nous, vous), -ai- ailleurs. */
const marqueImparfait = (p: number): string => (p === 3 || p === 4 ? 'i' : 'ai');

/** Les morceaux de la forme selon la convention : [radical, marque de temps, marque de
    personne], ou [radical, marque de personne] au présent. */
export function decoupage(inf: string, palier: Palier, temps: Temps, p: number): string[] {
	const base = inf.slice(0, -2);
	// Au 2e groupe, « iss » appartient au radical devant une terminaison qui commence par
	// une voyelle (présent pluriel, imparfait) ; ailleurs le radical finit par « i ».
	const court = palier === 1 ? base : `${base}i`;
	const long = palier === 1 ? base : `${base}iss`;
	if (temps === 'imparfait') return [long, marqueImparfait(p), FIN_IMPARFAIT[p]];
	if (temps === 'futur') return [palier === 1 ? `${base}e` : court, 'r', FIN_FUTUR[p]];
	return [p < 3 ? court : long, FIN_PRESENT[palier][p]];
}

export const formeDe = (inf: string, palier: Palier, temps: Temps, p: number): string =>
	decoupage(inf, palier, temps, p).join('');

/** Découpage noté comme dans l'étayage : « chant- + -i- + -ons », « chant- + -ons ». */
function noter(morceaux: string[]): string {
	const [radical, ...reste] = morceaux;
	const fin = reste.length === 2 ? `-${reste[0]}- + -${reste[1]}` : `-${reste[0]}`;
	return `${radical}- + ${fin}`;
}

/** Une terminaison qui vaut pour deux personnes (« chante » : je ou il) ne dit pas la
    personne : ces formes ne sont jamais montrées dans une question de personne. */
const personneAmbigue = (inf: string, palier: Palier, temps: Temps, p: number): boolean =>
	PERSONNES.some(
		(q) => q !== p && formeDe(inf, palier, temps, q) === formeDe(inf, palier, temps, p),
	);

/* ---------- Question de marque de temps ---------- */

const AUCUNE = 'aucune';
const etiquette = (marque: string): string => `-${marque}-`;
const terminaison = (fin: string): string => `-${fin}`;

/** Étiquettes proposées, la juste en tête (pédagogue, §5 et 6). Distracteurs : la marque
    de personne, la terminaison collée (« -ions », « -rons »), une autre vraie marque ;
    « -er- » au futur du 1er palier (décision « futur ») ; « -iss- » et « -issi- » dans
    TOUTE question du 2e palier (critère 13). */
function etiquettesTemps(palier: Palier, temps: Temps, morceaux: string[], p: number): string[] {
	const fin = morceaux[morceaux.length - 1];
	if (palier === 2) {
		const pieges = [etiquette('iss'), etiquette('issi')];
		if (temps === 'present') return [AUCUNE, ...pieges, terminaison(fin)];
		if (temps === 'futur') return [etiquette('r'), ...pieges, etiquette('ir')];
		return [etiquette(morceaux[1]), ...pieges, terminaison(morceaux[1] + fin)];
	}
	if (temps === 'present')
		return [AUCUNE, terminaison(fin), etiquette(marqueImparfait(p)), etiquette('r')];
	if (temps === 'futur')
		return [etiquette('r'), etiquette('er'), terminaison(`r${fin}`), terminaison(fin)];
	const autre = morceaux[1] === 'ai' ? 'i' : 'ai';
	return [
		etiquette(morceaux[1]),
		terminaison(morceaux[1] + fin),
		terminaison(fin),
		etiquette(autre),
	];
}

/** Correction (pédagogue, §5 et 6), le découpage en tête. */
function explicationTemps(inf: string, palier: Palier, temps: Temps, p: number): string {
	const morceaux = decoupage(inf, palier, temps, p);
	const debut = `« ${morceaux.join('')} » = ${noter(morceaux)} :`;
	const fin = morceaux[morceaux.length - 1];
	if (palier === 2) {
		const radical = `« ${morceaux[0]} » est le radical`;
		return temps === 'present'
			? `${debut} ${radical} ; au présent, il n'y a pas de marque de temps.`
			: `${debut} ${radical} ; la marque de temps est seulement « -${morceaux[1]}- ».`;
	}
	if (temps === 'present') return `${debut} au présent, il n'y a pas de marque de temps.`;
	if (temps === 'futur') return `${debut} « -r- » marque le futur.`;
	return `${debut} « -${morceaux[1]}- » marque l'imparfait, « -${fin} » la ${PERSONNE_LABELS[p]}.`;
}

export function exerciceMarqueTemps(
	inf: string,
	palier: Palier,
	temps: Temps,
	p: number,
	r: () => number = randFloat,
): Exercise {
	const morceaux = decoupage(inf, palier, temps, p);
	const forme = morceaux.join('');
	const choix = etiquettesTemps(palier, temps, morceaux, p);
	return {
		type: 'qcm',
		// Le sujet accompagne la forme : la question porte sur le temps, et le pronom lève
		// l'ambiguïté de « chante » ou « chantais » pour la correction.
		question: `Quelle est la marque de temps dans « ${displayPronoun(p, forme)}${forme} » ?`,
		answer: choix[0],
		choices: sample(choix, choix.length, r),
		explication: explicationTemps(inf, palier, temps, p),
	};
}

/* ---------- Question de personne ---------- */

/** Quatre étiquettes, dans l'ordre des personnes : la juste, la même personne à l'autre
    nombre, une autre personne du même nombre, et une quatrième au hasard (pédagogue). */
function etiquettesPersonne(p: number, r: () => number): string[] {
	const autreNombre = p < 3 ? p + 3 : p - 3;
	const memeNombre = PERSONNES.filter((q) => q !== p && q < 3 === p < 3);
	const voisine = piocher(r, memeNombre);
	const restantes = PERSONNES.filter((q) => ![p, autreNombre, voisine].includes(q));
	const quatrieme = piocher(r, restantes);
	return [p, autreNombre, voisine, quatrieme].sort((a, b) => a - b).map((q) => PERSONNE_LABELS[q]);
}

export function exercicePersonne(
	inf: string,
	palier: Palier,
	temps: Temps,
	p: number,
	r: () => number = randFloat,
): Exercise {
	const morceaux = decoupage(inf, palier, temps, p);
	const forme = morceaux.join('');
	const fin = morceaux[morceaux.length - 1];
	return {
		type: 'qcm',
		question: `Quelle personne la fin du verbe « ${forme} » indique-t-elle ?`,
		answer: PERSONNE_LABELS[p],
		choices: etiquettesPersonne(p, r),
		explication: `« ${forme} » = ${noter(morceaux)} : « -${fin} » marque la ${PERSONNE_LABELS[p]}.`,
	};
}

/* ---------- Tirage ---------- */

/** Un verbe du palier, puis une question sur deux de chaque sorte. Marque de temps : un
    temps et une personne au hasard. Personne : une forme dont la terminaison ne vaut que
    pour une personne (« je » et « tu » passent par le futur au 2e palier). */
export function tirageMarque(palier: Palier, r: () => number = randFloat): Exercise {
	const inf = piocher(r, VERBES[palier]);
	if (r() < 0.5) return exerciceMarqueTemps(inf, palier, piocher(r, TEMPS), indice(r, 6), r);
	const formes = TEMPS.flatMap((temps) =>
		PERSONNES.filter((p) => !personneAmbigue(inf, palier, temps, p)).map((p) => ({ temps, p })),
	);
	const { temps, p } = piocher(r, formes);
	return exercicePersonne(inf, palier, temps, p, r);
}

function marquesType(palier: Palier): ExerciseType {
	return {
		modes: [MODE_QCM_CHECK],
		levels: ['cm1'],
		consigne:
			'Pour chaque verbe, écris ce qui est demandé : la marque de temps (ou « aucune »), ou la personne.',
		generate: () => tirageMarque(palier),
		check: checkAnswer,
	};
}

/* ---------- Étayages (pédagogue, §5 et 6) ----------
   La convention et son exemple en trois morceaux (critère 11) ; l'exemple (« aimer »,
   « finir ») est hors corpus. Au 2e palier, la quatrième étape du pédagogue (« iss » fait
   partie du radical) rejoint la troisième : le panneau admet trois étapes au plus
   (`tests/etayage-redige.test.ts`). « -iss- » s'écrit en affixe, comme l'étiquette du
   QCM qu'il désamorce. */

const ETAPES_COMMUNES = [
	'Trouve la marque de personne, tout à la fin.',
	"Juste avant, cherche la marque de temps : -ai- ou -i- à l'imparfait, -r- au futur, aucune au présent.",
];

const ETAYAGE_MARQUES_1ER = etayageRedige(
	'Comment découper un verbe ?',
	'On découpe le verbe en radical + marque de temps + marque de personne : nous aimions = aim- + -i- + -ons.',
	[
		...ETAPES_COMMUNES,
		'Ce qui reste devant est le radical ; au futur, il garde la voyelle placée avant le r.',
	],
);

const ETAYAGE_MARQUES_2E = etayageRedige(
	'Comment découper un verbe ?',
	'On découpe le verbe en radical + marque de temps + marque de personne : nous finissions = finiss- + -i- + -ons.',
	[
		...ETAPES_COMMUNES,
		'Ce qui reste devant est le radical, « -iss- » compris ; au futur, il garde le i placé avant le r.',
	],
);

/* ---------- Les leçons ---------- */

export const MARQUES_LESSONS: MarquesLessonInput[] = [
	{
		id: 'fr-conj-marques-1er-groupe',
		label: 'Les marques du verbe (1er groupe)',
		motsCles: ['marque de temps', 'marque de personne'],
		exerciseType: marquesType(1),
		etayage: [ETAYAGE_MARQUES_1ER],
		rubrique: 'Reconnaître les verbes',
		excludeFromSprint: true,
	},
	{
		id: 'fr-conj-marques-2e-groupe',
		label: 'Les marques du verbe (2e groupe)',
		motsCles: ['marque de temps', 'marque de personne', 'radical'],
		exerciseType: marquesType(2),
		etayage: [ETAYAGE_MARQUES_2E],
		rubrique: 'Reconnaître les verbes',
		excludeFromSprint: true,
	},
];
