/* ============================================================
   Grammaire CM1 — nom ou verbe : -s ou -nt (#755, programme l.262-263).
   ------------------------------------------------------------
   « Distinguer les variations morphologiques du verbe de celles du nom (ex : il élève /
   tu élèves / elles élèvent vs une élève / des élèves) ». Un mot qui s'écrit pareil
   comme nom et comme verbe au singulier (une élève / il élève) est à écrire, dans une
   phrase, avec la marque de sa NATURE (critère 10) :
   - nom au pluriel → -s (« Les élèves de la classe ») ;
   - verbe avec « tu » → -s, soit -es (« Tu élèves des escargots ») ;
   - verbe à la 3e personne du pluriel → -nt (« Mes grands-parents élèvent des poules ») ;
   - environ un item sur cinq SANS marque (nom au singulier, verbe avec il ou elle),
     sinon la forme nue d'un QCM ne serait jamais juste (avis du pedagogue-primaire).

   MOTS (critère 24, liste du pedagogue-primaire du 24/12/2026) : le nom et le verbe ont la
   même forme au singulier, et le nom fait son pluriel en -s. Écartés : travail, chant,
   saut, cri… (écriture différente), livre, voile, manche… (genre double), lave, mouche…
   (sens trop éloignés), casse, lèche… (nom rare ou familier), neige (pas de « tu »),
   tombe (thème). Le pluriel est porté par le mot qui précède le trou : un déterminant
   pour le nom, un pronom ou un groupe nominal au pluriel pour le verbe — jamais « leur »,
   « de », « en », « sans » ni un nom sans déterminant devant le trou, qui laisseraient
   deux formes justes.

   DEUX MODES (lecture de l'issue du 24/12/2026, « fait écrire ») : la SAISIE, mode
   conseillé, où l'enfant écrit le mot entier ; le QCM, qui propose les trois formes du
   mot (élève / élèves / élèvent), dans cet ordre, et dont la correction dit si le mot est
   un nom ou un verbe (critère 12).

   SÉRIE (critère 11, lu par série) : `generateSession` tire les mots par COUPLES — une
   phrase où le mot est nom, une où il est verbe —, mélangés dans la série.
   ============================================================ */
import type {
	ChoiceView,
	Exercise,
	ExerciseType,
	GenerateOpts,
	ModeOption,
} from '../../core/exercise';
import { checkAnswer } from '../../core/exercise';
import { surligner } from '../../core/surlignage';
import { choice, sample } from '../../core/utils';
import { etayageRedige, MODE_QCM_CHECK } from '../_shared';
import type { LessonInput } from '../_shared';

/** Cas d'un emploi : la nature du mot dans la phrase, et ce qui commande sa marque. */
export type CasNomVerbe =
	'nom-pluriel' | 'nom-singulier' | 'verbe-tu' | 'verbe-pluriel' | 'verbe-singulier';

export interface PhraseNomVerbe {
	/** Phrase à trou (`@` = le mot à écrire). */
	phrase: string;
	cas: CasNomVerbe;
}

export interface MotNomVerbe {
	/** Forme du singulier, commune au nom et au verbe (« élève »). */
	base: string;
	infinitif: string;
	/** Au moins une phrase où le mot est nom, au moins une où il est verbe. */
	phrases: PhraseNomVerbe[];
}

/** Marque STOCKÉE de chaque cas, ajoutée à la base : la réponse n'est jamais devinée. */
const MARQUE: Record<CasNomVerbe, '' | 's' | 'nt'> = {
	'nom-pluriel': 's',
	'nom-singulier': '',
	'verbe-tu': 's',
	'verbe-pluriel': 'nt',
	'verbe-singulier': '',
};

export const natureDuCas = (cas: CasNomVerbe): 'nom' | 'verbe' =>
	cas.startsWith('nom') ? 'nom' : 'verbe';

const n = (phrase: string): PhraseNomVerbe => ({ phrase, cas: 'nom-pluriel' });
const ns = (phrase: string): PhraseNomVerbe => ({ phrase, cas: 'nom-singulier' });
const tu = (phrase: string): PhraseNomVerbe => ({ phrase, cas: 'verbe-tu' });
const pl = (phrase: string): PhraseNomVerbe => ({ phrase, cas: 'verbe-pluriel' });
const sg = (phrase: string): PhraseNomVerbe => ({ phrase, cas: 'verbe-singulier' });

/* Données CM1 (#755). */
export const MOTS_NOM_VERBE: MotNomVerbe[] = [
	{
		base: 'élève',
		infinitif: 'élever',
		phrases: [
			n("Les @ de l'école préparent un spectacle."),
			ns('Une @ de CM2 lit une histoire aux petits.'),
			pl('Mes grands-parents @ des poules dans leur jardin.'),
			tu('Tu @ des escargots dans une boîte.'),
		],
	},
	{
		base: 'porte',
		infinitif: 'porter',
		phrases: [
			n('Les @ du garage grincent.'),
			tu('Tu @ un gros sac sur le dos.'),
			pl("Les déménageurs @ l'armoire."),
			sg('Elle @ son petit frère dans ses bras.'),
		],
	},
	{
		base: 'marche',
		infinitif: 'marcher',
		phrases: [
			n("Les @ de l'escalier sont glissantes."),
			pl("Ils @ jusqu'à la plage."),
			sg('Elle @ vite pour attraper le bus.'),
		],
	},
	{
		base: 'danse',
		infinitif: 'danser',
		phrases: [
			n('Nous apprenons des @ africaines.'),
			ns("La @ classique demande beaucoup d'efforts."),
			tu('Tu @ avec tes cousines.'),
			pl('Les mariés @ au milieu de la salle.'),
		],
	},
	{
		base: 'montre',
		infinitif: 'montrer',
		phrases: [
			ns('Ma @ est en retard.'),
			tu('Tu @ tes dessins à la maîtresse.'),
			pl('Elles @ le chemin aux touristes.'),
		],
	},
	{
		base: 'ferme',
		infinitif: 'fermer',
		phrases: [
			n('Nous visitons deux @ près du village.'),
			tu('Tu @ la fenêtre quand il fait froid.'),
			pl('Les commerçants @ leur magasin à midi.'),
		],
	},
	{
		base: 'joue',
		infinitif: 'jouer',
		phrases: [
			n('Le froid rougit mes @.'),
			pl('Les enfants @ au ballon.'),
			tu('Tu @ du piano.'),
			sg('Il @ aux échecs avec son grand-père.'),
		],
	},
	{
		base: 'plante',
		infinitif: 'planter',
		phrases: [
			n('Arrose les @ du balcon.'),
			pl('Les jardiniers @ des tulipes.'),
			sg('Il @ un clou dans le mur.'),
		],
	},
	{
		base: 'brosse',
		infinitif: 'brosser',
		phrases: [
			ns('Prends une @ pour te coiffer.'),
			tu('Tu @ ton manteau.'),
			pl('Les cavaliers @ leurs chevaux.'),
		],
	},
	{
		base: 'colle',
		infinitif: 'coller',
		phrases: [
			ns('Cette @ sèche vite.'),
			tu('Tu @ des images dans ton cahier.'),
			pl('Les écoliers @ les étiquettes.'),
		],
	},
	{
		base: 'gomme',
		infinitif: 'gommer',
		phrases: [
			n('Mes @ sont toutes usées.'),
			tu('Tu @ ton erreur.'),
			pl('Elles @ les traits de crayon.'),
		],
	},
	{
		base: 'griffe',
		infinitif: 'griffer',
		phrases: [
			n('Le chat sort ses @.'),
			pl('Les chatons @ le canapé.'),
			sg('Quand le chat veut sortir, il @ la fenêtre.'),
		],
	},
	{
		base: 'grimace',
		infinitif: 'grimacer',
		phrases: [
			n('Le clown fait des @.'),
			tu('Tu @ quand tu bois ton sirop.'),
			pl('Les enfants @ en goûtant le citron.'),
		],
	},
	{
		base: 'caresse',
		infinitif: 'caresser',
		phrases: [n('Le chien adore les @.'), tu('Tu @ le chat doucement.'), pl('Ils @ le poney.')],
	},
	{
		base: 'pêche',
		infinitif: 'pêcher',
		phrases: [
			ns('La @ en mer est un métier difficile.'),
			pl('Les marins @ la sardine.'),
			tu('Tu @ des crevettes avec ton épuisette.'),
		],
	},
	{
		base: 'chasse',
		infinitif: 'chasser',
		phrases: [
			ns('La @ au trésor commence.'),
			pl('Les hiboux @ la nuit.'),
			tu('Tu @ les mouches avec la main.'),
		],
	},
	{
		base: 'scie',
		infinitif: 'scier',
		phrases: [
			n('Le menuisier range ses @.'),
			pl('Les bûcherons @ le tronc.'),
			tu('Tu @ la planche en deux.'),
		],
	},
	{
		base: 'pince',
		infinitif: 'pincer',
		phrases: [
			n('Le crabe ouvre ses @.'),
			tu('Tu @ ton frère pour le réveiller.'),
			pl('Elles @ les cordes de la guitare.'),
		],
	},
	{
		base: 'pioche',
		infinitif: 'piocher',
		phrases: [
			n('Les jardiniers rangent les @ dans la cabane.'),
			tu('Tu @ une carte dans le paquet.'),
			pl('Ils @ un jeton à chaque tour.'),
		],
	},
	{
		base: 'trace',
		infinitif: 'tracer',
		phrases: [
			n('On voit des @ de pas dans la neige.'),
			tu('Tu @ un cercle avec ton compas.'),
			pl('Les écoliers @ un carré sur leur cahier.'),
		],
	},
	{
		base: 'tache',
		infinitif: 'tacher',
		phrases: [
			n('Mon tee-shirt a deux @ de peinture.'),
			tu('Tu @ ta robe avec du chocolat.'),
			sg('Elle @ ses manches avec de la peinture.'),
		],
	},
	{
		base: 'coupe',
		infinitif: 'couper',
		phrases: [
			ns("L'équipe gagne la @."),
			pl('Les cuisiniers @ les légumes.'),
			tu('Tu @ ta viande en petits morceaux.'),
		],
	},
	{
		base: 'place',
		infinitif: 'placer',
		phrases: [
			n('Il y a encore deux @ dans le bus.'),
			tu('Tu @ les verres sur la table.'),
			pl('Les vendeurs @ les fruits sur la table du marché.'),
		],
	},
	{
		base: 'classe',
		infinitif: 'classer',
		phrases: [
			n("Les @ de l'école vont en promenade."),
			ns('Notre @ part à la montagne.'),
			tu('Tu @ tes cartes par couleur.'),
			pl('Elles @ les livres par ordre alphabétique.'),
		],
	},
	{
		base: 'fête',
		infinitif: 'fêter',
		phrases: [
			n('Les @ de Noël approchent.'),
			ns("La @ de l'école a lieu en juin."),
			pl('Mes parents @ leur anniversaire de mariage.'),
			tu('Tu @ tes dix ans samedi.'),
		],
	},
	{
		base: 'visite',
		infinitif: 'visiter',
		phrases: [
			n('Mamie aime nos @.'),
			pl('Les touristes @ le château.'),
			tu('Tu @ le musée avec tes parents.'),
		],
	},
	{
		base: 'lutte',
		infinitif: 'lutter',
		phrases: [
			ns('Les pompiers mènent une @ contre le feu.'),
			pl('Les deux garçons @ sur le tapis.'),
			sg('Il @ contre le sommeil.'),
		],
	},
	{
		base: 'note',
		infinitif: 'noter',
		phrases: [
			n('Mes @ sont bonnes ce mois-ci.'),
			tu('Tu @ tes devoirs dans ton agenda.'),
			pl('Les journalistes @ les réponses.'),
		],
	},
	{
		base: 'signe',
		infinitif: 'signer',
		phrases: [
			n('Les personnes sourdes parlent avec des @.'),
			sg('Il @ le cahier de liaison.'),
			pl('Les joueurs @ des autographes.'),
		],
	},
	{
		base: 'rêve',
		infinitif: 'rêver',
		phrases: [
			n('Les @ de Léa sont pleins de dragons.'),
			tu('Tu @ de devenir pilote.'),
			pl('Ils @ de vacances au soleil.'),
			sg("Elle @ souvent d'un cheval blanc."),
		],
	},
	{
		base: 'reste',
		infinitif: 'rester',
		phrases: [
			n('Le chien mange les @ du repas.'),
			pl('Elles @ à la maison.'),
			tu('Tu @ dans ta chambre.'),
		],
	},
	{
		base: 'échange',
		infinitif: 'échanger',
		phrases: [
			n('Les @ de cartes sont permis à la récréation.'),
			pl('Les enfants @ leurs billes.'),
			tu('Tu @ ton goûter contre une pomme.'),
		],
	},
];

const MODES: ModeOption[] = [
	{ id: 'saisie', label: "J'écris le mot", icon: 'pencil', recommended: true },
	{ ...MODE_QCM_CHECK, hint: 'plus facile pour commencer', recommended: false },
];

/* Saisie : lue pour UN item (`parle`), puis consigne de la fiche, qui en chapeaute huit. */
const CONSIGNE_SAISIE = "Écris le mot entre parenthèses comme il s'écrit dans cette phrase.";
const CONSIGNE_FICHE = "Écris le mot entre parenthèses comme il s'écrit dans chaque phrase.";
const CONSIGNE_QCM = 'Nom ou verbe ? Choisis la forme qui convient.';

/* Correction (critère 12) : dit la nature du mot, puis ce qui commande sa marque. */
function explication(m: MotNomVerbe, cas: CasNomVerbe, rep: string): string {
	switch (cas) {
		case 'nom-pluriel':
			return `Ici, « ${rep} » est un nom, au pluriel : il prend un -s.`;
		case 'nom-singulier':
			return `Ici, « ${rep} » est un nom, au singulier : on n'ajoute rien à la fin.`;
		case 'verbe-tu':
			return `Ici, « ${rep} » est le verbe ${m.infinitif}, conjugué avec « tu » : il prend un -s.`;
		case 'verbe-pluriel':
			return `Ici, « ${rep} » est le verbe ${m.infinitif}, avec un sujet au pluriel : il prend -nt.`;
		case 'verbe-singulier':
			return `Ici, « ${rep} » est le verbe ${m.infinitif}, avec « il » ou « elle » : on n'ajoute rien à la fin.`;
	}
}

/* Les trois formes du mot, toujours dans le même ordre (base, -s, -nt) : l'œil compare
   les fins, qui sont surlignées comme dans les autres QCM d'accord (#200). */
function formes(m: MotNomVerbe): { valeur: string; vue: ChoiceView }[] {
	return (['', 's', 'nt'] as const).map((marque) => ({
		valeur: m.base + marque,
		vue: {
			html: surligner(
				marque
					? [
							[m.base, false],
							[marque, true],
						]
					: [[m.base, false]],
			),
			label: m.base + marque,
		},
	}));
}

/** L'exercice d'un emploi, en saisie ou en QCM. Exporté pour les tests. */
export function exerciceNomVerbe(m: MotNomVerbe, p: PhraseNomVerbe, enQcm: boolean): Exercise {
	const question = p.phrase.replace('@', `@ (${m.base})`);
	const answer = m.base + MARQUE[p.cas];
	if (!enQcm) return { type: 'text', question, answer, parle: CONSIGNE_SAISIE };
	const fs = formes(m);
	return {
		type: 'qcm',
		question,
		answer,
		choices: fs.map((f) => f.valeur),
		choicesView: fs.map((f) => f.vue),
		choicesEmpilees: true,
		explication: explication(m, p.cas, answer),
		consigne: CONSIGNE_QCM,
		// Texte lu : la consigne seule, jamais la phrase (même régime que les homophones).
		parle: CONSIGNE_QCM,
	};
}

/** Série entière (critère 11) : ⌊count / 2⌋ mots tirés chacun une fois comme nom et une
    fois comme verbe ; un mot de plus, dans un seul emploi, si `count` est impair. */
export function sessionNomVerbe(count: number, enQcm: boolean): Exercise[] {
	const nbCouples = Math.floor(count / 2);
	const mots = sample(MOTS_NOM_VERBE, Math.min(nbCouples + (count % 2), MOTS_NOM_VERBE.length));
	const emplois = mots.flatMap((m, i): [MotNomVerbe, PhraseNomVerbe][] => {
		if (i >= nbCouples) return [[m, choice(m.phrases)]];
		const nom = choice(m.phrases.filter((p) => natureDuCas(p.cas) === 'nom'));
		const verbe = choice(m.phrases.filter((p) => natureDuCas(p.cas) === 'verbe'));
		return [
			[m, nom],
			[m, verbe],
		];
	});
	return sample(emplois, emplois.length).map(([m, p]) => exerciceNomVerbe(m, p, enQcm));
}

function nomOuVerbeType(): ExerciseType {
	return {
		levels: ['cm1'],
		modes: MODES,
		// #777, critère 4 : vraie en saisie comme sur papier, où l'on écrit aussi le mot.
		consigne: CONSIGNE_FICHE,
		// Bilan imprimé : sans elle, « Tu ____ (place) les verres. » ne dit pas quoi écrire.
		consigneAuBilan: true,
		generate(opts?: GenerateOpts): Exercise {
			const m = choice(MOTS_NOM_VERBE);
			return exerciceNomVerbe(m, choice(m.phrases), opts?.mode === 'qcm');
		},
		generateSession: (count: number, opts?: GenerateOpts) =>
			sessionNomVerbe(count, opts?.mode === 'qcm'),
		check: (exercise, input) => checkAnswer(exercise, input),
	};
}

/* ---------- Étayage de la notion (#490) ----------
   Le geste est de LIRE les mots qui précèdent avant d'écrire : ce sont eux qui disent la
   nature. Le panneau dit aussi qu'on n'ajoute parfois rien (un item sur cinq). Aucun mot de
   la banque n'est cité (elle est fermée : une trentaine de mots). */
const ETAYAGE_NOM_OU_VERBE = etayageRedige(
	'Nom ou verbe ?',
	'Un même mot peut être un nom ou un verbe : sa fin dépend de sa nature.',
	[
		'Regarde les mots avant : « les », « des » ou « une » annoncent un nom ; « tu », « ils » ou « elles » annoncent un verbe.',
		'Un nom au pluriel prend un s. Un verbe prend un s avec « tu », et les lettres n et t avec « ils », « elles » ou un sujet au pluriel.',
		"Parfois, on n'ajoute rien : pour un nom au singulier, ou pour un verbe avec « il » ou « elle ».",
	],
);

export const NOM_OU_VERBE_LESSONS: LessonInput[] = [
	{
		id: 'fr-gram-nom-ou-verbe',
		label: 'Nom ou verbe ?',
		motsCles: ['nom ou verbe', 'les élèves élèvent', 'terminaison -nt'],
		exerciseType: nomOuVerbeType(),
		etayage: [ETAYAGE_NOM_OU_VERBE],
	},
];
