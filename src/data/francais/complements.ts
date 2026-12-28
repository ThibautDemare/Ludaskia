/* ============================================================
   Compléments du verbe (#757, CM1) : les trois leçons et leurs étayages.
   - « Complément d'objet ou circonstanciel » : montrer le groupe demandé (geste segment) ;
   - « COD ou COI » : idem, en distinguant les deux objets ;
   - « Remplace le complément par un pronom » : choisir la phrase juste parmi quatre.
   Moteur et gardes : `complements-moteur.ts` ; banques : `complements-banques.ts`.

   Sur papier (critère 3, arbitrage A1 = option S), les deux premières leçons font
   SOULIGNER le groupe (`papier: 'souligner'` sur chaque exercice) ; la troisième se
   coche, comme tout QCM imprimé.

   Les exemples des étayages n'empruntent aucun mot plein des groupes-réponses de leur
   banque (gate B de `tests/clic-mot-etayage-gate.test.ts`) : « la cuisine », « le chat »,
   « sa pâtée », « le pêcheur », « son filet », « la poule » n'y sont jamais à désigner.
   Aucun texte affiché ne CLASSE les circonstanciels (critère 16) ni ne dit le complément
   d'objet « non supprimable » (faux : « Léa lit. »).
   ============================================================ */
import { MODE_QCM_CHECK, etayageRedige, type LessonInput } from '../_shared';
import { checkAnswer } from '../../core/exercise';
import type { ExerciseType } from '../../core/exercise';
import { choice } from '../../core/utils';
import { CONSIGNE_PRONOM, exercicePronom } from './complements-moteur';
import { itemsBanque, PHRASES_PRONOM_OBJET } from './complements-banques';
import { clicMotType, GESTE_SEGMENT, MODE_SEGMENT } from './grammaire-clic-mot-moteur';

/* ---------- Étayages ---------- */

/* Critère 7 : un exemple montre le groupe DÉPLACÉ, puis SUPPRIMÉ, et le panneau dit que
   le complément d'objet ne se déplace pas. Déclaré sans mode : la leçon n'en a qu'un. */
const ETAYAGE_OBJET_CC = etayageRedige(
	"Complément d'objet ou complément circonstanciel ?",
	"Le complément circonstanciel peut souvent changer de place, et on peut même le supprimer. Le complément d'objet, lui, ne se déplace pas.",
	[
		'Déplace le groupe : « Dans la cuisine, le chat mange sa pâtée. » devient « Le chat mange sa pâtée dans la cuisine. » La phrase tient.',
		'Supprime-le : « Le chat mange sa pâtée. » La phrase tient encore : « dans la cuisine » est un complément circonstanciel.',
		"Essaie avec « sa pâtée » : on ne dit pas d'habitude « Sa pâtée le chat mange. » Ici, « sa pâtée » est le complément d'objet. Parfois, on peut aussi l'enlever. C'est le déplacement qui tranche.",
	],
	'cm1',
);

const ETAYAGE_COD_COI = etayageRedige(
	'COD ou COI ?',
	"Remplace le complément par « quelqu'un » ou « quelque chose ». S'il faut « à » ou « de » devant, c'est un COI. Sinon, c'est un COD.",
	[
		'Trouve le verbe, puis le complément qui le suit.',
		'« Le pêcheur répare son filet » : on dit « réparer quelque chose », sans petit mot entre les deux. Ici, « son filet » est un COD.',
		"« Le poussin obéit à la poule » : on dit « obéir à quelqu'un ». Ici, « à la poule » est un COI. Avec « de », c'est aussi un COI : « se souvenir de quelque chose ».",
	],
	'cm1',
);

const ETAYAGE_PRONOM = etayageRedige(
	'Remplacer un complément par un pronom',
	'Le pronom se place devant le verbe.',
	[
		"Un COD devient « le », « la » ou « les », et « l' » devant une voyelle : « Le pêcheur répare son filet » devient « Le pêcheur le répare ».",
		'Un COI de personne devient « lui » (une seule personne ou un seul animal, garçon ou fille) ou « leur » (plusieurs) : « Le poussin obéit à la poule » devient « Le poussin lui obéit ».',
		'Les pronoms « il », « elle », « ils » et « elles » ne remplacent pas un COD : on ne dit pas « Le pêcheur répare il ».',
	],
	'cm1',
);

/* ---------- Leçon 3 : le type QCM ---------- */

const MODES_PRONOM = [{ ...MODE_QCM_CHECK, label: 'Je choisis la bonne phrase' }];

function pronomObjetType(): ExerciseType {
	return {
		modes: MODES_PRONOM,
		levels: ['cm1'],
		consigne: CONSIGNE_PRONOM,
		generate: () => exercicePronom(choice([...PHRASES_PRONOM_OBJET])),
		check: checkAnswer,
	};
}

/* ---------- Les leçons ---------- */

export const COMPLEMENTS_LESSONS: LessonInput[] = [
	{
		id: 'fr-gram-complement-objet-cc',
		label: "Complément d'objet ou circonstanciel",
		// Mots-clés absents du libellé (règle #718), aucun mot qui classe les CC (critère 16).
		motsCles: ['CC', 'complément du verbe', 'déplacer le groupe', 'supprimer le groupe'],
		exerciseType: {
			...clicMotType({
				banque: itemsBanque('objet-cc'),
				// Une phrase porte deux cibles : une série ne la pose qu'une fois (relecture impression).
				seriePhrasesDistinctes: true,
				consigne: `Montre le complément demandé : ${GESTE_SEGMENT}.`,
				consigneEcrite: 'Recopie le complément demandé dans chaque phrase.',
				levels: ['cm1'],
				modes: MODE_SEGMENT,
			}),
			consigneSouligner: 'Souligne le complément demandé dans chaque phrase.',
		},
		etayage: [ETAYAGE_OBJET_CC],
	},
	{
		id: 'fr-gram-cod-coi',
		label: 'COD ou COI',
		motsCles: [
			"complément d'objet direct",
			"complément d'objet indirect",
			'à ou de après le verbe',
		],
		exerciseType: {
			...clicMotType({
				banque: itemsBanque('cod-coi'),
				seriePhrasesDistinctes: true,
				consigne: `Montre le COD ou le COI demandé : ${GESTE_SEGMENT}.`,
				consigneEcrite: 'Recopie le COD ou le COI demandé dans chaque phrase.',
				levels: ['cm1'],
				modes: MODE_SEGMENT,
			}),
			consigneSouligner: 'Souligne le COD ou le COI demandé dans chaque phrase.',
		},
		etayage: [ETAYAGE_COD_COI],
	},
	{
		id: 'fr-gram-pronom-objet',
		label: 'Remplace le complément par un pronom',
		motsCles: ['pronom complément', 'le la les', 'lui leur', 'pronom COD', 'pronom COI'],
		exerciseType: pronomObjetType(),
		etayage: [ETAYAGE_PRONOM],
	},
];
