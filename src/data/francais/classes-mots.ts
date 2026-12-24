/* ============================================================
   Grammaire — classes de mots, articles, adverbes (#116).
   ------------------------------------------------------------
   QCM d'étiquetage, trois sous-types :
   - classe : « table » est un… ? → nom / verbe / adjectif ;
   - article : « ___ soleil » → le / la / les ;
   - adverbe : repérer l'adverbe dans une courte phrase.

   Étiquetage manuel d'une banque INTERNE à cette leçon (on n'étiquette
   PAS les listes personnalisables d'orthographe/conjugaison, pour ne pas
   alourdir la création de liste côté parent). Un builder unifie les trois
   types en items QCM { question, reponse, distracteurs, explication }.
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption } from '../../core/exercise';
import { avecConsigne, checkAnswer } from '../../core/exercise';
import { calibrated, consigneParNiveau } from '../../core/level-combinators';
import { choice, sample } from '../../core/utils';
import { etayageRedige, MODE_QCM_CHECK } from '../_shared';
import type { LessonInput } from '../_shared';
import { exerciceAdverbeCm1 } from './adverbes-cm1';

type Classe = 'nom' | 'verbe' | 'adjectif';
type Article = 'le' | 'la' | 'les';

export interface ItemClasse {
	mot: string;
	classe: Classe;
}
export interface ItemArticle {
	mot: string;
	article: Article;
}
export interface ItemAdverbe {
	phrase: string;
	adverbe: string;
	distracteurs: [string, string]; // deux mots de la phrase (non adverbes)
}

export const CLASSES: ItemClasse[] = [
	{ mot: 'table', classe: 'nom' },
	{ mot: 'chat', classe: 'nom' },
	{ mot: 'maison', classe: 'nom' },
	{ mot: 'voiture', classe: 'nom' },
	{ mot: 'fleur', classe: 'nom' },
	{ mot: 'manger', classe: 'verbe' },
	{ mot: 'courir', classe: 'verbe' },
	{ mot: 'dormir', classe: 'verbe' },
	{ mot: 'chanter', classe: 'verbe' },
	{ mot: 'lire', classe: 'verbe' },
	{ mot: 'content', classe: 'adjectif' },
	{ mot: 'grand', classe: 'adjectif' },
	{ mot: 'joli', classe: 'adjectif' },
	{ mot: 'petit', classe: 'adjectif' },
	{ mot: 'rapide', classe: 'adjectif' },
	// ----- Ajouts #285 (variété anti-répétition) : mots CE2 sans ambiguïté de classe. -----
	{ mot: 'ballon', classe: 'nom' },
	{ mot: 'jardin', classe: 'nom' },
	{ mot: 'oiseau', classe: 'nom' },
	{ mot: 'gâteau', classe: 'nom' },
	{ mot: 'sauter', classe: 'verbe' },
	{ mot: 'jouer', classe: 'verbe' },
	{ mot: 'écrire', classe: 'verbe' },
	{ mot: 'gentil', classe: 'adjectif' },
	{ mot: 'lourd', classe: 'adjectif' },
	{ mot: 'méchant', classe: 'adjectif' },
];

export const ARTICLES: ItemArticle[] = [
	{ mot: 'soleil', article: 'le' },
	{ mot: 'chien', article: 'le' },
	{ mot: 'livre', article: 'le' },
	{ mot: 'ballon', article: 'le' },
	{ mot: 'lune', article: 'la' },
	{ mot: 'table', article: 'la' },
	{ mot: 'voiture', article: 'la' },
	{ mot: 'fleur', article: 'la' },
	{ mot: 'enfants', article: 'les' },
	{ mot: 'chats', article: 'les' },
	{ mot: 'livres', article: 'les' },
	{ mot: 'maisons', article: 'les' },
	// ----- Ajouts #285 : « le/la » jamais devant voyelle ni « h » (sinon élision « l' »). -----
	{ mot: 'gâteau', article: 'le' },
	{ mot: 'bureau', article: 'le' },
	{ mot: 'panier', article: 'le' },
	{ mot: 'vélo', article: 'le' },
	{ mot: 'jardin', article: 'le' },
	{ mot: 'montagne', article: 'la' },
	{ mot: 'banane', article: 'la' },
	{ mot: 'tortue', article: 'la' },
	{ mot: 'chaise', article: 'la' },
	{ mot: 'oiseaux', article: 'les' },
	{ mot: 'voitures', article: 'les' },
	{ mot: 'étoiles', article: 'les' },
	{ mot: 'ballons', article: 'les' },
];

export const ADVERBES: ItemAdverbe[] = [
	{ phrase: 'Le lapin court vite.', adverbe: 'vite', distracteurs: ['lapin', 'court'] },
	{ phrase: 'La fille chante bien.', adverbe: 'bien', distracteurs: ['fille', 'chante'] },
	{ phrase: 'Je mange souvent des fruits.', adverbe: 'souvent', distracteurs: ['fruits', 'mange'] },
	{ phrase: 'Le chien mange beaucoup.', adverbe: 'beaucoup', distracteurs: ['chien', 'mange'] },
	{
		phrase: 'Les vacances commencent demain.',
		adverbe: 'demain',
		distracteurs: ['vacances', 'commencent'],
	},
	{ phrase: 'Le bébé pleure trop.', adverbe: 'trop', distracteurs: ['bébé', 'pleure'] },
	{ phrase: 'Le sapin est très grand.', adverbe: 'très', distracteurs: ['sapin', 'grand'] },
	{
		phrase: "Le train arrive toujours à l'heure.",
		adverbe: 'toujours',
		distracteurs: ['train', 'arrive'],
	},
	{ phrase: 'Mon frère ne ment jamais.', adverbe: 'jamais', distracteurs: ['frère', 'ment'] },
	{
		phrase: 'La tortue avance lentement.',
		adverbe: 'lentement',
		distracteurs: ['tortue', 'avance'],
	},
	{ phrase: "L'élève écrit mal.", adverbe: 'mal', distracteurs: ['élève', 'écrit'] },
	{ phrase: 'Le bébé dort peu.', adverbe: 'peu', distracteurs: ['bébé', 'dort'] },
	// ----- Ajouts #285 : un SEUL adverbe par phrase (pas d'ambiguïté) ; distracteurs = mots de la phrase. -----
	{ phrase: 'Le chien attend dehors.', adverbe: 'dehors', distracteurs: ['chien', 'attend'] },
	{ phrase: 'Le bus arrive tard.', adverbe: 'tard', distracteurs: ['bus', 'arrive'] },
	{ phrase: 'Le coureur arrive enfin.', adverbe: 'enfin', distracteurs: ['coureur', 'arrive'] },
	{
		phrase: 'Tu ranges tes jouets maintenant.',
		adverbe: 'maintenant',
		distracteurs: ['ranges', 'jouets'],
	},
	{
		phrase: 'La maîtresse parle doucement.',
		adverbe: 'doucement',
		distracteurs: ['maîtresse', 'parle'],
	},
	{ phrase: 'Le chat dort encore.', adverbe: 'encore', distracteurs: ['chat', 'dort'] },
	{
		phrase: 'Les enfants jouent calmement.',
		adverbe: 'calmement',
		distracteurs: ['enfants', 'jouent'],
	},
	{ phrase: 'Tu peux poser ton sac ici.', adverbe: 'ici', distracteurs: ['poser', 'sac'] },
	{ phrase: 'Le train est arrivé tôt.', adverbe: 'tôt', distracteurs: ['train', 'arrivé'] },
	{ phrase: 'Le bébé crie fort.', adverbe: 'fort', distracteurs: ['bébé', 'crie'] },
	{ phrase: 'Le chien court loin.', adverbe: 'loin', distracteurs: ['chien', 'court'] },
	{
		phrase: 'On trouve des fleurs partout.',
		adverbe: 'partout',
		distracteurs: ['trouve', 'fleurs'],
	},
	{
		phrase: 'Le grand garçon répond gentiment.',
		adverbe: 'gentiment',
		distracteurs: ['garçon', 'répond'],
	},
];

/** Item QCM unifié. */
export interface ItemClasseQcm {
	type: 'classe' | 'article' | 'adverbe';
	question: string; // se termine par « @ » (emplacement du champ en repli texte)
	reponse: string;
	distracteurs: string[];
	explication: string;
	consigne?: string; // consigne d'action visible (#265) ; absente quand l'énoncé est déjà une question
	parle?: string; // texte lu si l'énoncé affiché est télégraphique (#42)
}

/* Définition du NOM : « une idée » est la 4e catégorie, indispensable (#436) — la banque
   contient des noms abstraits (« leçon », « date », « surprise »), qu'une définition
   limitée aux êtres et aux objets ferait passer pour des contre-exemples au moment même
   où l'appli fait autorité. Formulation IDENTIQUE à celle de la leçon « Clique sur les
   noms » (data/francais/grammaire-clic-mot.ts) : un enfant qui croise les deux leçons ne
   doit pas lire deux définitions différentes du nom. */
const ROLE_CLASSE: Record<Classe, string> = {
	nom: 'c’est une personne, un animal, une chose ou une idée',
	verbe: 'c’est une action',
	adjectif: 'il décrit, il dit comment est quelque chose',
};

const itemsClasse = (): ItemClasseQcm[] =>
	CLASSES.map((c) => ({
		type: 'classe' as const,
		question: `« ${c.mot} » est un… : @`,
		reponse: c.classe,
		distracteurs: (['nom', 'verbe', 'adjectif'] as Classe[]).filter((x) => x !== c.classe),
		explication: `« ${c.mot} » est un ${c.classe} : ${ROLE_CLASSE[c.classe]}.`,
		// Énoncé télégraphique « … est un… : @ » → consigne d'action visible (#265).
		consigne: 'Est-ce un nom, un verbe ou un adjectif ?',
		parle: `À quelle classe appartient le mot « ${c.mot} » : un nom, un verbe ou un adjectif ?`,
	}));

const itemsArticle = (): ItemClasseQcm[] =>
	ARTICLES.map((a) => ({
		type: 'article' as const,
		question: `@ ${a.mot}`,
		reponse: a.article,
		distracteurs: (['le', 'la', 'les'] as Article[]).filter((x) => x !== a.article),
		explication: `On dit « ${a.article} ${a.mot} ».`,
		// Énoncé télégraphique « @ mot » → consigne d'action visible (#265).
		consigne: 'Quel petit mot va devant : le, la ou les ?',
		parle: `Quel petit mot va devant « ${a.mot} » : le, la ou les ?`,
	}));

const itemsAdverbe = (): ItemClasseQcm[] =>
	ADVERBES.map((a) => ({
		type: 'adverbe' as const,
		question: `Quel est l'adverbe ? « ${a.phrase} » : @`,
		reponse: a.adverbe,
		distracteurs: [...a.distracteurs],
		explication: `« ${a.adverbe} » est un adverbe : il dit comment, quand ou combien.`,
	}));

export const ITEMS_CLASSES: ItemClasseQcm[] = [
	...itemsClasse(),
	...itemsArticle(),
	...itemsAdverbe(),
];

const MODE_QCM: ModeOption[] = [MODE_QCM_CHECK];

/* Tirage CE2 : la banque d'étiquetage (classe, article, adverbe), inchangée par #755. */
function exerciceClassesCe2(): Exercise {
	const it = choice(ITEMS_CLASSES);
	return {
		type: 'qcm',
		question: it.question,
		answer: it.reponse,
		choices: sample([it.reponse, ...it.distracteurs], 3),
		explication: it.explication,
		consigne: it.consigne, // visible si l'énoncé est télégraphique (#265) ; absente pour l'adverbe
		parle: it.parle,
	};
}

/* Générateur d'une classe (paramètre du combinateur `calibrated`, #225). Le CE2 garde son
   tirage, octet pour octet (critère 21 de #755) ; le CM1 ne travaille que les adverbes
   (data/francais/adverbes-cm1.ts) : repérage, nature d'un mot à double emploi,
   invariabilité. */
interface ClassesConfig {
	gen: () => Exercise;
}

function classesTypeDe(config: ClassesConfig): ExerciseType {
	return {
		modes: MODE_QCM,
		generate: () => config.gen(),
		check: (exercise, input) => checkAnswer(exercise, input),
	};
}

export function classesMotsType(): ExerciseType {
	return avecConsigne(
		calibrated<ClassesConfig>(
			{ ce2: { gen: exerciceClassesCe2 }, cm1: { gen: exerciceAdverbeCm1 } },
			classesTypeDe,
		),
		// #777, critère 4 : chaque consigne couvre les trois formes de question de sa classe.
		consigneParNiveau({
			ce2: "Indique la classe du mot, ou trouve l'article ou l'adverbe de la phrase.",
			cm1: "Trouve l'adverbe, la classe du mot ou le mot qui ne change jamais de forme.",
		}),
	);
}

/* ---------- Étayage de la notion (#490) ----------
   UNE leçon pour TROIS formes de question (classe, article, adverbe), tirées
   uniformément : le panneau doit donc couvrir les trois, à raison d'une étape chacune,
   sous une règle qui les réunit (« un mot a une classe, elle dit son rôle »). Le
   découper en trois panneaux supposerait trois leçons, ce que le catalogue ne dit pas.

   L'étape de l'article renvoie à l'oreille plutôt qu'à une règle : le genre d'un nom
   ne se déduit de rien, il se sait (ou s'entend). C'est la seule chose honnête à dire
   à un CE2 qui bute là-dessus. */
const ETAYAGE_CLASSES = etayageRedige(
	'À quelle classe appartient ce mot ?',
	'Chaque mot appartient à une classe, qui dit son rôle dans la phrase.',
	[
		"Le nom désigne une personne, un animal, une chose ou une idée. Le verbe dit une action. L'adjectif décrit.",
		"Pour l'article, dis le mot à voix haute avec le, la, puis les : celui qui sonne juste est le bon.",
		"L'adverbe dit comment, quand ou combien, et ne change jamais de forme.",
	],
);

/* Au CM1 (#755), la leçon ne porte plus que sur les adverbes : les trouver dans une phrase,
   les distinguer d'un adjectif de même forme (« fort », « bas »), et savoir qu'ils ne
   changent jamais de forme. Le panneau suit ces trois gestes, sans citer la banque. */
const ETAYAGE_ADVERBES_CM1 = etayageRedige(
	'Reconnaître un adverbe',
	"L'adverbe précise un verbe, un adjectif ou un autre adverbe, et il garde toujours la même forme.",
	[
		"Demande-toi si le mot dit comment, quand, où ou combien : c'est peut-être un adverbe.",
		"S'il décrit un nom, c'est un adjectif, même s'il ressemble à un adverbe.",
		"Mets la phrase au pluriel : l'adverbe, lui, ne prend pas de marque (elles attendent longtemps).",
	],
	'cm1',
);

export const CLASSES_LESSONS: LessonInput[] = [
	{
		id: 'fr-gram-classes',
		// Libellé par niveau (#436) : au CM1, la leçon ne porte que sur les adverbes (#755).
		// Le `label` de base reste vrai aux deux niveaux (contrat de `LessonDef.labelNiveau`).
		label: 'Classes de mots et adverbes',
		labelNiveau: { ce2: 'Classes de mots, articles, adverbes', cm1: 'Les adverbes' },
		motsCles: ['nom', 'verbe', 'adjectif', 'déterminant', 'le la les', 'invariable'],
		exerciseType: classesMotsType(),
		etayage: [ETAYAGE_CLASSES, ETAYAGE_ADVERBES_CM1],
	},
];
