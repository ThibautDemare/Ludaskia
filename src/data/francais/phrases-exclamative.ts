/* ============================================================
   Phrases exclamatives (#759, CM1) : deux leçons QCM de la rubrique « Les phrases ».
   - « Exclamative ou non ? » : dire si une phrase est exclamative, son point final caché ;
   - « Transforme en exclamative » : parmi quatre exclamatives, choisir celle qui commence
     par le mot demandé ET garde le sens de la phrase de départ.

   « Exclamative ou non ? » (décision A1 du 31/12) : avec son point, le « ! » donnerait la
   réponse (critère 18). La phrase est donc STOCKÉE avec sa ponctuation, seule source de la
   réponse, et affichée, lue et imprimée sans elle. Ce qui en découle pour la banque :
   - toute exclamative porte un mot exclamatif (quel, comme, que), placé en tête : sans
     point, une exclamative qui n'en a pas ne se décide pas ;
   - aucun impératif (« Range ta chambre » : calme ou crié ?), aucune déclarative au
     contenu chargé d'émotion, aucune question sans marque (« Tu as mis ton manteau »
     se lirait comme une déclarative) ;
   - des négatives dans les deux camps, « quel » dans les deux camps (« Quel âge as-tu » /
     « Quel grand garçon »), et aucun « que » ni « comme » qui ne soit pas exclamatif hors
     d'une question (« Je pense que… », « sage comme une image ») : l'étayage ne dit rien
     de ces emplois.

   « Transforme en exclamative » (décision A2) : grille 2 × 2, (mot demandé / autre mot
   exclamatif) × (même sens / sens changé). Quatre exclamatives qui finissent toutes par
   « ! », une seule juste, aucune forme fautive. Le sens change par l'adjectif, jamais par
   le temps : « Quel beau temps ! » est le même à tous les temps. Les formes en « comme » et
   en « que » se CALCULENT depuis la déclarative (`phrases-outils.ts`) ; celle en « quel »,
   qui range autrement les mots, est stockée.
   ============================================================ */
import { MODE_QCM_CHECK, etayageRedige, type LessonInput } from '../_shared';
import { checkAnswer, type Exercise, type ExerciseType } from '../../core/exercise';
import { piocher, randFloat, sample } from '../../core/utils';
import { avecQue, minusculeInitiale, sansPointFinal } from './phrases-outils';

/* ---------- Leçon 3 : « Exclamative ou non ? » ---------- */

/** Phrases AVEC leur ponctuation finale, qui fait la réponse : « ! » pour une exclamative,
    « . » ou « ? » sinon. Moitié exclamatives, moitié non. */
export const PHRASES_EXCLAMATIVE_OU_NON: readonly string[] = [
	// Exclamatives : un mot exclamatif en tête (dont quatre négatives).
	'Quel grand garçon !',
	'Que tu es grand !',
	'Comme il fait beau !',
	'Quelle belle journée !',
	"Quel dommage qu'il ne vienne pas !",
	'Comme ce gâteau sent bon !',
	"Quelle chance qu'il ne pleuve pas !",
	'Que cette blague est drôle !',
	"Comme il n'est jamais content !",
	'Quels beaux dessins !',
	'Quelles jolies fleurs !',
	'Comme ton chat est mignon !',
	'Que la mer est belle !',
	'Que ces nuages sont noirs !',
	'Comme tu as grandi !',
	'Quelle bonne surprise !',
	"Que c'est triste de ne pas partir !",
	'Quel magnifique château !',
	'Comme les étoiles brillent !',
	'Quelle belle robe tu portes !',
	'Comme la route est longue !',
	// Non exclamatives : des questions (dont des « quel » et une négative)…
	'Quel âge as-tu ?',
	'Que fais-tu ?',
	'Quelle heure est-il ?',
	'Quel jour sommes-nous ?',
	'Quelle est ta couleur préférée ?',
	'Quels livres as-tu choisis ?',
	'Est-ce que tu as fini ton dessin ?',
	'Où as-tu rangé ton cahier ?',
	'Pourquoi le ciel est-il bleu ?',
	"N'as-tu pas froid ?",
	// … et des déclaratives au contenu neutre (dont quatre négatives).
	"Le magasin n'ouvre pas le dimanche.",
	"Elle n'aime pas les épinards.",
	'Mon frère ne prend pas le bus.',
	"Nous n'avons pas cours le mercredi.",
	'Le bus passe à huit heures.',
	'Ma sœur range sa chambre.',
	'Les élèves lisent en silence.',
	'Mon père prépare le repas.',
	'Le chat dort sur le canapé.',
	'Nous avons piscine le mardi.',
	'La boulangerie ouvre à sept heures.',
];

/** Étiquettes de réponse (pédagogue, §3). */
export const EXCLAMATIVE_LABELS = {
	oui: 'Exclamative',
	non: 'Non exclamative',
} as const;

const CONSIGNE_EXCLAMATIVE = 'Le point final est caché. Cette phrase est-elle exclamative ?';

/** Correction (pédagogue, §3, relue le 31/12), selon le signe stocké : le mot exclamatif
    d'une exclamative est son premier mot, tel qu'écrit dans la phrase. */
function explicationExclamative(phrase: string): string {
	if (phrase.endsWith('!'))
		return `Ici, « ${phrase.split(' ')[0]} » sert à montrer une émotion : la phrase est exclamative.`;
	if (phrase.endsWith('?'))
		return "C'est une question : elle sert à demander quelque chose. Elle n'est pas exclamative.";
	return "La phrase donne une information, sans émotion forte : elle n'est pas exclamative.";
}

export function exerciceExclamative(phrase: string): Exercise {
	// Le point final ne s'affiche, ne se lit ni ne s'imprime (A1).
	const visible = sansPointFinal(phrase);
	return {
		type: 'qcm',
		question: `« ${visible} »`,
		answer: phrase.endsWith('!') ? EXCLAMATIVE_LABELS.oui : EXCLAMATIVE_LABELS.non,
		// Ordre fixe : « Exclamative » toujours à la même place.
		choices: [EXCLAMATIVE_LABELS.oui, EXCLAMATIVE_LABELS.non],
		explication: explicationExclamative(phrase),
		consigne: CONSIGNE_EXCLAMATIVE,
		// La phrase vient APRÈS la consigne, et rien ne la suit : aucun signe final ne fait
		// monter ni appuyer la voix sur elle.
		parle: `${CONSIGNE_EXCLAMATIVE} ${visible}`,
	};
}

export function tirageExclamative(r: () => number = randFloat): Exercise {
	return exerciceExclamative(piocher(r, PHRASES_EXCLAMATIVE_OU_NON));
}

function exclamativeType(): ExerciseType {
	return {
		modes: [MODE_QCM_CHECK],
		levels: ['cm1'],
		consigne:
			'Le point final est caché. Écris si chaque phrase est exclamative ou non exclamative.',
		// Sur papier, un QCM reçoit d'office « Coche la bonne réponse. », qui perdrait
		// l'avertissement : sans lui, l'enfant cherche le point oublié (A1, critère 18). Elle
		// garde le geste papier et nomme les deux cases.
		consigneQcmImprimee:
			'Le point final est caché. Pour chaque phrase, coche « Exclamative » ou « Non exclamative ».',
		generate: () => tirageExclamative(),
		check: checkAnswer,
	};
}

/* ---------- Leçon 4 : « Transforme en exclamative » ---------- */

/** Mot exclamatif demandé ; « quel » vaut pour quelle, quels, quelles, « que » pour qu'. */
export type MotExclamatif = 'comme' | 'quel' | 'que';
const MOTS_EXCLAMATIFS: readonly MotExclamatif[] = ['comme', 'quel', 'que'];

/** Une déclarative et son exclamative en « quel », stockée. */
export interface Exclamable {
	declarative: string;
	quel: string;
}

/** Une entrée : la phrase de départ, et sa variante au sens changé (un autre adjectif). */
export interface TransfoExclamative extends Exclamable {
	variante: Exclamable;
}

/* Déclaratives : sujet déterminant + nom, ou « il fait » ; aucun nom propre (minuscule
   initiale), aucun adverbe d'intensité (« très ») que l'exclamative laisserait tomber. */
export const TRANSFOS_EXCLAMATIVES: readonly TransfoExclamative[] = [
	{
		declarative: 'Ce jardin est beau.',
		quel: 'Quel beau jardin !',
		variante: { declarative: 'Ce jardin est grand.', quel: 'Quel grand jardin !' },
	},
	{
		declarative: 'Il fait beau.',
		quel: 'Quel beau temps !',
		variante: { declarative: 'Il fait froid.', quel: 'Quel froid !' },
	},
	{
		declarative: 'Cette maison est grande.',
		quel: 'Quelle grande maison !',
		variante: { declarative: 'Cette maison est petite.', quel: 'Quelle petite maison !' },
	},
	{
		declarative: 'Ces fleurs sont belles.',
		quel: 'Quelles belles fleurs !',
		variante: { declarative: 'Ces fleurs sont rares.', quel: 'Quelles fleurs rares !' },
	},
	{
		declarative: 'Ce gâteau est délicieux.',
		quel: 'Quel gâteau délicieux !',
		variante: { declarative: 'Ce gâteau est énorme.', quel: 'Quel énorme gâteau !' },
	},
	{
		declarative: 'Cette robe est jolie.',
		quel: 'Quelle jolie robe !',
		variante: { declarative: 'Cette robe est longue.', quel: 'Quelle longue robe !' },
	},
	{
		declarative: 'Ce film est drôle.',
		quel: 'Quel film drôle !',
		variante: { declarative: 'Ce film est triste.', quel: 'Quel film triste !' },
	},
	{
		declarative: 'Ces montagnes sont hautes.',
		quel: 'Quelles hautes montagnes !',
		variante: { declarative: 'Ces montagnes sont belles.', quel: 'Quelles belles montagnes !' },
	},
	{
		declarative: 'Ce chaton est mignon.',
		quel: 'Quel chaton mignon !',
		variante: { declarative: 'Ce chaton est petit.', quel: 'Quel petit chaton !' },
	},
	{
		declarative: 'Cette histoire est étrange.',
		quel: 'Quelle histoire étrange !',
		variante: { declarative: 'Cette histoire est longue.', quel: 'Quelle longue histoire !' },
	},
	{
		declarative: 'Ce chemin est long.',
		quel: 'Quel long chemin !',
		variante: { declarative: 'Ce chemin est étroit.', quel: 'Quel chemin étroit !' },
	},
	{
		declarative: 'Ces vacances sont courtes.',
		quel: 'Quelles courtes vacances !',
		variante: {
			declarative: 'Ces vacances sont reposantes.',
			quel: 'Quelles vacances reposantes !',
		},
	},
	{
		declarative: 'Ce livre est passionnant.',
		quel: 'Quel livre passionnant !',
		variante: { declarative: 'Ce livre est épais.', quel: 'Quel livre épais !' },
	},
	{
		declarative: 'Cette eau est froide.',
		quel: 'Quelle eau froide !',
		variante: { declarative: 'Cette eau est chaude.', quel: 'Quelle eau chaude !' },
	},
	{
		declarative: 'Ce paysage est magnifique.',
		quel: 'Quel paysage magnifique !',
		variante: { declarative: 'Ce paysage est sauvage.', quel: 'Quel paysage sauvage !' },
	},
	{
		declarative: 'Ces chaussures sont lourdes.',
		quel: 'Quelles chaussures lourdes !',
		variante: { declarative: 'Ces chaussures sont sales.', quel: 'Quelles chaussures sales !' },
	},
	{
		declarative: 'Cette tarte est bonne.',
		quel: 'Quelle bonne tarte !',
		variante: { declarative: 'Cette tarte est sucrée.', quel: 'Quelle tarte sucrée !' },
	},
	{
		declarative: 'Ce chien est gentil.',
		quel: 'Quel chien gentil !',
		variante: { declarative: 'Ce chien est gros.', quel: 'Quel gros chien !' },
	},
	{
		declarative: 'Cette nuit est calme.',
		quel: 'Quelle nuit calme !',
		variante: { declarative: 'Cette nuit est froide.', quel: 'Quelle nuit froide !' },
	},
	{
		declarative: 'Ce tableau est coloré.',
		quel: 'Quel tableau coloré !',
		variante: { declarative: 'Ce tableau est sombre.', quel: 'Quel tableau sombre !' },
	},
	{
		declarative: 'Il fait chaud.',
		quel: 'Quelle chaleur !',
		variante: { declarative: 'Il fait froid.', quel: 'Quel froid !' },
	},
	{
		declarative: 'Ce bébé est sage.',
		quel: 'Quel bébé sage !',
		variante: { declarative: 'Ce bébé est petit.', quel: 'Quel petit bébé !' },
	},
	{
		declarative: 'Cette valise est lourde.',
		quel: 'Quelle valise lourde !',
		variante: { declarative: 'Cette valise est neuve.', quel: 'Quelle valise neuve !' },
	},
	{
		declarative: 'Ces oiseaux sont bruyants.',
		quel: 'Quels oiseaux bruyants !',
		variante: { declarative: 'Ces oiseaux sont colorés.', quel: 'Quels oiseaux colorés !' },
	},
];

/** L'exclamative avec le mot demandé : « quel » est lu dans la banque, « comme » et « que »
    se placent devant la déclarative (« Ce jardin est beau. » → « Comme ce jardin est
    beau ! », « Il fait beau. » → « Qu'il fait beau ! »). */
export function exclamativeEn(e: Exclamable, mot: MotExclamatif): string {
	if (mot === 'quel') return e.quel;
	const corps = minusculeInitiale(sansPointFinal(e.declarative));
	return mot === 'comme' ? `Comme ${corps} !` : `${avecQue('Que', corps)} !`;
}

export function exerciceTransfoExclamative(
	b: TransfoExclamative,
	mot: MotExclamatif,
	autre: MotExclamatif,
	r: () => number = randFloat,
): Exercise {
	const answer = exclamativeEn(b, mot);
	// Grille 2 × 2 : le mot demandé et un autre, au même sens et au sens changé.
	const grille = [
		answer,
		exclamativeEn(b.variante, mot),
		exclamativeEn(b, autre),
		exclamativeEn(b.variante, autre),
	];
	const consigne = `Transforme en phrase exclamative avec « ${mot} ».`;
	return {
		type: 'qcm',
		// Le mot demandé est imprimé avec la phrase : la consigne d'écran ne descend pas dans
		// l'item de fiche (critère 3).
		question: `« ${b.declarative} » (avec « ${mot} »)`,
		answer,
		choices: sample(grille, grille.length, r),
		choicesEmpilees: true,
		explication: `Avec « ${mot} », on dit : « ${answer} ». Le sens reste le même.`,
		consigne,
		parle: `${consigne} ${b.declarative}`,
	};
}

/** Une entrée, le mot demandé (un tiers chacun) et l'autre mot de la grille, tirés par `r`. */
export function tirageTransfoExclamative(r: () => number = randFloat): Exercise {
	const b = piocher(r, TRANSFOS_EXCLAMATIVES);
	const mot = piocher(r, MOTS_EXCLAMATIFS);
	const autre = piocher(
		r,
		MOTS_EXCLAMATIFS.filter((m) => m !== mot),
	);
	return exerciceTransfoExclamative(b, mot, autre, r);
}

function transfoExclamativeType(): ExerciseType {
	return {
		modes: [MODE_QCM_CHECK],
		levels: ['cm1'],
		consigne: 'Transforme chaque phrase en phrase exclamative avec le mot demandé.',
		generate: () => tirageTransfoExclamative(),
		check: checkAnswer,
	};
}

/* ---------- Étayages (pédagogue, §3 et §4) ----------
   Aucun exemple : rien n'y reprend une phrase de la banque. */

const ETAYAGE_EXCLAMATIVE = etayageRedige(
	'Comment reconnaître une exclamative ?',
	"Une phrase exclamative exprime fortement ce qu'on ressent.",
	[
		"Cherche un mot qui montre la surprise ou l'émotion : « quel », « comme » ou « que ».",
		'Vérifie que ce mot ne sert pas à poser une question.',
		'Une phrase avec « ne… pas » peut aussi être exclamative.',
	],
);

const ETAYAGE_TRANSFO_EXCLAMATIVE = etayageRedige(
	'Comment transformer en exclamative ?',
	"On garde le même sens et on ajoute l'émotion avec un mot exclamatif et un point d'exclamation.",
	[
		'Lis le mot demandé.',
		'Mets-le au début. Après « comme » ou « que », garde la phrase ; après « quel », mets le nom.',
		"Vérifie que le sens n'a pas changé, puis termine par un point d'exclamation.",
	],
);

/* ---------- Les leçons ---------- */

export const EXCLAMATIVE_LESSONS: LessonInput[] = [
	{
		id: 'fr-gram-exclamative',
		label: 'Exclamative ou non ?',
		motsCles: ['phrase exclamative', 'émotion'],
		exerciseType: exclamativeType(),
		etayage: [ETAYAGE_EXCLAMATIVE],
	},
	{
		id: 'fr-gram-transfo-exclamative',
		label: 'Transforme en exclamative',
		motsCles: ['phrase exclamative', "point d'exclamation"],
		exerciseType: transfoExclamativeType(),
		etayage: [ETAYAGE_TRANSFO_EXCLAMATIVE],
	},
];
