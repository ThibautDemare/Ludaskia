/* ============================================================
   Grammaire CM1 — accord du verbe avec un sujet À TROUVER (#755).
   ------------------------------------------------------------
   Banque CM1 de `fr-gram-accord-sujet-verbe` : au CE2, le sujet est donné seul
   (« Les oiseaux (voir) → @ ») ; au CM1, l'item est une PHRASE COMPLÈTE dans laquelle
   l'enfant doit le trouver, et rien ne le met en évidence (critère 5).

   Quatre sortes de sujets (critère 6, programme l.254 « le nom noyau ») :
   - `complement` : le nom noyau est suivi d'un complément du nom, souvent d'un autre
     nombre que lui (« Les enfants de la voisine jouent ») ;
   - `coordination` : deux noms reliés par « et » (« Paul et Léa chantent ») ;
   - `avant` : un complément en tête de phrase, séparé par une virgule, place un nom
     leurre avant le sujet (« Dans les arbres, le merle siffle »). Jamais de sujet
     inversé (critère 23, attendu CM2) ;
   - `qui` : le pronom relatif sujet, à la 3e personne, son antécédent juste avant lui
     (critère 7, extension assumée sur avis du pedagogue-primaire du 24/12/2026). Jamais
     « c'est moi qui », ni antécédent séparé, ni « un des … qui », ni collectif (23).
   Aucun sujet collectif (« la foule ») ni « l'un et l'autre » (critère 22).

   TEMPS (critère 8) : présent, imparfait ou futur. Un QCM seul, comme au CE2 (même
   mode, donc même empreinte CE2). Lecture du critère 22 « à l'oreille » retenue sur
   l'issue (24/12/2026) : la forme juste a TOUJOURS un homophone parmi les choix —
   joue / jouent / joues, jouait / jouaient / jouais, joueront / jouerons, jouera /
   joueras. D'où les verbes retenus au présent : 1er groupe régulier (sans -cer, -ger,
   -yer ni changement d'accent du radical), plus courir, voir, rire, ouvrir et cueillir,
   dont le singulier et le pluriel de la 3e personne se prononcent pareil. Le futur est
   minoritaire, environ un item sur cinq.

   DISTRACTEURS (critère 9) : la forme qui s'accorderait avec l'autre nombre (celui du
   nom leurre, ou celui de « qui » pris pour un singulier), et une autre personne
   homophone au même temps (tu au présent, à l'imparfait et au futur singulier ; nous
   au futur pluriel). Toutes sont de VRAIES formes du même verbe, au même temps.

   SÉRIE (critère 7, lu par série sur l'issue) : `sessionAccordCm1` tire au plus un
   sujet « qui » pour cinq items, et un futur pour cinq environ. Un tirage isolé
   (`exerciceAccordCm1`) tient les mêmes proportions en probabilité.

   Pas de lecture de la phrase (avis du pédagogue) : le texte lu est la consigne, qui ne
   cite ni le sujet ni la forme attendue — même régime que les homophones.
   ============================================================ */
import type { Exercise } from '../../core/exercise';
import { choice, randFloat, sample } from '../../core/utils';
import { getVerb } from './conjugaison';

type Temps = 'present' | 'imparfait' | 'futur';
type Formes6 = [string, string, string, string, string, string];
type Paradigme = Record<Temps, Formes6>;

/* Indices des personnes dans un paradigme (je, tu, il, nous, vous, ils). */
const TU = 1;
const IL = 2;
const NOUS = 3;
const ILS = 5;

/* 1er groupe RÉGULIER : radical + terminaisons. Réservé aux verbes dont le radical ne
   bouge pas (ni -cer, ni -ger, ni -yer, ni « lever / acheter / appeler ») : la liste
   `VERBES_ACCORD` n'en contient pas d'autres, et le lexique Grammalecte le vérifie
   (tests/cm1-755-accord.test.ts, formes proposées qui existent). */
function premierGroupe(r: string): Paradigme {
	return {
		present: [`${r}e`, `${r}es`, `${r}e`, `${r}ons`, `${r}ez`, `${r}ent`],
		imparfait: [`${r}ais`, `${r}ais`, `${r}ait`, `${r}ions`, `${r}iez`, `${r}aient`],
		futur: [`${r}erai`, `${r}eras`, `${r}era`, `${r}erons`, `${r}erez`, `${r}eront`],
	};
}

/* Verbe de la base de conjugaison (`VERBS`) : formes LUES, jamais recopiées. */
function depuisBase(id: string): Paradigme {
	const v = getVerb(id);
	if (!v) throw new Error(`verbe absent de la base de conjugaison : ${id}`);
	return { present: v.forms.present, imparfait: v.forms.imparfait, futur: v.forms.futur };
}

/* Verbes du 3e groupe dont la 3e personne du singulier et du pluriel s'entendent pareil
   au présent : formes STOCKÉES. */
const IRREGULIERS: Record<string, Paradigme> = {
	courir: {
		present: ['cours', 'cours', 'court', 'courons', 'courez', 'courent'],
		imparfait: ['courais', 'courais', 'courait', 'courions', 'couriez', 'couraient'],
		futur: ['courrai', 'courras', 'courra', 'courrons', 'courrez', 'courront'],
	},
	rire: {
		present: ['ris', 'ris', 'rit', 'rions', 'riez', 'rient'],
		imparfait: ['riais', 'riais', 'riait', 'riions', 'riiez', 'riaient'],
		futur: ['rirai', 'riras', 'rira', 'rirons', 'rirez', 'riront'],
	},
	ouvrir: {
		present: ['ouvre', 'ouvres', 'ouvre', 'ouvrons', 'ouvrez', 'ouvrent'],
		imparfait: ['ouvrais', 'ouvrais', 'ouvrait', 'ouvrions', 'ouvriez', 'ouvraient'],
		futur: ['ouvrirai', 'ouvriras', 'ouvrira', 'ouvrirons', 'ouvrirez', 'ouvriront'],
	},
	cueillir: {
		present: ['cueille', 'cueilles', 'cueille', 'cueillons', 'cueillez', 'cueillent'],
		imparfait: ['cueillais', 'cueillais', 'cueillait', 'cueillions', 'cueilliez', 'cueillaient'],
		futur: ['cueillerai', 'cueilleras', 'cueillera', 'cueillerons', 'cueillerez', 'cueilleront'],
	},
};

/* Paradigme d'un verbe de la banque : `voir` vient de la base, les autres irréguliers
   de la table ci-dessus, le reste est du 1er groupe régulier. */
function paradigme(infinitif: string): Paradigme {
	if (infinitif === 'voir') return depuisBase('voir');
	return IRREGULIERS[infinitif] ?? premierGroupe(infinitif.slice(0, -2));
}

export type SorteSujet = 'complement' | 'coordination' | 'avant' | 'qui';

/** Une phrase de la banque CM1. Le verbe est FIXE (choisi pour aller avec le sujet) ;
    le temps est tiré à la génération. */
export interface PhraseAccord {
	sorte: SorteSujet;
	/** Complément placé en tête, virgule comprise (sorte `avant`) : « Dans les arbres, ». */
	debut?: string;
	/** Groupe sujet tel qu'il s'écrit dans la phrase, en minuscule (sauf nom propre). Pour
	    la sorte `qui`, l'antécédent de « qui » (« les élèves »). */
	sujet: string;
	/** Ce qui commande l'accord, cité par la correction : le nom noyau (« enfants »). */
	noyau: string;
	pluriel: boolean;
	infinitif: string;
	/** Ce qui suit le verbe, ponctuation finale comprise. */
	suite: string;
	/** Nom leurre (complément du nom, nom placé avant), cité par la correction. */
	leurre?: string;
}

/* Données CM1 (#755). Phrases plausibles aux trois temps (aucun repère de temps dans la
   phrase : ce sont les formes proposées, toutes au même temps, qui le fixent). */
export const PHRASES_ACCORD_CM1: PhraseAccord[] = [
	// ----- Complément du nom : le noyau et son complément, souvent d'un nombre différent -----
	{
		sorte: 'complement',
		sujet: 'les enfants de la voisine',
		noyau: 'enfants',
		pluriel: true,
		infinitif: 'jouer',
		suite: 'dans la cour.',
		leurre: 'la voisine',
	},
	{
		sorte: 'complement',
		sujet: 'le chien des voisins',
		noyau: 'chien',
		pluriel: false,
		infinitif: 'garder',
		suite: 'la maison.',
		leurre: 'les voisins',
	},
	{
		sorte: 'complement',
		sujet: 'les feuilles du marronnier',
		noyau: 'feuilles',
		pluriel: true,
		infinitif: 'tomber',
		suite: 'sur le trottoir.',
		leurre: 'le marronnier',
	},
	{
		sorte: 'complement',
		sujet: 'la maîtresse des petits',
		noyau: 'maîtresse',
		pluriel: false,
		infinitif: 'surveiller',
		suite: 'la récréation.',
		leurre: 'les petits',
	},
	{
		sorte: 'complement',
		sujet: 'les élèves de la classe',
		noyau: 'élèves',
		pluriel: true,
		infinitif: 'préparer',
		suite: 'un spectacle.',
		leurre: 'la classe',
	},
	{
		sorte: 'complement',
		sujet: 'le gardien du musée',
		noyau: 'gardien',
		pluriel: false,
		infinitif: 'fermer',
		suite: 'les portes.',
		leurre: 'le musée',
	},
	{
		sorte: 'complement',
		sujet: 'les rayons du soleil',
		noyau: 'rayons',
		pluriel: true,
		infinitif: 'réchauffer',
		suite: 'la terrasse.',
		leurre: 'le soleil',
	},
	{
		sorte: 'complement',
		sujet: 'le nid des hirondelles',
		noyau: 'nid',
		pluriel: false,
		infinitif: 'rester',
		suite: 'sous le toit.',
		leurre: 'les hirondelles',
	},
	{
		sorte: 'complement',
		sujet: 'la mère des chatons',
		noyau: 'mère',
		pluriel: false,
		infinitif: 'porter',
		suite: 'ses petits un par un.',
		leurre: 'les chatons',
	},
	{
		sorte: 'complement',
		sujet: 'les joueurs du club',
		noyau: 'joueurs',
		pluriel: true,
		infinitif: 'saluer',
		suite: "l'entraîneur.",
		leurre: 'le club',
	},
	{
		sorte: 'complement',
		sujet: 'le bruit des vagues',
		noyau: 'bruit',
		pluriel: false,
		infinitif: 'calmer',
		suite: 'le bébé.',
		leurre: 'les vagues',
	},
	{
		sorte: 'complement',
		sujet: 'les roues de mon vélo',
		noyau: 'roues',
		pluriel: true,
		infinitif: 'tourner',
		suite: 'vite.',
		leurre: 'mon vélo',
	},
	{
		sorte: 'complement',
		sujet: 'la voiture de mes parents',
		noyau: 'voiture',
		pluriel: false,
		infinitif: 'rouler',
		suite: "sur l'autoroute.",
		leurre: 'mes parents',
	},
	{
		sorte: 'complement',
		sujet: 'les amies de ma sœur',
		noyau: 'amies',
		pluriel: true,
		infinitif: 'chanter',
		suite: 'à la fête.',
		leurre: 'ma sœur',
	},
	{
		sorte: 'complement',
		sujet: 'le chant des oiseaux',
		noyau: 'chant',
		pluriel: false,
		infinitif: 'réveiller',
		suite: 'toute la maison.',
		leurre: 'les oiseaux',
	},
	{
		sorte: 'complement',
		sujet: 'les clés du garage',
		noyau: 'clés',
		pluriel: true,
		infinitif: 'rester',
		suite: 'sur la table.',
		leurre: 'le garage',
	},
	{
		sorte: 'complement',
		sujet: 'la lumière des phares',
		noyau: 'lumière',
		pluriel: false,
		infinitif: 'éclairer',
		suite: 'la route.',
		leurre: 'les phares',
	},
	{
		sorte: 'complement',
		sujet: 'les branches du vieux chêne',
		noyau: 'branches',
		pluriel: true,
		infinitif: 'frôler',
		suite: 'le toit.',
		leurre: 'le vieux chêne',
	},
	{
		sorte: 'complement',
		sujet: 'le cri des mouettes',
		noyau: 'cri',
		pluriel: false,
		infinitif: 'étonner',
		suite: 'les touristes.',
		leurre: 'les mouettes',
	},
	{
		sorte: 'complement',
		sujet: 'les enfants du quartier',
		noyau: 'enfants',
		pluriel: true,
		infinitif: 'courir',
		suite: 'dans le parc.',
		leurre: 'le quartier',
	},
	{
		sorte: 'complement',
		sujet: 'le chat des voisins',
		noyau: 'chat',
		pluriel: false,
		infinitif: 'voir',
		suite: 'un oiseau sur la gouttière.',
		leurre: 'les voisins',
	},
	{
		sorte: 'complement',
		sujet: 'les invités de la mariée',
		noyau: 'invités',
		pluriel: true,
		infinitif: 'rire',
		suite: 'aux éclats.',
		leurre: 'la mariée',
	},
	{
		sorte: 'complement',
		sujet: 'la fleuriste du marché',
		noyau: 'fleuriste',
		pluriel: false,
		infinitif: 'ouvrir',
		suite: 'sa boutique.',
		leurre: 'le marché',
	},
	{
		sorte: 'complement',
		sujet: 'les amis de Lucas',
		noyau: 'amis',
		pluriel: true,
		infinitif: 'cueillir',
		suite: 'des mûres.',
		leurre: 'Lucas',
	},
	// ----- Sujet formé de deux noms reliés par « et » -----
	{
		sorte: 'coordination',
		sujet: 'Paul et Léa',
		noyau: 'Paul et Léa',
		pluriel: true,
		infinitif: 'chanter',
		suite: 'une chanson.',
		leurre: 'Léa',
	},
	{
		sorte: 'coordination',
		sujet: 'le coq et la poule',
		noyau: 'le coq et la poule',
		pluriel: true,
		infinitif: 'picorer',
		suite: 'des graines.',
		leurre: 'la poule',
	},
	{
		sorte: 'coordination',
		sujet: 'ma tante et mon oncle',
		noyau: 'ma tante et mon oncle',
		pluriel: true,
		infinitif: 'habiter',
		suite: 'à la campagne.',
		leurre: 'mon oncle',
	},
	{
		sorte: 'coordination',
		sujet: 'le chat et le chien',
		noyau: 'le chat et le chien',
		pluriel: true,
		infinitif: 'jouer',
		suite: 'dans le jardin.',
		leurre: 'le chien',
	},
	{
		sorte: 'coordination',
		sujet: 'Hugo et sa sœur',
		noyau: 'Hugo et sa sœur',
		pluriel: true,
		infinitif: 'préparer',
		suite: 'le goûter.',
		leurre: 'sa sœur',
	},
	{
		sorte: 'coordination',
		sujet: 'la pluie et le vent',
		noyau: 'la pluie et le vent',
		pluriel: true,
		infinitif: 'secouer',
		suite: 'les volets.',
		leurre: 'le vent',
	},
	{
		sorte: 'coordination',
		sujet: 'mon père et ma mère',
		noyau: 'mon père et ma mère',
		pluriel: true,
		infinitif: 'regarder',
		suite: 'un film.',
		leurre: 'ma mère',
	},
	{
		sorte: 'coordination',
		sujet: 'le loup et le renard',
		noyau: 'le loup et le renard',
		pluriel: true,
		infinitif: 'guetter',
		suite: 'la bergerie.',
		leurre: 'le renard',
	},
	{
		sorte: 'coordination',
		sujet: 'Inès et Tom',
		noyau: 'Inès et Tom',
		pluriel: true,
		infinitif: 'courir',
		suite: "jusqu'au portail.",
		leurre: 'Tom',
	},
	{
		sorte: 'coordination',
		sujet: 'le maçon et son apprenti',
		noyau: 'le maçon et son apprenti',
		pluriel: true,
		infinitif: 'monter',
		suite: 'un mur.',
		leurre: 'son apprenti',
	},
	// ----- Un nom leurre AVANT le sujet, dans un complément en tête (jamais d'inversion) -----
	{
		sorte: 'avant',
		debut: 'Dans les arbres,',
		sujet: 'le merle',
		noyau: 'merle',
		pluriel: false,
		infinitif: 'siffler',
		suite: 'joyeusement.',
		leurre: 'les arbres',
	},
	{
		sorte: 'avant',
		debut: 'Sur la branche,',
		sujet: 'les moineaux',
		noyau: 'moineaux',
		pluriel: true,
		infinitif: 'chanter',
		suite: 'au lever du jour.',
		leurre: 'la branche',
	},
	{
		sorte: 'avant',
		debut: 'Près des rochers,',
		sujet: 'le pêcheur',
		noyau: 'pêcheur',
		pluriel: false,
		infinitif: 'installer',
		suite: 'sa canne.',
		leurre: 'les rochers',
	},
	{
		sorte: 'avant',
		debut: 'Au fond du jardin,',
		sujet: 'les poules',
		noyau: 'poules',
		pluriel: true,
		infinitif: 'gratter',
		suite: 'la terre.',
		leurre: 'le jardin',
	},
	{
		sorte: 'avant',
		debut: 'Derrière les nuages,',
		sujet: 'la lune',
		noyau: 'lune',
		pluriel: false,
		infinitif: 'briller',
		suite: 'faiblement.',
		leurre: 'les nuages',
	},
	{
		sorte: 'avant',
		debut: 'Sous le pont,',
		sujet: 'les canards',
		noyau: 'canards',
		pluriel: true,
		infinitif: 'flotter',
		suite: 'sur la rivière.',
		leurre: 'le pont',
	},
	{
		sorte: 'avant',
		debut: 'Devant les vitrines,',
		sujet: 'la petite fille',
		noyau: 'fille',
		pluriel: false,
		infinitif: 'rêver',
		suite: 'à ses cadeaux.',
		leurre: 'les vitrines',
	},
	{
		sorte: 'avant',
		debut: 'Dans la forêt,',
		sujet: 'les bûcherons',
		noyau: 'bûcherons',
		pluriel: true,
		infinitif: 'couper',
		suite: 'des arbres.',
		leurre: 'la forêt',
	},
	{
		sorte: 'avant',
		debut: 'Pour les fêtes,',
		sujet: 'ma grand-mère',
		noyau: 'grand-mère',
		pluriel: false,
		infinitif: 'cuisiner',
		suite: 'un gâteau.',
		leurre: 'les fêtes',
	},
	{
		sorte: 'avant',
		debut: 'Avec ses amis,',
		sujet: 'Julie',
		noyau: 'Julie',
		pluriel: false,
		infinitif: 'rire',
		suite: 'de bon cœur.',
		leurre: 'ses amis',
	},
	// ----- « qui », 3e personne, antécédent juste avant lui (au plus un item sur cinq) -----
	{
		sorte: 'qui',
		sujet: 'les élèves',
		noyau: 'élèves',
		pluriel: true,
		infinitif: 'jouer',
		suite: 'dans la cour sont mes amis.',
	},
	{
		sorte: 'qui',
		sujet: 'le garçon',
		noyau: 'garçon',
		pluriel: false,
		infinitif: 'parler',
		suite: 'au maître est mon cousin.',
	},
	{
		sorte: 'qui',
		sujet: 'les fleurs',
		noyau: 'fleurs',
		pluriel: true,
		infinitif: 'pousser',
		suite: 'près du mur sont des tulipes.',
	},
	{
		sorte: 'qui',
		sujet: 'la dame',
		noyau: 'dame',
		pluriel: false,
		infinitif: 'garder',
		suite: 'les enfants est très gentille.',
	},
	{
		sorte: 'qui',
		sujet: 'les oiseaux',
		noyau: 'oiseaux',
		pluriel: true,
		infinitif: 'chanter',
		suite: 'sur le toit sont des merles.',
	},
	{
		sorte: 'qui',
		sujet: 'le cheval',
		noyau: 'cheval',
		pluriel: false,
		infinitif: 'galoper',
		suite: 'dans le pré est à mon oncle.',
	},
	{
		sorte: 'qui',
		sujet: 'les enfants',
		noyau: 'enfants',
		pluriel: true,
		infinitif: 'courir',
		suite: 'le plus vite sont mes voisins.',
	},
	{
		sorte: 'qui',
		sujet: 'la fillette',
		noyau: 'fillette',
		pluriel: false,
		infinitif: 'rire',
		suite: 'avec Léa est ma sœur.',
	},
];

/** Part des sujets « qui » dans un tirage isolé : sous le plafond d'un sur cinq. */
export const PART_QUI = 0.15;
/** Part du futur (environ un item sur cinq, lecture du critère 8 sur l'issue). */
export const PART_FUTUR = 0.2;

const QUI = PHRASES_ACCORD_CM1.filter((p) => p.sorte === 'qui');
const AUTRES = PHRASES_ACCORD_CM1.filter((p) => p.sorte !== 'qui');

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const nombre = (p: PhraseAccord): string => (p.pluriel ? 'au pluriel' : 'au singulier');

/** La phrase affichée, trou `@` à la place du verbe et infinitif entre parenthèses. */
export function phraseAccordCm1(p: PhraseAccord): string {
	const sujet = p.debut ? `${p.debut} ${p.sujet}` : cap(p.sujet);
	const relatif = p.sorte === 'qui' ? ' qui' : '';
	return `${cap(sujet)}${relatif} @ (${p.infinitif}) ${p.suite}`;
}

/* Correction : dit qui commande l'accord, et pourquoi le leurre ne le commande pas. */
function explication(p: PhraseAccord, rep: string): string {
	if (p.sorte === 'qui')
		return `Le mot « qui » remplace « ${p.sujet} », ${nombre(p)} : le verbe s'écrit « ${rep} ».`;
	if (p.sorte === 'coordination')
		return `Le sujet est « ${p.sujet} » : deux noms reliés par « et », donc un sujet au pluriel. Le verbe s'écrit « ${rep} ».`;
	// « Attention : » évite d'ouvrir une phrase sur une minuscule entre guillemets.
	const leurre = p.leurre ? ` Attention : « ${p.leurre} » n'est pas le sujet.` : '';
	if (p.sorte === 'avant')
		return `Le sujet est « ${p.sujet} », ${nombre(p)} : le verbe s'écrit « ${rep} ».${leurre}`;
	return `Le sujet est « ${p.sujet} ». Son nom noyau, « ${p.noyau} », est ${nombre(p)} : le verbe s'écrit « ${rep} ».${leurre}`;
}

export const CONSIGNE_ACCORD_CM1 =
	'Trouve le sujet, puis choisis la forme du verbe qui va avec lui.';

/** L'exercice d'une phrase à un temps donné. Exporté pour les tests. */
export function exercicePhraseAccord(p: PhraseAccord, temps: Temps): Exercise {
	const formes = paradigme(p.infinitif)[temps];
	const rep = formes[p.pluriel ? ILS : IL];
	const autreNombre = formes[p.pluriel ? IL : ILS];
	// Homophone de la bonne forme, à une autre personne du même temps : « tu » partout,
	// sauf au futur pluriel où seul « nous » sonne comme « ils » (joueront / jouerons).
	const homophone = formes[temps === 'futur' && p.pluriel ? NOUS : TU];
	return {
		type: 'qcm',
		question: phraseAccordCm1(p),
		answer: rep,
		choices: sample([rep, autreNombre, homophone], 3),
		explication: explication(p, rep),
		consigne: CONSIGNE_ACCORD_CM1,
		// Texte lu : la consigne et l'infinitif, jamais la phrase (l'oral ne dit pas
		// l'accord) ni le sujet (critère 5).
		parle: `${CONSIGNE_ACCORD_CM1} Le verbe est ${p.infinitif}.`,
	};
}

const presentOuImparfait = (): Temps => (randFloat() < 0.5 ? 'present' : 'imparfait');

/* Temps d'un tirage isolé : futur une fois sur cinq, présent et imparfait à parts égales.
   JAMAIS de futur pour un sujet « qui » (relecture #755) : la principale de ces phrases est
   au présent (« … sont mes amis »), et une relative au futur devant elle sonne faux. */
function tempsAuHasard(p: PhraseAccord): Temps {
	if (p.sorte !== 'qui' && randFloat() < PART_FUTUR) return 'futur';
	return presentOuImparfait();
}

/** Tirage isolé (fiche, révision, sprint, bilan) : un sujet « qui » avec la probabilité
    `PART_QUI`, un futur avec la probabilité `PART_FUTUR`. */
export function exerciceAccordCm1(): Exercise {
	const p = randFloat() < PART_QUI ? choice(QUI) : choice(AUTRES);
	return exercicePhraseAccord(p, tempsAuHasard(p));
}

/** Série entière (critère 7 lu par série) : au plus ⌊count / 5⌋ sujets « qui » (au moins
    un dès cinq items), environ un futur sur cinq porté par les seules phrases SANS « qui »,
    aucune phrase répétée, ordre mélangé. */
export function sessionAccordCm1(count: number): Exercise[] {
	const nbQui = Math.min(Math.floor(count / 5), QUI.length);
	const qui = sample(QUI, nbQui);
	// `autres` est déjà tiré au hasard : ses premières phrases portent le futur.
	const autres = sample(AUTRES, Math.min(count - nbQui, AUTRES.length));
	const nbFutur = Math.min(Math.round((qui.length + autres.length) * PART_FUTUR), autres.length);
	const exercices = [
		...qui.map((p) => exercicePhraseAccord(p, presentOuImparfait())),
		...autres.map((p, i) => exercicePhraseAccord(p, i < nbFutur ? 'futur' : presentOuImparfait())),
	];
	return sample(exercices, exercices.length);
}
