/* ============================================================
   Orthographe grammaticale CM1 — participe passé avec « être », sujet À TROUVER (#755).
   ------------------------------------------------------------
   Banque CM1 de `fr-accords-participe-etre`. Au CE2, on transforme une phrase en
   affichant le NOUVEAU sujet en gras (« Il est parti. → **Elle** est @. »). Au CM1, la
   phrase est entière, son sujet n'est pas mis en évidence et il est souvent séparé de
   l'auxiliaire par un complément du nom (« Les filles de la classe sont @. »,
   critère 13, programme l.255).

   Sujets féminins, pluriels et féminins pluriels (critère 14), au genre LISIBLE dans la
   phrase : jamais de pronom (on, je, tu, nous, vous), ni de nom épicène sans indice (les
   élèves, les enfants, Camille), critère 25.

   VERBES (critère 25 et lecture de l'issue du 24/12/2026) : ceux de la banque CE2 qui ne
   prennent jamais « avoir » (aller, venir, revenir, partir, repartir, arriver, rester,
   tomber, retomber, naître). Écartés au CM1 : monter, descendre, rentrer, entrer, sortir,
   passer, retourner (double auxiliaire, l'enfant du CM1 les rencontre avec un COD),
   devenir (double accord avec l'attribut) et mourir (thème). Aucun verbe pronominal.

   Auxiliaire au PRÉSENT seulement : c'est le passé composé, temps du CM1. Le
   plus-que-parfait (« étaient parties ») est un attendu du CM2.

   DISTRACTEURS (critère 14), tous de VRAIES formes du même verbe :
   - l'accord avec le MAUVAIS MOT, le complément du nom (« partie » pour « Les filles de la
     classe sont @ ») ;
   - la forme amputée de sa dernière marque : le -e sans le -s (« partie » pour
     « parties »), ou le pluriel sans son -s ;
   - l'INFINITIF en -er, pour les seuls verbes en -er (« arriver » pour « arrivé ») : la
     confusion -é / -er est une confusion d'oreille, elle n'existe pas pour « partir ».
   Les formes en -é, -i, -u sont homophones : l'oreille ne tranche jamais (critère 22).
   ============================================================ */
import type { ChoiceView, Exercise } from '../../core/exercise';
import { choice, sample } from '../../core/utils';
import { surligner } from '../../core/surlignage';
import type { Forme, VerbeEtre } from './participe-passe-etre';

/** Une phrase de la banque CM1 : le verbe est fixe, le participe se lit au trou `@`. */
export interface PhraseParticipe {
	/** Groupe sujet tel qu'il s'écrit dans la phrase, en minuscule (sauf nom propre). */
	sujet: string;
	/** Genre et nombre du sujet : ceux du participe attendu. */
	forme: Forme;
	infinitif: string;
	/** Ce qui suit le participe, ponctuation finale comprise. */
	suite: string;
	/** Auxiliaire, s'il n'est pas « est » ou « sont » nu (« ne sont pas encore »). */
	auxiliaire?: string;
	/** Complément du nom qui tend le piège du MAUVAIS MOT : son texte (cité par la
	    correction) et son genre et nombre (forme du distracteur). */
	leurre?: { texte: string; forme: Forme };
	/** Précision de la correction pour un sujet coordonné (« un garçon et une fille »). */
	precision?: string;
}

/* Données CM1 (#755). */
export const PHRASES_PARTICIPE_CM1: PhraseParticipe[] = [
	// ----- Féminin pluriel -----
	{
		sujet: 'les filles de la classe',
		forme: 'fp',
		infinitif: 'partir',
		suite: 'en voyage scolaire.',
		leurre: { texte: 'la classe', forme: 'fs' },
	},
	{
		sujet: 'les cousines de Paul',
		forme: 'fp',
		infinitif: 'arriver',
		suite: 'hier soir.',
		leurre: { texte: 'Paul', forme: 'ms' },
	},
	{
		sujet: 'les feuilles du cerisier',
		forme: 'fp',
		infinitif: 'tomber',
		suite: '.',
		leurre: { texte: 'le cerisier', forme: 'ms' },
	},
	{
		sujet: 'les poules du voisin',
		forme: 'fp',
		infinitif: 'rester',
		suite: "dans l'enclos.",
		leurre: { texte: 'le voisin', forme: 'ms' },
	},
	{
		sujet: 'Julie et sa mère',
		forme: 'fp',
		infinitif: 'aller',
		suite: 'au marché.',
		precision: 'deux noms féminins reliés par « et »',
	},
	{
		sujet: 'les sœurs de mon ami',
		forme: 'fp',
		infinitif: 'venir',
		suite: 'à la fête.',
		leurre: { texte: 'mon ami', forme: 'ms' },
	},
	{
		sujet: "les pommes de l'arbre",
		forme: 'fp',
		infinitif: 'tomber',
		suite: "dans l'herbe.",
		leurre: { texte: "l'arbre", forme: 'ms' },
	},
	{
		sujet: 'les tantes de Lucas',
		forme: 'fp',
		infinitif: 'repartir',
		suite: 'en train.',
		leurre: { texte: 'Lucas', forme: 'ms' },
	},
	{
		sujet: 'les joueuses du club',
		forme: 'fp',
		infinitif: 'revenir',
		suite: 'au stade.',
		leurre: { texte: 'le club', forme: 'ms' },
	},
	{
		sujet: 'les chattes de la ferme',
		forme: 'fp',
		infinitif: 'naître',
		suite: 'au printemps.',
		leurre: { texte: 'la ferme', forme: 'fs' },
	},
	{
		sujet: 'les invitées de Léa',
		forme: 'fp',
		infinitif: 'arriver',
		auxiliaire: 'ne sont pas encore',
		suite: '.',
		leurre: { texte: 'Léa', forme: 'fs' },
	},
	{
		sujet: "les danseuses de l'opéra",
		forme: 'fp',
		infinitif: 'venir',
		suite: 'saluer le public.',
		leurre: { texte: "l'opéra", forme: 'ms' },
	},
	{
		sujet: 'les filles du boulanger',
		forme: 'fp',
		infinitif: 'rester',
		suite: 'à la boutique.',
		leurre: { texte: 'le boulanger', forme: 'ms' },
	},
	// ----- Féminin singulier -----
	{
		sujet: 'la sœur de mes voisins',
		forme: 'fs',
		infinitif: 'partir',
		suite: 'en vacances.',
		leurre: { texte: 'mes voisins', forme: 'mp' },
	},
	{
		sujet: 'la maman des jumeaux',
		forme: 'fs',
		infinitif: 'arriver',
		suite: "à l'école.",
		leurre: { texte: 'les jumeaux', forme: 'mp' },
	},
	{
		sujet: 'la reine des abeilles',
		forme: 'fs',
		infinitif: 'rester',
		suite: 'dans la ruche.',
		leurre: { texte: 'les abeilles', forme: 'fp' },
	},
	{
		sujet: 'la fille des voisins',
		forme: 'fs',
		infinitif: 'venir',
		suite: 'chercher du pain frais.',
		leurre: { texte: 'les voisins', forme: 'mp' },
	},
	{
		sujet: 'la plus grosse pomme du pommier',
		forme: 'fs',
		infinitif: 'tomber',
		suite: 'sur la pelouse.',
		leurre: { texte: 'le pommier', forme: 'ms' },
	},
	{
		sujet: "l'amie de mes cousins",
		forme: 'fs',
		infinitif: 'revenir',
		suite: 'de Paris.',
		leurre: { texte: 'mes cousins', forme: 'mp' },
	},
	{
		sujet: 'la tortue des enfants',
		forme: 'fs',
		infinitif: 'retomber',
		suite: 'sur le dos.',
		leurre: { texte: 'les enfants', forme: 'mp' },
	},
	{
		sujet: 'la petite-fille de mes voisins',
		forme: 'fs',
		infinitif: 'naître',
		suite: 'en mai.',
		leurre: { texte: 'mes voisins', forme: 'mp' },
	},
	{
		sujet: 'la voisine de mes grands-parents',
		forme: 'fs',
		infinitif: 'aller',
		suite: 'à la mer.',
		leurre: { texte: 'mes grands-parents', forme: 'mp' },
	},
	{
		sujet: 'la tante de mes amis',
		forme: 'fs',
		infinitif: 'partir',
		suite: 'à la montagne.',
		leurre: { texte: 'mes amis', forme: 'mp' },
	},
	{
		sujet: 'la jument du fermier',
		forme: 'fs',
		infinitif: 'rester',
		suite: "à l'écurie.",
		leurre: { texte: 'le fermier', forme: 'ms' },
	},
	{
		sujet: 'la lettre de mes cousins',
		forme: 'fs',
		infinitif: 'arriver',
		suite: 'ce matin.',
		leurre: { texte: 'mes cousins', forme: 'mp' },
	},
	{
		sujet: 'la grand-mère des jumeaux',
		forme: 'fs',
		infinitif: 'venir',
		suite: 'à la kermesse.',
		leurre: { texte: 'les jumeaux', forme: 'mp' },
	},
	// ----- Masculin pluriel -----
	{
		sujet: 'les cousins de Julie',
		forme: 'mp',
		infinitif: 'arriver',
		suite: 'ce matin.',
		leurre: { texte: 'Julie', forme: 'fs' },
	},
	{
		sujet: 'les frères de ma copine',
		forme: 'mp',
		infinitif: 'aller',
		suite: 'à la piscine.',
		leurre: { texte: 'ma copine', forme: 'fs' },
	},
	{
		sujet: 'Hugo et Léa',
		forme: 'mp',
		infinitif: 'partir',
		suite: 'au cinéma.',
		precision: 'un garçon et une fille',
	},
	{
		sujet: 'les chiens de la voisine',
		forme: 'mp',
		infinitif: 'rester',
		suite: 'dans le jardin.',
		leurre: { texte: 'la voisine', forme: 'fs' },
	},
	{
		sujet: "les marrons de l'allée",
		forme: 'mp',
		infinitif: 'tomber',
		suite: 'par terre.',
		leurre: { texte: "l'allée", forme: 'fs' },
	},
	{
		sujet: 'les oncles de Sophie',
		forme: 'mp',
		infinitif: 'venir',
		suite: 'en voiture.',
		leurre: { texte: 'Sophie', forme: 'fs' },
	},
	{
		sujet: 'les poussins de la poule rousse',
		forme: 'mp',
		infinitif: 'naître',
		suite: 'ce matin.',
		leurre: { texte: 'la poule rousse', forme: 'fs' },
	},
	{
		sujet: 'les amis de ma sœur',
		forme: 'mp',
		infinitif: 'repartir',
		suite: 'après le dîner.',
		leurre: { texte: 'ma sœur', forme: 'fs' },
	},
	{
		sujet: 'Paul et son père',
		forme: 'mp',
		infinitif: 'revenir',
		suite: 'de la pêche.',
		precision: 'deux noms masculins reliés par « et »',
	},
	{
		sujet: 'les garçons de la classe',
		forme: 'mp',
		infinitif: 'aller',
		suite: 'au gymnase.',
		leurre: { texte: 'la classe', forme: 'fs' },
	},
	{
		sujet: 'les chatons de la voisine',
		forme: 'mp',
		infinitif: 'naître',
		suite: 'sous le lit.',
		leurre: { texte: 'la voisine', forme: 'fs' },
	},
	{
		sujet: 'les pompiers de la caserne',
		forme: 'mp',
		infinitif: 'revenir',
		suite: 'au petit matin.',
		leurre: { texte: 'la caserne', forme: 'fs' },
	},
	{
		sujet: 'les ballons des fillettes',
		forme: 'mp',
		infinitif: 'retomber',
		suite: 'dans la cour.',
		leurre: { texte: 'les fillettes', forme: 'fp' },
	},
	// ----- Masculin singulier -----
	{
		sujet: 'le frère de mes copines',
		forme: 'ms',
		infinitif: 'arriver',
		suite: 'en retard.',
		leurre: { texte: 'mes copines', forme: 'fp' },
	},
	{
		sujet: 'le neveu des voisines',
		forme: 'ms',
		infinitif: 'partir',
		suite: 'en colonie.',
		leurre: { texte: 'les voisines', forme: 'fp' },
	},
	{
		sujet: 'le chat de ma tante',
		forme: 'ms',
		infinitif: 'tomber',
		suite: 'du mur.',
		leurre: { texte: 'ma tante', forme: 'fs' },
	},
	{
		sujet: 'le chef des pompiers',
		forme: 'ms',
		infinitif: 'venir',
		suite: "à l'école.",
		leurre: { texte: 'les pompiers', forme: 'mp' },
	},
	{
		sujet: 'le bébé de ma cousine',
		forme: 'ms',
		infinitif: 'naître',
		suite: 'cette nuit.',
		leurre: { texte: 'ma cousine', forme: 'fs' },
	},
	{
		sujet: 'le parrain de mes sœurs',
		forme: 'ms',
		infinitif: 'repartir',
		suite: 'en Bretagne.',
		leurre: { texte: 'mes sœurs', forme: 'fp' },
	},
	{
		sujet: 'le petit frère des voisines',
		forme: 'ms',
		infinitif: 'tomber',
		suite: 'de vélo.',
		leurre: { texte: 'les voisines', forme: 'fp' },
	},
	{
		sujet: 'le cousin de mes amies',
		forme: 'ms',
		infinitif: 'aller',
		suite: 'au zoo.',
		leurre: { texte: 'mes amies', forme: 'fp' },
	},
	{
		sujet: 'le facteur de notre rue',
		forme: 'ms',
		infinitif: 'arriver',
		suite: 'à midi.',
		leurre: { texte: 'notre rue', forme: 'fs' },
	},
	{
		sujet: 'le poulain de la jument grise',
		forme: 'ms',
		infinitif: 'naître',
		suite: 'dans la prairie.',
		leurre: { texte: 'la jument grise', forme: 'fs' },
	},
	{
		sujet: 'le gardien des chèvres',
		forme: 'ms',
		infinitif: 'rester',
		suite: 'dans la montagne.',
		leurre: { texte: 'les chèvres', forme: 'fp' },
	},
];

/* Forme amputée de sa DERNIÈRE marque : le -e sans le -s (fp → fs), le pluriel sans son
   -s (mp → ms), le féminin sans son -e (fs → ms). Le masculin singulier n'en a pas. */
const AMPUTEE: Partial<Record<Forme, Forme>> = { fp: 'fs', mp: 'ms', fs: 'ms' };
/* Ordre de complément si les pièges ne donnent pas trois propositions. */
const ORDRE_COMPLEMENT: Forme[] = ['mp', 'fs', 'fp', 'ms'];
const TEXTE_FORME: Record<Forme, string> = {
	ms: "au masculin singulier : on n'ajoute rien",
	fs: 'au féminin singulier : on ajoute un -e',
	mp: 'au masculin pluriel : on ajoute un -s',
	fp: 'au féminin pluriel : on ajoute un -e et un -s',
};

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Auxiliaire de la phrase : « est » au singulier, « sont » au pluriel, sauf mention. */
const auxiliaireDe = (p: PhraseParticipe): string =>
	p.auxiliaire ?? (p.forme === 'ms' || p.forme === 'fs' ? 'est' : 'sont');

/** La phrase affichée, trou `@` à la place du participe. */
export function phraseParticipeCm1(p: PhraseParticipe): string {
	const suite = p.suite === '.' ? '.' : ` ${p.suite}`;
	return `${cap(p.sujet)} ${auxiliaireDe(p)} @${suite}`;
}

interface Proposition {
	valeur: string;
	vue: ChoiceView;
}

/* Une proposition : radical + terminaison SURLIGNÉE (#200), comme au CE2. */
const proposition = (v: VerbeEtre, terminaison: string): Proposition => ({
	valeur: v.base + terminaison,
	vue: {
		html: surligner([
			[v.base, false],
			[terminaison, true],
		]),
		label: v.base + terminaison,
	},
});

/* Les propositions d'une phrase : la bonne, puis les pièges visés (mauvais mot, marque
   amputée, infinitif en -er), complétées par d'autres formes jusqu'à trois. */
function propositions(p: PhraseParticipe, v: VerbeEtre): Proposition[] {
	const out: Proposition[] = [];
	const ajouter = (x: Proposition): void => {
		if (!out.some((o) => o.valeur === x.valeur)) out.push(x);
	};
	ajouter(proposition(v, v.terminaisons[p.forme]));
	if (p.leurre) ajouter(proposition(v, v.terminaisons[p.leurre.forme]));
	const amputee = AMPUTEE[p.forme];
	if (amputee) ajouter(proposition(v, v.terminaisons[amputee]));
	if (v.infinitif === `${v.base}er`) ajouter(proposition(v, 'er'));
	for (const f of ORDRE_COMPLEMENT) if (out.length < 3) ajouter(proposition(v, v.terminaisons[f]));
	return out;
}

function explication(p: PhraseParticipe, rep: string): string {
	const sujet = p.precision ? `« ${p.sujet} », ${p.precision}` : `« ${p.sujet} »`;
	// « Attention : » évite d'ouvrir une phrase sur une minuscule entre guillemets.
	const leurre = p.leurre ? ` Attention : « ${p.leurre.texte} » n'est pas le sujet.` : '';
	return `Avec « être », le participe passé s'accorde avec le sujet. Le sujet est ${sujet}, ${TEXTE_FORME[p.forme]} → « ${rep} ».${leurre}`;
}

/** L'exercice d'une phrase. Exporté pour les tests. */
export function exercicePhraseParticipe(p: PhraseParticipe, verbes: VerbeEtre[]): Exercise {
	const v = verbes.find((x) => x.infinitif === p.infinitif);
	if (!v) throw new Error(`verbe absent de la banque du participe : ${p.infinitif}`);
	const rep = v.base + v.terminaisons[p.forme];
	const props = propositions(p, v);
	const melange = sample(props, props.length);
	return {
		type: 'qcm',
		question: phraseParticipeCm1(p),
		answer: rep,
		choices: melange.map((o) => o.valeur),
		choicesView: melange.map((o) => o.vue),
		choicesEmpilees: true,
		explication: explication(p, rep),
		consigne: 'Choisis la bonne fin du mot.',
		// PAS de TTS, comme au CE2 : les formes sont homophones.
		parle: '',
	};
}

/** Tirage CM1 : une phrase de la banque. */
export function exerciceParticipeCm1(verbes: VerbeEtre[]): Exercise {
	return exercicePhraseParticipe(choice(PHRASES_PARTICIPE_CM1), verbes);
}
