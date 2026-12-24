/* ============================================================
   Vocabulaire CM1 — les mots à plusieurs sens (#755, programme l.155-156).
   ------------------------------------------------------------
   « Découvrir la polysémie de certains mots dans différents contextes » (critère 19) :
   une phrase où le mot est en **gras**, et ses définitions courtes ; l'enfant choisit
   celle que la phrase retient. Mêmes contraintes dures que les homonymes (#254) :
   - toutes les options sont de VRAIS sens du mot, jamais une définition inventée ;
   - le contexte n'en laisse qu'un possible (critère 20) ;
   - le mot n'apparaît qu'UNE fois dans sa phrase (critère 27) ;
   - une définition tient en dix mots au plus et ne reprend aucun mot plein de la phrase
     qui pointerait vers un AUTRE sens (le piège serait injuste) ;
   - aucune phrase ne contient de guillemets : elle est elle-même citée « … ».

   MOTS : aucun de ceux de « Les homonymes » (fr-vocab-homonymes-cm1 : glace, carte,
   pièce, note, souris, feuille, bureau, règle, avocat, mine, addition, argent, batterie,
   vol, cours), pour que les deux leçons CM1 ne se répondent pas item pour item. D'où
   l'absence de « feuille », pourtant cité par l'issue.

   CONSIGNE (critère 27) : elle demande le SENS du mot ; elle ne prétend pas évaluer son
   emploi, qu'un QCM ne peut pas corriger.

   TTS : comme pour les homonymes, la prononciation ne dépend pas du sens, donc la phrase
   peut être lue. Le `parle` la lit « à plat » (le gras est invisible à l'oral, et ses
   marqueurs ne doivent pas être lus), puis NOMME le mot dont on cherche le sens.

   SÉRIE : `generateSession` tire des mots DIFFÉRENTS, et en fait revenir un sur quatre (plus
   au-delà de la taille de la banque) dans une seconde phrase, pour que la série montre le
   même mot dans deux contextes. Les deux phrases ne se suivent jamais (relecture #755 :
   la seconde se lirait sur la première), et elles sont tirées parmi TOUTES les phrases
   du mot, sens compris : imposer deux sens différents ferait trouver la seconde réponse
   par élimination (un mot à deux sens n'en laisse qu'un).
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import { choice, sample } from '../../core/utils';
import { etayageRedige, MODE_QCM_CHECK } from '../_shared';
import type { LessonInput } from '../_shared';

export interface SensPolysemie {
	/** Définition courte : texte du choix et réponse (au plus dix mots). */
	definition: string;
	/** Deux phrases où le mot, en `**gras**`, a ce sens-là. */
	phrases: [string, string];
}

export interface MotPolysemie {
	mot: string;
	/** Deux ou trois sens réels. */
	sens: SensPolysemie[];
}

const s = (definition: string, a: string, b: string): SensPolysemie => ({
	definition,
	phrases: [a, b],
});

/* Données CM1 (#755) : 22 mots, 50 sens, 100 phrases. */
export const MOTS_POLYSEMIE: MotPolysemie[] = [
	{
		mot: 'lettre',
		sens: [
			s(
				"signe de l'alphabet",
				'Mon prénom commence par la **lettre** M.',
				'Il manque une **lettre** à la fin de ton prénom.',
			),
			s(
				'message écrit envoyé par la poste',
				"Le facteur m'apporte une **lettre** de ma cousine.",
				"J'ai collé un timbre sur ma **lettre**.",
			),
		],
	},
	{
		mot: 'aiguille',
		sens: [
			s(
				'petite tige pointue pour coudre',
				"Grand-mère passe le fil dans le trou de l'**aiguille**.",
				'Mamie range son **aiguille** et son fil dans la boîte à couture.',
			),
			s(
				"flèche qui indique l'heure ou les minutes",
				"Sur l'horloge de la gare, la grande **aiguille** est sur le trois.",
				'Regarde les **aiguilles** de ta montre : il est midi.',
			),
			s(
				'feuille fine et pointue de certains arbres',
				"Le sol de la forêt de pins est couvert d'**aiguilles**.",
				"Une **aiguille** de sapin s'est accrochée à mon pull.",
			),
		],
	},
	{
		mot: 'clé',
		sens: [
			s(
				'objet qui ouvre une serrure',
				'Papa cherche la **clé** de la maison dans son sac.',
				"J'ai perdu la **clé** de mon cadenas.",
			),
			s(
				'outil pour serrer ou desserrer les écrous',
				'Le mécanicien démonte la roue avec une **clé**.',
				'Le plombier répare le tuyau avec une grosse **clé**.',
			),
		],
	},
	{
		mot: 'tableau',
		sens: [
			s(
				"grand panneau mural où l'on note à la craie",
				'La maîtresse écrit la date au **tableau**.',
				'Efface le **tableau** avant la récréation.',
			),
			s(
				'peinture encadrée',
				'Au musée, nous admirons un **tableau** très ancien.',
				'Ce **tableau** est accroché dans le salon de mamie.',
			),
			s(
				'grille de lignes et de colonnes',
				'Dans ce **tableau**, on lit la température de chaque mois.',
				'Remplis le **tableau** de ton cahier, case par case.',
			),
		],
	},
	{
		mot: 'bois',
		sens: [
			s(
				'matière dure qui vient des arbres',
				'Papi fabrique une cabane en **bois**.',
				'Cette table en **bois** est très lourde.',
			),
			s(
				'petite forêt',
				"Nous nous promenons dans le **bois** derrière l'école.",
				'Le loup se cache au fond du **bois**.',
			),
		],
	},
	{
		mot: 'radio',
		sens: [
			s(
				'appareil pour écouter des émissions',
				'Papa allume la **radio** dans la voiture.',
				"J'entends ma chanson préférée à la **radio**.",
			),
			s(
				"photo de l'intérieur du corps",
				'Le médecin regarde la **radio** de mon bras cassé.',
				"On m'a fait une **radio** des dents chez le dentiste.",
			),
		],
	},
	{
		mot: 'opération',
		sens: [
			s(
				'calcul à faire avec des nombres',
				'Pose cette **opération** sur ton cahier.',
				'Ton **opération** est fausse, refais-la.',
			),
			s(
				'soin fait par un chirurgien pour réparer le corps',
				'Après son **opération** du genou, Tom marche avec des béquilles.',
				"Mamie se repose à l'hôpital après son **opération**.",
			),
		],
	},
	{
		mot: 'pile',
		sens: [
			s(
				"petit objet qui fournit de l'électricité",
				'La télécommande ne marche plus : il faut changer la **pile**.',
				'Ma lampe de poche fonctionne avec une **pile**.',
			),
			s(
				"tas d'objets posés les uns sur les autres",
				'Une **pile** de livres attend sur le bureau.',
				'Range les assiettes en **pile** dans le placard.',
			),
		],
	},
	{
		mot: 'plateau',
		sens: [
			s(
				'support plat pour transporter un repas ou des boissons',
				'Le serveur apporte les cafés sur un **plateau**.',
				'Je porte mon **plateau** à la cantine.',
			),
			s(
				'terrain plat et en hauteur',
				'Le village est construit sur un **plateau** au-dessus de la vallée.',
				'Du haut du **plateau**, on voit toute la plaine.',
			),
			s(
				"planche d'un jeu de société",
				'Avant de lancer le dé, place ton pion sur le **plateau**.',
				"Sur le **plateau** d'échecs, les pions sont bien rangés.",
			),
		],
	},
	{
		mot: 'station',
		sens: [
			s(
				'arrêt pour monter dans un train ou un bus',
				'Nous descendons à la prochaine **station** de métro.',
				'Le tramway ouvre ses portes à chaque **station**.',
			),
			s(
				'ville de vacances à la mer ou au ski',
				'Cet hiver, nous partons skier dans une **station** des Alpes.',
				"L'été, cette petite **station** au bord de l'océan est pleine de touristes.",
			),
		],
	},
	{
		mot: 'puce',
		sens: [
			s(
				'petit insecte qui saute',
				'Le chien se gratte : il a une **puce**.',
				'Cette **puce** a piqué mon chien.',
			),
			s(
				'minuscule circuit électronique qui contient des informations',
				'La **puce** du téléphone garde tes contacts en mémoire.',
				'Ma carte de cantine a une **puce** dorée.',
			),
		],
	},
	{
		mot: 'chaîne',
		sens: [
			s(
				"suite d'anneaux en métal",
				'Le vélo est attaché au poteau avec une **chaîne**.',
				'La **chaîne** de mon vélo a sauté.',
			),
			s(
				"ensemble d'émissions de télévision",
				'Change de **chaîne**, ce dessin animé est fini.',
				'Cette **chaîne** passe des documentaires sur les animaux.',
			),
			s(
				'longue suite de montagnes',
				"La **chaîne** des Pyrénées sépare la France de l'Espagne.",
				'On aperçoit au loin toute la **chaîne** des Alpes.',
			),
		],
	},
	{
		mot: 'col',
		sens: [
			s(
				"partie d'un vêtement autour du cou",
				'Le **col** de ma chemise est trop serré.',
				'Remonte le **col** de ton manteau, il fait froid.',
			),
			s(
				'passage entre deux montagnes',
				'Les cyclistes grimpent le **col** sous le soleil.',
				'La route du **col** est fermée à cause de la neige.',
			),
		],
	},
	{
		mot: 'phare',
		sens: [
			s(
				'tour qui guide les bateaux la nuit',
				'Le gardien du **phare** surveille la mer.',
				'Au bord de la falaise se dresse un grand **phare** blanc et rouge.',
			),
			s(
				"lampe à l'avant d'un véhicule",
				'Dans le tunnel, le conducteur allume ses **phares**.',
				'Le **phare** de la moto de papa est cassé.',
			),
		],
	},
	{
		mot: 'raquette',
		sens: [
			s(
				'objet pour renvoyer une balle ou un volant',
				'Au tennis, Lina frappe fort avec sa **raquette**.',
				'La **raquette** de ping-pong est recouverte de caoutchouc.',
			),
			s(
				'grande semelle pour marcher sur la neige',
				'Pour traverser le champ tout blanc, Paul chausse ses **raquettes**.',
				"Avec des **raquettes** aux pieds, on avance sans s'enfoncer.",
			),
		],
	},
	{
		mot: 'prise',
		sens: [
			s(
				'petit boîtier au mur qui donne le courant',
				'Branche le chargeur sur la **prise** près du lit.',
				'Ne mets jamais les doigts dans une **prise**.',
			),
			s(
				'animal attrapé à la pêche ou à la chasse',
				'Le pêcheur montre fièrement sa **prise** : un énorme brochet.',
				'Quelle belle **prise**, ce saumon !',
			),
		],
	},
	{
		mot: 'lentille',
		sens: [
			s(
				"petite graine ronde que l'on mange",
				'À la cantine, il y a des saucisses aux **lentilles**.',
				'Maman fait tremper les **lentilles** avant de les cuire.',
			),
			s(
				"petit disque transparent posé sur l'œil pour mieux voir",
				'Ma sœur porte des **lentilles** à la place de ses lunettes.',
				'Le soir, Inès retire ses **lentilles** avant de dormir.',
			),
		],
	},
	{
		mot: 'figure',
		sens: [
			s(
				'visage',
				'Le bébé a de la confiture plein la **figure**.',
				'Lave-toi la **figure** avant de partir.',
			),
			s(
				'forme de géométrie, comme un carré',
				'Trace une **figure** qui a quatre côtés égaux.',
				'Colorie la **figure** que tu as tracée à la règle.',
			),
			s(
				"mouvement d'acrobatie",
				'La patineuse réussit une **figure** très difficile.',
				'Sur son skate, Léo apprend une nouvelle **figure**.',
			),
		],
	},
	{
		mot: 'volume',
		sens: [
			s(
				'place que prend un objet',
				'Le **volume** de ce gros carton est énorme.',
				"Un ballon gonflé a un plus grand **volume** qu'un ballon dégonflé.",
			),
			s(
				'force du son',
				"Baisse le **volume** de la télévision, s'il te plaît.",
				"Monte le **volume**, je n'entends pas la musique.",
			),
		],
	},
	{
		mot: 'touche',
		sens: [
			s(
				"ce qu'on enfonce avec le doigt sur un clavier",
				"Appuie sur la **touche** Entrée de l'ordinateur.",
				'Une **touche** du piano ne fait plus de son.',
			),
			s(
				'sortie du ballon par le côté du terrain',
				"L'arbitre siffle : il y a **touche**.",
				'Après la **touche**, le joueur relance le jeu à deux mains.',
			),
		],
	},
	{
		mot: 'droite',
		sens: [
			s(
				'côté opposé à la gauche',
				'Au carrefour, tourne à **droite**.',
				'La boulangerie est à **droite** de la pharmacie.',
			),
			s(
				'ligne sans début ni fin, tracée à la règle',
				'Trace une **droite** qui passe par les points A et B.',
				'Ces deux **droites** se coupent en un point.',
			),
		],
	},
	{
		mot: 'bouton',
		sens: [
			s(
				'petite pièce ronde pour fermer un vêtement',
				'Il manque un **bouton** à ma veste.',
				'Maman recoud le **bouton** de mon pantalon.',
			),
			s(
				'petite bosse rouge sur la peau',
				"J'ai un **bouton** sur le nez depuis ce matin.",
				'La piqûre de moustique a laissé un gros **bouton**.',
			),
			s(
				"petite commande d'un appareil",
				'Appuie sur le **bouton** pour allumer la lampe.',
				"Le **bouton** de l'ascenseur s'allume quand on appuie dessus.",
			),
		],
	},
];

const MODES: ModeOption[] = [{ ...MODE_QCM_CHECK, label: 'Je choisis le bon sens' }];

const CONSIGNE_ITEM = 'Choisis le sens du mot dans cette phrase.';

/** Forme du mot telle qu'écrite en gras dans la phrase (« aiguilles », « phares »). */
const formeEnGras = (phrase: string): string => /\*\*([^*]+)\*\*/.exec(phrase)?.[1] ?? '';

/** L'exercice d'une phrase : `answer` = la définition du sens employé ; `choices` = TOUS
    les sens réels du mot, mélangés. Réponse STOCKÉE. Exporté pour les tests. */
export function exercicePolysemie(
	mot: MotPolysemie,
	sens: SensPolysemie,
	phrase: string,
): Exercise {
	const forme = formeEnGras(phrase);
	return {
		type: 'qcm',
		question: `Dans « ${phrase} », le mot « ${forme} » veut dire : @`,
		answer: sens.definition,
		choices: sample(
			mot.sens.map((x) => x.definition),
			mot.sens.length,
		),
		explication: `Le mot « ${forme} » a plusieurs sens. Dans cette phrase, il veut dire « ${sens.definition} ».`,
		consigne: CONSIGNE_ITEM,
		parle: `${phrase.replace(/\*\*/g, '')} Que veut dire le mot « ${forme} » dans cette phrase ?`,
	};
}

const exerciceAuHasard = (mot: MotPolysemie, sens: SensPolysemie = choice(mot.sens)): Exercise =>
	exercicePolysemie(mot, sens, choice(sens.phrases));

/** Une phrase tirée, avec son mot et le sens qu'elle retient. */
interface Tirage {
	mot: MotPolysemie;
	sens: SensPolysemie;
	phrase: string;
}

const phrasesDuMot = (mot: MotPolysemie): Tirage[] =>
	mot.sens.flatMap((sens) => sens.phrases.map((phrase) => ({ mot, sens, phrase })));

/* Ordre où deux phrases du même mot ne se suivent jamais, CONSTRUIT plutôt que cherché :
   les premières phrases dans un ordre mélangé, puis chaque seconde phrase insérée dans un
   intervalle tiré au hasard parmi ceux qui ne touchent pas sa jumelle. Un mot revient au
   plus deux fois, donc seuls les deux intervalles qui bordent la jumelle sont exclus : il en
   reste toujours un dès deux phrases posées. Insérer entre deux voisins ne rapproche
   personne, l'ordre déjà construit reste valide. */
function sansVoisinDuMemeMot(premieres: Tirage[], secondes: Tirage[]): Tirage[] {
	const out = sample(premieres, premieres.length);
	for (const t of sample(secondes, secondes.length)) {
		const libres: number[] = [];
		for (let g = 0; g <= out.length; g++)
			if (out[g - 1]?.mot !== t.mot && out[g]?.mot !== t.mot) libres.push(g);
		out.splice(libres.length ? choice(libres) : out.length, 0, t);
	}
	return out;
}

/** Nombre de mots qui reviennent : un sur quatre, et davantage quand la série dépasse la
    banque (au-delà de `MOTS_POLYSEMIE.length` items, chaque item en plus est une seconde
    phrase). Une série tient donc sa longueur jusqu'à deux fois la banque. */
export const nbDoublesPolysemie = (count: number): number =>
	Math.min(MOTS_POLYSEMIE.length, Math.max(Math.floor(count / 4), count - MOTS_POLYSEMIE.length));

/** Série : des mots tous différents, dont `nbDoublesPolysemie(count)` reviennent dans une
    seconde phrase (même mot, deux contextes), jamais juste après la première. */
export function sessionPolysemie(count: number): Exercise[] {
	const nbDoubles = nbDoublesPolysemie(count);
	const mots = sample(MOTS_POLYSEMIE, Math.min(count - nbDoubles, MOTS_POLYSEMIE.length));
	const paires = mots.map((m, i) => sample(phrasesDuMot(m), i < nbDoubles ? 2 : 1));
	const premieres = paires.map((p) => p[0]);
	const secondes = paires.flatMap((p) => p.slice(1));
	return sansVoisinDuMemeMot(premieres, secondes).map((t) =>
		exercicePolysemie(t.mot, t.sens, t.phrase),
	);
}

function polysemieType(): ExerciseType {
	return {
		levels: ['cm1'],
		modes: MODES,
		consigne: 'Choisis le sens du mot dans chaque phrase.', // #777, critère 4
		generate: (): Exercise => exerciceAuHasard(choice(MOTS_POLYSEMIE)),
		generateSession: (count: number) => sessionPolysemie(count),
		check: checkAnswer,
	};
}

/* ---------- Étayage de la notion (#490) ----------
   Comme pour les homonymes, toutes les options sont de vrais sens : la seule méthode est
   de faire parler la phrase. Aucun mot de la banque n'est cité (en vocabulaire, une
   définition écrite dans le panneau serait un corrigé permanent). */
const ETAYAGE_POLYSEMIE = etayageRedige(
	'Les mots à plusieurs sens',
	"Un même mot peut avoir plusieurs sens : c'est la phrase qui dit lequel.",
	[
		'Lis toute la phrase, pas seulement le mot en gras.',
		'Cherche les mots qui disent de quoi on parle.',
		'Essaie chaque sens à la place du mot, puis garde celui qui va avec la phrase.',
	],
);

export const POLYSEMIE_LESSONS: LessonInput[] = [
	{
		id: 'fr-vocab-polysemie',
		label: 'Les mots à plusieurs sens',
		motsCles: ['polysémie', 'plusieurs sens', "sens d'un mot"],
		exerciseType: polysemieType(),
		etayage: [ETAYAGE_POLYSEMIE],
	},
];
