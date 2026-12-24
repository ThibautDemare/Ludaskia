/* ============================================================
   Géométrie — Le cercle (GEOM9, #102 ; plages par niveau #287).
   Cliente du moteur de figures SVG (core/figures.ts, `renderCercle`).
   Une leçon `geom-cercle`, deux modes (#69) : `qcm` (conseillé) et
   `saisie` (fiche imprimable). Trois familles de questions :
   - rayon → diamètre (d = 2 r) ;
   - diamètre → rayon (r = d / 2) ;
   - vocabulaire (centre / rayon / diamètre).
   Le cercle affiché met en évidence le segment concerné (rayon ou
   diamètre), coté pour le calcul ou marqué « ? » pour le vocabulaire.

   Calibrage CE2 : rayon 2–20 (#287) ; le diamètre toujours pair (= 2 r,
   donc r ↔ d entier) ; distracteurs = confusion rayon/diamètre (oubli ou
   ajout du ×2). Effort faible (pas de moteur complexe).

   Multi-niveaux (#225/#287, surfacé au CM1 par #754) : la leçon est
   `calibrated` ; le CE2 garde son tirage à l'identique (critère 19). Le CM1
   (programme : « le cercle est l'ensemble des points situés à une même distance
   du centre, le disque l'ensemble des points à une distance inférieure ou égale »)
   ne reprend AUCUN item du CE2 (critère 2) :
   - QCM : situer un point d'après sa distance au centre (40 %), cercle ou disque
     (20 %), rayon ↔ diamètre avec un rayon de 21 à 50 (40 %) ;
   - saisie : rayon ↔ diamètre (60 %), distance au centre d'un point du cercle
     (15 %, la plus facile : elle ne pèse pas plus), le mot « cercle » ou « disque »
     à écrire (25 %). Situer un point reste au QCM (trois positions à recopier).
   Le choix « dans le disque » n'est jamais proposé pour situer un point : un point
   du cercle est AUSSI dans le disque. On propose donc « à l'intérieur, sans toucher
   le cercle ». Ni π, ni longueur du cercle, ni compas (critère 22).
   ============================================================ */
import type { Exercise, ExerciseType, ModeOption, GenerateOpts } from '../../core/exercise';
import { etayageRedige, MODE_QCM_POINT } from '../_shared';
import type { LessonInput } from '../_shared';
import { calibrated, consigneParNiveau } from '../../core/level-combinators';
import { renderFigure } from '../../core/figures';
import { checkNumeriqueOuTexte } from '../../core/check-helpers';
import { rnd, choice, sample } from '../../core/utils';
import { type SafeHtml } from '../../core/html';

const MODES: ModeOption[] = [
	{ ...MODE_QCM_POINT, hint: 'parmi 4' },
	{ id: 'saisie', label: "J'écris la réponse", hint: 'au clavier', icon: 'keyboard' },
];

interface Fait {
	base: string; // énoncé (sans `@`)
	answer: string;
	unit: string; // ' cm' (calcul) ou '' (vocabulaire)
	choices: string[]; // pour le QCM (mélangés)
	figure?: SafeHtml;
	// CM1 (#754), absents au CE2 (sortie CE2 inchangée) :
	saisie?: string; // énoncé de saisie quand le `@` n'est pas en fin de phrase
	explication?: string; // justification affichée après la réponse (QCM)
	empilees?: boolean; // choix longs : empilés en pleine largeur
}

/* Choix numériques : la bonne réponse + 3 distracteurs distincts (> 0). */
function choixNum(answer: number, distract: number[]): string[] {
	const s = new Set<number>();
	for (const d of distract) if (d > 0 && d !== answer) s.add(d);
	let k = 1;
	while (s.size < 3) {
		if (answer - k > 0) s.add(answer - k);
		if (s.size < 3) s.add(answer + k);
		k++;
	}
	return sample([answer, ...sample([...s], 3)], 4).map(String);
}

/* Plage du rayon du CE2 (#287). Le diamètre = 2 × rayon reste PAIR → r ↔ d entier. */
interface CercleConfig {
	rayonMax: number; // borne max du rayon (CE2 : 20)
}

function rayonVersDiametre(rayonMax: number): Fait {
	return rayonVersDiametreDe(rnd(2, rayonMax));
}

function rayonVersDiametreDe(ray: number): Fait {
	const ans = 2 * ray;
	return {
		base: `Le rayon mesure ${ray} cm. Quel est le diamètre ?`,
		answer: String(ans),
		unit: ' cm',
		choices: choixNum(ans, [ray, ans - 2, ans + 2]), // confusion : oubli du ×2
		figure: renderFigure({ kind: 'cercle', segment: 'rayon', label: `${ray} cm` }),
	};
}

function diametreVersRayon(rayonMax: number): Fait {
	return diametreVersRayonDe(rnd(2, rayonMax));
}

function diametreVersRayonDe(ray: number): Fait {
	const dia = 2 * ray;
	return {
		base: `Le diamètre mesure ${dia} cm. Quel est le rayon ?`,
		answer: String(ray),
		unit: ' cm',
		choices: choixNum(ray, [dia, ray + 1, ray - 1]), // confusion : on garde le diamètre
		figure: renderFigure({ kind: 'cercle', segment: 'diametre', label: `${dia} cm` }),
	};
}

interface VocFait {
	q: string;
	a: string;
	choices: string[];
	segment?: 'rayon' | 'diametre';
}
const VOCABULAIRE: VocFait[] = [
	{
		q: "Comment s'appelle le segment qui va du centre jusqu'au bord ?",
		a: 'rayon',
		choices: ['rayon', 'diamètre', 'centre', 'côté'],
		segment: 'rayon',
	},
	{
		q: 'Comment appelle-t-on le segment qui traverse le cercle en passant par le centre ?',
		a: 'diamètre',
		choices: ['diamètre', 'rayon', 'centre', 'sommet'],
		segment: 'diametre',
	},
	{
		q: 'Comment appelle-t-on le point au milieu du cercle ?',
		a: 'centre',
		choices: ['centre', 'rayon', 'diamètre', 'milieu'],
	},
];

function vocabulaireFait(): Fait {
	const v = choice(VOCABULAIRE);
	return {
		base: v.q,
		answer: v.a,
		unit: '',
		choices: sample(v.choices, v.choices.length),
		figure: renderFigure({
			kind: 'cercle',
			segment: v.segment,
			label: v.segment ? '?' : undefined,
		}),
	};
}

/* ---------- CM1 (#754) ---------- */

/* Rayon ↔ diamètre au CM1 : rayon de 21 à 50, hors de la plage du CE2 (2 à 20), pour
   qu'aucun item ne soit déjà tirable au CE2 (critère 2). Les questions restent celles du
   CE2 (critère 12) ; l'explication redit le lien entre les deux. */
const RAYON_MIN_CM1 = 21;
const RAYON_MAX_CM1 = 50;

function rayonDiametreCm1(): Fait {
	const ray = rnd(RAYON_MIN_CM1, RAYON_MAX_CM1);
	const dia = 2 * ray;
	if (rnd(0, 1) === 0) {
		return {
			...rayonVersDiametreDe(ray),
			explication: `Le diamètre vaut deux rayons : 2 × ${ray} = ${dia} cm.`,
		};
	}
	return {
		...diametreVersRayonDe(ray),
		explication: `Le rayon est la moitié du diamètre : ${dia} ÷ 2 = ${ray} cm.`,
	};
}

/* Situer un point : rayon de 3 à 30 ; sur le cercle 35 %, à l'intérieur 35 %, à
   l'extérieur 30 %. Dans 30 % des items, l'énoncé donne le DIAMÈTRE : le point est alors
   souvent entre le rayon et le diamètre (le piège : comparer au diamètre). La figure
   montre le cercle, son centre O et le segment donné, jamais le point A. */
const POS_INTERIEUR = "à l'intérieur, sans toucher le cercle";
const POS_SUR = 'sur le cercle';
const POS_EXTERIEUR = "à l'extérieur";

function situerPoint(): Fait {
	const ray = rnd(3, 30);
	const parDiametre = rnd(1, 100) <= 30;
	const p = rnd(1, 100);
	const dist =
		p <= 35
			? ray
			: p <= 70
				? rnd(1, ray - 1)
				: parDiametre
					? rnd(ray + 1, 2 * ray - 1)
					: rnd(ray + 1, ray + 12);
	const reponse = dist < ray ? POS_INTERIEUR : dist === ray ? POS_SUR : POS_EXTERIEUR;
	const donne = parDiametre ? `a un diamètre de ${2 * ray} cm` : `a un rayon de ${ray} cm`;
	// Chaque variante se relit en entier (conventions-redaction.md, #754) : « elle est plus
	// petite que le rayon », « elle est égale au rayon », « elle est plus grande que le rayon ».
	const compare =
		dist < ray
			? 'plus petite que le rayon'
			: dist === ray
				? 'égale au rayon'
				: 'plus grande que le rayon';
	const rayonDit = parDiametre ? `la moitié de ${2 * ray} cm, donc ${ray} cm` : `${ray} cm`;
	return {
		base: `Le cercle de centre O ${donne}. Le point A est à ${dist} cm du centre O. Où est le point A ?`,
		answer: reponse,
		unit: '',
		choices: [POS_INTERIEUR, POS_SUR, POS_EXTERIEUR],
		figure: renderFigure({
			kind: 'cercle',
			segment: parDiametre ? 'diametre' : 'rayon',
			label: `${parDiametre ? 2 * ray : ray} cm`,
			centre: 'O',
		}),
		explication: `On compare la distance OA au rayon. Ici le rayon mesure ${rayonDit}. La distance OA mesure ${dist} cm : elle est ${compare}.`,
		empilees: true,
	};
}

/* Cercle (la ligne) ou disque (la surface). La longueur varie d'un item à l'autre. */
interface CercleDisque {
	q: (n: number) => string; // énoncé du QCM
	saisie: (n: number) => string; // même énoncé, `@` à la place du mot
	a: 'cercle' | 'disque';
	leurres: string[];
	explication: string;
}
const CERCLE_DISQUE: CercleDisque[] = [
	{
		q: (n) => `Tous les points situés exactement à ${n} cm du point O forment…`,
		saisie: (n) => `Tous les points situés exactement à ${n} cm du point O forment un @.`,
		a: 'cercle',
		leurres: ['un disque', 'un rayon', 'un carré'],
		explication: 'Les points à la même distance du centre forment la ligne ronde : le cercle.',
	},
	{
		q: (n) => `Tous les points situés à ${n} cm ou moins du point O forment…`,
		saisie: (n) => `Tous les points situés à ${n} cm ou moins du point O forment un @.`,
		a: 'disque',
		leurres: ['un cercle', 'un diamètre', 'un carré'],
		explication: "Les points du bord ET ceux de l'intérieur forment ensemble un disque.",
	},
	{
		q: () => "On colorie tout l'intérieur d'un cercle, bord compris. On obtient…",
		saisie: () => "On colorie tout l'intérieur d'un cercle, bord compris. On obtient un @.",
		a: 'disque',
		leurres: ['un cercle', 'un rayon', 'un centre'],
		explication:
			"Le bord et tout l'intérieur, c'est le disque. Le cercle, c'est seulement le bord.",
	},
	{
		q: () => "La ligne qui fait le bord d'un disque s'appelle…",
		saisie: () => "La ligne qui fait le bord d'un disque s'appelle un @.",
		a: 'cercle',
		leurres: ['un disque', 'un diamètre', 'un rayon'],
		explication: "Le bord d'un disque est une ligne : c'est le cercle.",
	},
];

function cercleOuDisque(): Fait {
	const v = choice(CERCLE_DISQUE);
	const n = rnd(3, 30);
	return {
		base: v.q(n),
		saisie: v.saisie(n),
		answer: `un ${v.a}`,
		unit: '',
		choices: sample([`un ${v.a}`, ...v.leurres], 4),
		explication: v.explication,
	};
}

/* Saisie du mot : on n'écrit que le nom (« un » est déjà dans la phrase). */
function cercleOuDisqueSaisie(): Fait {
	const v = choice(CERCLE_DISQUE);
	const n = rnd(3, 30);
	return { base: v.q(n), saisie: v.saisie(n), answer: v.a, unit: '', choices: [] };
}

/* Le centre fait-il partie du cercle ? du disque ? (Oui/Non). La lettre O n'arrive qu'après
   avoir été présentée comme le centre (conventions-redaction.md, #754). */
function centreFaitPartie(): Fait {
	const duCercle = rnd(0, 1) === 0;
	const figure = duCercle ? 'cercle' : 'disque';
	return {
		base: `O est le centre d'un ${figure}. Le point O fait-il partie de ce ${figure} ?`,
		answer: duCercle ? 'Non' : 'Oui',
		unit: '',
		choices: ['Oui', 'Non'],
		explication: duCercle
			? "Non : le cercle, c'est seulement la ligne du bord. Le centre est à l'intérieur, pas sur cette ligne."
			: "Oui : le disque, c'est le bord et tout l'intérieur, donc le centre aussi.",
	};
}

/* Distance au centre d'un point du cercle : c'est le rayon. Rayon pair, pour que sa
   moitié (leurre) reste entière ; leurres : le diamètre, la moitié, 0 (le centre). */
function distancePointDuCercle(): Fait {
	const ray = 2 * rnd(2, 15);
	return {
		base: `Le point B est sur un cercle de centre O et de rayon ${ray} cm. À quelle distance du centre O se trouve le point B ?`,
		answer: String(ray),
		unit: ' cm',
		choices: sample([ray, 2 * ray, ray / 2, 0].map(String), 4),
		explication: `Tous les points du cercle sont à la même distance du centre : le rayon, ${ray} cm.`,
	};
}

function faitCm1(qcm: boolean): Fait {
	const r = rnd(1, 100);
	if (qcm) {
		if (r <= 40) return situerPoint();
		if (r <= 60) {
			const k = rnd(1, 6);
			return k <= 4 ? cercleOuDisque() : k === 5 ? centreFaitPartie() : distancePointDuCercle();
		}
		return rayonDiametreCm1();
	}
	if (r <= 60) return rayonDiametreCm1();
	return r <= 75 ? distancePointDuCercle() : cercleOuDisqueSaisie();
}

/* ---------- Type d'exercice ---------- */

const CONSIGNE = consigneParNiveau({
	ce2: 'Observe le cercle et réponds à la question.', // #777, critère 4
	// Générique : la consigne chapeaute une série d'items qui posent chacun leur question
	// (conventions-redaction.md, #754).
	cm1: 'Réponds aux questions.',
});

function faitCe2(config: CercleConfig): Fait {
	const r = rnd(1, 100);
	return r <= 40
		? rayonVersDiametre(config.rayonMax)
		: r <= 70
			? diametreVersRayon(config.rayonMax)
			: vocabulaireFait();
}

function cercleType(niveau: 'ce2' | 'cm1'): ExerciseType {
	return {
		modes: MODES,
		consigne: CONSIGNE,
		generate(opts?: GenerateOpts): Exercise {
			const mode = opts?.mode;
			const f = niveau === 'cm1' ? faitCm1(mode === 'qcm') : faitCe2({ rayonMax: 20 });
			if (mode === 'qcm') {
				return {
					type: 'qcm',
					question: f.base,
					answer: f.answer,
					choices: f.choices,
					figure: f.figure,
					...(f.explication ? { explication: f.explication } : {}),
					...(f.empilees ? { choicesEmpilees: true } : {}),
				};
			}
			return {
				type: 'text',
				question: f.saisie ?? `${f.base} @${f.unit}`,
				answer: f.answer,
				answers: [f.answer],
				figure: f.figure,
			};
		},
		check: checkNumeriqueOuTexte,
	};
}

export const CERCLE_LESSONS: LessonInput[] = [
	{
		id: 'geom-cercle',
		label: 'Le cercle',
		labelNiveau: { ce2: 'Le cercle', cm1: 'Le cercle et le disque' },
		motsCles: ['rayon', 'diamètre', 'centre', 'rond', 'disque'],
		// CE2 : rayon 2–20 (tirage inchangé). CM1 (#754) : position d'un point, cercle et
		// disque, rayon ↔ diamètre avec un rayon de 21 à 50.
		exerciseType: calibrated<'ce2' | 'cm1'>({ ce2: 'ce2', cm1: 'cm1' }, cercleType),
		// Les deux sens sont donnés (rayon → diamètre ET diamètre → rayon) parce que la
		// leçon pose les deux questions : ne montrer que le doublement ferait doubler aussi
		// dans l'autre sens, qui est l'erreur la plus fréquente ici.
		etayage: [
			etayageRedige(
				'Le rayon et le diamètre',
				'Le diamètre traverse le cercle en passant par le centre : il vaut deux rayons.',
				[
					"Regarde ce que l'énoncé donne : le rayon ou le diamètre ?",
					'Du rayon au diamètre, multiplie par 2 : un rayon de 6 cm donne un diamètre de 12 cm.',
					'Du diamètre au rayon, prends la moitié : un diamètre de 28 cm donne un rayon de 14 cm.',
				],
			),
			// CM1 (#754) : la distance au centre décide de tout. L'exemple est posé dès le
			// premier pas, avec un rayon de la plage CM1.
			etayageRedige(
				'Le cercle, le disque et le rayon',
				"Tous les points du cercle sont à la même distance du centre : le rayon. Le disque, c'est le cercle et tout son intérieur.",
				[
					'Exemple : un cercle de centre O a un rayon de 25 cm. Un point à 25 cm de O est sur le cercle.',
					"Un point à moins de 25 cm de O est à l'intérieur. À plus de 25 cm, il est à l'extérieur.",
					'Si on te donne le diamètre, prends-en la moitié pour avoir le rayon : 50 ÷ 2 = 25 cm.',
				],
				'cm1',
			),
		],
	},
];
