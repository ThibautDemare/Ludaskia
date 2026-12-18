/* ============================================================
   Orthographe — la lettre g et ses deux sons : g, gu ou ge ? (#799)
   ------------------------------------------------------------
   Un mot à trou (`@`), un QCM à trois choix (g / gu / ge). Le son du g dépend de la
   lettre qui le suit :
   - le son de « gare » ([g], `son: 'dur'`) : g devant a ou o, gu devant e ou i ;
   - le son de « girafe » ([ʒ], `son: 'doux'`) : g devant e ou i, ge devant a ou o.
   La règle de surface (« devant e ou i, gu ») ne suffit jamais : devant chaque lettre
   présente dans la banque, au moins deux réponses existent (critère 3). C'est le
   contraste des deux sons qui fait l'exercice, pas la lettre suivante.

   Deux classes, une seule banque taguée (`bankByLevel`, #225) :
   - mots courants, communs au CE2 et au CM1 ;
   - au CM1 seulement, des formes conjuguées de verbes en -ger et -guer, dont celles où la
     règle de position est fausse parce que le radical garde son u (nous conjuguons,
     il naviguait). Présent et imparfait seuls : le passé simple (« il navigua ») est un
     attendu CM2 dans ce projet (`docs/reference/programmes/cm1-francais.md`).

   Banque CURATÉE à la main (avis `pedagogue-primaire` du 18/12/2026). Écartés :
   - les mots où un autre choix donne AUSSI une graphie correcte (critère 2) : langue
     (lange), figue (fige), mangue (mange), longue (longe), orgue (orge), collège
     (collègue), léger (léguer), large (largue), argent (arguent), linge (lingue),
     bagage (baguage), dragon (drageon), geai (gai) ;
   - le tréma et le son de « aiguille » (critère 12), les mots rares ou étrangers
     (relecture pédagogique : zigzaguer, dirigeable, rechargeable) ;
   - « gare » et « girafe », qui servent de mots REPÈRES dans les explications et le
     panneau d'étayage : en faire des questions donnerait la réponse en la nommant. Même
     raison pour « blague » (le panneau CM1 cite « ils blaguaient ») et pour les verbes
     protéger et blaguer, réservés aux exemples du panneau.
   Formes de verbes en -ger : au moins trois prennent « g » (devant e ou i), sinon
   l'enfant apprendrait « verbe en -ger = ge » au lieu de la règle de position.

   INVARIANT PROJET : la réponse est STOCKÉE dans l'item, jamais déduite au `check`. Le
   SON, lui, est DÉRIVÉ à la construction de la réponse et de la lettre suivante : c'est
   la règle même de la langue, sans exception une fois le tréma et [gɥ] écartés — le
   saisir à la main ajouterait une seconde source de vérité qui pourrait diverger.

   Tirage STRATIFIÉ par son (`tirerMotLettreG`) : un son, à pile ou face, puis un mot de
   ce son à ce niveau. La part de [g] reste donc à 50 % par construction, quelle que soit
   la composition de la banque (critère 4) — un ajout de mots ne la déséquilibre pas.
   ============================================================ */
import type { Exercise, ExerciseType, GenerateOpts, ModeOption } from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import type { SchoolLevel } from '../../core/catalog';
import { bankByLevel, pickFromBank } from '../../core/level-combinators';
import type { LevelBank } from '../../core/level-combinators';
import { randFloat } from '../../core/utils';
import { etayageRedige, MODE_QCM_CHECK } from '../_shared';
import type { LessonInput } from '../_shared';

export type ReponseLettreG = 'g' | 'gu' | 'ge';
export type SonLettreG = 'dur' | 'doux';

export interface MotLettreG {
	mot: string; // le mot (ou « pronom + forme conjuguée »), `@` à la place de g/gu/ge
	reponse: ReponseLettreG;
	son: SonLettreG; // 'dur' = le g de « gare », 'doux' = le g de « girafe »
	verbe?: string; // infinitif, pour une forme conjuguée seulement
	levels: SchoolLevel[];
}

/* Lettre qui suit le trou, accents retirés (« @êpe » → e). La banque n'en contient que
   quatre (a, e, i, o) : ni u, ni y, ni consonne, ni fin de mot (précision du 18/12 sur
   le critère 3). */
export function lettreApresTrou(mot: string): string {
	return lettreLue(mot).normalize('NFD').replace(/\p{M}/gu, '');
}

/* La même lettre, accent COMPRIS (« @êpe » → ê) : c'est celle que l'enfant voit, donc
   celle que l'explication nomme. */
function lettreLue(mot: string): string {
	return mot
		.slice(mot.indexOf('@') + 1, mot.indexOf('@') + 2)
		.normalize('NFC')
		.toLowerCase();
}

/* Le son qu'on entend, dérivé de la réponse et de la lettre suivante (voir l'en-tête). */
function sonDe(mot: string, reponse: ReponseLettreG): SonLettreG {
	if (reponse === 'gu') return 'dur';
	if (reponse === 'ge') return 'doux';
	return ['e', 'i'].includes(lettreApresTrou(mot)) ? 'doux' : 'dur';
}

const CE2_CM1: SchoolLevel[] = ['ce2', 'cm1'];
const CM1: SchoolLevel[] = ['cm1'];

const commun = (mot: string, reponse: ReponseLettreG): MotLettreG => ({
	mot,
	reponse,
	son: sonDe(mot, reponse),
	levels: CE2_CM1,
});

const forme = (mot: string, reponse: ReponseLettreG, verbe: string): MotLettreG => ({
	mot,
	reponse,
	son: sonDe(mot, reponse),
	verbe,
	levels: CM1,
});

/* ---------- Mots courants, CE2 et CM1 (32 [g] / 32 [ʒ]) ---------- */

/* Le son de « gare » devant e ou i : on écrit gu. */
const GU_DEVANT_E_I: MotLettreG[] = [
	commun('@erre', 'gu'),
	commun('@itare', 'gu'),
	commun('ba@e', 'gu'),
	commun('@êpe', 'gu'),
	commun('@ide', 'gu'),
	commun('@irlande', 'gu'),
	commun('@ichet', 'gu'),
	commun('dé@isement', 'gu'),
	commun('va@e', 'gu'),
	commun('fati@e', 'gu'),
	commun('@idon', 'gu'),
	commun('@épard', 'gu'),
	commun('di@e', 'gu'),
	commun('mu@et', 'gu'),
	commun('ba@ette', 'gu'),
	commun('@imauve', 'gu'),
	commun('dialo@e', 'gu'),
];

/* Le son de « gare » devant a ou o : g suffit. */
const G_DEVANT_A_O: MotLettreG[] = [
	commun('@omme', 'g'),
	commun('wa@on', 'g'),
	commun('@âteau', 'g'),
	commun('@arçon', 'g'),
	commun('@orille', 'g'),
	commun('escar@ot', 'g'),
	commun('ma@asin', 'g'),
	commun('@auche', 'g'),
	commun('@alette', 'g'),
	commun('@obelet', 'g'),
	commun('kan@ourou', 'g'),
	commun('ci@ogne', 'g'),
	commun('@oûter', 'g'),
	commun('@azon', 'g'),
	commun('re@arder', 'g'),
];

/* Le son de « girafe » devant e ou i : g suffit. */
const G_DEVANT_E_I: MotLettreG[] = [
	commun('pa@e', 'g'),
	commun('oran@e', 'g'),
	commun('@enou', 'g'),
	commun('@entil', 'g'),
	commun('nei@e', 'g'),
	commun('ca@e', 'g'),
	commun('ima@e', 'g'),
	commun('rou@e', 'g'),
	commun('sin@e', 'g'),
	commun('nua@e', 'g'),
	commun('froma@e', 'g'),
	commun('villa@e', 'g'),
	commun('épon@e', 'g'),
	commun('@endarme', 'g'),
	commun('@éant', 'g'),
	commun('bou@ie', 'g'),
	commun('@ilet', 'g'),
	commun('ma@ie', 'g'),
	commun('a@ile', 'g'),
	commun('fra@ile', 'g'),
	commun('ti@e', 'g'),
];

/* Le son de « girafe » devant a ou o : on écrit ge. */
const GE_DEVANT_A_O: MotLettreG[] = [
	commun('pi@on', 'ge'),
	commun('bou@oir', 'ge'),
	commun('na@oire', 'ge'),
	commun('oran@ade', 'ge'),
	commun('plon@on', 'ge'),
	commun('plon@oir', 'ge'),
	commun('bour@on', 'ge'),
	commun('man@oire', 'ge'),
	commun('villa@ois', 'ge'),
	commun('man@able', 'ge'),
	commun('rou@ole', 'ge'),
];

/* ---------- Formes conjuguées, CM1 seulement (12 [g] / 13 [ʒ]) ---------- */

/* Verbes en -ger : le son de « girafe » se garde, d'où le e devant a ou o — et pas devant
   e ou i, où g suffit (nous mangions, tu ranges, tu corriges, il neige) : le contraste
   fait partie de la règle, sinon « verbe en -ger » se lirait « ge » partout. */
const VERBES_GER: MotLettreG[] = [
	forme('nous man@ons', 'ge', 'manger'),
	forme('il na@ait', 'ge', 'nager'),
	forme('nous plon@ons', 'ge', 'plonger'),
	forme('il ran@ait', 'ge', 'ranger'),
	forme('nous parta@ons', 'ge', 'partager'),
	forme('elle bou@ait', 'ge', 'bouger'),
	forme('nous voya@ons', 'ge', 'voyager'),
	forme('je chan@ais', 'ge', 'changer'),
	forme('nous corri@ons', 'ge', 'corriger'),
	forme('nous man@ions', 'g', 'manger'),
	forme('tu ran@es', 'g', 'ranger'),
	forme('tu corri@es', 'g', 'corriger'),
	forme('il nei@e', 'g', 'neiger'),
];

/* Verbes en -guer : le u fait partie du radical et reste dans toute la conjugaison,
   MÊME devant a ou o, où la règle de position n'en demanderait pas. Deux formes au plus
   par verbe, pour que la règle ne se réduise pas à deux verbes reconnus de vue. */
const VERBES_GUER: MotLettreG[] = [
	forme('nous conju@ons', 'gu', 'conjuguer'),
	forme('je conju@e', 'gu', 'conjuguer'),
	forme('il navi@ait', 'gu', 'naviguer'),
	forme('nous navi@ons', 'gu', 'naviguer'),
	forme('nous distin@ons', 'gu', 'distinguer'),
	forme('il distin@ait', 'gu', 'distinguer'),
	forme('nous dialo@ons', 'gu', 'dialoguer'),
	forme('vous dialo@iez', 'gu', 'dialoguer'),
	forme('il fati@ait', 'gu', 'fatiguer'),
	forme('nous fati@ons', 'gu', 'fatiguer'),
	forme("ça m'intri@ait", 'gu', 'intriguer'),
];

export const LETTRE_G_BANK: MotLettreG[] = [
	...GU_DEVANT_E_I,
	...G_DEVANT_A_O,
	...G_DEVANT_E_I,
	...GE_DEVANT_A_O,
	...VERBES_GER,
	...VERBES_GUER,
];

/* Forme complète d'un item : le `@` rempli par la bonne réponse. */
export const motCompletG = (item: MotLettreG): string => item.mot.replace('@', item.reponse);

/* Le seul mot à trou, complété (« nous man@ons » → « mangeons », « ça m'intri@ait » →
   « intriguait ») : c'est lui que l'explication cite, sans pronom ni élision. */
function motCible(item: MotLettreG): string {
	const jeton = item.mot.split(/[\s']/).find((m) => m.includes('@')) ?? item.mot;
	return jeton.replace('@', item.reponse);
}

/* ---------- Tirage ---------- */

/* Banque entière : sert à dériver les niveaux de la leçon. */
export const BANQUE_LETTRE_G: LevelBank<MotLettreG> = bankByLevel(LETTRE_G_BANK);

/* Une banque par son, pour le tirage stratifié. */
const BANQUE_PAR_SON: Record<SonLettreG, LevelBank<MotLettreG>> = {
	dur: bankByLevel(LETTRE_G_BANK.filter((it) => it.son === 'dur')),
	doux: bankByLevel(LETTRE_G_BANK.filter((it) => it.son === 'doux')),
};

/* Un son à pile ou face, puis un mot de ce son au niveau demandé (repli de niveau
   partagé, `pickFromBank`). Aléa par `randFloat` : seedable, donc corrigé == feuille. */
export function tirerMotLettreG(niveau?: SchoolLevel): MotLettreG {
	const son: SonLettreG = randFloat() < 0.5 ? 'dur' : 'doux';
	return pickFromBank(BANQUE_PAR_SON[son], niveau);
}

/* ---------- Correction ---------- */

/* Les deux mots repères, jamais dans la banque (cf. en-tête). */
const REPERE: Record<SonLettreG, string> = { dur: 'gare', doux: 'girafe' };
const AUTRE_SON: Record<SonLettreG, SonLettreG> = { dur: 'doux', doux: 'dur' };

/* Explication affichée après la réponse (critère 7) : elle NOMME le son par son mot
   repère, puis donne la RAISON — la règle de position pour un mot, le radical du verbe
   (infinitif cité) pour une forme conjuguée. La lettre suivante est nommée telle que
   l'enfant la voit, accent compris (« devant la lettre ê »). Les lettres ajoutées se
   disent « un u », « un e », jamais « gu » ou « ge » écrits seuls, que l'œil comme
   l'oreille liraient comme une syllabe. */
export function explicationLettreG(item: MotLettreG): string {
	const mot = motCible(item);
	const lettre = `la lettre ${lettreLue(item.mot)}`;
	const repere = REPERE[item.son];
	const debut =
		item.verbe === undefined
			? `Dans « ${mot} », le g se prononce comme dans « ${repere} ».`
			: `« ${mot} » vient du verbe « ${item.verbe} », où le g se prononce comme dans « ${repere} ».`;
	if (item.verbe !== undefined && item.reponse === 'gu') {
		const meme = ['a', 'o'].includes(lettreApresTrou(item.mot)) ? `, même devant ${lettre}` : '';
		return `${debut} Le u fait partie du radical : on le garde dans toute la conjugaison${meme}.`;
	}
	if (item.reponse === 'g') {
		const sansE = item.verbe !== undefined ? ' : pas besoin de e' : '';
		return `${debut} Devant ${lettre}, le g tout seul suffit${sansE}.`;
	}
	const ajout = item.reponse === 'gu' ? 'un u' : 'un e';
	const sinon = `un g tout seul se prononcerait comme dans « ${REPERE[AUTRE_SON[item.son]]} »`;
	return `${debut} Devant ${lettre}, ${sinon} : on ajoute ${ajout} pour garder le son de « ${repere} ».`;
}

/* ---------- Fabrique d'ExerciseType ---------- */

/* Consigne à l'écran, lue aussi par la synthèse vocale. Elle ne cite pas les trois
   choix : lus à voix haute, « g, gu ou ge » deviendraient des sons épelés, voire un
   indice (critère 8). Les choix sont sous les yeux de l'enfant. */
const CONSIGNE_ECRAN = 'Complète le mot avec les bonnes lettres.';

/* Ordre FIXE des choix : les positions ne bougent pas d'une question à l'autre (un
   enfant dyspraxique planifie ses appuis par position), et l'ordre ne dit rien de la
   réponse puisque les trois sont toujours proposés. */
const CHOIX: ReponseLettreG[] = ['g', 'gu', 'ge'];

const MODES: ModeOption[] = [{ ...MODE_QCM_CHECK, label: 'Je choisis les bonnes lettres' }];

/* L'Exercise d'un item : réponse LUE dans l'item. `parle` et `consigne` portent la seule
   consigne (lue automatiquement si le profil le demande) ; le mot complet passe par
   `ecoute`, lu seulement quand l'enfant touche le haut-parleur (critère 8). */
export function exerciceLettreG(item: MotLettreG): Exercise {
	return {
		type: 'qcm',
		question: item.mot,
		answer: item.reponse,
		choices: [...CHOIX],
		explication: explicationLettreG(item),
		parle: CONSIGNE_ECRAN,
		consigne: CONSIGNE_ECRAN,
		ecoute: motCompletG(item),
	};
}

function lettreGType(): ExerciseType {
	return {
		levels: BANQUE_LETTRE_G.levels,
		modes: MODES,
		// Consigne de la fiche à l'écran et de la séance partagée (#777, critère 4) : la même
		// qu'en leçon, et pour la même raison (elle peut être lue à voix haute). Sur papier,
		// la fiche d'un QCM porte « Coche la bonne réponse. » (`core/build.ts`).
		consigne: CONSIGNE_ECRAN,
		generate(opts?: GenerateOpts): Exercise {
			return exerciceLettreG(tirerMotLettreG(opts?.level));
		},
		check: checkAnswer,
	};
}

/* ---------- Étayage de la notion (#490) ----------
   Les deux sons et leurs deux écritures, sans citer un mot de la banque : les exemples
   sont les deux mots repères (absents de la banque) et, au CM1, deux formes de verbes
   qui n'y sont pas non plus (protéger, blaguer). Scopé par classe : le CM1 tire des
   formes conjuguées, que le panneau du CE2 ne doit pas annoncer.
   Le panneau est LU par son bouton « Écouter » (`ui/etayage-panneau.ts`), sans texte
   parlé distinct : les écritures y sont donc NOMMÉES (« un g suivi d'un u »), jamais
   écrites « gu » ou « ge » seules, que la synthèse vocale dirait comme une syllabe
   (« ge » lu « je »). Exemples en phrase séparée, sans parenthèses (convention #528). */
const REGLE_LETTRE_G =
	"La lettre g se prononce comme dans « gare » ou comme dans « girafe ». Pour savoir comment l'écrire, regarde la lettre qui suit.";
const ETAPE_SON_GARE =
	"Si tu entends le g de « gare », écris un g seul devant a ou o, mais un g suivi d'un u devant e ou i.";
const ETAPE_SON_GIRAFE =
	"Si tu entends le g de « girafe », écris un g seul devant e ou i, mais un g suivi d'un e devant a ou o.";

const ETAYAGE_LETTRE_G_CE2 = etayageRedige(
	'La lettre g et ses deux sons',
	REGLE_LETTRE_G,
	[
		ETAPE_SON_GARE,
		ETAPE_SON_GIRAFE,
		'Ce u et ce e ne se prononcent pas : ils servent seulement à garder le son du g.',
	],
	'ce2',
);

const ETAYAGE_LETTRE_G_CM1 = etayageRedige(
	'La lettre g et ses deux sons',
	REGLE_LETTRE_G,
	[
		ETAPE_SON_GARE,
		ETAPE_SON_GIRAFE,
		'Un verbe garde le son de son infinitif. Les verbes en -ger prennent un e devant a ou o. Exemple : « nous protégeons ». Les verbes en -guer gardent leur u à toutes les personnes. Exemple : « ils blaguaient ».',
	],
	'cm1',
);

export interface LettreGLessonDef extends LessonInput {
	rubrique: string;
}

export const LETTRE_G_LESSONS: LettreGLessonDef[] = [
	{
		id: 'fr-lettre-g',
		label: 'La lettre g : g, gu ou ge',
		// Le vocabulaire de l'enfant, pas une redite du libellé (déjà indexé).
		motsCles: ['son du g', 'g ou gu', 'g dur', 'g doux', 'gare girafe', 'guerre'],
		rubrique: 'Les règles',
		exerciseType: lettreGType(),
		etayage: [ETAYAGE_LETTRE_G_CE2, ETAYAGE_LETTRE_G_CM1],
	},
];
