/* ============================================================
   Grammaire CM1 — les adverbes (#755).
   ------------------------------------------------------------
   Banque CM1 de `fr-gram-classes`, réduite à sa partie adverbes (programme l.212-213 :
   « identifier et nommer les adverbes les plus fréquents […] Leur caractère invariable
   est souligné »). Les questions « classe d'un mot isolé » et « article » restent au CE2.

   Trois sortes d'items :
   - REPÉRAGE (critère 17) : « Quel est l'adverbe ? « … » ». Les choix sont des mots de la
     phrase, de classes variées (nom, verbe, adjectif), dont parfois un ADJECTIF DE MÊME
     FORME qu'un adverbe de la banque (« Un vent fort souffle souvent » à côté de « Le
     tonnerre gronde fort ») ; des adverbes qui ne finissent pas en -ment ;
   - NATURE d'un mot à double emploi : « Dans « … », le mot « fort » est : adverbe /
     adjectif / nom / verbe », réponses équilibrées entre adverbe et adjectif ;
   - INVARIABILITÉ (critère 18) : « Lequel de ces mots ne change jamais de forme ? » Un
     adverbe sans ambiguïté, et trois mots qui varient : un nom au pluriel régulier, un
     adjectif variable, un verbe conjugué (avis du pedagogue-primaire du 24/12/2026).

   CE QUI NE DOIT PAS ARRIVER (critère 26) : ni « tout », ni mot qui peut être adverbe ou
   préposition (avant, après, depuis), ni adverbe de liaison (pourtant, alors) ; jamais
   deux adverbes dans une phrase de repérage, donc aucune négation (« ne … jamais » en
   compte deux) et aucun adverbe doublé (« très vite »).
   ============================================================ */
import type { Exercise } from '../../core/exercise';
import { choice, randFloat, sample } from '../../core/utils';

/** Une phrase de repérage : l'adverbe, et des mots de la MÊME phrase, d'autres classes. */
export interface ReperageAdverbe {
	phrase: string;
	adverbe: string;
	leurres: string[];
	/** Adjectif de même forme qu'un adverbe de la banque, présent parmi les leurres : la
	    correction le nomme. */
	adjectif?: string;
}

/* Données CM1 (#755). Une seule fois chaque phrase ; un seul adverbe par phrase. */
export const REPERAGES_CM1: ReperageAdverbe[] = [
	// ----- Adverbes sans -ment -----
	{
		phrase: 'Mon chat grimpe vite aux arbres.',
		adverbe: 'vite',
		leurres: ['chat', 'grimpe', 'arbres'],
	},
	{
		phrase: 'Ma petite sœur dessine bien.',
		adverbe: 'bien',
		leurres: ['petite', 'sœur', 'dessine'],
	},
	{ phrase: 'Ce stylo noir écrit mal.', adverbe: 'mal', leurres: ['stylo', 'noir', 'écrit'] },
	{
		phrase: 'Les hiboux chassent souvent la nuit.',
		adverbe: 'souvent',
		leurres: ['hiboux', 'chassent', 'nuit'],
	},
	{
		phrase: 'Mon grand-père lit toujours le journal.',
		adverbe: 'toujours',
		leurres: ['grand-père', 'lit', 'journal'],
	},
	{ phrase: 'La rivière déborde parfois.', adverbe: 'parfois', leurres: ['rivière', 'déborde'] },
	{
		phrase: 'Les grandes vacances arrivent bientôt.',
		adverbe: 'bientôt',
		leurres: ['grandes', 'vacances', 'arrivent'],
	},
	{ phrase: 'Le boulanger se lève tôt.', adverbe: 'tôt', leurres: ['boulanger', 'lève'] },
	{ phrase: 'Mon cousin se couche tard.', adverbe: 'tard', leurres: ['cousin', 'couche'] },
	{ phrase: 'Pose ton cartable ici.', adverbe: 'ici', leurres: ['pose', 'cartable'] },
	{ phrase: 'Mes amis habitent là-bas.', adverbe: 'là-bas', leurres: ['amis', 'habitent'] },
	{ phrase: 'Le petit chien joue dehors.', adverbe: 'dehors', leurres: ['petit', 'chien', 'joue'] },
	{
		phrase: 'Des coquelicots rouges poussent partout.',
		adverbe: 'partout',
		leurres: ['coquelicots', 'rouges', 'poussent'],
	},
	{
		phrase: 'Ces oiseaux vivent ailleurs en hiver.',
		adverbe: 'ailleurs',
		leurres: ['oiseaux', 'vivent', 'hiver'],
	},
	{ phrase: 'Le kangourou saute loin.', adverbe: 'loin', leurres: ['kangourou', 'saute'] },
	{ phrase: 'Mon oncle est arrivé hier.', adverbe: 'hier', leurres: ['oncle', 'arrivé'] },
	{ phrase: 'La kermesse commence demain.', adverbe: 'demain', leurres: ['kermesse', 'commence'] },
	{
		phrase: 'Les invités sortent maintenant.',
		adverbe: 'maintenant',
		leurres: ['invités', 'sortent'],
	},
	{
		phrase: 'Ce gros bébé mange beaucoup.',
		adverbe: 'beaucoup',
		leurres: ['gros', 'bébé', 'mange'],
	},
	{ phrase: 'Mon voisin parle peu.', adverbe: 'peu', leurres: ['voisin', 'parle'] },
	{ phrase: 'Cette soupe est trop chaude.', adverbe: 'trop', leurres: ['soupe', 'est', 'chaude'] },
	{
		phrase: 'La piscine est assez profonde.',
		adverbe: 'assez',
		leurres: ['piscine', 'est', 'profonde'],
	},
	{ phrase: 'Le colis est enfin arrivé.', adverbe: 'enfin', leurres: ['colis', 'est', 'arrivé'] },
	{ phrase: 'Le film a déjà commencé.', adverbe: 'déjà', leurres: ['film', 'commencé'] },
	{ phrase: 'La neige tombe encore.', adverbe: 'encore', leurres: ['neige', 'tombe'] },
	{
		phrase: 'Ce gâteau au chocolat est très bon.',
		adverbe: 'très',
		leurres: ['gâteau', 'chocolat', 'bon'],
		adjectif: 'bon',
	},
	// ----- Adverbes en -ment -----
	{ phrase: "L'escargot avance lentement.", adverbe: 'lentement', leurres: ['escargot', 'avance'] },
	{
		phrase: 'Maman ferme doucement la porte.',
		adverbe: 'doucement',
		leurres: ['maman', 'ferme', 'porte'],
	},
	{ phrase: 'Le guépard court rapidement.', adverbe: 'rapidement', leurres: ['guépard', 'court'] },
	{
		phrase: 'Le chat attend calmement sa pâtée.',
		adverbe: 'calmement',
		leurres: ['chat', 'attend', 'pâtée'],
	},
	{
		phrase: 'Ma cousine partage gentiment ses bonbons.',
		adverbe: 'gentiment',
		leurres: ['cousine', 'partage', 'bonbons'],
	},
	{
		phrase: 'Le nouvel élève répond poliment.',
		adverbe: 'poliment',
		leurres: ['nouvel', 'élève', 'répond'],
	},
	{
		phrase: 'Les enfants chantent joyeusement.',
		adverbe: 'joyeusement',
		leurres: ['enfants', 'chantent'],
	},
	{
		phrase: 'Le cycliste roule prudemment.',
		adverbe: 'prudemment',
		leurres: ['cycliste', 'roule'],
	},
	{ phrase: 'La porte claque brusquement.', adverbe: 'brusquement', leurres: ['porte', 'claque'] },
	{
		phrase: 'Le vieux chat dort tranquillement.',
		adverbe: 'tranquillement',
		leurres: ['vieux', 'chat', 'dort'],
	},
	{
		phrase: 'Ce dessin est vraiment beau.',
		adverbe: 'vraiment',
		leurres: ['dessin', 'est', 'beau'],
	},
	// Noms en -ment parmi les leurres : la finale ne suffit pas à reconnaître l'adverbe.
	{
		phrase: 'Ce bâtiment ancien tombe lentement en ruine.',
		adverbe: 'lentement',
		leurres: ['bâtiment', 'ancien', 'tombe'],
	},
	{
		phrase: 'Ce vêtement mouillé sèche rapidement.',
		adverbe: 'rapidement',
		leurres: ['vêtement', 'mouillé', 'sèche'],
	},
	// ----- Adverbes de même forme qu'un adjectif (critère 17) -----
	{ phrase: 'Le tonnerre gronde fort.', adverbe: 'fort', leurres: ['tonnerre', 'gronde'] },
	{ phrase: 'Ma voisine parle bas.', adverbe: 'bas', leurres: ['voisine', 'parle'] },
	{ phrase: "L'aigle vole haut.", adverbe: 'haut', leurres: ['aigle', 'vole'] },
	{ phrase: 'Les maçons travaillent dur.', adverbe: 'dur', leurres: ['maçons', 'travaillent'] },
	{
		phrase: "Le cheval file droit vers l'écurie.",
		adverbe: 'droit',
		leurres: ['cheval', 'file', 'écurie'],
	},
	{ phrase: 'Mon oncle chante faux.', adverbe: 'faux', leurres: ['oncle', 'chante'] },
	{ phrase: 'La violoniste joue juste.', adverbe: 'juste', leurres: ['violoniste', 'joue'] },
	{ phrase: 'Ces baskets coûtent cher.', adverbe: 'cher', leurres: ['baskets', 'coûtent'] },
	{ phrase: 'Le hibou voit clair la nuit.', adverbe: 'clair', leurres: ['hibou', 'voit', 'nuit'] },
	{ phrase: 'Ce carton pèse lourd.', adverbe: 'lourd', leurres: ['carton', 'pèse'] },
	{ phrase: 'Le pain chaud sent bon.', adverbe: 'bon', leurres: ['pain', 'chaud', 'sent'] },
	{ phrase: 'Cette poubelle sent mauvais.', adverbe: 'mauvais', leurres: ['poubelle', 'sent'] },
	{ phrase: "Le vélo s'arrête net.", adverbe: 'net', leurres: ['vélo', 'arrête'] },
	// ----- Un adjectif de même forme parmi les leurres, l'adverbe est un autre mot -----
	{
		phrase: 'Un vent fort souffle souvent sur la côte.',
		adverbe: 'souvent',
		leurres: ['vent', 'fort', 'souffle'],
		adjectif: 'fort',
	},
	{
		phrase: 'Mon frère soulève facilement le sac lourd.',
		adverbe: 'facilement',
		leurres: ['frère', 'soulève', 'lourd'],
		adjectif: 'lourd',
	},
	{
		phrase: 'Ce pain dur se coupe mal.',
		adverbe: 'mal',
		leurres: ['pain', 'dur', 'coupe'],
		adjectif: 'dur',
	},
	{
		phrase: 'Papa trace lentement un trait droit.',
		adverbe: 'lentement',
		leurres: ['papa', 'trace', 'droit'],
		adjectif: 'droit',
	},
	{
		phrase: 'Un ciel clair annonce souvent du beau temps.',
		adverbe: 'souvent',
		leurres: ['ciel', 'clair', 'annonce'],
		adjectif: 'clair',
	},
	{
		phrase: 'Ce jouet cher se casse vite.',
		adverbe: 'vite',
		leurres: ['jouet', 'cher', 'casse'],
		adjectif: 'cher',
	},
	{
		phrase: 'De faux billets circulent partout.',
		adverbe: 'partout',
		leurres: ['faux', 'billets', 'circulent'],
		adjectif: 'faux',
	},
	{
		phrase: 'Le mur bas protège bien le potager.',
		adverbe: 'bien',
		leurres: ['mur', 'bas', 'protège'],
		adjectif: 'bas',
	},
	{
		phrase: 'Lucas trouve toujours la réponse juste.',
		adverbe: 'toujours',
		leurres: ['Lucas', 'trouve', 'juste'],
		adjectif: 'juste',
	},
	{
		phrase: 'Un haut mur entoure maintenant le jardin.',
		adverbe: 'maintenant',
		leurres: ['haut', 'mur', 'entoure'],
		adjectif: 'haut',
	},
	{
		phrase: 'Le mauvais temps dure longtemps.',
		adverbe: 'longtemps',
		leurres: ['mauvais', 'temps', 'dure'],
		adjectif: 'mauvais',
	},
];

/** Un mot à double emploi : une phrase où il est adverbe (il complète le verbe), une
    où il est adjectif (il décrit un nom). Table du pedagogue-primaire (24/12/2026). */
export interface MotDoubleEmploi {
	mot: string;
	adverbe: { phrase: string; verbe: string };
	adjectif: { phrase: string; nom: string };
}

export const DOUBLES_EMPLOIS: MotDoubleEmploi[] = [
	{
		mot: 'fort',
		adverbe: { phrase: 'Mon frère parle fort.', verbe: 'parle' },
		adjectif: { phrase: 'Un vent fort secoue les arbres.', nom: 'vent' },
	},
	{
		mot: 'bas',
		adverbe: { phrase: 'Ma tante parle bas.', verbe: 'parle' },
		adjectif: { phrase: 'Le chat saute sur le mur bas.', nom: 'mur' },
	},
	{
		mot: 'haut',
		adverbe: { phrase: 'Le ballon monte haut.', verbe: 'monte' },
		adjectif: { phrase: 'Un haut mur entoure le parc.', nom: 'mur' },
	},
	{
		mot: 'dur',
		adverbe: { phrase: 'Les déménageurs travaillent dur.', verbe: 'travaillent' },
		adjectif: { phrase: 'Ce vieux pain est dur.', nom: 'pain' },
	},
	{
		mot: 'droit',
		adverbe: { phrase: 'Le robot marche droit.', verbe: 'marche' },
		adjectif: { phrase: 'Trace un trait droit.', nom: 'trait' },
	},
	{
		mot: 'faux',
		adverbe: { phrase: 'Le chanteur chante faux.', verbe: 'chante' },
		adjectif: { phrase: 'Le marchand repère un faux billet.', nom: 'billet' },
	},
	{
		mot: 'juste',
		adverbe: { phrase: 'Ma sœur chante juste.', verbe: 'chante' },
		adjectif: { phrase: 'Ton calcul est juste.', nom: 'calcul' },
	},
	{
		mot: 'cher',
		adverbe: { phrase: 'Ce vélo coûte cher.', verbe: 'coûte' },
		adjectif: { phrase: 'Ce jouet cher plaît à Léo.', nom: 'jouet' },
	},
	{
		mot: 'clair',
		adverbe: { phrase: 'Le chat voit clair dans le noir.', verbe: 'voit' },
		adjectif: { phrase: 'Le ciel est clair ce matin.', nom: 'ciel' },
	},
	{
		mot: 'lourd',
		adverbe: { phrase: 'Cette valise pèse lourd.', verbe: 'pèse' },
		adjectif: { phrase: 'Je porte un sac lourd.', nom: 'sac' },
	},
	{
		mot: 'net',
		adverbe: { phrase: "Le bus s'arrête net.", verbe: "s'arrête" },
		adjectif: { phrase: 'Ce trait est net.', nom: 'trait' },
	},
	{
		mot: 'bon',
		adverbe: { phrase: 'Ce bouquet de roses sent bon.', verbe: 'sent' },
		adjectif: { phrase: 'Nous mangeons un bon gâteau.', nom: 'gâteau' },
	},
	{
		mot: 'mauvais',
		adverbe: { phrase: 'Ce vieux fromage sent mauvais.', verbe: 'sent' },
		adjectif: { phrase: 'Le mauvais temps gâche la fête.', nom: 'temps' },
	},
];

/** Un mot qui VARIE, et une de ses variations, montrée par la correction. */
export interface MotVariable {
	mot: string;
	variation: string;
}

/* Invariabilité (critère 18) : l'adverbe est sans ambiguïté de classe ; les trois autres
   choix sont un nom au pluriel régulier, un adjectif variable et un verbe conjugué —
   jamais une préposition, un déterminant, un nom en -s, -x ou -z, un adjectif invariable
   ni un mot de la table des doubles emplois. */
export const ADVERBES_INVARIABLES = [
	'souvent',
	'toujours',
	'très',
	'trop',
	'beaucoup',
	'vraiment',
	'lentement',
	'partout',
	'bientôt',
	'maintenant',
];
export const NOMS_VARIABLES: MotVariable[] = [
	{ mot: 'table', variation: 'tables' },
	{ mot: 'cheval', variation: 'chevaux' },
	{ mot: 'maison', variation: 'maisons' },
	{ mot: 'fleur', variation: 'fleurs' },
	{ mot: 'jardin', variation: 'jardins' },
	{ mot: 'ballon', variation: 'ballons' },
	{ mot: 'cahier', variation: 'cahiers' },
	{ mot: 'voiture', variation: 'voitures' },
];
export const ADJECTIFS_VARIABLES: MotVariable[] = [
	{ mot: 'petit', variation: 'petite' },
	{ mot: 'vert', variation: 'verte' },
	{ mot: 'grand', variation: 'grande' },
	{ mot: 'joli', variation: 'jolie' },
	{ mot: 'content', variation: 'contente' },
	{ mot: 'gentil', variation: 'gentille' },
	{ mot: 'noir', variation: 'noire' },
	{ mot: 'méchant', variation: 'méchante' },
];
export const VERBES_CONJUGUES: MotVariable[] = [
	{ mot: 'chante', variation: 'chantent' },
	{ mot: 'finit', variation: 'finissent' },
	{ mot: 'mange', variation: 'mangent' },
	{ mot: 'dort', variation: 'dorment' },
	{ mot: 'saute', variation: 'sautent' },
	{ mot: 'parle', variation: 'parlent' },
	{ mot: 'grandit', variation: 'grandissent' },
	{ mot: 'lit', variation: 'lisent' },
];

/* Parts des trois sortes d'items au CM1 : le repérage d'abord, la nature et
   l'invariabilité à parts égales. */
const PART_REPERAGE = 0.5;
const PART_NATURE = 0.25;

const ROLE_ADVERBE = 'il dit comment, quand, où ou combien';
const CLASSES = ['adverbe', 'adjectif', 'nom', 'verbe'];

/** Item de repérage. Exporté pour les tests. */
export function exerciceReperage(r: ReperageAdverbe): Exercise {
	const piege = r.adjectif ? ` Ici, « ${r.adjectif} » est un adjectif : il décrit un nom.` : '';
	return {
		type: 'qcm',
		question: `Quel est l'adverbe ? « ${r.phrase} » : @`,
		answer: r.adverbe,
		choices: sample([r.adverbe, ...r.leurres], r.leurres.length + 1),
		explication: `« ${r.adverbe} » est un adverbe : ${ROLE_ADVERBE}. Il ne change jamais de forme.${piege}`,
	};
}

/** Item de nature d'un mot à double emploi. Exporté pour les tests. */
export function exerciceNature(m: MotDoubleEmploi, emploi: 'adverbe' | 'adjectif'): Exercise {
	const phrase = emploi === 'adverbe' ? m.adverbe.phrase : m.adjectif.phrase;
	const explication =
		emploi === 'adverbe'
			? `Ici, « ${m.mot} » complète le verbe « ${m.adverbe.verbe} » : c'est un adverbe, il ne change pas de forme.`
			: `Ici, « ${m.mot} » décrit le nom « ${m.adjectif.nom} » : c'est un adjectif, il s'accorde avec ce nom.`;
	return {
		type: 'qcm',
		question: `Dans « ${phrase.replace(/[.!?]$/, '')} », le mot « ${m.mot} » est un… : @`,
		answer: emploi,
		choices: sample(CLASSES, CLASSES.length),
		explication,
		consigne: 'Choisis la classe du mot dans cette phrase.',
	};
}

/** Item d'invariabilité. Exporté pour les tests. */
export function exerciceInvariable(
	adverbe: string,
	nom: MotVariable,
	adjectif: MotVariable,
	verbe: MotVariable,
): Exercise {
	const varient = [nom, adjectif, verbe].map((v) => `« ${v.mot} » → « ${v.variation} »`).join(', ');
	return {
		type: 'qcm',
		question: 'Lequel de ces mots ne change jamais de forme ? @',
		answer: adverbe,
		choices: sample([adverbe, nom.mot, adjectif.mot, verbe.mot], 4),
		explication: `« ${adverbe} » est un adverbe : il ne change jamais de forme. Les autres varient : ${varient}.`,
	};
}

/** Tirage CM1 : repérage une fois sur deux, nature ou invariabilité sinon. */
export function exerciceAdverbeCm1(): Exercise {
	const r = randFloat();
	if (r < PART_REPERAGE) return exerciceReperage(choice(REPERAGES_CM1));
	if (r < PART_REPERAGE + PART_NATURE)
		return exerciceNature(choice(DOUBLES_EMPLOIS), randFloat() < 0.5 ? 'adverbe' : 'adjectif');
	return exerciceInvariable(
		choice(ADVERBES_INVARIABLES),
		choice(NOMS_VARIABLES),
		choice(ADJECTIFS_VARIABLES),
		choice(VERBES_CONJUGUES),
	);
}
