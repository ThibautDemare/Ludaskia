/* ============================================================
   Phrases interrogatives (#759, CM1) : deux leçons QCM de la rubrique « Les phrases ».
   - « Comment la question est-elle posée ? » : reconnaître la tournure (seulement le point
     d'interrogation, « est-ce que », sujet après le verbe) ;
   - « Transforme en question » : parmi quatre questions, choisir celle qui est posée de la
     façon demandée ET qui garde le sens de la phrase de départ.

   Une seule banque sert les deux leçons. Chaque entrée part d'une déclarative à sujet
   pronom ; ses trois questions portent donc les mêmes sujets et les mêmes verbes (avis du
   pédagogue). La question « seulement le point » et la question « est-ce que » se
   CALCULENT depuis la déclarative (`phrases-outils.ts`) ; l'inversion, elle, est stockée :
   son « -t- » et son trait d'union ne se déduisent pas sans risque.

   Invariants de la banque (critères 5, 6 et 17) :
   - déclarative affirmative de six mots au plus, sujet tu, il, elle, on, nous, vous, ils
     ou elles (jamais « je », jamais un nom) ;
   - questions FERMÉES seulement : aucun mot interrogatif, ni en tête ni en fin ;
   - inversion avec trait d'union, « -t- » après un verbe qui finit par une voyelle devant
     il, elle, on, et nulle part ailleurs (« Aime-t-il », « Prend-il », « Part-on ») ;
   - la variante change le sens par le temps ou par le sujet, jamais par la tournure : elle
     fournit la seconde ligne de la grille 2 × 2 de « Transforme en question ». Deux pièges
     où le sens NE change pas, donc deux propositions justes (relecture du 31/12) : passer
     de « tu » à « vous », qui peut vouvoyer la même personne ; mettre au futur un présent
     qui annonce déjà l'avenir (« Il arrive bientôt », « Il va à la piscine »). Le temps
     changé est alors l'imparfait.

   Grille 2 × 2 (décision du 31/12) : (tournure demandée / autre tournure) × (même sens /
   sens changé). Quatre questions qui finissent toutes par « ? », une seule juste, aucune
   forme fautive. Cibles : « est-ce que » et l'inversion seulement.
   ============================================================ */
import { MODE_QCM_CHECK, etayageRedige, type LessonInput } from '../_shared';
import { checkAnswer, type Exercise, type ExerciseType } from '../../core/exercise';
import { minusculeInitiale, piocher, randFloat, sample } from '../../core/utils';
import { avecQue, sansPointFinal } from './phrases-outils';

/* ---------- Types ---------- */

/** Comment une question est posée. */
export type Tournure = 'point' | 'est-ce-que' | 'inversion';
/** Tournures qu'on demande de produire : « seulement le point » ne ferait changer que le
    point final (décision du 31/12). */
export type TournureCible = Exclude<Tournure, 'point'>;

/** Une déclarative et sa question inversée. */
export interface Declarative {
	declarative: string;
	inversion: string;
}

/** Une entrée de la banque : la phrase de départ, et sa variante au sens changé. */
export interface BaseQuestion extends Declarative {
	variante: Declarative;
}

/* ---------- Banque ---------- */

export const QUESTIONS_FERMEES: readonly BaseQuestion[] = [
	{
		declarative: 'Il aime le foot.',
		inversion: 'Aime-t-il le foot ?',
		variante: { declarative: 'Il aimait le foot.', inversion: 'Aimait-il le foot ?' },
	},
	{
		declarative: 'Tu viens ce soir.',
		inversion: 'Viens-tu ce soir ?',
		variante: { declarative: 'Il vient ce soir.', inversion: 'Vient-il ce soir ?' },
	},
	{
		declarative: 'Elle a faim.',
		inversion: 'A-t-elle faim ?',
		variante: { declarative: 'Elle avait faim.', inversion: 'Avait-elle faim ?' },
	},
	{
		declarative: 'Il va à la piscine.',
		inversion: 'Va-t-il à la piscine ?',
		variante: { declarative: 'Il allait à la piscine.', inversion: 'Allait-il à la piscine ?' },
	},
	{
		declarative: 'Elle joue au tennis.',
		inversion: 'Joue-t-elle au tennis ?',
		variante: { declarative: 'Elle jouait au tennis.', inversion: 'Jouait-elle au tennis ?' },
	},
	{
		declarative: 'On part demain.',
		inversion: 'Part-on demain ?',
		variante: { declarative: 'Ils partent demain.', inversion: 'Partent-ils demain ?' },
	},
	{
		declarative: 'Vous aimez les fraises.',
		inversion: 'Aimez-vous les fraises ?',
		variante: { declarative: 'Vous aimiez les fraises.', inversion: 'Aimiez-vous les fraises ?' },
	},
	{
		declarative: 'Ils jouent dans le jardin.',
		inversion: 'Jouent-ils dans le jardin ?',
		variante: {
			declarative: 'Elle joue dans le jardin.',
			inversion: 'Joue-t-elle dans le jardin ?',
		},
	},
	{
		declarative: 'Il mange à la cantine.',
		inversion: 'Mange-t-il à la cantine ?',
		variante: {
			declarative: 'Il mangeait à la cantine.',
			inversion: 'Mangeait-il à la cantine ?',
		},
	},
	{
		declarative: 'Tu as fini tes devoirs.',
		inversion: 'As-tu fini tes devoirs ?',
		variante: {
			declarative: 'Il a fini ses devoirs.',
			inversion: 'A-t-il fini ses devoirs ?',
		},
	},
	{
		declarative: 'Elle aime les chats.',
		inversion: 'Aime-t-elle les chats ?',
		variante: { declarative: 'Il aime les chats.', inversion: 'Aime-t-il les chats ?' },
	},
	{
		declarative: 'Nous partons en vacances.',
		inversion: 'Partons-nous en vacances ?',
		variante: {
			declarative: 'Nous partions en vacances.',
			inversion: 'Partions-nous en vacances ?',
		},
	},
	{
		declarative: 'On regarde un film.',
		inversion: 'Regarde-t-on un film ?',
		variante: { declarative: 'On regardait un film.', inversion: 'Regardait-on un film ?' },
	},
	{
		declarative: 'Il a un chien.',
		inversion: 'A-t-il un chien ?',
		variante: { declarative: 'Il avait un chien.', inversion: 'Avait-il un chien ?' },
	},
	{
		declarative: 'Tu connais la réponse.',
		inversion: 'Connais-tu la réponse ?',
		variante: {
			declarative: 'Elle connaît la réponse.',
			inversion: 'Connaît-elle la réponse ?',
		},
	},
	{
		declarative: 'Elle chante dans une chorale.',
		inversion: 'Chante-t-elle dans une chorale ?',
		variante: {
			declarative: 'Elle chantait dans une chorale.',
			inversion: 'Chantait-elle dans une chorale ?',
		},
	},
	{
		declarative: 'Ils prennent le bus.',
		inversion: 'Prennent-ils le bus ?',
		variante: { declarative: 'Il prend le bus.', inversion: 'Prend-il le bus ?' },
	},
	{
		declarative: "Vous habitez près d'ici.",
		inversion: "Habitez-vous près d'ici ?",
		variante: { declarative: "Vous habitiez près d'ici.", inversion: "Habitiez-vous près d'ici ?" },
	},
	{
		declarative: 'Il pleut encore.',
		inversion: 'Pleut-il encore ?',
		variante: { declarative: 'Il pleuvait encore.', inversion: 'Pleuvait-il encore ?' },
	},
	{
		declarative: 'Elle va au marché.',
		inversion: 'Va-t-elle au marché ?',
		variante: { declarative: 'Elle allait au marché.', inversion: 'Allait-elle au marché ?' },
	},
	{
		declarative: 'Tu aimes la musique.',
		inversion: 'Aimes-tu la musique ?',
		variante: { declarative: 'Tu aimais la musique.', inversion: 'Aimais-tu la musique ?' },
	},
	{
		declarative: 'On a le temps.',
		inversion: 'A-t-on le temps ?',
		variante: { declarative: 'On avait le temps.', inversion: 'Avait-on le temps ?' },
	},
	{
		declarative: 'Il finit son dessin.',
		inversion: 'Finit-il son dessin ?',
		variante: { declarative: 'Il finira son dessin.', inversion: 'Finira-t-il son dessin ?' },
	},
	{
		declarative: 'Elles dansent bien.',
		inversion: 'Dansent-elles bien ?',
		variante: { declarative: 'Elles dansaient bien.', inversion: 'Dansaient-elles bien ?' },
	},
	{
		declarative: 'Nous avons assez de pain.',
		inversion: 'Avons-nous assez de pain ?',
		variante: {
			declarative: 'Nous avions assez de pain.',
			inversion: 'Avions-nous assez de pain ?',
		},
	},
	{
		declarative: 'Il range sa chambre.',
		inversion: 'Range-t-il sa chambre ?',
		variante: { declarative: 'Elle range sa chambre.', inversion: 'Range-t-elle sa chambre ?' },
	},
	{
		declarative: 'Tu veux du gâteau.',
		inversion: 'Veux-tu du gâteau ?',
		variante: { declarative: 'Il veut du gâteau.', inversion: 'Veut-il du gâteau ?' },
	},
	{
		declarative: 'Elle porte un manteau.',
		inversion: 'Porte-t-elle un manteau ?',
		variante: { declarative: 'Elle portait un manteau.', inversion: 'Portait-elle un manteau ?' },
	},
	{
		declarative: 'Ils ont froid.',
		inversion: 'Ont-ils froid ?',
		variante: { declarative: 'Elle a froid.', inversion: 'A-t-elle froid ?' },
	},
	{
		declarative: 'On joue aux cartes.',
		inversion: 'Joue-t-on aux cartes ?',
		variante: { declarative: 'On jouait aux cartes.', inversion: 'Jouait-on aux cartes ?' },
	},
	{
		declarative: 'Il dort déjà.',
		inversion: 'Dort-il déjà ?',
		variante: { declarative: 'Il dormait déjà.', inversion: 'Dormait-il déjà ?' },
	},
	{
		declarative: 'Vous lisez ce livre.',
		inversion: 'Lisez-vous ce livre ?',
		variante: { declarative: 'Vous lirez ce livre.', inversion: 'Lirez-vous ce livre ?' },
	},
	{
		declarative: 'Elle parle anglais.',
		inversion: 'Parle-t-elle anglais ?',
		variante: { declarative: 'Elle parlait anglais.', inversion: 'Parlait-elle anglais ?' },
	},
	{
		declarative: 'Tu sais nager.',
		inversion: 'Sais-tu nager ?',
		variante: { declarative: 'Elle sait nager.', inversion: 'Sait-elle nager ?' },
	},
	{
		declarative: 'Elle arrive bientôt.',
		inversion: 'Arrive-t-elle bientôt ?',
		variante: { declarative: 'Ils arrivent bientôt.', inversion: 'Arrivent-ils bientôt ?' },
	},
	{
		declarative: 'Elles vont au cinéma.',
		inversion: 'Vont-elles au cinéma ?',
		variante: { declarative: 'Elles allaient au cinéma.', inversion: 'Allaient-elles au cinéma ?' },
	},
	{
		declarative: 'Nous gagnons le match.',
		inversion: 'Gagnons-nous le match ?',
		variante: { declarative: 'Nous gagnerons le match.', inversion: 'Gagnerons-nous le match ?' },
	},
	{
		declarative: 'Il a soif.',
		inversion: 'A-t-il soif ?',
		variante: { declarative: 'Ils ont soif.', inversion: 'Ont-ils soif ?' },
	},
	{
		declarative: 'Tu peux venir.',
		inversion: 'Peux-tu venir ?',
		variante: { declarative: 'Il peut venir.', inversion: 'Peut-il venir ?' },
	},
	{
		declarative: 'Elle aide son frère.',
		inversion: 'Aide-t-elle son frère ?',
		variante: { declarative: 'Elle aidait son frère.', inversion: 'Aidait-elle son frère ?' },
	},
];

/* ---------- Les questions d'une déclarative ---------- */

/** La question posée avec la tournure demandée. Seule l'inversion est lue dans la banque ;
    les deux autres se calculent : « Il aime le foot. » → « Il aime le foot ? », « Est-ce
    qu'il aime le foot ? ». */
export function questionEn(d: Declarative, t: Tournure): string {
	if (t === 'inversion') return d.inversion;
	const corps = sansPointFinal(d.declarative);
	if (t === 'point') return `${corps} ?`;
	return `${avecQue('Est-ce que', minusculeInitiale(corps))} ?`;
}

/** Le pronom sujet d'une déclarative de la banque : son premier mot (« Il aime » → « il »). */
const sujetDe = (d: Declarative): string => minusculeInitiale(d.declarative.split(' ')[0]);

/* ---------- Leçon 1 : « Comment la question est-elle posée ? » ---------- */

/** Étiquettes de réponse (pédagogue, §1). « Seulement le point d'interrogation » plutôt
    qu'« intonation » (critère 4). */
export const TOURNURE_LABELS: Record<Tournure, string> = {
	point: "Seulement le point d'interrogation",
	'est-ce-que': 'Avec « est-ce que »',
	inversion: 'Le sujet est après le verbe (inversion)',
};
const TOURNURES: readonly Tournure[] = ['point', 'est-ce-que', 'inversion'];

const CONSIGNE_TOURNURE = 'Comment cette question est-elle posée ?';

const EXPLICATIONS_TOURNURE: Record<Exclude<Tournure, 'inversion'>, string> = {
	point: 'Les mots sont dans le même ordre que pour raconter : seul le « ? » fait la question.',
	'est-ce-que': '« Est-ce que » annonce la question.',
};

export function exerciceTournure(b: Declarative, t: Tournure): Exercise {
	const question = questionEn(b, t);
	return {
		type: 'qcm',
		question: `« ${question} »`,
		answer: TOURNURE_LABELS[t],
		// Ordre fixe, celui de la consigne de fiche : les étiquettes restent à la même place
		// d'une question à l'autre.
		choices: TOURNURES.map((x) => TOURNURE_LABELS[x]),
		choicesEmpilees: true,
		explication:
			t === 'inversion'
				? `Le sujet « ${sujetDe(b)} » est placé après le verbe : c'est l'inversion.`
				: EXPLICATIONS_TOURNURE[t],
		consigne: CONSIGNE_TOURNURE,
		parle: `${CONSIGNE_TOURNURE} ${question}`,
	};
}

/** Une entrée et une tournure tirées par `r` (un tiers par tournure). */
export function tirageTournure(r: () => number = randFloat): Exercise {
	const b = piocher(r, QUESTIONS_FERMEES);
	return exerciceTournure(b, piocher(r, TOURNURES));
}

function tournureType(): ExerciseType {
	return {
		modes: [MODE_QCM_CHECK],
		levels: ['cm1'],
		consigne:
			"Écris comment chaque question est posée : avec seulement le point d'interrogation, avec « est-ce que », ou avec le sujet après le verbe.",
		generate: () => tirageTournure(),
		check: checkAnswer,
	};
}

/* ---------- Leçon 2 : « Transforme en question » ---------- */

const CIBLES: readonly TournureCible[] = ['est-ce-que', 'inversion'];

/** Consigne d'item (pédagogue, §2), une par tournure demandée. */
const CONSIGNES_TRANSFO: Record<TournureCible, string> = {
	'est-ce-que': 'Transforme en question avec « est-ce que ».',
	inversion: 'Transforme en question en plaçant le sujet après le verbe.',
};

/** La tournure demandée, imprimée avec la phrase : la consigne d'écran ne descend pas dans
    l'item de fiche (critère 3), et sans elle deux propositions gardent le sens. */
const DEMANDES_TRANSFO: Record<TournureCible, string> = {
	'est-ce-que': 'avec « est-ce que »',
	inversion: 'avec le sujet après le verbe',
};

function explicationTransfo(reponse: string, cible: TournureCible): string {
	const bonne = `La bonne question est : « ${reponse} ».`;
	if (cible === 'est-ce-que')
		return `${bonne} « Est-ce que » se place au début, et le sens ne change pas.`;
	const inversion = `${bonne} Le sujet passe après le verbe, avec un trait d'union. La personne et le moment ne changent pas.`;
	return reponse.includes('-t-')
		? `${inversion} Le « -t- » évite que deux voyelles se cognent.`
		: inversion;
}

export function exerciceTransfoInterrogative(
	b: BaseQuestion,
	cible: TournureCible,
	r: () => number = randFloat,
): Exercise {
	const autre: TournureCible = cible === 'inversion' ? 'est-ce-que' : 'inversion';
	const answer = questionEn(b, cible);
	// Grille 2 × 2 : la tournure demandée et l'autre, au même sens et au sens changé.
	const grille = [
		answer,
		questionEn(b.variante, cible),
		questionEn(b, autre),
		questionEn(b.variante, autre),
	];
	return {
		type: 'qcm',
		question: `« ${b.declarative} » (${DEMANDES_TRANSFO[cible]})`,
		answer,
		choices: sample(grille, grille.length, r),
		choicesEmpilees: true,
		explication: explicationTransfo(answer, cible),
		consigne: CONSIGNES_TRANSFO[cible],
		parle: `${CONSIGNES_TRANSFO[cible]} ${b.declarative}`,
	};
}

/** Une entrée et une tournure cible tirées par `r` (moitié « est-ce que », moitié inversion). */
export function tirageTransfoInterrogative(r: () => number = randFloat): Exercise {
	const b = piocher(r, QUESTIONS_FERMEES);
	return exerciceTransfoInterrogative(b, piocher(r, CIBLES), r);
}

function transfoInterrogativeType(): ExerciseType {
	return {
		modes: [MODE_QCM_CHECK],
		levels: ['cm1'],
		consigne: 'Transforme chaque phrase en question, de la façon demandée.',
		generate: () => tirageTransfoInterrogative(),
		check: checkAnswer,
	};
}

/* ---------- Étayages (pédagogue, §1 et §2) ----------
   Aucun exemple : rien n'y reprend une phrase de la banque. */

const ETAYAGE_TOURNURE = etayageRedige(
	'Comment reconnaître la tournure ?',
	'Une question se construit de trois façons : regarde le début de la phrase et la place du sujet.',
	[
		'Cherche « est-ce que » au début.',
		"Sinon, regarde si le petit mot sujet est après le verbe, avec un trait d'union.",
		"Sinon, les mots sont rangés comme quand on raconte : seul le point d'interrogation fait la question.",
	],
);

/* Le pédagogue proposait quatre étapes, la première étant « Lis la façon demandée. » : le
   panneau en admet trois au plus (`tests/etayage-redige.test.ts`, mémoire de travail,
   #272). Celle-là est retirée, la règle disant déjà « de la façon demandée ». */
const ETAYAGE_TRANSFO = etayageRedige(
	'Comment transformer en question ?',
	'On garde le même sens et on construit la question de la façon demandée.',
	[
		"Avec « est-ce que » : mets-le au début, sans changer l'ordre des autres mots.",
		"Avec l'inversion : mets le sujet après le verbe, avec un trait d'union (et « -t- » entre deux voyelles).",
		'Vérifie que la question parle toujours de la même personne et du même moment.',
	],
);

/* ---------- Les leçons ---------- */

export const INTERROGATIVE_LESSONS: LessonInput[] = [
	{
		id: 'fr-gram-interrogative',
		label: 'Comment la question est-elle posée ?',
		motsCles: ['est-ce que', 'inversion du sujet'],
		exerciseType: tournureType(),
		etayage: [ETAYAGE_TOURNURE],
	},
	{
		id: 'fr-gram-transfo-interrogative',
		label: 'Transforme en question',
		motsCles: ['poser une question', "trait d'union"],
		exerciseType: transfoInterrogativeType(),
		etayage: [ETAYAGE_TRANSFO],
	},
];
