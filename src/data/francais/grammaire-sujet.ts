/* ============================================================
   Grammaire — pronom sujet & accord sujet-verbe (#115).
   ------------------------------------------------------------
   Deux leçons QCM, au PRÉSENT de l'indicatif (CE2) :
   1. Pronom sujet : « mes amis et moi » → quel pronom ? (nous)
   2. Accord sujet-verbe : « les oiseaux (voir) » → quelle forme ? (voient)

   Mécanique : chaque sujet textuel est mappé à une PERSONNE grammaticale
   (0 je … 5 ils) ; la forme conjuguée est LUE depuis la base de conjugaison
   existante (`VERBS`/`getVerb`), jamais codée en dur. Paires sujet+verbe
   curées (pas d'association incongrue). On n'utilise que des verbes déjà
   présents dans la base.
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption } from '../../core/exercise';
import { avecConsigne, checkAnswer } from '../../core/exercise';
import { calibrated, consigneParNiveau } from '../../core/level-combinators';
import { choice, sample } from '../../core/utils';
import { getVerb } from './conjugaison';
import { etayageRedige, MODE_QCM_CHECK } from '../_shared';
import type { LessonInput } from '../_shared';
import { exerciceAccordCm1, sessionAccordCm1 } from './accord-sujet-cm1';

/** Personne grammaticale : index dans les formes de conjugaison (je…ils). */
export type Personne = 0 | 1 | 2 | 3 | 4 | 5;

export interface Sujet {
	texte: string; // groupe sujet affiché (ex. « les oiseaux »)
	personne: Personne; // 2 = il/elle (sing.), 5 = ils/elles (plur.), 3 = nous, 4 = vous
	pronom: string; // pronom personnel attendu (genré : il/elle/ils/elles)
	verbes: string[]; // verbes (de la base) plausibles avec ce sujet (accord)
}

// Verbes de la base de conjugaison utilisés ici (tous présents dans VERBS).
const ACTIONS = ['aimer', 'finir', 'aller', 'faire', 'voir', 'dire', 'prendre', 'venir'];
const TOUS = ['etre', 'avoir', ...ACTIONS];
// Pour les animaux, on évite les verbes « humains » (dire, finir ses devoirs…).
const ANIMAUX = ['etre', 'avoir', 'aimer', 'aller', 'venir', 'voir'];

export const SUJETS: Sujet[] = [
	{ texte: 'le chat', personne: 2, pronom: 'il', verbes: ANIMAUX },
	{ texte: 'le chien', personne: 2, pronom: 'il', verbes: ANIMAUX },
	{ texte: "l'oiseau", personne: 2, pronom: 'il', verbes: ANIMAUX },
	{ texte: 'la fille', personne: 2, pronom: 'elle', verbes: TOUS },
	{ texte: 'le garçon', personne: 2, pronom: 'il', verbes: TOUS },
	{ texte: 'mon ami', personne: 2, pronom: 'il', verbes: TOUS },
	{ texte: 'mon amie', personne: 2, pronom: 'elle', verbes: TOUS },
	{ texte: 'le maître', personne: 2, pronom: 'il', verbes: TOUS },
	{ texte: 'la maîtresse', personne: 2, pronom: 'elle', verbes: TOUS },
	{ texte: 'mon père', personne: 2, pronom: 'il', verbes: TOUS },
	{ texte: 'ma mère', personne: 2, pronom: 'elle', verbes: TOUS },
	{ texte: 'les oiseaux', personne: 5, pronom: 'ils', verbes: ANIMAUX },
	{ texte: 'les chats', personne: 5, pronom: 'ils', verbes: ANIMAUX },
	{ texte: 'les enfants', personne: 5, pronom: 'ils', verbes: TOUS },
	{ texte: 'les filles', personne: 5, pronom: 'elles', verbes: TOUS },
	{ texte: 'les élèves', personne: 5, pronom: 'ils', verbes: TOUS },
	{ texte: 'mes parents', personne: 5, pronom: 'ils', verbes: TOUS },
	{ texte: 'Léa et Marie', personne: 5, pronom: 'elles', verbes: TOUS },
	{ texte: 'Paul et Léa', personne: 5, pronom: 'ils', verbes: TOUS },
	{ texte: 'mes amis et moi', personne: 3, pronom: 'nous', verbes: TOUS },
	{ texte: 'ma sœur et moi', personne: 3, pronom: 'nous', verbes: TOUS },
	{ texte: 'toi et moi', personne: 3, pronom: 'nous', verbes: TOUS },
	{ texte: 'toi et ton frère', personne: 4, pronom: 'vous', verbes: TOUS },
	{ texte: 'Paul et toi', personne: 4, pronom: 'vous', verbes: TOUS },
];

/* Pronom attendu selon la personne (pour les distracteurs du QCM pronom). */
const POOL_PRONOMS = ['il', 'elle', 'ils', 'elles', 'nous', 'vous', 'je', 'tu'];

const MODE_QCM: ModeOption[] = [MODE_QCM_CHECK];

/* Majuscule initiale (le sujet ouvre la phrase de l'exercice d'accord). */
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/* Leçon 1 — pronom personnel sujet. */
export function pronomSujetType(): ExerciseType {
	return {
		modes: MODE_QCM,
		consigne: 'Indique quel pronom peut remplacer le groupe de mots.', // #777, critère 4
		generate(): Exercise {
			const s = choice(SUJETS);
			const distracteurs = sample(
				POOL_PRONOMS.filter((p) => p !== s.pronom),
				3,
			);
			return {
				type: 'qcm',
				question: `« ${s.texte} » → @`,
				answer: s.pronom,
				choices: sample([s.pronom, ...distracteurs], 4),
				explication: `On peut remplacer « ${s.texte} » par « ${s.pronom} ».`,
				// Consigne d'action visible (#265) : l'énoncé « … → @ » est muet sur la tâche.
				consigne: 'Par quel pronom peut-on remplacer ce groupe de mots ?',
				// Texte lu (#42) : la flèche est muette à l'oral ; on nomme la tâche
				// sans dire le pronom (la réponse).
				parle: `Par quel pronom peut-on remplacer « ${s.texte} » ?`,
			};
		},
		check: (exercise, input) => checkAnswer(exercise, input),
	};
}

/* Distracteurs d'accord = autres formes du même verbe au présent (vraies
   formes, jamais une faute), dédupliquées et excluant la bonne réponse. */
function distracteursAccord(verbId: string, correcte: string): string[] {
	const present = getVerb(verbId)!.forms.present;
	const seen = new Set<string>([correcte]);
	const out: string[] = [];
	for (const f of sample(present, present.length)) {
		if (!seen.has(f)) {
			seen.add(f);
			out.push(f);
		}
	}
	return out.slice(0, 3);
}

/* Leçon 2 — accord sujet-verbe, CE2 (présent). La forme est lue depuis la base. */
function exerciceAccordCe2(): Exercise {
	const s = choice(SUJETS);
	const verbId = choice(s.verbes);
	const verbe = getVerb(verbId)!;
	const correcte = verbe.forms.present[s.personne];
	const choices = sample([correcte, ...distracteursAccord(verbId, correcte)], 4);
	return {
		type: 'qcm',
		question: `${cap(s.texte)} (${verbe.infinitif}) → @`,
		answer: correcte,
		choices,
		explication: `Avec « ${s.texte} », « ${verbe.infinitif} » s'écrit « ${correcte} ».`,
		// Consigne d'action visible (#265) : l'énoncé « … (verbe) → @ » est muet sur la tâche.
		consigne: 'Choisis la bonne forme du verbe.',
		// Texte lu (#42) : énoncé symbolique ; on nomme la tâche sans dire la forme.
		parle: `Conjugue le verbe ${verbe.infinitif} pour aller avec « ${s.texte} ».`,
	};
}

/* Générateur d'une classe (paramètre du combinateur `calibrated`, #225). Le CE2 garde son
   tirage d'origine, octet pour octet (critère 21 de #755) ; le CM1 tire une phrase où le
   sujet est à trouver (data/francais/accord-sujet-cm1.ts). `session` : la série du CM1
   tient ses proportions (au plus un « qui » sur cinq, critère 7) ; celle du CE2 rend
   `null`, et l'appelant retombe sur des tirages indépendants, comme avant #755. */
interface AccordConfig {
	gen: () => Exercise;
	session: (count: number) => Exercise[] | null;
}

function accordType(config: AccordConfig): ExerciseType {
	return {
		modes: MODE_QCM,
		generate: () => config.gen(),
		generateSession: (count: number) => config.session(count),
		check: (exercise, input) => checkAnswer(exercise, input),
	};
}

/* Leçon 2 — accord sujet-verbe, calibrée CE2 + CM1 (#755). Même mode QCM aux deux
   niveaux ; consigne de fiche par niveau (#777, critère 4) : au CM1, le temps varie
   (présent, imparfait, futur) et le sujet est à trouver dans la phrase. */
export function accordSujetVerbeType(): ExerciseType {
	return avecConsigne(
		calibrated<AccordConfig>(
			{
				ce2: { gen: exerciceAccordCe2, session: () => null },
				cm1: { gen: exerciceAccordCm1, session: sessionAccordCm1 },
			},
			accordType,
		),
		consigneParNiveau({
			ce2: "Conjugue le verbe au présent pour l'accorder avec son sujet.", // #777, critère 4
			cm1: 'Trouve le sujet de chaque phrase, puis accorde le verbe avec lui.',
		}),
	);
}

/* ---------- Étayage de la notion (#490) ----------
   Deux notions liées mais distinctes, d'où deux panneaux : REMPLACER un groupe sujet
   par son pronom, et ACCORDER le verbe avec ce sujet. Le pronom est justement le pivot
   du second (« remplace le sujet par un pronom, puis choisis la forme qui va avec »),
   ce qui rend l'ordre des deux leçons lisible.

   Aucun groupe sujet de la banque n'est cité : elle est fermée (une trentaine de
   sujets curés) et un exemple emprunté servirait de réponse à un tirage futur.

   L'accord ne commence PAS par « trouve le sujet » : l'énoncé l'affiche déjà seul
   (« Les oiseaux (voir) → @ »), il n'y a aucune phrase où le chercher. L'étape aurait
   eu l'air d'une méthode tout en ne demandant rien. */
const ETAYAGE_PRONOM_SUJET = etayageRedige(
	'Quel pronom remplace le sujet ?',
	"Un pronom sujet remplace le groupe de mots qui fait l'action.",
	[
		'Regarde si le groupe désigne une seule personne ou plusieurs.',
		"S'il contient « moi », le pronom est « nous » ; s'il contient « toi » sans « moi », c'est « vous ».",
		'Sinon, suis le genre du nom : le, un donnent il ou ils ; la, une donnent elle ou elles.',
	],
);

const ETAYAGE_ACCORD_SUJET_VERBE = etayageRedige(
	'Comment accorder le verbe avec son sujet ?',
	"Le verbe s'accorde avec son sujet : c'est le sujet qui commande sa terminaison.",
	[
		"Lis le sujet affiché : parle-t-il d'un seul, ou de plusieurs ?",
		'Remplace-le par son pronom : il, elle, ils, elles, nous ou vous.',
		'Choisis la forme du verbe qui va avec ce pronom.',
	],
);

/* Au CM1 (#755), la TÂCHE change : le sujet n'est plus affiché, il faut le trouver dans
   une phrase où d'autres noms font concurrence (complément du nom, nom placé avant,
   « qui »). Le panneau nomme donc les quatre pièges de la banque : complément du nom,
   nom placé avant la virgule, deux noms reliés par « et », « qui ». Ses exemples sont
   pris HORS de la banque (fermée : une cinquantaine de phrases, qui reviennent). Il ne dit
   pas « qui fait l'action » : la formule tombe à faux sur « les clés restent sur la
   table ». Un mot cité est annoncé par « le mot » : les guillemets ne s'entendent pas. */
const ETAYAGE_ACCORD_SUJET_VERBE_CM1 = etayageRedige(
	'Trouver le sujet pour accorder le verbe',
	"Le verbe s'accorde avec son sujet, même quand d'autres mots les séparent.",
	[
		"Trouve le nom qui commande : dans « les livres de mon frère », c'est le mot « livres », pas le mot « frère ».",
		"Un nom placé avant la virgule n'est pas le sujet. Deux noms reliés par « et » forment un sujet au pluriel.",
		'Si le verbe suit le mot « qui », regarde le nom placé juste avant : « qui » le remplace.',
	],
	'cm1',
);

export const GRAMMAIRE_SUJET_LESSONS: LessonInput[] = [
	{
		id: 'fr-gram-pronom-sujet',
		label: 'Le pronom sujet',
		motsCles: ['je tu il elle', 'nous vous ils elles', 'remplacer le sujet'],
		exerciseType: pronomSujetType(),
		etayage: [ETAYAGE_PRONOM_SUJET],
	},
	{
		id: 'fr-gram-accord-sujet-verbe',
		label: "L'accord du verbe avec le sujet",
		motsCles: ["qui fait l'action", 'terminaison du verbe', 'conjuguer avec le sujet'],
		exerciseType: accordSujetVerbeType(),
		etayage: [ETAYAGE_ACCORD_SUJET_VERBE, ETAYAGE_ACCORD_SUJET_VERBE_CM1],
	},
];
